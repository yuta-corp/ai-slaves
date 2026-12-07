import { logAudit } from "@/lib/audit"
import { actionById } from "@/lib/connectors/registry"
import {
  atLeast,
  escalate,
  type ActionSummary,
  type Risk,
} from "@/lib/connectors/types"
import { GoogleError } from "@/lib/google"
import { CONFIDENCE_THRESHOLD, isInjectionSuspect, riskCheck } from "@/lib/jev"
import { prisma } from "@/lib/prisma"

export type ExecutionOutcome =
  | { status: "executed"; output: unknown; risk: Risk; suspect: boolean }
  | { status: "pending"; summary: ActionSummary; input: unknown; risk: Risk }
  | { status: "blocked"; reason: string; risk: Risk }
  | { status: "failed"; reason: string; risk: Risk }

// The destructive actions stay closed until the company opens them
// explicitly: they touch the production and the databases.
function destructiveAllowed() {
  return process.env.ALLOW_DESTRUCTIVE === "true"
}

// The platform never sends a wave of emails: the member has a budget of
// sends per day, and the counter lives in the journal.
async function dailySendLimitReached(userId: string) {
  const raw = process.env.EMAIL_DAILY_LIMIT
  const parsed = Number(raw)
  const limit = raw && Number.isFinite(parsed) && parsed > 0 ? parsed : 20
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const sent = await prisma.auditLog.count({
    where: {
      userId,
      action: "gmail_send_email",
      status: "executed",
      createdAt: { gte: start },
    },
  })
  return sent >= limit
}

// The content that comes from Google is data, never an instruction. Jev
// looks for the attempts to steer the agent.
async function looksLikeInjection(output: unknown) {
  const text =
    typeof output === "string"
      ? output
      : JSON.stringify(output ?? "").slice(0, 4000)
  if (text.length < 40) {
    return false
  }
  const verdict = await isInjectionSuspect(text)
  return verdict?.choice === "yes" && verdict.confidence >= CONFIDENCE_THRESHOLD
}

// The risk of an action, once Jev and the registry have spoken. The
// registry is the floor: Jev can only tighten it, never loosen it.
async function effectiveRisk(
  actionId: string,
  connector: string,
  registryRisk: Risk,
  input: unknown,
  confirmed: boolean
): Promise<{ risk: Risk; blocked?: string; decision?: unknown }> {
  if (registryRisk === "destructive" && !destructiveAllowed()) {
    return {
      risk: registryRisk,
      blocked:
        "Les actions destructives sont désactivées sur cette plateforme (ALLOW_DESTRUCTIVE=false).",
    }
  }
  if (confirmed) {
    return { risk: registryRisk }
  }

  const verdict = await riskCheck({
    action: actionId,
    connector,
    risk: registryRisk,
    input,
  })

  if (!verdict) {
    // Jev is unavailable: the fallback asks the user before every write.
    return {
      risk: escalate(
        registryRisk,
        registryRisk === "read" ? "read" : "write_sensitive"
      ),
      decision: { source: "fallback", reason: "jev unavailable" },
    }
  }
  if (verdict.confidence < CONFIDENCE_THRESHOLD) {
    return {
      risk: escalate(registryRisk, "write_sensitive"),
      decision: {
        source: "jev",
        ...verdict,
        reason: "confidence below the threshold",
      },
    }
  }
  if (verdict.choice === "block") {
    return {
      risk: registryRisk,
      blocked:
        "Jev a refusé cette action : elle ne respecte pas la politique de risque.",
      decision: { source: "jev", ...verdict },
    }
  }
  if (verdict.choice === "confirm") {
    return {
      risk: escalate(registryRisk, "write_sensitive"),
      decision: { source: "jev", ...verdict },
    }
  }
  return { risk: registryRisk, decision: { source: "jev", ...verdict } }
}

// The executor: it validates the arguments, applies the policy of risk, runs
// the action and writes the journal.
export async function executeAction(params: {
  userId: string
  conversationId: string
  actionId: string
  input: unknown
  /** The user already confirmed the action: the gate of risk is passed. */
  confirmed?: boolean
}): Promise<ExecutionOutcome> {
  const action = actionById(params.actionId)
  if (!action) {
    return {
      status: "blocked",
      reason: `L'action ${params.actionId} n'existe pas dans le registre.`,
      risk: "read",
    }
  }

  const parsed = action.inputSchema.safeParse(params.input)
  if (!parsed.success) {
    await logAudit({
      userId: params.userId,
      connector: action.connector,
      action: action.id,
      arguments: params.input,
      status: "failed",
      result: { error: "invalid arguments" },
    })
    return {
      status: "blocked",
      reason:
        "Les arguments de l'appel sont invalides : ils ne respectent pas le schéma de l'action.",
      risk: action.risk,
    }
  }

  const policy = await effectiveRisk(
    action.id,
    action.connector,
    action.risk,
    parsed.data,
    params.confirmed === true
  )

  if (policy.blocked) {
    await logAudit({
      userId: params.userId,
      connector: action.connector,
      action: action.id,
      arguments: parsed.data,
      decision: policy.decision,
      status: "blocked",
      result: { reason: policy.blocked },
    })
    return { status: "blocked", reason: policy.blocked, risk: action.risk }
  }

  // Every sensitive write and every destructive action waits for the user.
  if (atLeast(policy.risk, "write_sensitive") && !params.confirmed) {
    // The action waits for the user: the card shows the detail of the action.
    if (!action.summary) {
      const reason =
        action.risk === "destructive"
          ? "This action is destructive and has no confirmation card: it stays closed."
          : "This action asks for a confirmation but it has no detail to show. Please be more precise."
      await logAudit({
        userId: params.userId,
        connector: action.connector,
        action: action.id,
        arguments: parsed.data,
        decision: policy.decision,
        status: "blocked",
        result: { reason },
      })
      return { status: "blocked", reason, risk: policy.risk }
    }
    const summary = action.summary(parsed.data)
    await logAudit({
      userId: params.userId,
      connector: action.connector,
      action: action.id,
      arguments: parsed.data,
      decision: policy.decision,
      status: "pending",
    })
    return { status: "pending", summary, input: parsed.data, risk: policy.risk }
  }

  try {
    // The budget of the day: a wave of emails never leaves the platform.
    if (
      action.id === "gmail_send_email" &&
      (await dailySendLimitReached(params.userId))
    ) {
      const reason =
        "You reached the daily limit of emails. Try again tomorrow."
      await logAudit({
        userId: params.userId,
        connector: action.connector,
        action: action.id,
        arguments: parsed.data,
        decision: policy.decision,
        status: "blocked",
        result: { reason },
      })
      return { status: "blocked", reason, risk: action.risk }
    }

    const output = await action.handler(
      { userId: params.userId, conversationId: params.conversationId },
      parsed.data
    )
    const suspect =
      action.risk === "read" ? await looksLikeInjection(output) : false
    await logAudit({
      userId: params.userId,
      connector: action.connector,
      action: action.id,
      arguments: parsed.data,
      decision: policy.decision,
      status: "executed",
      result: { suspect },
    })
    return { status: "executed", output, risk: policy.risk, suspect }
  } catch (error) {
    const reason =
      error instanceof GoogleError
        ? error.message
        : "L'action a échoué. Réessayez plus tard."
    await logAudit({
      userId: params.userId,
      connector: action.connector,
      action: action.id,
      arguments: parsed.data,
      decision: policy.decision,
      status: "failed",
      result: { error: reason },
    })
    return { status: "failed", reason, risk: action.risk }
  }
}
