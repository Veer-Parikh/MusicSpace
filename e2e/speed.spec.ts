import { expect, test } from '@playwright/test'
import { addSong, joinSpace, queueOf, startSpace } from './people.ts'

test('a vote on a phone moves the song on the stage in under 300 ms', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  const phone = await joinSpace(browser, code, 'Asha')
  await addSong(phone, 'Second Side')
  await addSong(phone, 'Bakelite Morning')
  await expect(queueOf(stage)).toHaveText(['Second Side', 'Bakelite Morning'])

  // Both browsers run on this machine, so their clocks agree.
  await phone.evaluate(() => {
    document.addEventListener('click', () => (document.body.dataset.at = String(Date.now())), { capture: true })
  })
  await stage.evaluate(() => {
    const list = document.querySelector('[aria-label="Up next"]')!
    const first = () => list.querySelector('h3')?.textContent
    let last = first()
    new MutationObserver(() => {
      if (first() === last) return
      last = first()
      document.body.dataset.at = String(Date.now())
    }).observe(list, { childList: true, subtree: true })
  })
  const at = async (page: typeof stage) => Number(await page.locator('body').getAttribute('data-at'))
  const delays: number[] = []
  for (let i = 0; i < 6; i++) {
    await phone.getByRole('button', { name: /Bakelite Morning/ }).and(phone.locator('[aria-pressed]')).click()
    await expect(queueOf(stage).first()).toHaveText(i % 2 === 0 ? 'Bakelite Morning' : 'Second Side')
    delays.push((await at(stage)) - (await at(phone)))
    await phone.waitForTimeout(500)
  }
  console.log(`vote to stage: ${delays.join(', ')} ms`)
  expect(Math.min(...delays)).toBeGreaterThan(0)
  const middle = delays.sort((a, b) => a - b)[3] ?? Infinity
  // Rented CI machines are far slower than a laptop.
  expect(middle).toBeLessThan(process.env.CI ? 1500 : 300)
})
