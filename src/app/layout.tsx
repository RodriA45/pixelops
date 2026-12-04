import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono, Silkscreen } from 'next/font/google';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const pixel = Silkscreen({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-pixel',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PixelOps — Pixel-Art AI Agent Office',
  description:
    'Interactive 2D pixel-art studio where customizable multi-provider AI agents collaborate on coding and research workflows.',
  appleWebApp: {
    capable: true,
    title: 'PixelOps',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#F5EFE2',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${sans.variable} ${mono.variable} ${pixel.variable}`}>
      <body className="min-h-screen overflow-x-hidden bg-[#F5EFE2] font-sans text-[#1F1A17] antialiased selection:bg-[#E0532F]/20 selection:text-[#1F1A17]">
        {children}
      </body>
    </html>
  );
}
