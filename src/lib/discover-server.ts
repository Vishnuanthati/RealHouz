import { listings, type Listing } from './data';
import { applyDiscoverFilters, type DiscoverInputLike, normalizeBaseListing } from './discover-engine';
import {
  DISCOVERY_EXTRA_URBAN_LISTINGS,
  SAMPLE_DISCOVER_PLOTS,
  SAMPLE_DISCOVER_VILLAS,
} from './discover-samples';
import { EXTENDED_BUY_RENT_LISTINGS, enrichBuyRentMetadata } from './buy-rent-catalog';
import {
  type DiscoverFilters,
  type DiscoverProperty,
  normalizeDiscoverFilters,
  validateBudgetBounds,
} from './discover-types';
import { listSellerRegistrations } from './seller-store';
import {
  getAdminCustomProperties,
  getPropertyOverridesMap,
  recordDiscoverSearchTelemetry,
} from './admin-store';
import { getActiveDiscountForProperty } from './seller-ecosystem-store';
import { serverDb } from './supabase-server';

function mapDbRowToProperty(
  row: Record<string, any>,
  approvedEmails: Set<string>,
  assignedPropertyIds: Set<string>,
  evidenceMap: Map<string, number>
): DiscoverProperty {
  const details = (row.details ?? {}) as Record<string, any>;
  const baseMatch = listings.find((l) => l.id === row.id);
  const sampleMatch = [...SAMPLE_DISCOVER_PLOTS, ...SAMPLE_DISCOVER_VILLAS].find(
    (s) => s.id === row.id
  );
  const isSample = Boolean(row.sample);
  const sellerEmail = String(row.seller_id ?? details.sellerEmail ?? '')
    .trim()
    .toLowerCase();

  const isLiveApproved =
    !isSample &&
    ((sellerEmail && approvedEmails.has(sellerEmail)) || assignedPropertyIds.has(String(row.id)));

  const evidenceCount = evidenceMap.get(String(row.id)) ?? 0;

  const combined: DiscoverInputLike = {
    ...(baseMatch ?? {}),
    ...(sampleMatch ?? {}),
    id: String(row.id),
    name: String(row.name),
    district: String(row.district),
    locality: String(row.locality),
    kind: row.kind ?? 'plot',
    status: row.status ?? 'Available',
    price: Number(row.price ?? 0),
    area: Number(row.area ?? details.area ?? 1200),
    width: Number(row.plot_width_ft ?? details.width ?? baseMatch?.width ?? 0),
    depth: Number(row.plot_depth_ft ?? details.depth ?? baseMatch?.depth ?? 0),
    facing: row.facing ?? details.facing ?? baseMatch?.facing ?? 'East',
    bedrooms: row.bedrooms ?? details.bedrooms ?? baseMatch?.bedrooms,
    bathrooms: row.bathrooms ?? details.bathrooms ?? baseMatch?.bathrooms,
    balconies: row.balconies ?? details.balconies ?? sampleMatch?.balconies,
    floors: row.floors ?? details.floors ?? baseMatch?.floors,
    floorPreference: row.floor_preference ?? details.floorPreference,
    builtUpArea: row.built_up_area ?? details.builtUpArea ?? baseMatch?.builtUpArea,
    roadWidthFt: row.road_width_ft ?? details.roadWidthFt ?? baseMatch?.roadWidthFt,
    purpose: row.purpose ?? details.purpose ?? sampleMatch?.purpose ?? 'Buy',
    furnishing: row.furnishing_status ?? details.furnishing ?? sampleMatch?.furnishing,
    construction: row.construction_status ?? details.construction ?? sampleMatch?.construction,
    propertyAge: row.property_age ?? details.propertyAge ?? sampleMatch?.propertyAge,
    ownershipType: row.ownership_type ?? details.ownershipType ?? sampleMatch?.ownershipType,
    listedBy: row.listed_by ?? details.listedBy ?? sampleMatch?.listedBy,
    parkingType: row.parking_type ?? details.parkingType ?? sampleMatch?.parkingType,
    parkingCapacity: row.parking_capacity ?? details.parkingCapacity ?? sampleMatch?.parkingCapacity,
    cornerPlot: row.corner_plot ?? details.cornerPlot ?? sampleMatch?.cornerPlot,
    landUse: row.land_use ?? details.landUse ?? sampleMatch?.landUse,
    privateGarden: row.private_garden ?? details.privateGarden ?? sampleMatch?.privateGarden,
    privatePool: row.private_pool ?? details.privatePool ?? sampleMatch?.privatePool,
    liftAvailable: row.lift_available ?? details.liftAvailable ?? sampleMatch?.liftAvailable,
    gatedCommunity: row.gated_community ?? details.gatedCommunity ?? sampleMatch?.gatedCommunity,
    powerBackup: row.power_backup ?? details.powerBackup ?? sampleMatch?.powerBackup,
    distanceWorkplaceKm:
      row.distance_workplace_km ?? details.distanceWorkplaceKm ?? sampleMatch?.distanceWorkplaceKm,
    distanceMetroKm:
      row.distance_metro_km ?? details.distanceMetroKm ?? sampleMatch?.distanceMetroKm,
    distanceAirportKm:
      row.distance_airport_km ?? details.distanceAirportKm ?? sampleMatch?.distanceAirportKm,
    nearbySchools: row.nearby_schools ?? details.nearbySchools ?? sampleMatch?.nearbySchools,
    nearbyHospitals: row.nearby_hospitals ?? details.nearbyHospitals ?? sampleMatch?.nearbyHospitals,
    nearbyMalls: row.nearby_malls ?? details.nearbyMalls ?? sampleMatch?.nearbyMalls,
    publicTransport: row.public_transport ?? details.publicTransport ?? sampleMatch?.publicTransport,
    waterSupply: row.water_supply ?? details.waterSupply ?? sampleMatch?.waterSupply,
    approvalAuthority:
      row.approval_authority ?? details.approvalAuthority ?? sampleMatch?.approvalAuthority,
    reraRegistered: row.rera_registered ?? details.reraRegistered ?? sampleMatch?.reraRegistered,
    buildingPermitStatus: isSample
      ? row.building_permit_status ?? details.buildingPermitStatus ?? sampleMatch?.buildingPermitStatus ?? 'Unknown'
      : row.building_permit_status ?? details.buildingPermitStatus ?? (evidenceCount >= 1 ? 'Verified' : 'Pending'),
    encumbranceStatus: isSample
      ? row.encumbrance_status ?? details.encumbranceStatus ?? sampleMatch?.encumbranceStatus ?? 'Unknown'
      : row.encumbrance_status ?? details.encumbranceStatus ?? (evidenceCount >= 2 ? 'Verified' : 'Pending'),
    loanAvailable: row.loan_available ?? details.loanAvailable ?? sampleMatch?.loanAvailable,
    litigationStatus:
      row.litigation_status ?? details.litigationStatus ?? sampleMatch?.litigationStatus,
    vastuCompliant: row.vastu_compliant ?? details.vastuCompliant ?? sampleMatch?.vastuCompliant,
    floodRisk: row.flood_risk ?? details.floodRisk ?? sampleMatch?.floodRisk,
    noiseLevel: row.noise_level ?? details.noiseLevel ?? sampleMatch?.noiseLevel,
    airQuality: row.air_quality ?? details.airQuality ?? sampleMatch?.airQuality,
    naturalLighting:
      row.natural_lighting ?? details.naturalLighting ?? sampleMatch?.naturalLighting,
    ventilation: row.ventilation ?? details.ventilation ?? sampleMatch?.ventilation,
    futureExpansion:
      row.future_expansion ?? details.futureExpansion ?? sampleMatch?.futureExpansion,
    monthlyMaintenance:
      row.monthly_maintenance ?? details.monthlyMaintenance ?? sampleMatch?.monthlyMaintenance,
    estimatedRentalIncome:
      row.estimated_rental_income ??
      details.estimatedRentalIncome ??
      sampleMatch?.estimatedRentalIncome,
    estimatedExtraCosts:
      row.registration_extra_cost ??
      details.estimatedExtraCosts ??
      sampleMatch?.estimatedExtraCosts,
    constructionFeasibility:
      row.construction_feasibility ??
      details.constructionFeasibility ??
      sampleMatch?.constructionFeasibility,
    negotiable: row.negotiable ?? details.negotiable ?? sampleMatch?.negotiable,
    virtualTourUrl: row.virtual_tour_url ?? details.virtualTourUrl ?? sampleMatch?.virtualTourUrl,
    tour: row.virtual_tour_url ?? details.tour ?? sampleMatch?.tour,
    coordinates:
      row.latitude && row.longitude
        ? { lat: Number(row.latitude), lng: Number(row.longitude) }
        : details.coordinates ?? sampleMatch?.coordinates,
    image: baseMatch?.image ?? sampleMatch?.image ?? details.image ?? '/images/home/residential-plot.jpg',
    description:
      String(details.description ?? baseMatch?.description ?? sampleMatch?.description ?? 'Telangana property listing.'),
    highlights: details.highlights ?? baseMatch?.highlights ?? sampleMatch?.highlights ?? [],
    amenities: details.amenities ?? baseMatch?.amenities ?? sampleMatch?.amenities ?? [],
    sellerEmail,
    sellerId: row.seller_id ? String(row.seller_id) : undefined,
    verifiedSeller: isSample
      ? Boolean(row.demo_seller_verified ?? sampleMatch?.verifiedSeller)
      : isLiveApproved,
    verifiedSellerSource: isSample
      ? Boolean(row.demo_seller_verified ?? sampleMatch?.verifiedSeller)
        ? 'sample-demo'
        : 'unverified'
      : isLiveApproved
        ? 'admin-approved'
        : 'unverified',
    sample: isSample,
    sampleLabel: isSample ? 'Fictional Sample' : 'Verified Listing',
  };

  return {...normalizeBaseListing(combined, approvedEmails),listedAt:row.created_at};
}

let cachedDbFetch: { timestamp: number; items: DiscoverProperty[] } | null = null;

export async function loadDiscoverCatalog(clientProductionListings: Listing[] = []): Promise<{
  items: DiscoverProperty[];
  source: 'supabase+samples' | 'samples-catalog';
  approvedSellerCount: number;
}> {
  const registrations = listSellerRegistrations();
  const approvedEmails = new Set(
    registrations
      .filter(
        (r) =>
          r.status === 'Accepted' &&
          r.accountStatus !== 'Suspended' &&
          r.accountStatus !== 'Blocked' &&
          r.accountStatus !== 'Deactivated'
      )
      .map((r) => r.email.toLowerCase())
  );
  const restrictedSellerEmails = new Set(
    registrations
      .filter((r) => r.accountStatus === 'Suspended' || r.accountStatus === 'Blocked')
      .map((r) => r.email.toLowerCase())
  );
  const adminCustomProps = getAdminCustomProperties();
  const propertyOverrides = getPropertyOverridesMap();

  let dbItems: DiscoverProperty[] = [];
  let source: 'supabase+samples' | 'samples-catalog' = 'samples-catalog';

  const cacheFresh = cachedDbFetch && Date.now() - cachedDbFetch.timestamp < 15000;
  if (cacheFresh && cachedDbFetch) {
    dbItems = cachedDbFetch.items;
    if (dbItems.length > 0) source = 'supabase+samples';
  } else if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const db = await serverDb();
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000));
      const fetched = await Promise.race([
        Promise.all([
          db
            .from('properties')
            .select('*')
            .eq('publication', 'published')
            .order('created_at', { ascending: false }),
          db.from('listing_evidence').select('property_id'),
        ]),
        timeoutPromise,
      ]);

      if (fetched) {
        const [{ data: rows }, evRes] = fetched;
        if (rows && rows.length > 0) {
          source = 'supabase+samples';
          const assignedIds = new Set<string>();
          const evidenceMap = new Map<string, number>();

          for (const ev of evRes?.data ?? []) {
            const key = String(ev.property_id);
            evidenceMap.set(key, (evidenceMap.get(key) ?? 0) + 1);
          }

          for (const r of rows) {
            dbItems.push(mapDbRowToProperty(r, approvedEmails, assignedIds, evidenceMap));
          }
          cachedDbFetch = { timestamp: Date.now(), items: dbItems };
        }
      }
    } catch {
      // Fallback cleanly to local sample dataset + approved seller registry
    }
  }

  // Combine in deterministic precedence:
  // 1. Live non-sample DB listings
  // 2. Client-passed non-sample listings (not already in DB)
  // 3. Base repository sample listings (`src/lib/data.ts`) preserved verbatim
  // 4. Expanded 64 seeded Discover sample plots + villas + 6 Discover urban listings
  // 5. Any additional sample DB rows not already covered
  const byId = new Map<string, DiscoverProperty>();

  // 0. Live admin/seller approved & published properties
  for (const cp of adminCustomProps) {
    if (cp.publicationStatus !== 'Published') continue;
    if (!cp.sample && restrictedSellerEmails.has(cp.sellerEmail.toLowerCase())) continue;
    const mapped = normalizeBaseListing(
      {
        id: cp.id,
        name: cp.name,
        district: cp.district,
        locality: cp.locality,
        kind: cp.kind,
        purpose: cp.purpose,
        status: cp.availabilityStatus === 'Rented' ? 'Sold' : cp.availabilityStatus,
        price: cp.price,
        area: cp.plotAreaSqFt,
        builtUpArea: cp.builtUpAreaSqFt,
        width: cp.widthFt,
        depth: cp.depthFt,
        facing: cp.facing as any,
        roadWidthFt: cp.roadWidthFt,
        floors: cp.floors,
        bedrooms: cp.bedrooms,
        bathrooms: cp.bathrooms,
        amenities: cp.amenities,
        description: cp.description,
        image: cp.images[0] || '/images/properties/plot-corner.jpg',
        approvalAuthority: cp.approvalAuthority as any,
        reraRegistered: cp.reraRegistered,
        buildingPermitStatus: cp.buildingPermitStatus,
        encumbranceStatus: cp.encumbranceStatus,
        sellerId: cp.sellerId,
        sellerEmail: cp.sellerEmail,
        assignedAgentId: cp.assignedAgentId,
        subCategory: cp.subCategory as DiscoverProperty['subCategory'],
        furnishing: cp.furnishing,
        securityDeposit: cp.securityDeposit,
        availableFrom: cp.availableFrom,
        preferredTenant: cp.preferredTenant as DiscoverProperty['preferredTenant'],
        featured: cp.featured,
        verifiedSeller: cp.verificationStatus === 'Verified',
        verifiedSellerSource: cp.sample ? 'sample-demo' : 'admin-approved',
        sample: cp.sample,
        sampleLabel: cp.sample ? 'Fictional Sample' : 'Verified Listing',
      },
      approvedEmails
    );
    byId.set(cp.id, {...mapped,listedAt:cp.listingDate});
  }

  for (const item of dbItems.filter((x) => !x.sample)) {
    byId.set(item.id, item);
  }

  for (const item of clientProductionListings.filter((x) => !x.sample)) {
    if (!byId.has(item.id)) {
      byId.set(item.id, normalizeBaseListing(item, approvedEmails));
    }
  }

  for (const base of listings) {
    if (!byId.has(base.id)) {
      byId.set(
        base.id,
        normalizeBaseListing(
          {
            ...base,
            verifiedSeller: true,
          },
          approvedEmails
        )
      );
    }
  }

  for (const sample of [
    ...SAMPLE_DISCOVER_PLOTS,
    ...SAMPLE_DISCOVER_VILLAS,
    ...DISCOVERY_EXTRA_URBAN_LISTINGS,
    ...EXTENDED_BUY_RENT_LISTINGS,
  ]) {
    if (!byId.has(sample.id)) {
      byId.set(sample.id, normalizeBaseListing(sample, approvedEmails));
    }
  }

  for (const item of dbItems) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  // Apply admin property overrides & hide unpublished/archived/rejected items
  const finalItems: DiscoverProperty[] = [];
  for (const item of byId.values()) {
    const ov = propertyOverrides[item.id];
    if (ov?.publicationStatus && ov.publicationStatus !== 'Published') {
      continue;
    }
    if (!item.sample && item.sellerEmail && restrictedSellerEmails.has(item.sellerEmail.toLowerCase())) {
      continue;
    }
    if (ov) {
      const nextPrice = ov.price ?? item.price;
      finalItems.push({
        ...item,
        ...(ov.name !== undefined ? { name: ov.name } : {}),
        ...(ov.locality !== undefined ? { locality: ov.locality } : {}),
        ...(ov.district !== undefined ? { district: ov.district } : {}),
        ...(ov.price !== undefined
          ? {
              price: nextPrice,
              pricePerSqFt: Math.round(nextPrice / Math.max(1, item.builtUpArea || item.area)),
            }
          : {}),
        ...(ov.availabilityStatus !== undefined
          ? { status: ov.availabilityStatus === 'Rented' ? 'Sold' : ov.availabilityStatus }
          : {}),
        ...(ov.description !== undefined ? { description: ov.description } : {}),
        ...(ov.amenities !== undefined ? { amenities: ov.amenities } : {}),
        ...(ov.images && ov.images[0] ? { image: ov.images[0] } : {}),
        ...(ov.approvalAuthority !== undefined ? { approvalAuthority: ov.approvalAuthority as any } : {}),
        ...(ov.reraRegistered !== undefined ? { reraRegistered: ov.reraRegistered } : {}),
      });
    } else {
      finalItems.push(item);
    }
  }

  // Apply active property discounts and Buy/Rent metadata across all user-facing pages
  const discountedItems = finalItems.map((rawItem) => {
    const item = enrichBuyRentMetadata(rawItem);
    if (item.status !== 'Available') return item;
    const disc = getActiveDiscountForProperty(item.id);
    if (!disc) return item;
    return {
      ...item,
      price: disc.finalDiscountedPrice,
      pricePerSqFt: Math.round(disc.finalDiscountedPrice / Math.max(1, item.builtUpArea || item.area)),
      activeDiscount: {
        id: disc.id,
        title: disc.discountTitle,
        discountType: disc.discountType,
        originalPrice: disc.originalPrice,
        discountedPrice: disc.finalDiscountedPrice,
        discountPercentage: disc.discountPercentage,
        totalSavings: disc.totalSavings,
        endDateTime: disc.endDateTime,
      },
    };
  });

  return {
    items: discountedItems,
    source,
    approvedSellerCount: approvedEmails.size,
  };
}

export async function queryDiscoverProperties(
  rawFilters: Partial<DiscoverFilters> | undefined,
  extraListings: Listing[] = []
) {
  const filters = normalizeDiscoverFilters(rawFilters);
  const budgetCheck = validateBudgetBounds(filters.minBudget, filters.maxBudget);
  if (!budgetCheck.valid) {
    return {
      ok: false as const,
      status: 400,
      error: budgetCheck.message ?? 'Invalid budget range.',
    };
  }

  const maintCheck = validateBudgetBounds(filters.minMaintenance, filters.maxMaintenance);
  if (!maintCheck.valid) {
    return {
      ok: false as const,
      status: 400,
      error: 'Minimum monthly maintenance cannot exceed maximum maintenance.',
    };
  }

  const catalog = await loadDiscoverCatalog(extraListings);
  if (filters.query || filters.type !== 'All' || filters.maxBudget) {
    try {
      recordDiscoverSearchTelemetry({
        query: filters.query,
        type: filters.type,
        maxBudget: filters.maxBudget ? Number(filters.maxBudget) : undefined,
      });
    } catch {
      // ignore read-only telemetry errors
    }
  }
  const { items, budgetScopeNote } = applyDiscoverFilters(catalog.items, filters);

  const countsByKind = catalog.items.reduce(
    (acc, cur) => {
      acc[cur.kind] = (acc[cur.kind] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const localities = Array.from(new Set(catalog.items.map((x) => x.locality))).sort();
  const plotDimensions = Array.from(
    new Set(
      catalog.items
        .filter((x) => x.kind === 'plot' && x.plotDimensionsLabel)
        .map((x) => x.plotDimensionsLabel as string)
    )
  ).sort();

  return {
    ok: true as const,
    status: 200,
    data: {
      items,
      total: items.length,
      catalogTotal: catalog.items.length,
      countsByKind,
      budgetScopeNote,
      source: catalog.source,
      approvedSellerCount: catalog.approvedSellerCount,
      facets: {
        localities,
        plotDimensions,
      },
      appliedFilters: filters,
    },
  };
}
