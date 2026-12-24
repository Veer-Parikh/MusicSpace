import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three'

export const PALETTE = {
  enamel: '#12383a',
  enamelDeep: '#0e3337',
  chrome: '#c9ced1',
  lamp: '#ffc46b',
  paper: '#f3efe2',
  red: '#b3202a',
} as const

/** Groove bands across the record, so tracks and gaps catch the light differently. */
function createGrooveTexture(): DataTexture {
  const size = 256
  const data = new Uint8Array(size * 4)
  for (let i = 0; i < size; i++) {
    const at = i / size
    const isGap = [0.62, 0.7, 0.79].some((gap) => Math.abs(at - gap) < 0.006)
    const wobble = 26 * Math.sin(i * 0.9) + 16 * Math.sin(i * 2.3)
    data.fill(isGap ? 60 : Math.round(150 + wobble), i * 4, i * 4 + 3)
    data[i * 4 + 3] = 255
  }
  const texture = new DataTexture(data, 1, size)
  texture.wrapS = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** Vinyl. Light spreads across the grooves, which gives a real record its bow-tie highlight. */
export function createVinylMaterial(): MeshPhysicalMaterial {
  const grooves = createGrooveTexture()
  return new MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.62,
    roughnessMap: grooves,
    metalness: 0,
    anisotropy: 0.92,
    anisotropyRotation: Math.PI / 2,
    specularIntensity: 0.34,
    // The lamps are warm. A cool sheen keeps black records from looking brown.
    specularColor: '#9db9dd',
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  })
}

/** Diamond-quilted steel, as on the walls of a diner. The pattern is a height map. */
export function createQuiltTexture(): DataTexture {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + y) / size) * Math.PI
      const v = ((x - y) / size) * Math.PI
      const height = Math.pow(Math.abs(Math.sin(u) * Math.sin(v)), 0.45)
      data.fill(Math.round(height * 255), (y * size + x) * 4, (y * size + x) * 4 + 3)
      data[(y * size + x) * 4 + 3] = 255
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

export const createLabelMaterial = (): MeshStandardMaterial => new MeshStandardMaterial({ roughness: 0.82, metalness: 0 })

export const createChromeMaterial = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ color: PALETTE.chrome, metalness: 1, roughness: 0.11 })

export const createSatinMaterial = (): MeshStandardMaterial =>
  new MeshStandardMaterial({ color: '#8fa3a3', metalness: 0.92, roughness: 0.42 })

export const createEnamelMaterial = (): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({ color: '#1a5053', roughness: 0.55, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 })

/** Lit plastic: each instance shines in its own colour, like the bulbs and tubes on a cabinet. */
export function createLitMaterial(strength: number): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({ roughness: 0.24, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.litStrength = { value: strength }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float litStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        // Brightest where the surface faces you, as with a bulb behind it.
        'totalEmissiveRadiance = vColor.rgb * litStrength * (0.1 + 0.9 * pow(max(0.0, normalize(vNormal).z), 1.4));',
      )
  }
  material.customProgramCacheKey = () => 'lit-plastic'
  return material
}

const BLACK_VINYL = new Color('#08090a')

/** Records are nearly black with a hint of colour, like the tinted singles pressed around 1950. */
export function tintVinyl(target: Color, second: string): Color {
  return target.set(second).lerp(BLACK_VINYL, 0.988)
}
