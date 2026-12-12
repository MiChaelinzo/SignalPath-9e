/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  assetPrefix: './',
  typescript: {
    tsconfigPath: 'tsconfig.next.json',
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    turbopackPluginRuntimeStrategy: 'forceWorkerThreads',
  },
}

export default nextConfig
