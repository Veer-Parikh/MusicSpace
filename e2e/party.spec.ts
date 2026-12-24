import { expect, test, type Page } from '@playwright/test'
import { addSong, joinSpace, queueOf, startSpace } from './people.ts'

test('a host and two guests, from joining to the third song', async ({ browser }) => {
  test.setTimeout(90_000)
  const { page: stage, code } = await startSpace(browser)
  await expect(stage.getByText('Scan to add the first song')).toBeVisible()
  await stage.getByRole('button', { name: 'Play music here' }).click()

  const [asha, rohan] = await Promise.all([joinSpace(browser, code, 'Asha'), joinSpace(browser, code, 'Rohan')])
  await expect(stage.getByText('AS', { exact: true })).toBeVisible()

  await addSong(asha, 'Night Bus Home')
  const player = stage.getByTestId('fake-player')
  await expect(player).toHaveAttribute('data-video', 'fakesong001')
  await expect(player).toHaveAttribute('data-state', 'playing')
  await expect(stage.getByText('Picked by Asha')).toBeVisible()

  await addSong(asha, 'Second Side')
  await addSong(rohan, 'Bakelite Morning')
  await expect(queueOf(stage)).toHaveText(['Second Side', 'Bakelite Morning'])

  // A vote changes the order everywhere, quickly, and leaves the song alone.
  // Both browsers run on this machine, so their clocks agree.
  await rohan.evaluate(() => document.addEventListener('click', () => (document.body.dataset.tappedAt = String(Date.now())), { capture: true, once: true }))
  await stage.evaluate(() => {
    const list = document.querySelector('[aria-label="Up next"]')!
    new MutationObserver((_changes, observer) => {
      if (!list.querySelector('h3')?.textContent?.startsWith('Bakelite')) return
      document.body.dataset.movedAt = String(Date.now())
      observer.disconnect()
    }).observe(list, { childList: true, subtree: true })
  })
  await rohan.getByRole('button', { name: /^Vote for Bakelite Morning/ }).click()
  await expect(queueOf(stage)).toHaveText(['Bakelite Morning', 'Second Side'])
  const at = async (page: Page, name: string) => Number(await page.locator('body').getAttribute(name))
  const delay = (await at(stage, 'data-moved-at')) - (await at(rohan, 'data-tapped-at'))
  console.log(`vote to stage: ${delay} ms`)
  expect(delay).toBeGreaterThan(0)
  expect(delay).toBeLessThan(process.env.CI ? 1500 : 300)
  await expect(queueOf(asha)).toHaveText(['Bakelite Morning', 'Second Side'])
  await expect(player).toHaveAttribute('data-video', 'fakesong001')

  await expect(player).toHaveAttribute('data-video', 'fakesong003', { timeout: 20_000 })
  await expect(player).toHaveAttribute('data-video', 'fakesong002', { timeout: 20_000 })
  await expect(rohan.getByRole('region', { name: 'Now playing' })).toContainText('Second Side')

  await rohan.getByRole('tab', { name: 'Played' }).click()
  await expect(rohan.getByRole('list', { name: 'Played' }).getByRole('heading')).toHaveText(['Bakelite Morning', 'Night Bus Home'])
})

test('the host pauses, skips and picks songs, and guests are not offered to', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  const guest = await joinSpace(browser, code, 'Asha')
  await addSong(guest, 'Needle Drop')
  await addSong(guest, 'Static Bloom')
  await addSong(guest, 'Corner Booth')
  await stage.getByRole('button', { name: 'Play music here' }).click()
  const player = stage.getByTestId('fake-player')
  await expect(player).toHaveAttribute('data-state', 'playing')

  await stage.getByRole('button', { name: 'Pause' }).click()
  await expect(player).toHaveAttribute('data-state', 'paused')
  await expect(guest.getByText('Paused')).toBeVisible()
  await stage.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(player).toHaveAttribute('data-state', 'playing')

  await stage.getByRole('button', { name: 'Play now: Corner Booth' }).click()
  await expect(player).toHaveAttribute('data-video', 'fakesong009')
  await stage.getByRole('button', { name: 'Skip' }).click()
  await expect(player).toHaveAttribute('data-video', 'fakesong008')

  for (const name of ['Skip', 'Pause', /^Play now/]) await expect(guest.getByRole('button', { name })).toHaveCount(0)
})

test('a friend elsewhere hears the same song at the same point', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  await stage.getByRole('button', { name: 'Play music here' }).click()
  const friend = await joinSpace(browser, code, 'Far away')
  await addSong(friend, 'Needle Drop')
  await expect(stage.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await stage.waitForTimeout(3000)

  await friend.getByRole('button', { name: /Listen on this device/ }).click()
  await expect(friend.getByText('you would hear everything twice')).toBeVisible()
  await friend.getByRole('button', { name: 'Listen here' }).click()
  await expect(friend.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await friend.waitForTimeout(2500)
  const seconds = async (page: typeof stage) => Number((await page.getByTestId('fake-player').textContent())?.split(' · ').at(-1))
  const [there, here] = await Promise.all([seconds(stage), seconds(friend)])
  expect(Math.abs(there - here)).toBeLessThanOrEqual(1)
})

test('a stage that is reloaded offers to play again and picks up the song', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  await stage.getByRole('button', { name: 'Play music here' }).click()
  const guest = await joinSpace(browser, code, 'Asha')
  await addSong(guest, 'Needle Drop')
  await expect(stage.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await stage.waitForTimeout(3500)
  await stage.reload()
  await stage.getByRole('button', { name: 'Play music here' }).click()
  await expect(stage.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing', { timeout: 5000 })
  const position = Number((await stage.getByTestId('fake-player').textContent())?.split(' · ').at(-1))
  expect(position).toBeGreaterThanOrEqual(3)
})

test('a removed guest is told, and a deleted space closes for everyone', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  const [asha, rohan] = await Promise.all([joinSpace(browser, code, 'Asha'), joinSpace(browser, code, 'Rohan')])
  await stage.getByRole('button', { name: 'Menu' }).click()
  await stage.getByRole('button', { name: 'Remove Asha' }).click()
  await stage.getByRole('button', { name: 'Remove Asha', exact: true }).click()
  await expect(asha.getByRole('heading', { name: 'The host has removed you' })).toBeVisible()

  await stage.goto('/spaces')
  await stage.getByRole('button', { name: /^Delete Friday/ }).click()
  await stage.getByRole('button', { name: 'Delete this space' }).click()
  await expect(rohan.getByRole('heading', { name: 'This space has been deleted' })).toBeVisible()
})

test('a phone that loses its connection catches up by itself', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  const asha = await joinSpace(browser, code, 'Asha')
  const rohan = await joinSpace(browser, code, 'Rohan')
  await asha.context().setOffline(true)
  await expect(asha.getByText('Reconnecting')).toBeVisible({ timeout: 40_000 })
  await addSong(rohan, 'Needle Drop')
  await expect(queueOf(stage)).toHaveText(['Needle Drop'])
  await asha.context().setOffline(false)
  await expect(queueOf(asha)).toHaveText(['Needle Drop'], { timeout: 15_000 })
  await expect(asha.getByText('Reconnecting')).toBeHidden()
})
