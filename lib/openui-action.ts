import type { ActionEvent } from "@openuidev/react-lang"

// The values of a form the model asked for: they travel with the question,
// otherwise the model only receives the label of the button.
function formValues(state: Record<string, unknown> | undefined) {
  if (!state) {
    return ""
  }

  const forms: Record<string, unknown> = {}
  for (const [name, fields] of Object.entries(state)) {
    if (!fields || typeof fields !== "object") {
      forms[name] = fields
      continue
    }
    const values: Record<string, unknown> = {}
    for (const [field, entry] of Object.entries(
      fields as Record<string, unknown>
    )) {
      values[field] =
        entry && typeof entry === "object" && "value" in entry
          ? (entry as { value: unknown }).value
          : entry
    }
    forms[name] = values
  }

  return Object.keys(forms).length > 0
    ? `\n\nForm values: ${JSON.stringify(forms)}`
    : ""
}

// The question the chat asks after a click in a generated answer.
export function questionFromAction(event: ActionEvent) {
  return `${event.humanFriendlyMessage}${formValues(event.formState)}`
}
