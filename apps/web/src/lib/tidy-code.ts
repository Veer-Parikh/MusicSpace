/** Codes can be typed in any case, with spaces or dashes. */
export const tidyCode = (text: string): string => text.replace(/%20|[\s-]/g, '').toUpperCase()
