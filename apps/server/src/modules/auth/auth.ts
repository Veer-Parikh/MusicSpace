import { LIMITS } from '@musicspace/contracts'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { anonymous } from 'better-auth/plugins'
import type { Logger } from 'pino'
import type { Config } from '../../core/config.ts'
import type { Database } from '../../core/db.ts'
import type { Mailer } from './mailer.ts'

/** Set by our own middleware from the connection, so nobody can invent an address to dodge the limits. */
export const CLIENT_ADDRESS_HEADER = 'x-musicspace-client-address'

interface Dependencies {
  config: Config
  db: Database
  mailer: Mailer
  logger: Logger
  beforeAccountDeleted(userId: string): Promise<void>
  linkGuest(guestId: string, accountId: string): Promise<void>
}

export function createAuth({ config, db, mailer, logger, beforeAccountDeleted, linkGuest }: Dependencies) {
  return betterAuth({
    appName: 'MusicSpace',
    baseURL: config.SERVER_URL,
    basePath: '/api/auth',
    secret: config.AUTH_SECRET,
    trustedOrigins: [config.webOrigin],
    database: prismaAdapter(db, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: LIMITS.passwordMin,
      maxPasswordLength: LIMITS.passwordMax,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        // Not awaited, so the answer takes equally long whether or not the address has an account.
        mailer.sendPasswordReset(user.email, url).catch((error: unknown) => logger.error({ error }, 'Could not send a reset email'))
      },
    },
    user: { deleteUser: { enabled: true, beforeDelete: (user) => beforeAccountDeleted(user.id) } },
    session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
    rateLimit: {
      enabled: config.NODE_ENV !== 'test',
      storage: 'database',
      window: 60,
      max: 200,
      customRules: {
        '/sign-in/email': { window: 300, max: 10 },
        '/sign-up/email': { window: 3600, max: 10 },
        '/request-password-reset': { window: 3600, max: 5 },
        // A whole party can arrive from one address at once.
        '/sign-in/anonymous': { window: 60, max: 60 },
        '/get-session': false,
      },
    },
    advanced: {
      cookiePrefix: 'musicspace',
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
      ...(config.COOKIE_DOMAIN && { crossSubDomainCookies: { enabled: true, domain: config.COOKIE_DOMAIN } }),
    },
    plugins: [
      anonymous({
        emailDomainName: 'guest.musicspace.invalid',
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await linkGuest(anonymousUser.user.id, newUser.user.id)
        },
      }),
    ],
    logger: { level: 'warn', log: (level, message) => logger[level === 'error' ? 'error' : 'warn']({ from: 'auth' }, message) },
    telemetry: { enabled: false },
  })
}

export type Auth = ReturnType<typeof createAuth>
