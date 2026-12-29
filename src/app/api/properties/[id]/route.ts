import { NextRequest, NextResponse } from 'next/server';
import { listAllAdminProperties } from '@/lib/admin-store';
import { listings, type Listing } from '@/lib/data';
import { coordsForLocality, normalizeBaseListing, type DiscoverInputLike } from '@/lib/discover-engine';
import { ALL_DISCOVER_SAMPLES } from '@/lib/discover-samples';
import { EXTENDED_BUY_RENT_LISTINGS, enrichBuyRentMetadata } from '@/lib/buy-rent-catalog';
import { resolvePropertyAgent, type AssignedPropertyAgent } from '@/lib/agents/property-agent';
import type { DiscoverProperty } from '@/lib/discover-types';
import { findSellerByEmail } from '@/lib/seller-store';
import {
  getActiveDiscountForProperty,
  getPropertyExtras,
  incrementPropertyAnalytics,
} from '@/lib/seller-ecosystem-store';
import { adminDb, hasSupabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export interface PropertyMediaItem {
  id: string;
  url: string;
  title: string;
  category: string;
  isPlaceholder: boolean;
}

export interface PropertyOwnerContact {
  name: string;
  ownerType: 'Owner' | 'Builder' | 'Agent' | 'RealHouz Sample Desk';
  phone: string | null;
  email: string | null;
  avatarText: string;
  verified: boolean;
  isSample: boolean;
}

export interface PropertyDetailsPayload {
  property: DiscoverProperty;
  rawListing: Listing;
  photos: PropertyMediaItem[];
  videos: PropertyMediaItem[];
  owner: PropertyOwnerContact;
  agent: AssignedPropertyAgent | null;
  postedDate: string;
  fullAddress: string;
  pricePerSqYd: number;
  pricePerSqFt: number;
  emiMonthlyInr: number;
  openSides: number;
  priceTrend: {
    localityAvgPerSqFt: number;
    yoyChangePct: number;
    benchmarkNote: string;
  };
}

function buildMediaForProperty(
  prop: DiscoverProperty,
  uploadedImages?: string[],
  uploadedVideo?: string,
): { photos: PropertyMediaItem[]; videos: PropertyMediaItem[] } {
  const isPlot = prop.kind === 'plot';
  const primaryImage = uploadedImages?.[0] || prop.image;

  const photos: PropertyMediaItem[] = [
    {
      id: 'photo-main',
      url: primaryImage,
      title: isPlot ? 'Plot Entrance & Frontage' : 'Exterior Elevation',
      category: isPlot ? 'Plot entrance' : 'Exterior elevation',
      isPlaceholder: prop.sample && !uploadedImages?.length,
    },
  ];

  if (uploadedImages && uploadedImages.length > 1) {
    uploadedImages.slice(1).forEach((url, idx) => {
      photos.push({
        id: `photo-uploaded-${idx}`,
        url,
        title: `Property Photo ${idx + 2}`,
        category: isPlot ? 'Land surroundings' : 'Interior & exterior',
        isPlaceholder: false,
      });
    });
  } else if (isPlot) {
    photos.push(
      {
        id: 'plot-road',
        url: '/images/properties/plot-corner.jpg',
        title: 'Surrounding Access Road (Illustrative)',
        category: 'Surrounding roads',
        isPlaceholder: true,
      },
      {
        id: 'plot-boundary',
        url: '/images/home/residential-plot.jpg',
        title: 'Plot Boundaries & Layout (Illustrative)',
        category: 'Plot boundaries',
        isPlaceholder: true,
      },
      {
        id: 'plot-surroundings',
        url: '/images/home/realhouz-plot.jpg',
        title: 'Land Surroundings (Illustrative)',
        category: 'Land surroundings',
        isPlaceholder: true,
      },
      {
        id: 'plot-dev',
        url: '/images/home/construction-project.jpg',
        title: 'Nearby Developments (Illustrative)',
        category: 'Nearby developments',
        isPlaceholder: true,
      },
    );
  } else {
    photos.push(
      {
        id: 'villa-living',
        url: '/images/hero/living-dining.jpg',
        title: 'Living Room Concept (Illustrative)',
        category: 'Living room',
        isPlaceholder: true,
      },
      {
        id: 'villa-bedroom',
        url: '/images/hero/master-suite.jpg',
        title: 'Master Bedroom Concept (Illustrative)',
        category: 'Bedrooms',
        isPlaceholder: true,
      },
      {
        id: 'villa-kitchen',
        url: '/images/hero/kitchen.jpg',
        title: 'Modular Kitchen Concept (Illustrative)',
        category: 'Kitchen',
        isPlaceholder: true,
      },
      {
        id: 'villa-garden',
        url: '/images/properties/courtyard-villa.jpg',
        title: 'Garden & Courtyard View (Illustrative)',
        category: 'Garden',
        isPlaceholder: true,
      },
    );
  }

  const videos: PropertyMediaItem[] = uploadedVideo
    ? [
        {
          id: 'video-uploaded',
          url: uploadedVideo,
          title: `${prop.name} Walkthrough Video`,
          category: 'Property tour',
          isPlaceholder: false,
        },
      ]
    : isPlot
      ? [
          {
            id: 'video-plot-tour',
            url: '/videos/hero-structure.mp4',
            title: 'Plot Surroundings & Road Access (Illustrative Preview)',
            category: 'Plot tour',
            isPlaceholder: true,
          },
        ]
      : [
          {
            id: 'video-villa-ext',
            url: '/videos/hero-exterior.mp4',
            title: 'Villa Exterior Walkthrough (Illustrative Preview)',
            category: 'Exterior',
            isPlaceholder: true,
          },
          {
            id: 'video-villa-int',
            url: '/videos/hero-interior.mp4',
            title: 'Interior Living Spaces (Illustrative Preview)',
            category: 'Interior',
            isPlaceholder: true,
          },
        ];

  return { photos, videos };
}

function estimateMonthlyEmi(priceInr: number): number {
  const loanPrincipal = priceInr * 0.8;
  const monthlyRate = 0.085 / 12;
  const months = 240;
  const factor = Math.pow(1 + monthlyRate, months);
  return Math.round((loanPrincipal * monthlyRate * factor) / (factor - 1));
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'Property ID is required.' }, { status: 400 });
  }

  // 1. Check Admin / Seller published properties
  const adminMatch = listAllAdminProperties().find(
    (p) => p.id === id && p.publicationStatus === 'Published',
  );

  if (adminMatch) {
    const coords = coordsForLocality(adminMatch.locality);
    const rawListing: Listing = {
      id: adminMatch.id,
      name: adminMatch.name,
      locality: adminMatch.locality,
      district: adminMatch.district,
      kind: adminMatch.kind === 'villa' ? 'villa' : 'plot',
      status:
        adminMatch.availabilityStatus === 'Rented'
          ? 'Sold'
          : (adminMatch.availabilityStatus as Listing['status']),
      price: adminMatch.price,
      area: adminMatch.plotAreaSqFt,
      builtUpArea: adminMatch.builtUpAreaSqFt,
      width: adminMatch.widthFt || 40,
      depth: adminMatch.depthFt || 50,
      facing: (['North', 'East', 'South', 'West'].includes(adminMatch.facing)
        ? adminMatch.facing
        : 'East') as Listing['facing'],
      roadWidthFt: adminMatch.roadWidthFt || 40,
      bedrooms: adminMatch.bedrooms,
      bathrooms: adminMatch.bathrooms,
      floors: adminMatch.floors,
      image: adminMatch.images?.[0] || '/images/properties/plot-corner.jpg',
      description: adminMatch.description,
      amenities: adminMatch.amenities || [],
      coordinates: coords,
      sample: true,
    };

    const prop = enrichBuyRentMetadata(
      normalizeBaseListing({
        ...(rawListing as unknown as DiscoverInputLike),
        kind: adminMatch.kind,
        purpose: adminMatch.purpose,
        assignedAgentId: adminMatch.assignedAgentId,
        subCategory: adminMatch.subCategory as DiscoverProperty['subCategory'],
        furnishing: adminMatch.furnishing,
        securityDeposit: adminMatch.securityDeposit,
        availableFrom: adminMatch.availableFrom,
        preferredTenant: adminMatch.preferredTenant as DiscoverProperty['preferredTenant'],
        featured: adminMatch.featured,
        sample: false,
        sampleLabel: 'Verified Listing',
        reraRegistered: adminMatch.reraRegistered,
        approvalAuthority: adminMatch.approvalAuthority as DiscoverProperty['approvalAuthority'],
        sellerEmail: adminMatch.sellerEmail,
        verifiedSeller: true,
        verifiedSellerSource: 'admin-approved',
      }),
    );

    const sellerRecord = adminMatch.sellerEmail
      ? findSellerByEmail(adminMatch.sellerEmail)
      : undefined;

    const ownerName = sellerRecord?.name || adminMatch.sellerName || 'Verified Property Owner';
    const owner: PropertyOwnerContact = {
      name: ownerName,
      ownerType: 'Owner',
      phone: sellerRecord?.phone || null,
      email: sellerRecord?.email || adminMatch.sellerEmail || null,
      avatarText: ownerName
        .split(' ')
        .map((w: string) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      verified: true,
      isSample: false,
    };

    incrementPropertyAnalytics(adminMatch.id, 'views');
    const extras = getPropertyExtras(adminMatch.id);
    const activeDisc =
      adminMatch.availabilityStatus === 'Available'
        ? getActiveDiscountForProperty(adminMatch.id)
        : null;

    if (activeDisc) {
      prop.price = activeDisc.finalDiscountedPrice;
      prop.pricePerSqFt = Math.round(
        activeDisc.finalDiscountedPrice / Math.max(1, prop.builtUpArea || prop.area)
      );
      prop.activeDiscount = {
        id: activeDisc.id,
        title: activeDisc.discountTitle,
        discountType: activeDisc.discountType,
        originalPrice: activeDisc.originalPrice,
        discountedPrice: activeDisc.finalDiscountedPrice,
        discountPercentage: activeDisc.discountPercentage,
        totalSavings: activeDisc.totalSavings,
        endDateTime: activeDisc.endDateTime,
      };
    }

    const uploadedVideoUrl = extras?.media?.find((m) => m.kind === 'video')?.url;
    const { photos, videos } = buildMediaForProperty(
      prop,
      adminMatch.images,
      uploadedVideoUrl
    );
    const sqYd = Math.max(1, Math.round(prop.area / 9));
    const pricePerSqYd = Math.round(prop.price / sqYd);
    const pricePerSqFt = Math.round(prop.price / Math.max(1, prop.builtUpArea || prop.area));
    const agent = await resolvePropertyAgent(prop);

    return NextResponse.json({
      property: prop,
      rawListing,
      photos,
      videos,
      owner,
      agent,
      postedDate: (adminMatch.updatedAt || '2026-11-18').slice(0, 10),
      fullAddress: `${adminMatch.name}, ${adminMatch.locality}, ${adminMatch.district}, Telangana`,
      pricePerSqYd,
      pricePerSqFt,
      emiMonthlyInr: estimateMonthlyEmi(prop.price),
      openSides: prop.cornerPlot ? 2 : 1,
      priceTrend: {
        localityAvgPerSqFt: Math.round(pricePerSqFt * 0.96),
        yoyChangePct: 8.4,
        benchmarkNote: `${adminMatch.locality} indicative residential benchmark`,
      },
    } satisfies PropertyDetailsPayload);
  }

  // 2. Check sample/seed fixtures (listings + ALL_DISCOVER_SAMPLES + EXTENDED_BUY_RENT_LISTINGS)
  const baseSample =
    listings.find((l) => l.id === id) ??
    (ALL_DISCOVER_SAMPLES as unknown as Listing[]).find((s) => s.id === id) ??
    (EXTENDED_BUY_RENT_LISTINGS as unknown as Listing[]).find((s) => s.id === id);

  // 3. Fallback to Supabase properties table if configured and not in local fixtures
  let resolvedListing = baseSample;
  if (!resolvedListing && hasSupabaseAdmin()) {
    try {
      const db = adminDb();
      if (db) {
        const { data: sbRow } = await db
          .from('properties')
          .select('*')
          .eq('id', id)
          .eq('publication', 'published')
          .maybeSingle();
        if (sbRow) {
          resolvedListing = {
            id: sbRow.id,
            name: sbRow.name,
            locality: sbRow.locality,
            district: sbRow.district,
            kind: sbRow.kind,
            status: sbRow.status,
            price: Number(sbRow.price),
            area: Number(sbRow.area),
            sample: sbRow.sample,
            ...sbRow.details,
            image: sbRow.details?.image ?? '/images/home/residential-plot.jpg',
          } as Listing;
        }
      }
    } catch {
      // ignore Supabase error and fall through to 404
    }
  }

  if (!resolvedListing) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }

  const prop = enrichBuyRentMetadata(
    normalizeBaseListing(resolvedListing as unknown as DiscoverInputLike),
  );
  if (!prop.sample && prop.status === 'Available') {
    const offer = getActiveDiscountForProperty(prop.id);
    if (offer) {
      prop.price = offer.finalDiscountedPrice;
      prop.pricePerSqFt = Math.round(prop.price / Math.max(1, prop.builtUpArea || prop.area));
      prop.activeDiscount = {id:offer.id,title:offer.discountTitle,discountType:offer.discountType,
        originalPrice:offer.originalPrice,discountedPrice:offer.finalDiscountedPrice,
        discountPercentage:offer.discountPercentage,totalSavings:offer.totalSavings,endDateTime:offer.endDateTime};
    }
  }
  if (!prop.coordinates) {
    prop.coordinates = coordsForLocality(prop.locality);
  }

  const { photos, videos } = buildMediaForProperty(
    prop,
    [prop.image],
    prop.video || prop.virtualTourUrl,
  );
  const sqYd = Math.max(1, Math.round(prop.area / 9));
  const pricePerSqYd = Math.round(prop.price / sqYd);
  const pricePerSqFt = Math.round(prop.price / Math.max(1, prop.builtUpArea || prop.area));

  const owner: PropertyOwnerContact = {
    name: prop.listedBy === 'Builder' ? 'RealHouz Sample Builder Desk' : 'RealHouz Sample Listing Desk',
    ownerType: 'RealHouz Sample Desk',
    phone: '+91 40 4850 2400',
    email: 'desk@realhouz.in',
    avatarText: 'RH',
    verified: prop.verifiedSeller,
    isSample: true,
  };

  const agent = await resolvePropertyAgent(prop);

  return NextResponse.json({
    property: prop,
    rawListing: resolvedListing,
    photos,
    videos,
    owner,
    agent,
    postedDate: prop.listedAt?.slice(0, 10) || '2026-11-18',
    fullAddress: `${prop.name}, ${prop.locality}, ${prop.district} District, Telangana`,
    pricePerSqYd,
    pricePerSqFt,
    emiMonthlyInr: estimateMonthlyEmi(prop.price),
    openSides: prop.cornerPlot ? 2 : 1,
    priceTrend: {
      localityAvgPerSqFt: Math.round(pricePerSqFt * 0.95),
      yoyChangePct: 7.8,
      benchmarkNote: `${prop.locality} sample residential price trend`,
    },
  } satisfies PropertyDetailsPayload);
}
