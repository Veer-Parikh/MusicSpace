import { chromium, expect, test } from '@playwright/test'

test('visitors can use the front page jukebox by keyboard', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const vote = page.getByRole('button', { name: /^Vote for Paper Lanterns/ })
  await vote.focus()
  await page.keyboard.press('Enter')
  await expect(vote).toHaveAttribute('aria-pressed', 'true')

  const nowPlaying = page.getByRole('region', { name: 'Now playing' }).getByRole('heading')
  const first = await nowPlaying.textContent()
  await page.getByRole('button', { name: 'Skip' }).press('Space')
  await expect(nowPlaying).not.toHaveText(first ?? '')
})

test('the demo search adds a song', async ({ page }) => {
  await page.goto('/demo/remote')
  await page.getByRole('searchbox').fill('coastal')
  await page.getByRole('button', { name: /^Add / }).first().click()
  await expect(page.getByRole('status').filter({ hasText: /queue/ })).toBeVisible()
})

test('draws in 3D, and falls back to the drawing when the graphics card gives up', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/demo?level=light&guests=off')
  const jukebox = page.getByTestId('jukebox')
  await expect(jukebox).toHaveAttribute('data-mode', 'light', { timeout: 30_000 })
  await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('webgl2')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  })
  await expect(jukebox).toHaveAttribute('data-mode', 'flat')
  await expect(page.getByTestId('flat-jukebox')).toBeVisible()
})

test('without WebGL there is a finished drawing and no errors', async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-3d-apis'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://localhost:3100/demo')
  await expect(page.getByTestId('flat-jukebox')).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByTestId('jukebox')).toHaveAttribute('data-mode', 'flat')
  expect(errors).toEqual([])
  await browser.close()
})
