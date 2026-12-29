import PropertyDetailsPage from '@/components/buy/property-details-page';

export default async function RentPropertyDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PropertyDetailsPage propertyId={id} />;
}
