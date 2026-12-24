import type { MeshStandardMaterial } from 'three'
import type { WorldRect } from '../logic/index.ts'
import { createQuiltTexture, PALETTE } from './materials.ts'
import { createSheet, createTrim, type Opening } from './shapes.ts'
import { useDisposable } from './use-disposable.ts'

const WINDOW_DEPTH = 2.7
const PANEL_DEPTH = 0.16
/** The machine continues past the window's edges, so records can leave the picture. */
const HIDDEN_SIDE = 3
const QUILT_SIZE = 0.62
const FLUTES = [-0.32, 0, 0.32]

export interface CabinetProps {
  outline: WorldRect
  screen: Opening
  window: Opening
  lamps: Opening
  panel: Opening
  /** Where the three chrome flutes run, beside the name. */
  fluting: WorldRect
  chrome: MeshStandardMaterial
  enamel: MeshStandardMaterial
  satin: MeshStandardMaterial
}

/** The front of the machine: enamel, four openings, and the chrome around them. */
export function Cabinet({ outline, screen, window, lamps, panel, fluting, chrome, enamel, satin }: CabinetProps) {
  const face = useDisposable(() => createSheet(outline, [screen, window, lamps, panel]), [outline, screen, window, lamps, panel])
  const screenTrim = useDisposable(() => createTrim(screen, 0.15, 0.1), [screen])
  const windowTrim = useDisposable(() => createTrim(window, 0.15, 0.1), [window])
  const lampTrim = useDisposable(() => createTrim(lamps, 0.07, 0.03), [lamps])
  const panelTrim = useDisposable(() => createTrim(panel, 0.1, 0.06), [panel])
  const quilt = useDisposable(() => {
    const texture = createQuiltTexture()
    texture.repeat.set((window.rect.width + HIDDEN_SIDE) / QUILT_SIZE, (window.rect.height + 1) / QUILT_SIZE)
    return texture
  }, [window])
  const inside = window.rect
  return (
    <group name="cabinet">
      <mesh geometry={face} material={enamel} receiveShadow />
      <mesh name="screen-trim" geometry={screenTrim} material={chrome} />
      <mesh geometry={windowTrim} material={chrome} castShadow />
      <mesh geometry={lampTrim} material={chrome} />
      <mesh geometry={panelTrim} material={chrome} />
      {FLUTES.map((offset) => (
        <mesh key={offset} position={[fluting.cx, fluting.cy + offset * fluting.height, 0]} rotation-z={Math.PI / 2} material={chrome}>
          <capsuleGeometry args={[0.032, Math.max(0.01, fluting.width - 0.064), 6, 16]} />
        </mesh>
      ))}

      {[
        { opening: screen, colour: '#050606' },
        { opening: panel, colour: PALETTE.enamelDeep },
        { opening: lamps, colour: PALETTE.enamelDeep },
      ].map(({ opening: { rect }, colour }, i) => (
        <mesh key={i} position={[rect.cx, rect.cy, -PANEL_DEPTH]} receiveShadow>
          <planeGeometry args={[rect.width + 0.4, rect.height + 0.4]} />
          <meshStandardMaterial color={colour} roughness={0.7} />
        </mesh>
      ))}

      <group name="window" position={[inside.cx, inside.cy, 0]}>
        <mesh position={[-HIDDEN_SIDE / 2, 0, -WINDOW_DEPTH]} receiveShadow>
          <planeGeometry args={[inside.width + HIDDEN_SIDE, inside.height + 1]} />
          <meshStandardMaterial color="#5f8281" roughness={0.36} metalness={0.85} bumpMap={quilt} bumpScale={5} />
        </mesh>
        <mesh position={[-HIDDEN_SIDE / 2, -inside.height / 2 - 0.02, -WINDOW_DEPTH / 2]} rotation-x={-Math.PI / 2} receiveShadow material={satin}>
          <planeGeometry args={[inside.width + HIDDEN_SIDE, WINDOW_DEPTH]} />
        </mesh>
        <mesh position={[-HIDDEN_SIDE / 2, inside.height / 2 + 0.35, -WINDOW_DEPTH / 2]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[inside.width + HIDDEN_SIDE, WINDOW_DEPTH]} />
          <meshStandardMaterial color={PALETTE.enamelDeep} roughness={0.8} />
        </mesh>
        <mesh position={[inside.width / 2 + 0.25, 0, -WINDOW_DEPTH / 2]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[WINDOW_DEPTH, inside.height + 1]} />
          <meshStandardMaterial color={PALETTE.enamel} roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}
