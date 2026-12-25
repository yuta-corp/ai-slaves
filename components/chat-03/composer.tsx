"use client"

import {
  IconAlertCircle,
  IconArrowUp,
  IconLoader,
  IconMicrophone,
  IconPlayerStopFilled,
  IconWorld,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { useDictation } from "@/hooks/use-dictation"
import { cn } from "@/lib/utils"

const easeOut = "ease-[cubic-bezier(0.23,1,0.32,1)]"
const press = `${easeOut} transition-[scale,background-color,color] duration-150 active:scale-[0.96] motion-reduce:active:scale-100`
const swap = `${easeOut} fade-in zoom-in-95 motion-reduce:zoom-in-100 animate-in duration-150`
const round = "size-8 rounded-full"

type Props = {
  draft: string
  onDraft: (v: string) => void
  streaming: boolean
  onSend: () => void
  onStop: () => void
  /** The web search: the answer is enriched with fresh sources. */
  search: boolean
  onSearch: (v: boolean) => void
}

export function Composer({
  draft,
  onDraft,
  streaming,
  onSend,
  onStop,
  search,
  onSearch,
}: Props) {
  const { error, interim, start, status, stop, supported } = useDictation(
    (text) => {
      const current = draft.trim()
      onDraft(current ? `${current} ${text}` : text)
    }
  )
  const recording = status === "recording"
  const busy = status === "transcribing"
  const canSend = draft.trim().length > 0 && !streaming && !recording && !busy

  const hint = recording
    ? "Listening — speak naturally, then stop."
    : busy
      ? "Transcribing your voice…"
      : streaming
        ? "Writing the answer — stop at any time."
        : search
          ? "Web search is on for the next answer."
          : "Enter to send · Shift + Enter for a new line"

  return (
    <form
      className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 pt-2 pb-5 sm:px-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSend) {
          onSend()
        }
      }}
    >
      {error && (
        <p
          className="flex items-center gap-1.5 px-1 text-[12.5px]/4.5 text-chat-danger"
          role="alert"
        >
          <IconAlertCircle className="size-3.5 shrink-0" stroke={2} />
          {error}
        </p>
      )}
      <InputGroup
        className={cn(
          easeOut,
          "rounded-[24px] border border-chat-line bg-chat-paper p-2 shadow-[var(--chat-shadow)] transition-[border-color,box-shadow] duration-200 has-[[data-slot=input-group-control]:focus-visible]:border-chat-edge has-[[data-slot=input-group-control]:focus-visible]:ring-4 has-[[data-slot=input-group-control]:focus-visible]:ring-chat-brand/10 dark:bg-chat-paper",
          recording &&
            "border-chat-danger/45 ring-4 ring-chat-danger/10 has-[[data-slot=input-group-control]:focus-visible]:border-chat-danger/45 has-[[data-slot=input-group-control]:focus-visible]:ring-chat-danger/10"
        )}
      >
        <InputGroupTextarea
          aria-label="Message"
          className="field-sizing-content max-h-48 min-h-11 resize-none px-2.5 py-2.5 text-[15px]/6.5 text-chat-ink placeholder:text-chat-soft-ink/60"
          disabled={busy}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
          placeholder={
            recording ? "Listening…" : busy ? "Transcribing…" : "Ask anything"
          }
          rows={1}
          value={draft}
        />
        <InputGroupAddon align="block-end" className="gap-1.5 px-1 pt-1 pb-0.5">
          {supported && (
            <Button
              aria-pressed={recording}
              aria-label={
                busy
                  ? "Transcribing your voice"
                  : recording
                    ? "Stop listening"
                    : "Voice input"
              }
              className={cn(
                press,
                round,
                "text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink",
                recording &&
                  "bg-chat-danger/12 text-chat-danger hover:bg-chat-danger/18 hover:text-chat-danger"
              )}
              disabled={busy}
              onClick={() => (recording ? stop() : void start())}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              {busy ? (
                <IconLoader className="animate-spin" stroke={2} />
              ) : recording ? (
                <IconPlayerStopFilled className="animate-pulse motion-reduce:animate-none" />
              ) : (
                <IconMicrophone stroke={2} />
              )}
            </Button>
          )}
          <Button
            aria-pressed={search}
            className={cn(
              press,
              "h-8 rounded-full border-chat-line bg-transparent px-3 text-[12px] font-medium text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink dark:bg-transparent",
              search &&
                "border-chat-strong bg-chat-strong text-chat-strong-ink hover:bg-chat-strong/90 hover:text-chat-strong-ink dark:bg-chat-strong"
            )}
            onClick={() => onSearch(!search)}
            size="sm"
            type="button"
            variant="outline"
          >
            <IconWorld stroke={2} />
            Search
          </Button>
          <div className="grow" />
          {streaming ? (
            <Button
              aria-label="Stop generating"
              className={cn(
                swap,
                press,
                round,
                "bg-chat-strong text-chat-strong-ink hover:bg-chat-strong/90"
              )}
              onClick={onStop}
              size="icon-sm"
              type="button"
            >
              <IconPlayerStopFilled className="size-3" />
            </Button>
          ) : (
            <Button
              aria-label="Send"
              className={cn(
                swap,
                press,
                round,
                "bg-chat-strong text-chat-strong-ink hover:bg-chat-strong/90",
                !canSend &&
                  "bg-chat-beige text-chat-soft-ink/45 hover:bg-chat-beige disabled:opacity-100"
              )}
              disabled={!canSend}
              size="icon-sm"
              type="submit"
            >
              <IconArrowUp stroke={2.2} />
            </Button>
          )}
        </InputGroupAddon>
      </InputGroup>
      <div className="flex items-center justify-between gap-4 px-1.5 text-[11.5px]/4 text-chat-soft-ink/80">
        <span aria-live="polite" className="truncate">
          {hint}
        </span>
        {recording && interim ? (
          <span aria-hidden="true" className="truncate italic">
            {interim}
          </span>
        ) : (
          <span className="hidden shrink-0 sm:inline">Check what matters.</span>
        )}
      </div>
    </form>
  )
}
