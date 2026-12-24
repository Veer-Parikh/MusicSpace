import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, MeshStandardMaterial } from 'three'
import { stepSpring, TABLE_Z, type Mechanism, type Spring, type WindowLayout } from '../logic/index.ts'
import { HOLE } from './record-geometry.ts'

interface TurntableProps {
  mechanism: Mechanism
  layout: WindowLayout
  reducedMotion: boolean
  chrome: MeshStandardMaterial
  satin: MeshStandardMaterial
}

const ARM_RESTING = 0.56
const ARM_PLAYING = 0
const SPOKES = [0, 1, 2]
const MAT_RINGS = [0.4, 0.54, 0.68, 0.82, 0.96]

/** An upright turntable with its own tonearm, which swings in once a record is seated. */
export function Turntable({ mechanism, layout, reducedMotion, chrome, satin }: TurntableProps) {
  const platter = useRef<Group>(null)
  const tonearm = useRef<Group>(null)
  const swing = useRef<Spring>({ position: ARM_RESTING, velocity: 0 })
  const { radius, turntableX, slots } = layout

  useFrame((_, dt) => {
    if (platter.current) platter.current.rotation.z = -mechanism.platterSpin
    const target = mechanism.isSeated ? ARM_PLAYING : ARM_RESTING
    swing.current = reducedMotion ? { position: target, velocity: 0 } : stepSpring(swing.current, target, dt, 40)
    if (tonearm.current) tonearm.current.rotation.z = swing.current.position
  })

  return (
    <group name="turntable" position={[turntableX, slots.cy, TABLE_Z]} scale={radius}>
      <mesh position-z={-0.16} rotation-x={Math.PI / 2} castShadow receiveShadow>
        <cylinderGeometry args={[1.09, 1.12, 0.2, 72]} />
        <meshStandardMaterial color="#15191b" roughness={0.9} />
      </mesh>
      {MAT_RINGS.map((ring) => (
        <mesh key={ring} position-z={-0.06} receiveShadow>
          <torusGeometry args={[ring, 0.012, 6, 72]} />
          <meshStandardMaterial color="#262c2f" roughness={0.8} />
        </mesh>
      ))}
      <mesh position-z={-0.07} material={chrome}>
        <torusGeometry args={[1.07, 0.035, 12, 72]} />
      </mesh>
      <group ref={platter} name="platter">
        <mesh rotation-x={Math.PI / 2} position-z={0.03} material={chrome}>
          <cylinderGeometry args={[HOLE * 0.93, HOLE * 0.98, 0.12, 40]} />
        </mesh>
        {SPOKES.map((i) => (
          <mesh key={i} rotation-z={(i * Math.PI * 2) / 3} position-z={0.095} material={satin}>
            <boxGeometry args={[HOLE * 1.2, 0.03, 0.02]} />
          </mesh>
        ))}
      </group>
      <group ref={tonearm} name="tonearm" position={[1.12, 0.86, 0.12]}>
        <mesh rotation-x={Math.PI / 2} material={satin} castShadow>
          <cylinderGeometry args={[0.13, 0.15, 0.24, 32]} />
        </mesh>
        <group rotation-z={-0.4} position-z={0.1}>
          <mesh position-y={-0.5} material={chrome} castShadow>
            <capsuleGeometry args={[0.032, 0.92, 6, 16]} />
          </mesh>
          <mesh position={[0, -1.03, -0.03]} castShadow>
            <boxGeometry args={[0.11, 0.2, 0.07]} />
            <meshStandardMaterial color="#efe6cf" roughness={0.35} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
