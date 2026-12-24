import { Environment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { DirectionalLight, PointLight } from 'three'
import type { WorldRect } from '../logic/index.ts'
import type { SongLight } from './song-light.ts'

interface LightingProps {
  window: WorldRect
  light: SongLight
  shadows: boolean
}

/** A small photo studio around the cabinet: soft boxes for the chrome, a warm bulb inside the window. */
export function Lighting({ window, light, shadows }: LightingProps) {
  const key = useRef<DirectionalLight>(null)
  const left = useRef<PointLight>(null)
  const right = useRef<PointLight>(null)

  useFrame(() => {
    left.current?.color.copy(light.first)
    right.current?.color.copy(light.second)
  })

  useEffect(() => {
    const lamp = key.current
    if (!lamp) return
    lamp.target.position.set(window.cx, window.cy, -1.4)
    lamp.target.updateMatrixWorld()
    lamp.shadow.camera.updateProjectionMatrix()
  }, [window])

  const reach = window.width / 2 + 1
  return (
    <>
      <Environment frames={1} resolution={256} environmentIntensity={1}>
        <color attach="background" args={['#2b3f40']} />
        <Lightformer form="rect" intensity={3.2} color="#fff1d8" position={[0, 7, 9]} scale={[22, 2.2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} color="#dfeeff" position={[-12, 2, 5]} scale={[3, 12, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.7} color="#ffe2b8" position={[12, 1, 5]} scale={[2.2, 12, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.8} color="#cfe4e4" position={[0, -8, 7]} scale={[20, 1.2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.5} color="#fff3dc" position={[0, 3.4, 13]} scale={[26, 2.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.55} color="#e7f1f1" position={[0, -2.5, 13]} scale={[26, 4, 1]} target={[0, 0, 0]} />
      </Environment>
      <directionalLight
        ref={key}
        position={[window.cx - 5, window.cy + 7, 8]}
        intensity={2.9}
        color="#fff0dc"
        castShadow={shadows}
        shadow-mapSize={[2048, 1024]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={1}
        shadow-camera-far={24}
      />
      <pointLight position={[window.cx, window.cy + window.height * 0.42, -0.5]} intensity={3} distance={14} decay={1.6} color="#ffdfb4" />
      <pointLight ref={left} position={[window.cx - window.width * 0.36, window.cy - window.height * 0.2, 0.1]} intensity={1.6} distance={7} decay={1.8} />
      <pointLight ref={right} position={[window.cx + window.width * 0.32, window.cy - window.height * 0.2, 0.1]} intensity={1.6} distance={7} decay={1.8} />
    </>
  )
}
