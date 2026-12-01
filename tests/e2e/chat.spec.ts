import { expect, test } from "@playwright/test"

test("chat page renders the composer", async ({ page }) => {
  await page.goto("/chat")
  await expect(page.getByPlaceholder("Ask anything")).toBeVisible()
})
