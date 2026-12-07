import { generateSystemPrompt } from "@openuidev/lang-core"
import { openuiChatPromptOptions } from "@openuidev/react-ui/genui-lib/prompt-options"

import library from "@/lib/openui.spec.json"

const PREAMBLE =
  "You are the assistant of AI Slaves, Yuta Corporation's internal AI platform. Answer in the language of the user, clearly and concisely. Prefer plain text when it is clearer: a card, a table, a form or a chart is worth it only when it helps to understand or to act. Never invent data: when a value is unknown, say so or ask for it."

// The chat library ships a rule that asks for plausible fake data (a demo
// habit): an internal assistant must never present an invented value as a
// fact, so that rule leaves and the honest one takes its place.
const RULES = [
  ...(openuiChatPromptOptions.additionalRules ?? []).filter(
    (rule) => !/realistic\/plausible data/i.test(rule)
  ),
  "Never invent data. When a value is unknown, say so or ask the user for it.",
]

// The prompt describes the component library to the model: the browser renders
// the program it writes with that same library. It is the same on every
// request, so it is built once.
export const OPENUI_SYSTEM_PROMPT = generateSystemPrompt({
  library,
  promptOptions: {
    ...openuiChatPromptOptions,
    preamble: PREAMBLE,
    additionalRules: RULES,
  },
})
