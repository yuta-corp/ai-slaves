"use client"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import { useHighlightedCode } from "@/hooks/use-highlighted-code"

// The CodeBlock of the answers: the same component as the rest of the
// platform, coloured by shiki with the light and the dark theme of the
// application, with the language and a copy button.
export function AnswerCodeBlock({
  language,
  codeString,
}: {
  language: string
  codeString: string
}) {
  const lines = useHighlightedCode(codeString, language)

  return (
    <CodeBlock size="sm">
      <CodeBlockHeader>
        <CodeBlockTitle className="font-mono text-xs">
          {language}
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={codeString} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent wrap className="max-h-80">
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}
