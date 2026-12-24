import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/manrope/wght.css';
import './globals.css';
import { Shell } from '@/ui/Shell';

export const metadata: Metadata = {
  title: 'HabiTara: Rehearse the day before it happens.',
  description: 'A fictional, local prototype. Rehearse a first day home with a spatial model of the house, a family and a care team. Not medical advice.',
  icons: { icon: '/icon.svg' },
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F7F5EF' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
