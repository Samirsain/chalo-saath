import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Chalo Saath',
    short_name: 'Chalo Saath',
    description: 'Verified company for outings and events. Public places, clear prices.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FCF4EE',
    theme_color: '#037D70',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
