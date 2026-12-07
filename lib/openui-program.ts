// The answers of the model are OpenUI programs: a reply that is not a
// program (an old conversation, a model that ignored the prompt) stays
// plain text.
export function isProgram(text: string) {
  return /^\s*root\s*=/m.test(text)
}

// While the answer arrives, the text may still become a program: only the
// keyword `root` decides. Until it is complete, neither the card nor a
// paragraph can be shown, or the answer would flicker between the two.
export function isProgramPending(text: string) {
  const head = text.trimStart().replace(/\s+/g, "").slice(0, 5)
  return "root=".startsWith(head)
}

// A program the library cannot draw still carries the strings of its answer:
// the raw code never reaches the screen. The identifiers, the enums and the
// urls are dropped, the prose stays.
export function readableText(program: string) {
  const seen = new Set<string>()
  const lines: string[] = []
  const strings = /"((?:[^"\\]|\\.)*)"/g
  let match: RegExpExecArray | null
  while ((match = strings.exec(program))) {
    const value = match[1]
      .replace(/\\n/g, "\n")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\")
      .trim()
    if (value.length < 3 || seen.has(value)) {
      continue
    }
    // A url, an identifier or an enum never reads as a sentence.
    if (/^https?:\/\//i.test(value)) {
      continue
    }
    if (/^[a-z][a-z0-9_-]*$/.test(value)) {
      continue
    }
    if (!/[a-zA-ZÀ-ÿ]/.test(value)) {
      continue
    }
    seen.add(value)
    lines.push(value)
  }
  return lines.join("\n\n")
}
