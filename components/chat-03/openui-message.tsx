"use client"

import { useState } from "react"
import { Renderer, type ActionEvent } from "@openuidev/react-lang"

import { library } from "@/lib/openui"
import { isProgram, isProgramPending, readableText } from "@/lib/openui-program"

type Props = {
  text: string
  /** The answer is still arriving: the forward references are normal. */
  isStreaming?: boolean
  onAction?: (event: ActionEvent) => void
}

// The state of the program the renderer last read. It is tied to the text it
// describes, so a regenerated answer never inherits the verdict of the one
// before.
type Parsed = { text: string; rooted: boolean; failed: boolean }

export function OpenUIMessage({ text, isStreaming = false, onAction }: Props) {
  const [parsed, setParsed] = useState<Parsed>({
    text: "",
    rooted: false,
    failed: false,
  })
  const state = parsed.text === text ? parsed : null

  // A finished program the library cannot draw never shows its code: the
  // strings it carries read as an answer, and the user can regenerate it.
  if (!isStreaming && state?.failed) {
    const readable = readableText(text)
    return (
      <p className="text-[15px]/6 whitespace-pre-wrap">
        {readable ||
          "The answer could not be displayed. Regenerate it to try again."}
      </p>
    )
  }

  // A plain answer stays a paragraph, and it streams as it arrives. Only the
  // first words, while the answer may still become a program, wait.
  if (!isProgram(text)) {
    if (isStreaming && isProgramPending(text)) {
      return <Skeleton />
    }
    return <p className="text-[15px]/6 whitespace-pre-wrap">{text}</p>
  }

  return (
    <div className="openui-answer">
      <Renderer
        isStreaming={isStreaming}
        library={library}
        onAction={onAction}
        // The program is drawn as long as it has a root: a broken prop only
        // drops the component it belongs to. While it streams, a missing
        // root is expected, so the fallback waits for the end.
        onParseResult={(result) =>
          setParsed({
            text,
            rooted: Boolean(result?.root),
            failed: !result?.root,
          })
        }
        response={text}
      />
      {/* The first statement has not closed yet: the card is on its way. */}
      {isStreaming && !state?.rooted && <Skeleton />}
    </div>
  )
}

function Skeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2.5 pt-1">
      <div className="h-3 w-3/5 animate-pulse rounded-full bg-muted" />
      <div className="h-3 w-4/5 animate-pulse rounded-full bg-muted" />
      <div className="h-3 w-2/5 animate-pulse rounded-full bg-muted" />
    </div>
  )
}
