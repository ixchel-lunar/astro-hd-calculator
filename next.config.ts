import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // sweph is a native Node.js addon — must not be bundled by webpack
  serverExternalPackages: ['sweph'],
};

export default nextConfig;
