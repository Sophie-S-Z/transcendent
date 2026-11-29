// The shader layers, from Paper Shaders (Apache-2.0). Speed 0 draws one frame and stops,
// so a still shader costs nothing while the camera runs. Without WebGL the CSS page shows.
import { Dithering, GrainGradient, LiquidMetal } from '@paper-design/shaders-react'
import type { Theme } from '../settings'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const AURORA: Record<Exclude<Theme, 'contrast'>, { back: string; colors: string[] }> = {
  // Deep ink with violet, aqua and a little rose, like light on chrome at night.
  pine: { back: '#0a0b18', colors: ['#4a28b8', '#0e7186', '#7a2f80', '#1b1d4a'] },
  // A Monet water garden: lilac, lily green, peach and sky on cream.
  daylight: { back: '#f3eee2', colors: ['#d9c8f0', '#bfe3d4', '#f6d3c0', '#c8dcf2'] },
}

/** A grainy gradient behind every screen. It drifts only when `live` is true. High contrast has no backdrop. */
export function Backdrop({ theme, live }: { theme: Theme; live: boolean }) {
  if (theme === 'contrast') return null
  const { back, colors } = AURORA[theme]
  return (
    <GrainGradient
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      colorBack={back}
      colors={colors}
      shape="corners"
      softness={0.8}
      intensity={0.35}
      noise={theme === 'pine' ? 0.3 : 0.18}
      speed={live && !still ? 0.15 : 0}
      frame={4200}
      minPixelRatio={1}
      maxPixelCount={1920 * 1080}
    />
  )
}

/** The liquid chrome mark. It moves only on screens without the camera. */
export function ChromeMark({ size, live }: { size: number; live: boolean }) {
  return (
    <LiquidMetal
      aria-hidden
      style={{ width: size, height: size }}
      shape="circle"
      colorBack="#00000000"
      colorTint="#ffffff"
      scale={0.95}
      speed={live && !still ? 0.5 : 0}
    />
  )
}

const LOADER: Record<Theme, string> = { pine: '#7ff0c0', daylight: '#5b3fc4', contrast: '#ffe600' }

/** A small dithered loader, for the camera start and the model wait. It takes the accent of the theme on <html>. */
export function DitherLoader({ size = 40 }: { size?: number }) {
  const theme = (document.documentElement.dataset.theme ?? 'pine') as Theme
  return (
    <Dithering
      aria-hidden
      style={{ width: size, height: size }}
      className="overflow-hidden rounded-[10px]"
      colorBack="#00000000"
      colorFront={LOADER[theme]}
      shape="sphere"
      type="4x4"
      size={2}
      speed={still ? 0 : 1}
    />
  )
}
