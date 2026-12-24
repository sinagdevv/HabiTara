import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: false,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BUILD_ID: String(Date.now()) },   // versions the service worker cache per build
  distDir: process.env.NEXT_DIST || '.next',   // the dev server uses its own folder so it never touches the production build
  // Local-only prototype: every asset (fonts included) is bundled; nothing is fetched from another origin.
  turbopack: { root: import.meta.dirname },
  // The service worker must always be fetched fresh so an update is noticed; everything else is hashed and cached by the worker.
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] }];
  },
};

export default config;
