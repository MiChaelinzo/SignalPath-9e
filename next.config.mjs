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
}

export default nextConfig
