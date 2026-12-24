import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

let count = 0
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const LAPTOP = { viewport: { width: 1440, height: 900 } }

/** Registers a host through the real form, and starts a space. */
export async function startSpace(browser: Browser, name = 'Friday at ours'): Promise<{ page: Page; context: BrowserContext; code: string }> {
  const context = await browser.newContext(LAPTOP)
  // Machines without a graphics card draw the 3D scene very slowly, so tests about music use the drawing.
  await context.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
  const page = await context.newPage()
  await page.goto('/register?next=/spaces')
  await page.getByLabel('Your name').fill('Mira')
  await page.getByLabel('Email').fill(`host-${process.pid}-${Date.now()}-${++count}@example.test`)
  await page.getByLabel('Password').fill('correct-horse')
  await page.getByRole('button', { name: 'Agree and create account' }).click()
  await page.getByLabel('Name a new space').fill(name)
  await page.getByRole('button', { name: 'Start a space' }).click()
  await page.waitForURL(/\/s\/\w{6}/)
  const code = new URL(page.url()).pathname.slice(3)
  await expect(page.getByTestId('stage')).toBeVisible()
  return { page, context, code }
}

/** Joins on a phone, the way the QR code leads. */
export async function joinSpace(browser: Browser, code: string, name: string): Promise<Page> {
  const context = await browser.newContext(PHONE)
  const page = await context.newPage()
  await page.goto(`/j/${code}`)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('button', { name: 'Agree and join' }).click()
  await expect(page.getByTestId('remote')).toBeVisible()
  return page
}

export async function addSong(phone: Page, title: string): Promise<void> {
  await phone.getByRole('searchbox').fill(title)
  await phone.getByRole('button', { name: 'Search' }).click()
  await phone.getByRole('button', { name: `Add ${title}` }).click()
  await expect(phone.getByText('Added to the queue.')).toBeVisible()
}

export const queueOf = (page: Page) => page.getByRole('list', { name: 'Up next' }).getByRole('heading', { level: 3 })
