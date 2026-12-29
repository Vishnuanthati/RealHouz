import StudioApp from '@/components/studio-app';
import { notFound } from 'next/navigation';

const SECTIONS = [
  'discover',
  'buy',
  'rent',
  'sales',
  'services',
  'plots',
  'villas',
  'sell',
  'studio',
  'estimation',
  'buildconnect',
  'interior',
  'ai-interior',
  'compare',
  'projects',
  'create-project',
  'dashboard',
  'professional-dashboard',
  'auth',
] as const;

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.includes(section as (typeof SECTIONS)[number])) notFound();
  return <StudioApp initialPage={section} />;
}
