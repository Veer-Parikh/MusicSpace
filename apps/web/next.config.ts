import type { NextConfig } from 'next'

const config: NextConfig = {
  transpilePackages: ['@musicspace/contracts', '@musicspace/jukebox'],
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
  // The Docker image needs a self-contained build. `next start` needs an ordinary one.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        // YouTube refuses to play (error 153) when the referrer is missing.
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
}

export default config
