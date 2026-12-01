import { expect, test } from "@playwright/test"

test("model picker lists the NIM catalogue", async ({ page }) => {
  await page.goto("/chat", { waitUntil: "domcontentloaded" })

  await page.getByRole("button", { name: /Nemotron 3.5 Bolt/ }).click()

  await expect(
    page.getByRole("menuitem", { name: /MiniMax M3.1 Flash/ })
  ).toBeVisible()
  await expect(
    page.getByRole("menuitem", { name: /Laguna XS 2.1/ })
  ).toBeVisible()
})
