import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PixelOps — Pixel-Art AI Agent Office',
  description:
    'Interactive 2D pixel-art office for customizable multi-provider AI agent workflows (Dev Squad & Research Studio).',
  appleWebApp: {
    capable: true,
    title: 'PixelOps',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b1120',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#0b1120] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
