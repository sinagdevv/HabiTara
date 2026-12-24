import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/manrope/wght.css';
import './globals.css';
import { Shell } from '@/ui/Shell';

export const metadata: Metadata = {
  metadataBase: new URL('https://habitara-ecru.vercel.app'),
  title: 'HabiTara: Rehearse the day before it happens.',
  description: 'Prepare the home and plan everyday care for a loved one returning from the hospital. A research-informed prototype; not medical advice.',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }], apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  openGraph: { title: 'HabiTara', description: 'Before they come home. Prepare the home and plan everyday care for a loved one returning from the hospital.', images: [{ url: '/og.png', width: 1200, height: 630, alt: 'HabiTara: an architectural miniature of a fictional family home' }], type: 'website' },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F7F5EF' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
