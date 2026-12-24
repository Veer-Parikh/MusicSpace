import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--disable-3d-apis'] }, viewport: { width: 1280, height: 800 } })

test('without WebGL there is a finished drawing and no errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/demo')
  await expect(page.getByTestId('flat-jukebox')).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByTestId('jukebox')).toHaveAttribute('data-mode', 'flat')
  expect(errors).toEqual([])
})
