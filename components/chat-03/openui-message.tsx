"use client"

import { useState } from "react"
import { Renderer, type ActionEvent } from "@openuidev/react-lang"

import { library } from "@/lib/openui"

type Props = {
  text: string
  onAction?: (event: ActionEvent) => void
}

// The answers are OpenUI programs. A reply that is not a program (an old
// conversation, a model that ignored the prompt) stays plain text.
const isProgram = (text: string) => /^\s*root\s*=/m.test(text)

export function OpenUIMessage({ text, onAction }: Props) {
  // The program the library could not draw: another answer gets a new try.
  const [failed, setFailed] = useState<string | null>(null)

  if (!isProgram(text) || failed === text) {
    return <p className="text-[15px]/6">{text}</p>
  }

  return (
    <Renderer
      library={library}
      onAction={onAction}
      // The program is drawn as long as it has a root: a broken prop only
      // drops the component it belongs to.
      onParseResult={(result) => {
        if (result && !result.root) {
          setFailed(text)
        }
      }}
      response={text}
    />
  )
}
