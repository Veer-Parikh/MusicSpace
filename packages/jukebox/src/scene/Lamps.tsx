import type { Member } from '@musicspace/contracts'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D, type InstancedMesh, type MeshStandardMaterial } from 'three'
import { LAMP_PITCH_PX, LAMP_SIZE_PX, lampCapacity, PX_PER_UNIT, type WorldRect } from '../logic/index.ts'
import { createLitMaterial } from './materials.ts'
import { useDisposable } from './use-disposable.ts'

interface LampsProps {
  panel: WorldRect
  members: readonly Member[]
  lastVote: { memberId: string; count: number } | null
  reducedMotion: boolean
}

const PITCH = LAMP_PITCH_PX / PX_PER_UNIT
const RADIUS = LAMP_SIZE_PX / PX_PER_UNIT / 2
const UNLIT = new Color('#16302f')
const FLASH = new Color('#fff6dc')
const FLASH_SECONDS = 0.7

/** One bulb for each person in the space. It lights when they arrive and flashes when they vote. */
export function Lamps({ panel, members, lastVote, reducedMotion, chrome }: LampsProps & { chrome: MeshStandardMaterial }) {
  const bulbs = useRef<InstancedMesh>(null)
  const sockets = useRef<InstancedMesh>(null)
  const material = useDisposable(() => createLitMaterial(0.8), [])
  const capacity = Math.max(1, lampCapacity(Math.round(panel.width * PX_PER_UNIT)))
  const present = useMemo(() => members.filter((m) => m.isConnected).slice(0, capacity), [members, capacity])
  const shades = useMemo(() => Array.from({ length: capacity }, () => UNLIT.clone()), [capacity])
  const flash = useRef({ count: 0, left: 0 })
  const colour = useMemo(() => new Color(), [])

  useLayoutEffect(() => {
    const object = new Object3D()
    for (let i = 0; i < capacity; i++) {
      object.position.set(panel.cx - panel.width / 2 + (i + 0.5) * PITCH, panel.cy, -0.1)
      object.scale.set(RADIUS * 0.84, RADIUS * 0.84, RADIUS * 0.6)
      object.updateMatrix()
      bulbs.current?.setMatrixAt(i, object.matrix)
      object.scale.setScalar(RADIUS * 0.92)
      object.updateMatrix()
      sockets.current?.setMatrixAt(i, object.matrix)
    }
    if (bulbs.current) bulbs.current.instanceMatrix.needsUpdate = true
    if (sockets.current) sockets.current.instanceMatrix.needsUpdate = true
  }, [panel, capacity])

  useFrame(({ invalidate }, dt) => {
    const mesh = bulbs.current
    if (!mesh) return
    if (lastVote && lastVote.count !== flash.current.count) flash.current = { count: lastVote.count, left: FLASH_SECONDS }
    flash.current.left = Math.max(0, flash.current.left - dt)
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 7)
    let changing = flash.current.left > 0
    for (const [i, shade] of shades.entries()) {
      const member = present[i]
      colour.set(member?.colour ?? UNLIT)
      if (Math.abs(shade.r - colour.r) + Math.abs(shade.g - colour.g) + Math.abs(shade.b - colour.b) > 0.01) changing = true
      shade.lerp(colour, ease)
      colour.copy(shade)
      if (member && member.id === lastVote?.memberId) colour.lerp(FLASH, flash.current.left / FLASH_SECONDS)
      mesh.setColorAt(i, colour)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    if (changing) invalidate()
  })

  return (
    <group name="lamps">
      <instancedMesh key={`bulbs-${capacity}`} ref={bulbs} name="bulbs" args={[undefined, material, capacity]} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
      </instancedMesh>
      <instancedMesh key={`sockets-${capacity}`} ref={sockets} args={[undefined, chrome, capacity]} frustumCulled={false}>
        <torusGeometry args={[1, 0.13, 10, 40]} />
      </instancedMesh>
    </group>
  )
}
