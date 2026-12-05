import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PixelOps — AI Agent Office Studio',
    short_name: 'PixelOps',
    description:
      'Interactive virtual office where customizable multi-provider AI agents collaborate on coding and research workflows.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B101B',
    theme_color: '#0A84FF',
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
