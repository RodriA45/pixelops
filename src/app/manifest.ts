import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PixelOps — Pixel-Art AI Agent Office',
    short_name: 'PixelOps',
    description:
      'Interactive 2D pixel-art virtual office where customizable multi-provider AI agents collaborate on coding and research workflows.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b1120',
    theme_color: '#0b1120',
    icons: [],
  };
}
