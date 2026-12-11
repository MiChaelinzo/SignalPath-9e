/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  typescript: {
    tsconfigPath: 'tsconfig.next.json',
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
