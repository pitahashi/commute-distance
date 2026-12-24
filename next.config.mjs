import { createRequire } from 'node:module'

/** @type {import('next').NextConfig} */
const config = {
  adapterPath: createRequire(import.meta.url).resolve('@stayingupwind/adapter'),
  output: 'export',
  // Keep the Pages bootstrap in external chunks for script-src 'self'.
  experimental: { turbopackSharedRuntime: false },
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: { unoptimized: true },
}

export default config
