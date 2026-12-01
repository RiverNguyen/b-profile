import { expect, test } from '@playwright/test'

test('home opens the flipbook reader on the sample PDF', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  // the toolbar's page field shows "1 / 14" once the book is built
  await expect(page.getByRole('toolbar').first()).toBeVisible()
  await expect(page.getByText(/\/ 14/).first()).toBeVisible({ timeout: 30_000 })
})

test('English home uses the en locale', async ({ page }) => {
  await page.goto('/en')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
