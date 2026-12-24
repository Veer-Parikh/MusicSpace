import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, DynamicDrawUsage, Object3D, type InstancedMesh, type MeshStandardMaterial } from 'three'
import { RACK_CAPACITY, RACK_TURN, RACK_Z, slotX, type Mechanism, type WindowLayout } from '../logic/index.ts'
import { createLabelMaterial, createVinylMaterial, tintVinyl } from './materials.ts'
import { createBandGeometry, createLabelGeometry, createVinylGeometry } from './record-geometry.ts'
import { useDisposable } from './use-disposable.ts'

/** Waiting records, the one playing, and a few on their way in or out. */
const MAX_RECORDS = RACK_CAPACITY + 8

interface RackProps {
  mechanism: Mechanism
  layout: WindowLayout
  /** Distance of the camera, so every record can be turned the same amount from where you stand. */
  distance: number
  satin: MeshStandardMaterial
}

/** Draws every record the mechanism knows about, wherever it currently is. */
export function Rack({ mechanism, layout, distance, satin }: RackProps) {
  const vinylMesh = useRef<InstancedMesh>(null)
  const labelMesh = useRef<InstancedMesh>(null)
  const bandMesh = useRef<InstancedMesh>(null)
  const combMesh = useRef<InstancedMesh>(null)
  const vinyl = useDisposable(createVinylGeometry, [])
  const label = useDisposable(createLabelGeometry, [])
  const band = useDisposable(createBandGeometry, [])
  const vinylMaterial = useDisposable(createVinylMaterial, [])
  const labelMaterial = useDisposable(createLabelMaterial, [])
  const scratch = useMemo(() => ({ object: new Object3D(), colour: new Color() }), [])

  useFrame(() => {
    const [discs, labels, bands] = [vinylMesh.current, labelMesh.current, bandMesh.current]
    if (!discs || !labels || !bands) return
    const { object, colour } = scratch
    let count = 0
    for (const { x, y, z, turn, spin, colours } of mechanism.records.values()) {
      if (count === MAX_RECORDS) break
      const facing = Math.atan2(x, distance - z) * Math.min(1, turn / RACK_TURN)
      object.position.set(x, y, z)
      object.rotation.set(0, turn - facing, -spin, 'YXZ')
      object.scale.setScalar(layout.radius)
      object.updateMatrix()
      discs.setMatrixAt(count, object.matrix)
      labels.setMatrixAt(count, object.matrix)
      bands.setMatrixAt(count, object.matrix)
      discs.setColorAt(count, tintVinyl(colour, colours[1]))
      labels.setColorAt(count, colour.set(colours[0]))
      bands.setColorAt(count, colour.set(colours[1]))
      count += 1
    }
    for (const mesh of [discs, labels, bands]) {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  useLayoutEffect(() => {
    for (const mesh of [vinylMesh.current, labelMesh.current, bandMesh.current]) mesh?.instanceMatrix.setUsage(DynamicDrawUsage)
  }, [])

  // Thin dividers that hold the records upright.
  useLayoutEffect(() => {
    const comb = combMesh.current
    if (!comb) return
    const { object } = scratch
    const floor = layout.slots.cy - layout.slots.height / 2
    for (let i = 0; i <= RACK_CAPACITY; i++) {
      const x = slotX(i - 0.5, layout.slots)
      object.position.set(x, floor + layout.radius * 0.16, RACK_Z)
      object.rotation.set(0, Math.PI / 2 + RACK_TURN - Math.atan2(x, distance), 0)
      object.scale.set(layout.radius * 1.1, layout.radius * 0.34, 0.018)
      object.updateMatrix()
      comb.setMatrixAt(i, object.matrix)
    }
    comb.instanceMatrix.needsUpdate = true
  }, [layout, distance, scratch])

  return (
    <group name="rack">
      <instancedMesh ref={vinylMesh} name="records" args={[vinyl, vinylMaterial, MAX_RECORDS]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={labelMesh} name="labels" args={[label, labelMaterial, MAX_RECORDS]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={bandMesh} name="bands" args={[band, labelMaterial, MAX_RECORDS]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={combMesh} args={[undefined, satin, RACK_CAPACITY + 1]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
    </group>
  )
}
