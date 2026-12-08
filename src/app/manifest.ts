import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PixelOps — Oficina Virtual 3D de Agentes IA',
    short_name: 'PixelOps',
    description:
      'Armá tu equipo de agentes IA en 3D para contenido, negocios, viajes, estudio o programación. 100% gratis, sin registro.',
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
