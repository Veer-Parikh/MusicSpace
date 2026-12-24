/** Read when the web app is built, so changing one of these needs a new build. */
export const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:4000'
export const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000'
export const USES_FAKE_PLAYER = process.env.NEXT_PUBLIC_PLAYER === 'fake'

/** Who runs this copy of MusicSpace. Shown on the legal pages. */
export const OPERATOR = {
  name: process.env.NEXT_PUBLIC_OPERATOR_NAME,
  contact: process.env.NEXT_PUBLIC_OPERATOR_CONTACT,
  country: process.env.NEXT_PUBLIC_OPERATOR_COUNTRY,
}
