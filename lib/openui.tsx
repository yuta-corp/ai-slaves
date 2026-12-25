import { defineComponent } from "@openuidev/react-lang"
import { openuiChatLibrary } from "@openuidev/react-ui"
import { z } from "zod"

import { AnswerCodeBlock } from "@/components/chat-03/answer-code-block"

// The browser renders the answers with the same library the server describes
// to the model. The chat library is the one of a conversation: one Card per
// answer, with the follow-ups, the sections and the lists a reader expects.
//
// The one change is the code block: the library's own is dark on every theme,
// while the platform has one component coloured by shiki for both themes.
const CodeBlock = defineComponent({
  name: "CodeBlock",
  props: z.object({
    language: z.string(),
    codeString: z.string(),
  }),
  description: "Syntax-highlighted code block",
  component: ({ props }) => (
    <AnswerCodeBlock language={props.language} codeString={props.codeString} />
  ),
})

export const library = openuiChatLibrary.extend({
  components: { override: [CodeBlock] },
})
