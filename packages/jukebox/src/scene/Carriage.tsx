import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, MeshStandardMaterial } from 'three'
import type { Mechanism, WindowLayout, WorldRect } from '../logic/index.ts'

interface CarriageProps {
  mechanism: Mechanism
  layout: WindowLayout
  window: WorldRect
  chrome: MeshStandardMaterial
  satin: MeshStandardMaterial
}

const RAIL_Z = -0.28

/** The arm that fetches records, and the rail it runs along. */
export function Carriage({ mechanism, layout, window, chrome, satin }: CarriageProps) {
  const carriage = useRef<Group>(null)
  const pad = useRef<Group>(null)
  const { radius, slots } = layout
  const railY = window.height / 2 - 0.13

  useFrame(() => {
    if (carriage.current) carriage.current.position.x = mechanism.carriageX
    if (pad.current) pad.current.position.z = -0.1 - mechanism.grip * 0.16
  })

  return (
    <group name="carriage-rail" position={[0, slots.cy, RAIL_Z]}>
      {[0, -0.17].map((drop) => (
        <mesh key={drop} position={[window.cx, railY + drop, 0]} rotation-z={Math.PI / 2} material={chrome} castShadow>
          <cylinderGeometry args={[0.035, 0.035, window.width + 6, 20]} />
        </mesh>
      ))}
      <group ref={carriage} name="carriage">
        <mesh position-y={railY - 0.085} material={satin} castShadow>
          <boxGeometry args={[0.46, 0.34, 0.2]} />
        </mesh>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} position={[x, railY - 0.085, 0.11]} rotation-x={Math.PI / 2} material={chrome}>
            <cylinderGeometry args={[0.045, 0.045, 0.04, 20]} />
          </mesh>
        ))}
        <mesh position-y={(railY - 0.2) / 2} material={chrome} castShadow>
          <capsuleGeometry args={[0.036, railY - 0.2, 6, 16]} />
        </mesh>
        <group ref={pad}>
          <mesh rotation-x={Math.PI / 2} material={chrome} castShadow>
            <cylinderGeometry args={[radius * 0.12, radius * 0.15, 0.16, 32]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
