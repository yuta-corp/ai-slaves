import { describe, expect, it } from "vitest"

import { questionFromAction } from "@/lib/openui-action"

describe("questionFromAction", () => {
  it("keeps the message of the action", () => {
    expect(
      questionFromAction({
        type: "continue_conversation",
        params: {},
        humanFriendlyMessage: "Plan my trip",
      })
    ).toBe("Plan my trip")
  })

  it("gives the values of a filled form to the model", () => {
    const question = questionFromAction({
      type: "continue_conversation",
      params: {},
      humanFriendlyMessage: "Plan my trip",
      formState: {
        trip: {
          destination: { value: "Antananarivo" },
          days: { value: 7 },
        },
      },
    })

    expect(question).toContain("Plan my trip")
    expect(question).toContain('"destination":"Antananarivo"')
    expect(question).toContain('"days":7')
  })

  it("leaves the question alone when there is no form", () => {
    expect(
      questionFromAction({
        type: "continue_conversation",
        params: {},
        humanFriendlyMessage: "More details",
        formState: {},
      })
    ).toBe("More details")
  })
})
