import { NextRequest, NextResponse } from 'next/server';
import {
  isExcludedLabourSelection,
  isValidCategoryId,
} from '@/lib/professional-catalog';
import { listPublicApprovedProfessionals } from '@/lib/professional-store';

export async function GET(req: NextRequest) {
  const categoryParam = req.nextUrl.searchParams.get('category') || undefined;
  const subcategoryParam = req.nextUrl.searchParams.get('subcategory') || undefined;

  if (categoryParam && isExcludedLabourSelection(categoryParam, subcategoryParam ? [subcategoryParam] : [])) {
    return NextResponse.json({ professionals: [] });
  }

  const category = categoryParam && isValidCategoryId(categoryParam) ? categoryParam : undefined;
  const professionals = listPublicApprovedProfessionals({
    category,
    subcategory: subcategoryParam,
  });

  return NextResponse.json({ professionals });
}
