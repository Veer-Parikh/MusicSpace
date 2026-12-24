let supported: boolean | undefined

/** Whether this browser can draw the 3D jukebox. Asked once, because each test uses up a context. */
export function canUseWebGL(): boolean {
  supported ??= (() => {
    try {
      const context = document.createElement('canvas').getContext('webgl2')
      context?.getExtension('WEBGL_lose_context')?.loseContext()
      return context !== null
    } catch {
      return false
    }
  })()
  return supported
}
