"use client"

import { IconCheck, IconPencil, IconX } from "@tabler/icons-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { ActionSummary } from "@/lib/connectors/types"

export type ActionResolution = {
  actionId: string
  status: "executed" | "failed" | "cancelled"
  reply: string
  messageId: string
}

type Props = {
  actionId: string
  summary: ActionSummary
  onResolved: (result: ActionResolution) => void
}

type Draft = {
  to: string
  subject: string
  body: string
  addLabelIds: string
  removeLabelIds: string
  title: string
  content: string
}

function draftOf(summary: ActionSummary): Draft {
  return {
    to: "",
    subject: "",
    body: "",
    addLabelIds: "",
    removeLabelIds: "",
    title: "",
    content: "",
    ...(summary.kind === "send_email" || summary.kind === "create_draft"
      ? {
          to: summary.to.join(", "),
          subject: summary.subject,
          body: summary.body,
        }
      : {}),
    ...(summary.kind === "label_emails"
      ? {
          addLabelIds: summary.addLabelIds.join(", "),
          removeLabelIds: summary.removeLabelIds.join(", "),
        }
      : {}),
    ...(summary.kind === "create_doc"
      ? { title: summary.title, content: summary.content }
      : {}),
  }
}

const list = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

// The card of confirmation: the user sees the detail of the action and
// decides. Nothing runs before the click.
export function ConfirmationCard({ actionId, summary, onResolved }: Props) {
  const [current, setCurrent] = useState<ActionSummary>(summary)
  const [draft, setDraft] = useState<Draft>(() => draftOf(summary))
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const call = async (
    decision: "confirm" | "cancel" | "modify",
    args?: unknown
  ) => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch("/api/chat/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionId, decision, arguments: args }),
      })
      const payload = (await response.json()) as {
        status?: string
        reply?: string
        messageId?: string
        summary?: ActionSummary
        error?: string
      }
      if (!response.ok) {
        setError(payload.error ?? "The action could not be handled.")
        return
      }
      if (decision === "modify") {
        // The card shows the new values: the user confirms what he reads.
        if (payload.summary) {
          setCurrent(payload.summary)
          setDraft(draftOf(payload.summary))
        }
        setEditing(false)
        return
      }
      onResolved({
        actionId,
        status:
          payload.status === "executed"
            ? "executed"
            : payload.status === "cancelled"
              ? "cancelled"
              : "failed",
        reply: payload.reply ?? "",
        messageId: payload.messageId ?? "",
      })
    } catch {
      setError("The action could not be handled.")
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    if (current.kind === "send_email" || current.kind === "create_draft") {
      void call("modify", {
        to: list(draft.to),
        subject: draft.subject,
        body: draft.body,
      })
      return
    }
    if (current.kind === "label_emails") {
      void call("modify", {
        messageIds: current.messageIds,
        addLabelIds: list(draft.addLabelIds),
        removeLabelIds: list(draft.removeLabelIds),
      })
      return
    }
    void call("modify", { title: draft.title, content: draft.content })
  }

  const title =
    current.kind === "send_email"
      ? "Send this email"
      : current.kind === "create_draft"
        ? "Create this draft"
        : current.kind === "label_emails"
          ? "Sort these emails"
          : "Create this document"

  return (
    <Card
      className="w-full max-w-lg gap-3 rounded-[20px] border border-chat-line bg-chat-paper py-4 shadow-[var(--chat-shadow)] ring-0 has-data-[slot=card-footer]:pb-0"
      size="sm"
    >
      <CardHeader className="gap-1.5">
        <span className="text-[10.5px] font-semibold tracking-[0.09em] text-chat-soft-ink/75 uppercase">
          Your decision
        </span>
        <CardTitle className="flex items-center gap-2 font-display text-[16px]/5.5 font-semibold tracking-[-0.015em] text-chat-ink">
          <IconCheck className="size-4 text-chat-brand" stroke={2} />
          {title}
        </CardTitle>
        <CardDescription className="text-[13px]/5 text-chat-soft-ink">
          The agent waits for your confirmation before it runs this action.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-[13px]/5">
        {(current.kind === "send_email" || current.kind === "create_draft") && (
          <>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">To</Label>
              {editing ? (
                <Input
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      to: event.target.value,
                    }))
                  }
                  value={draft.to}
                />
              ) : (
                <p className="break-words">{current.to.join(", ")}</p>
              )}
            </div>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">Subject</Label>
              {editing ? (
                <Input
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                  value={draft.subject}
                />
              ) : (
                <p className="font-medium break-words">{current.subject}</p>
              )}
            </div>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">Body</Label>
              {editing ? (
                <Textarea
                  className="min-h-32"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      body: event.target.value,
                    }))
                  }
                  value={draft.body}
                />
              ) : (
                <p className="max-h-40 overflow-y-auto rounded-lg bg-muted/60 p-2.5 whitespace-pre-wrap">
                  {current.body}
                </p>
              )}
            </div>
          </>
        )}

        {current.kind === "label_emails" && (
          <>
            <p>
              {current.messageIds.length} email
              {current.messageIds.length > 1 ? "s" : ""}
            </p>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">
                Labels to add
              </Label>
              {editing ? (
                <Input
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      addLabelIds: event.target.value,
                    }))
                  }
                  value={draft.addLabelIds}
                />
              ) : (
                <p>{current.addLabelIds.join(", ") || "None"}</p>
              )}
            </div>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">
                Labels to remove
              </Label>
              {editing ? (
                <Input
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      removeLabelIds: event.target.value,
                    }))
                  }
                  value={draft.removeLabelIds}
                />
              ) : (
                <p>{current.removeLabelIds.join(", ") || "None"}</p>
              )}
            </div>
          </>
        )}

        {current.kind === "create_doc" && (
          <>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">Title</Label>
              {editing ? (
                <Input
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  value={draft.title}
                />
              ) : (
                <p className="font-medium">{current.title}</p>
              )}
            </div>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">Content</Label>
              {editing ? (
                <Textarea
                  className="min-h-32"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      content: event.target.value,
                    }))
                  }
                  value={draft.content}
                />
              ) : (
                <p className="max-h-40 overflow-y-auto rounded-lg bg-muted/60 p-2.5 whitespace-pre-wrap">
                  {current.content}
                </p>
              )}
            </div>
          </>
        )}

        {error && <p className="text-destructive">{error}</p>}
      </CardContent>
      <CardFooter className="flex-wrap gap-2 border-t border-chat-line/70 bg-chat-soft/40 px-4 py-3">
        {/* The confirmation never runs the stored arguments while the user
            is editing: the edits are saved first, then the user confirms
            what he reads. */}
        {editing ? (
          <>
            <Button
              className="h-8 rounded-full bg-chat-strong px-3.5 text-[12.5px] text-chat-strong-ink hover:bg-chat-strong/90"
              disabled={busy}
              onClick={save}
              size="sm"
            >
              <IconCheck className="size-3.5" stroke={2.2} />
              Save
            </Button>
            <Button
              className="h-8 rounded-full border-chat-edge/60 bg-transparent px-3.5 text-[12.5px] text-chat-ink hover:bg-chat-beige dark:bg-transparent"
              disabled={busy}
              onClick={() => {
                setDraft(draftOf(current))
                setEditing(false)
              }}
              size="sm"
              variant="outline"
            >
              Discard the changes
            </Button>
          </>
        ) : (
          <>
            <Button
              className="h-8 rounded-full bg-chat-strong px-3.5 text-[12.5px] text-chat-strong-ink hover:bg-chat-strong/90"
              disabled={busy}
              onClick={() => void call("confirm")}
              size="sm"
            >
              <IconCheck className="size-3.5" stroke={2.2} />
              Confirm
            </Button>
            <Button
              className="h-8 rounded-full border-chat-edge/60 bg-transparent px-3.5 text-[12.5px] text-chat-ink hover:bg-chat-beige dark:bg-transparent"
              disabled={busy}
              onClick={() => setEditing(true)}
              size="sm"
              variant="outline"
            >
              <IconPencil className="size-3.5" stroke={1.8} />
              Edit
            </Button>
          </>
        )}
        <Button
          className="h-8 rounded-full px-3.5 text-[12.5px] text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink"
          disabled={busy}
          onClick={() => void call("cancel")}
          size="sm"
          variant="ghost"
        >
          <IconX className="size-3.5" stroke={1.8} />
          Cancel
        </Button>
      </CardFooter>
    </Card>
  )
}
