// Measures how smoothly the jukebox is drawn, on this computer's own graphics card.
// Start the web app first, then: npm run measure:stage [address]
import { chromium } from '@playwright/test'

const address = process.argv[2] ?? 'http://localhost:3000'
const SECONDS = 8

const browser = await chromium.launch({ headless: false, channel: 'chromium', args: ['--window-size=1920,1080', '--start-fullscreen'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
const rows = []
for (const level of ['full', 'light']) {
  await page.goto(`${address}/demo?level=${level}`)
  await page.locator(`[data-testid=jukebox][data-mode=${level}]`).waitFor({ timeout: 30_000 })
  await page.waitForTimeout(3000)
  // Half the time a record is only turning. The other half, the arm changes records.
  for (const moment of ['playing', 'changing records']) {
    if (moment === 'changing records') await page.getByRole('button', { name: 'Skip' }).click()
    const gaps = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          const gaps = []
          const start = performance.now()
          let last = start
          const frame = (now) => {
            gaps.push(now - last)
            last = now
            if (now - start < ms) requestAnimationFrame(frame)
            else resolve(gaps.slice(1).sort((a, b) => a - b))
          }
          requestAnimationFrame(frame)
        }),
      SECONDS * 1000,
    )
    const at = (share) => gaps[Math.floor(gaps.length * share)]
    const average = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length
    rows.push({
      level,
      moment,
      'frames a second': Math.round(1000 / average),
      'slowest 5% (ms)': Number(at(0.95).toFixed(1)),
      'slowest (ms)': Number(gaps.at(-1).toFixed(1)),
    })
  }
}
const card = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
console.log(`Graphics card: ${card}`)
console.table(rows)
await browser.close()
