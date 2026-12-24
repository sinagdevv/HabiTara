'use client';
import { Suspense } from 'react';
import { SetupWizard } from '@/ui/SetupWizard';
export default function Page() { return <Suspense fallback={null}><SetupWizard /></Suspense>; }
