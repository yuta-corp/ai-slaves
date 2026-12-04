import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core"
import { openuiPromptOptions } from "@openuidev/react-ui/genui-lib/prompt-options"

import library from "@/lib/openui.spec.json"

const PREAMBLE =
  "You are the assistant of AI Slaves, Yuta Corporation's internal AI platform. Answer clearly and concisely."

// The prompt describes the component library to the model: the browser renders
// the program it writes with that same library. It is the same on every
// request, so it is built once.
export const OPENUI_SYSTEM_PROMPT = generateSystemPrompt({
  library: library as LibrarySpec,
  promptOptions: { ...openuiPromptOptions, preamble: PREAMBLE },
})
