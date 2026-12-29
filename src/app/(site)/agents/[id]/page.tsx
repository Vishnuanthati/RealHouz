import Directory from '@/components/agents/directory';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Directory profileId={(await params).id} />;
}
