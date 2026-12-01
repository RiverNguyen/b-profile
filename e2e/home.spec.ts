import { expect, test } from '@playwright/test'

test('Vietnamese home renders docs overview', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('English about page uses locale lang and pathname', async ({ page }) => {
  await page.goto('/en/about')
  await expect(page).toHaveURL(/\/en\/about/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
