import { expect, test, type Page } from '@playwright/test'
import { addSong, joinSpace, startSpace } from './people.ts'

/** YouTube's rules: nothing may be drawn over its player, and it must be at least 200 by 200. */
async function expectVideoIsClear(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.getByRole('button', { name: 'Menu' }).click()
  const { covered, backdrop, video } = await page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]')!
    const video = document.querySelector('[data-testid=player]')!.getBoundingClientRect()
    const sheet = dialog.getBoundingClientRect()
    const covered = {
      width: Math.min(video.right, sheet.right) - Math.max(video.left, sheet.left),
      height: Math.min(video.bottom, sheet.bottom) - Math.max(video.top, sheet.top),
    }
    return { covered, backdrop: getComputedStyle(dialog, '::backdrop').backgroundColor, video: video.toJSON() as DOMRect }
  })
  const label = `${size.width}x${size.height}`
  expect(Math.min(covered.width, covered.height), `${label}: menu over the video`).toBeLessThanOrEqual(0)
  expect(backdrop, `${label}: shade over the video`).toBe('rgba(0, 0, 0, 0)')
  expect(Math.min(video.width, video.height), `${label}: video size`).toBeGreaterThanOrEqual(200)
  await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport()
  await page.keyboard.press('Escape')
}

test('the menu never covers the video', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  await stage.getByRole('button', { name: 'Play music here' }).click()
  const phone = await joinSpace(browser, code, 'Asha')
  await addSong(phone, 'Needle Drop')
  await expect(stage.getByTestId('fake-player')).toBeVisible()
  for (const [width, height] of [[1920, 1080], [1440, 900], [1100, 760], [1024, 768], [800, 1100], [600, 900]] as const) {
    await expectVideoIsClear(stage, { width, height })
  }
  await expect(stage.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await phone.getByRole('button', { name: /Listen on this device/ }).click()
  await phone.getByRole('button', { name: 'Listen here' }).click()
  await expect(phone.getByTestId('fake-player')).toBeVisible()
  for (const [width, height] of [[390, 844], [360, 640], [320, 568], [844, 390]] as const) {
    await expectVideoIsClear(phone, { width, height })
  }
})
