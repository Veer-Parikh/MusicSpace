import { Component, type ReactNode } from 'react'

interface SceneBoundaryProps {
  onBroken(): void
  children: ReactNode
}

/** Keeps a broken 3D scene, or one that could not be downloaded, from taking the page and its music with it. */
export class SceneBoundary extends Component<SceneBoundaryProps, { isBroken: boolean }> {
  override state = { isBroken: false }

  static getDerivedStateFromError() {
    return { isBroken: true }
  }

  override componentDidCatch(error: Error) {
    console.error('The 3D jukebox stopped, so the drawing takes over', error)
    this.props.onBroken()
  }

  override render() {
    return this.state.isBroken ? null : this.props.children
  }
}
