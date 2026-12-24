import type { NextConfig } from 'next'
import { createRequire } from 'node:module'
import { copyFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
// MapLibre's module worker must be served from this origin, outside Next's chunks.
copyFileSync(
  require.resolve('maplibre-gl/dist/maplibre-gl-worker.mjs'),
  'public/maplibre-gl-worker.mjs',
)
// The interface and MapLibre use the same self-hosted Japanese fonts.
for (const weight of [400, 700]) {
  copyFileSync(
    require.resolve(`@fontsource/zen-kaku-gothic-new/files/zen-kaku-gothic-new-japanese-${weight}-normal.woff2`),
    `public/zen-kaku-gothic-new-${weight}.woff2`,
  )
}
copyFileSync(
  require.resolve('@fontsource/zen-kaku-gothic-new/LICENSE'),
  'public/zen-kaku-gothic-new-license.txt',
)

const config: NextConfig = {
  adapterPath: require.resolve('@stayingupwind/adapter'),
  output: 'export',
  // Keep the Pages bootstrap in external chunks for script-src 'self'.
  experimental: { turbopackSharedRuntime: false },
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: { unoptimized: true },
}

export default config
