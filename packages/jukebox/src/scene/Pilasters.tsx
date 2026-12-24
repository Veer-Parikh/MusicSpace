import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D, type InstancedMesh, type MeshStandardMaterial } from 'three'
import { PX_PER_UNIT, type Size } from '../logic/index.ts'
import { createLitMaterial } from './materials.ts'
import type { SongLight } from './song-light.ts'
import { useDisposable } from './use-disposable.ts'

interface PilastersProps {
  stage: Size
  light: SongLight
  chrome: MeshStandardMaterial
}

const PIECES = 7
const RADIUS = 0.13
/** Distance from the stage's edge to the middle of each column. Matches the page's padding. */
export const PILASTER_INSET_PX = 27

/** The lit plastic columns at the cabinet's edges. They take on the two colours of the song. */
export function Pilasters({ stage, light, chrome }: PilastersProps) {
  const tubes = useRef<InstancedMesh>(null)
  const bands = useRef<InstancedMesh>(null)
  const material = useDisposable(() => createLitMaterial(0.62), [])
  const colour = useMemo(() => new Color(), [])
  const height = (stage.height - 56) / PX_PER_UNIT
  const piece = height / PIECES
  const side = (stage.width / 2 - PILASTER_INSET_PX) / PX_PER_UNIT

  useLayoutEffect(() => {
    const object = new Object3D()
    let band = 0
    for (const [column, x] of [-side, side].entries()) {
      for (let i = 0; i < PIECES; i++) {
        object.position.set(x, height / 2 - (i + 0.5) * piece, 0.02)
        object.scale.set(1, piece, 1)
        object.rotation.set(0, 0, 0)
        object.updateMatrix()
        tubes.current?.setMatrixAt(column * PIECES + i, object.matrix)
      }
      for (let i = 0; i <= PIECES; i++) {
        object.position.set(x, height / 2 - i * piece, 0.02)
        object.scale.set(1, i === 0 || i === PIECES ? 2.6 : 1, 1)
        object.updateMatrix()
        bands.current?.setMatrixAt(band++, object.matrix)
      }
    }
    if (tubes.current) tubes.current.instanceMatrix.needsUpdate = true
    if (bands.current) bands.current.instanceMatrix.needsUpdate = true
  }, [height, piece, side])

  useFrame(() => {
    const mesh = tubes.current
    if (!mesh) return
    for (let i = 0; i < PIECES * 2; i++) {
      mesh.setColorAt(i, colour.copy(light.first).lerp(light.second, (i % PIECES) / (PIECES - 1)))
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return (
    <group name="pilasters">
      <instancedMesh ref={tubes} args={[undefined, material, PIECES * 2]} frustumCulled={false}>
        <cylinderGeometry args={[RADIUS, RADIUS, 1, 32, 1, true]} />
      </instancedMesh>
      <instancedMesh ref={bands} args={[undefined, chrome, (PIECES + 1) * 2]} frustumCulled={false}>
        <cylinderGeometry args={[RADIUS * 1.22, RADIUS * 1.22, 0.07, 32]} />
      </instancedMesh>
    </group>
  )
}
