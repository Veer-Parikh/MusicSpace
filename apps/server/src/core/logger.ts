import { pino, stdSerializers, type DestinationStream, type Logger } from 'pino'

/** Failures are logged as `{ error }`, with their message and where they came from. Logins never are. */
export const createLogger = (level: string, destination?: DestinationStream): Logger =>
  pino(
    { level, redact: ['req.headers.cookie', 'res.headers["set-cookie"]'], serializers: { error: stdSerializers.err } },
    destination,
  )
