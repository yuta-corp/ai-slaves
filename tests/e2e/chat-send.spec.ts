import { expect, test } from "@playwright/test"

test("chat sends a message and shows the NIM answer", async ({ page }) => {
  await page.goto("/chat", { waitUntil: "domcontentloaded" })

  const composer = page.getByPlaceholder("Ask anything")
  await composer.fill("Reply with the single word: ready")
  await composer.press("Enter")

  const answer = page.locator('[data-slot="message-scroller-item"] p').last()
  await expect(answer).toBeVisible({ timeout: 60_000 })
  await expect(answer).toContainText("ready")
  await expect(page.getByText("The response was interrupted")).toHaveCount(0)
})
