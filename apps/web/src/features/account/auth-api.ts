import { request } from '@/lib/request.ts'

export interface SignedIn {
  name: string
  email: string
  isGuest: boolean
}

const post = (path: string, body: unknown = {}) => request<unknown>('POST', `/api/auth${path}`, body)

/** The login library's own routes, by what they do for the person. */
export const authApi = {
  async whoAmI(): Promise<SignedIn | null> {
    const session = await request<{ user: { name: string; email: string; isAnonymous?: boolean } } | null>('GET', '/api/auth/get-session')
    return session && { name: session.user.name, email: session.user.email, isGuest: Boolean(session.user.isAnonymous) }
  },
  /** Gives this browser an identity of its own, without an account. */
  enterAsGuest: () => post('/sign-in/anonymous'),
  register: (name: string, email: string, password: string) => post('/sign-up/email', { name, email, password }),
  signIn: (email: string, password: string) => post('/sign-in/email', { email, password }),
  signOut: () => post('/sign-out'),
  sendReset: (email: string) => post('/request-password-reset', { email, redirectTo: `${window.location.origin}/reset-password` }),
  resetPassword: (token: string, newPassword: string) => post('/reset-password', { token, newPassword }),
  deleteAccount: (password: string) => post('/delete-user', { password }),
}

/** Where to go after signing in. Only pages of this site, so a link can't send anyone elsewhere. */
export function safeNext(next: string | null): string {
  const home = '/spaces'
  if (!next?.startsWith('/')) return home
  try {
    // Read it the way a browser will, which ignores tabs and treats \\ as /.
    const here = 'https://here.invalid'
    const { origin, pathname, search, hash } = new URL(next, here)
    return origin === here && !pathname.startsWith('//') ? pathname + search + hash : home
  } catch {
    return home
  }
}
