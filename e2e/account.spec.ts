import { expect, test } from '@playwright/test'
import { startSpace } from './people.ts'

test('signing in, out, and deleting an account', async ({ browser }) => {
  const { page, code } = await startSpace(browser, 'Kitchen disco')
  await page.goto('/spaces')
  const email = (await page.getByText(/^Signed in as/).textContent())?.split(', ').at(-1) ?? ''
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.waitForURL('/')
  await page.goto('/spaces')
  await page.waitForURL(/\/login\?next=/)

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert').filter({ hasText: /password/i })).toBeVisible()
  await page.getByLabel('Password').fill('correct-horse')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('link', { name: 'Open Kitchen disco' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.getByLabel('Your password').fill('correct-horse')
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.waitForURL('/')
  await page.goto(`/j/${code}`)
  await expect(page.getByRole('heading', { name: 'No space has that code' })).toBeVisible()
})

test('a code typed on the front page leads to the join page, in any case', async ({ browser, page }) => {
  const { code } = await startSpace(browser)
  await page.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
  await page.goto('/')
  await page.getByLabel('Have a code?').fill(` ${code.toLowerCase().slice(0, 3)} ${code.slice(3)} `)
  await page.getByRole('button', { name: 'Join' }).click()
  await expect(page.getByRole('heading', { name: 'Join Friday at ours' })).toBeVisible()
})

test('opening a space without joining asks for a name first', async ({ browser, page }) => {
  const { code } = await startSpace(browser)
  await page.goto(`/s/${code}`)
  await page.waitForURL(`/j/${code}`)
  await page.getByLabel('Your name').fill('Late')
  await page.getByRole('button', { name: 'Agree and join' }).click()
  await expect(page.getByTestId('remote')).toBeVisible()
})

test('pressing the button again while the next page loads does not start a second space', async ({ browser }) => {
  const { page } = await startSpace(browser, 'First')
  await page.goto('/spaces')
  await page.getByLabel('Name a new space').fill('Second')
  let created = 0
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/spaces')) created += 1
  })
  // Hold the next page back, as a slow connection would.
  await page.route(/\/s\/\w{6}/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  const answered = page.waitForResponse((response) => response.url().endsWith('/api/spaces') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Start a space' }).click()
  await answered
  await page.waitForTimeout(300)
  const button = page.getByRole('button', { name: /Start a space|Starting it/ })
  if (await button.isVisible()) await expect(button).toBeDisabled()
  await page.waitForURL(/\/s\/\w{6}/)
  expect(created).toBe(1)
})
