import { describe, expect, it } from "vitest"

import { readChatStream } from "@/lib/chat-client"

function streamResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }
      controller.close()
    },
  })
  return new Response(body)
}

describe("readChatStream", () => {
  it("hands every event of the newline-delimited stream to the caller", async () => {
    // The first delta is split across two reads: the buffer must hold it.
    const response = streamResponse([
      '{"type":"delta","text":"Bo',
      'n"}\n{"type":"done","payload":{"reply":"Bonjour"}}\n',
    ])
    const events: unknown[] = []

    await readChatStream(response, (event) => events.push(event))

    expect(events).toEqual([
      { type: "delta", text: "Bon" },
      { type: "done", payload: { reply: "Bonjour" } },
    ])
  })

  it("reads a final line that has no trailing newline", async () => {
    const response = streamResponse(['{"type":"error","message":"x"}'])
    const events: unknown[] = []

    await readChatStream(response, (event) => events.push(event))

    expect(events).toEqual([{ type: "error", message: "x" }])
  })

  it("throws when the response has no body", async () => {
    await expect(readChatStream(new Response(null), () => {})).rejects.toThrow(
      "the response has no body"
    )
  })
})
