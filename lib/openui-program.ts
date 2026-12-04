// The answers of the model are OpenUI programs: a reply that is not a
// program (an old conversation, a model that ignored the prompt) stays
// plain text.
export function isProgram(text: string) {
  return /^\s*root\s*=/m.test(text)
}
