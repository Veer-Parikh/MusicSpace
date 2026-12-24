import { createTransport } from 'nodemailer'
import type { Logger } from 'pino'
import type { Config } from '../../core/config.ts'

export interface Mailer {
  sendPasswordReset(to: string, url: string): Promise<void>
}

export function createMailer(config: Config, logger: Logger): Mailer {
  if (!config.SMTP_URL) {
    return {
      async sendPasswordReset(_to, url) {
        if (config.NODE_ENV === 'production') logger.error('Password reset asked for, but SMTP_URL is not set')
        else logger.info(`Password reset link: ${url}`)
      },
    }
  }
  const transport = createTransport(config.SMTP_URL)
  return {
    async sendPasswordReset(to, url) {
      await transport.sendMail({
        from: config.MAIL_FROM,
        to,
        subject: 'Reset your MusicSpace password',
        text: `Someone asked to reset the password for your MusicSpace account.\n\nChoose a new one here. The link works for an hour:\n${url}\n\nIf it wasn't you, ignore this email. Nothing has changed.`,
      })
    },
  }
}
