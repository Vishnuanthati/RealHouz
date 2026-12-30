import { NextRequest, NextResponse } from 'next/server';
import {
  isExcludedLabourSelection,
  isValidCategoryId,
} from '@/lib/professional-catalog';
import { listPublicApprovedProfessionals } from '@/lib/professional-store';
import { listBuilders } from '@/lib/admin-store';
import { hydrateSharedFiles } from '@/lib/cloud-store';

export async function GET(req: NextRequest) {
  const categoryParam = req.nextUrl.searchParams.get('category') || undefined;
  const subcategoryParam = req.nextUrl.searchParams.get('subcategory') || undefined;

  if (categoryParam && isExcludedLabourSelection(categoryParam, subcategoryParam ? [subcategoryParam] : [])) {
    return NextResponse.json({ professionals: [] });
  }

  await hydrateSharedFiles(['professionals.json', 'admin-builders.json']);
  const category = categoryParam && isValidCategoryId(categoryParam) ? categoryParam : undefined;
  const professionals = listPublicApprovedProfessionals({
    category,
    subcategory: subcategoryParam,
  });

  if (!category || category === 'builders') {
    const seenIds = new Set(professionals.map((p) => p.id));
    const adminBuilders = listBuilders()
      .filter(
        (b) =>
          b.verificationStatus === 'Verified' &&
          !seenIds.has(b.id) &&
          (!subcategoryParam ||
            b.specializations.some(
              (c) => c.toLowerCase() === subcategoryParam.toLowerCase()
            ))
      )
      .map((b) => ({
        id: b.id,
        registrationId: b.id.toUpperCase(),
        category: 'builders' as const,
        primarySubcategory: b.specializations[0] || 'Residential Builders',
        subcategories: b.specializations,
        registrationType: 'Company' as const,
        fullName: b.contactPerson,
        displayName: b.companyName,
        companyName: b.companyName,
        designation: b.roleType || 'Verified Builder',
        yearsOfExperience: b.experienceYears || 8,
        servicesProvided: b.specializations,
        description: `Verified ${b.specializations.join(', ')} partner serving ${b.officeLocation}.`,
        languagesKnown: ['English', 'Telugu', 'Hindi'],
        availabilityStatus: 'Available',
        state: 'Telangana',
        district: 'Hyderabad',
        city: 'Hyderabad',
        locality: b.officeLocation,
        serviceLocations: b.serviceLocations?.length ? b.serviceLocations : [b.officeLocation],
        maxCoverageDistanceKm: 40,
        categoryDetails: {
          completedProjects: String(b.completedProjects || 12),
          chargesPerSqFt: b.minRateSqFt ? `₹${b.minRateSqFt} – ₹${b.maxRateSqFt} / sq ft` : '',
        },
        products: [],
        portfolioItems: [],
        approvalStatus: 'Approved' as const,
        accountStatus: 'Active' as const,
        submittedAt: b.updatedAt,
        approvedAt: b.updatedAt,
      }));
    return NextResponse.json({ professionals: [...professionals, ...adminBuilders] });
  }

  return NextResponse.json({ professionals });
}
