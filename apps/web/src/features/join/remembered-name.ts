const KEY = 'musicspace.name'

/** The name used last time on this device, so nobody types it twice. */
export function rememberedName(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function rememberName(name: string): void {
  try {
    localStorage.setItem(KEY, name.trim())
  } catch {
    // Storage is off. They can type it again next time.
  }
}
