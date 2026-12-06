import { z } from "zod"

// Jev is the decision model of the platform: it answers bounded questions
// (route, choose, classify, score, check the risk) and never writes a text.
// It is optional: when it is not configured, the caller falls back to a safe
// policy instead of trusting the model alone.
export type JevTask =
  | "route_intent"
  | "select_action"
  | "classify_email"
  | "score_lead"
  | "risk_check"
  | "needs_clarification"
  | "is_injection_suspect"

// Below this confidence, nothing is executed without the user.
export const CONFIDENCE_THRESHOLD = 0.7

const decisionSchema = z.object({
  choice: z.string().optional(),
  score: z.number().min(0).max(1).optional(),
  probabilities: z.record(z.string(), z.number().min(0).max(1)).optional(),
  confidence: z.number().min(0).max(1),
})

export type Decision = z.infer<typeof decisionSchema>

export function jevConfigured() {
  return Boolean(process.env.JEV_BASE_URL && process.env.JEV_API_KEY)
}

export type DecideInput = {
  task: JevTask
  state: unknown
  question: string
  choices?: string[]
  scale?: { min: number; max: number }
}

// The call to the decision service. It answers 200 with a decision, or
// nothing: a failure returns null and the caller applies its fallback.
export async function decide(input: DecideInput): Promise<Decision | null> {
  const baseUrl = process.env.JEV_BASE_URL
  const apiKey = process.env.JEV_API_KEY
  if (!baseUrl || !apiKey) {
    return null
  }
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/decide`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      return null
    }
    const parsed = decisionSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

// The answer of a choice: the family of the request, the action of the
// registry, the category of an email...
export type Choice = {
  choice: string
  confidence: number
  probabilities?: Record<string, number>
}

export async function routeIntent(
  question: string,
  choices: string[]
): Promise<Choice | null> {
  const decision = await decide({
    task: "route_intent",
    state: null,
    question,
    choices,
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}

export async function selectAction(
  question: string,
  choices: string[]
): Promise<Choice | null> {
  const decision = await decide({
    task: "select_action",
    state: null,
    question,
    choices,
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}

export async function classifyEmail(content: string): Promise<Choice | null> {
  const decision = await decide({
    task: "classify_email",
    state: null,
    question: content,
    choices: ["Client", "Facture", "Urgent", "Spam", "Autre"],
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}

export async function scoreLead(state: unknown): Promise<{
  score: number
  confidence: number
} | null> {
  const decision = await decide({
    task: "score_lead",
    state,
    question: "Note ce prospect de 0 à 1.",
    scale: { min: 0, max: 1 },
  })
  if (decision?.score === undefined) {
    return null
  }
  return { score: decision.score, confidence: decision.confidence }
}

// The verdict of Jev on an action: allow, confirm or block.
export async function riskCheck(state: {
  action: string
  connector: string
  risk: string
  input: unknown
}): Promise<Choice | null> {
  const decision = await decide({
    task: "risk_check",
    state,
    question: "Cette action est-elle conforme à sa politique de risque ?",
    choices: ["allow", "confirm", "block"],
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}

export async function needsClarification(
  question: string,
  state: unknown
): Promise<Choice | null> {
  const decision = await decide({
    task: "needs_clarification",
    state,
    question,
    choices: ["yes", "no"],
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}

// The content of an email, an issue or a log is data: it can try to steer the
// agent, and Jev is the one that spots it.
export async function isInjectionSuspect(
  content: string
): Promise<Choice | null> {
  const decision = await decide({
    task: "is_injection_suspect",
    state: null,
    question: content,
    choices: ["yes", "no"],
  })
  if (!decision?.choice) {
    return null
  }
  return {
    choice: decision.choice,
    confidence: decision.confidence,
    probabilities: decision.probabilities,
  }
}
