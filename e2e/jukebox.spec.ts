import { expect, test } from '@playwright/test'

test('join controls and code errors fit the cabinet on phones and smaller laptops', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
  await page.goto('/')
  const screen = page.getByTestId('screen')
  const code = page.getByLabel('Have a code?')
  const join = page.getByRole('button', { name: 'Join', exact: true })
  for (const [width, height] of [[320, 640], [1024, 768], [1280, 720], [1366, 768], [1440, 900]] as const) {
    await page.setViewportSize({ width, height })
    await code.fill('A')
    await join.click()
    await expect(screen.getByRole('alert')).toContainText('Codes have')
    const [field, key] = await Promise.all([code.boundingBox(), join.boundingBox()])
    expect(Math.abs(field!.y - key!.y), `join row at ${width}px`).toBeLessThan(5)
    const clipped = await screen.evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(clipped, `clipped content at ${width}px`).toBeLessThanOrEqual(1)
    await code.fill('')
  }
})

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

test('going to the drawing and back brings the 3D scene back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/demo?level=light&guests=off')
  const jukebox = page.getByTestId('jukebox')
  await expect(jukebox).toHaveAttribute('data-mode', 'light', { timeout: 30_000 })
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(jukebox).toHaveAttribute('data-mode', 'flat')
  // The scene gives its graphics memory back half a second after it leaves.
  await page.waitForTimeout(1200)
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(jukebox).toHaveAttribute('data-mode', 'light', { timeout: 30_000 })
  await expect(jukebox.locator('canvas')).toBeVisible()
})
