import { useEffect, useMemo, type DependencyList } from 'react'

/** Builds a geometry or material once per set of inputs, and frees it from the graphics card afterwards. */
export function useDisposable<T extends { dispose(): void }>(create: () => T, inputs: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const resource = useMemo(create, inputs)
  useEffect(() => () => resource.dispose(), [resource])
  return resource
}
