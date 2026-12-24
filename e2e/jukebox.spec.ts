import { expect, test, type Locator } from '@playwright/test'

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

test('names in Hindi and Tamil keep the marks above and below their letters', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  /** Whether letting the words spill out of their box shows anything that was cut off. */
  const isCut = async (label: Locator): Promise<boolean> => {
    const { x, y, width, height } = (await label.boundingBox())!
    const clip = { x, y: Math.max(0, y - 15), width, height: height + 30 }
    const shown = await page.screenshot({ clip })
    await label.evaluate((element) => (element.style.overflow = 'visible'))
    const whole = await page.screenshot({ clip })
    await label.evaluate((element) => (element.style.overflow = ''))
    return !shown.equals(whole)
  }
  for (const [path, width, height] of [['/demo?guests=off', 1440, 900], ['/demo/remote', 390, 844]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(path)
    const strip = page.getByRole('list', { name: 'Up next' }).getByRole('listitem').first()
    const nowPlaying = page.getByRole('region', { name: 'Now playing' }).getByRole('heading')
    for (const label of [page.getByRole('heading', { level: 1 }), nowPlaying, strip.locator('p span[dir=auto]')]) {
      for (const words of ['र्ऐं गूँ', 'நிலா கூ']) {
        await label.evaluate((element, text) => (element.textContent = text), words)
        // The page may still be loading its fonts the first time.
        await expect.poll(() => isCut(label), { message: `${words} at ${width}px` }).toBe(false)
      }
    }
  }
})
