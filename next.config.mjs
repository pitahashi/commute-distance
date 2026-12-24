import { createRequire } from 'node:module'
import { copyFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
// MapLibre's module worker must be served from this origin, outside Next's chunks.
copyFileSync(
  require.resolve('maplibre-gl/dist/maplibre-gl-worker.mjs'),
  'public/maplibre-gl-worker.mjs',
)

/** @type {import('next').NextConfig} */
const config = {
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
