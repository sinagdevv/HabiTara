'use client';
import dynamic from 'next/dynamic';
// Client only: it depends on the device clock and browser notification support, which the server cannot know.
const AlagaPage = dynamic(() => import('@/ui/alaga/AlagaPage').then((m) => m.AlagaPage), { ssr: false });
export default function Page() { return <AlagaPage />; }
