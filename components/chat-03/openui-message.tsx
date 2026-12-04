"use client"

import { useState } from "react"
import { Renderer, type ActionEvent } from "@openuidev/react-lang"

import { library } from "@/lib/openui"
import { isProgram } from "@/lib/openui-program"

type Props = {
  text: string
  onAction?: (event: ActionEvent) => void
}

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
