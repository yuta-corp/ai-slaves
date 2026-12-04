"use client"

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
  if (!isProgram(text)) {
    return <p className="text-[15px]/6">{text}</p>
  }

  return <Renderer library={library} onAction={onAction} response={text} />
}
