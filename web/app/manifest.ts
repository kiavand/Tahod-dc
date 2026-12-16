import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'تعهد و برنامه‌ریزی',
    short_name: 'تعهد و برنامه‌ریزی',
    description: 'مدیریت جلسه‌ها و تعهدهای تیم',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    dir: 'rtl',
    lang: 'fa',
    background_color: '#f5f7ef',
    theme_color: '#4a5d23',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
