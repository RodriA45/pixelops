import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PixelOps — Pixel-Art AI Agent Office',
    short_name: 'PixelOps',
    description:
      'Interactive 2D pixel-art studio where customizable multi-provider AI agents collaborate on coding and research workflows.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F5EFE2',
    theme_color: '#F5EFE2',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
