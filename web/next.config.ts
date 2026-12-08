import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  experimental: {
    serverActions: {
      // فقط برای آزمایش داخل Codespace؛ در انتشار نهایی خالی می‌ماند
      allowedOrigins:
        process.env.NODE_ENV === 'development' ? ['*.app.github.dev'] : [],
    },
  },
}

export default nextConfig
