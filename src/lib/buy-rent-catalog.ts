import { coordsForLocality, normalizeBaseListing, type DiscoverInputLike } from './discover-engine';
import type { DiscoverProperty } from './discover-types';

export type BuyCategorySlug =
  | 'all'
  | 'plots'
  | 'villas'
  | 'apartments'
  | 'independent-houses'
  | 'farm-houses'
  | 'commercial'
  | 'new-projects';

export type RentCategorySlug =
  | 'all'
  | 'apartments'
  | 'villas'
  | 'independent-houses'
  | 'pg-coliving'
  | 'commercial'
  | 'office'
  | 'shops'
  | 'farm-houses';

export const BUY_CATEGORY_OPTIONS: Array<{ slug: BuyCategorySlug; label: string }> = [
  { slug: 'all', label: 'All Properties' },
  { slug: 'plots', label: 'Plots / Land' },
  { slug: 'villas', label: 'Villas' },
  { slug: 'apartments', label: 'Apartments / Flats' },
  { slug: 'independent-houses', label: 'Independent Houses' },
  { slug: 'farm-houses', label: 'Farm Houses' },
  { slug: 'commercial', label: 'Commercial Properties' },
  { slug: 'new-projects', label: 'New Projects' },
];

export const RENT_CATEGORY_OPTIONS: Array<{ slug: RentCategorySlug; label: string }> = [
  { slug: 'all', label: 'All Rentals' },
  { slug: 'apartments', label: 'Apartments / Flats' },
  { slug: 'villas', label: 'Villas' },
  { slug: 'independent-houses', label: 'Independent Houses' },
  { slug: 'pg-coliving', label: 'PG / Co-living' },
  { slug: 'commercial', label: 'Commercial Spaces' },
  { slug: 'office', label: 'Office Spaces' },
  { slug: 'shops', label: 'Shops' },
  { slug: 'farm-houses', label: 'Farm Houses' },
];

const RAW_EXTENDED_LISTINGS: DiscoverInputLike[] = [
  // --- BUY: Apartments / Flats ---
  {
    id: 'rh-buy-apt-kokapet-01',
    name: 'Aurelia Sky Residences · 3 BHK',
    locality: 'Kokapet',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Buy',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 16500000,
    area: 2180,
    builtUpArea: 2180,
    width: 0,
    depth: 0,
    bedrooms: 3,
    bathrooms: 3,
    balconies: 2,
    floors: 18,
    floorPreference: 'Higher floor',
    facing: 'East',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    propertyAge: 'New',
    reraRegistered: true,
    approvalAuthority: 'HMDA',
    gatedCommunity: true,
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    featured: true,
    isNewProject: true,
    listedAt: '2026-12-22',
    image: '/images/home/apartments.jpg',
    description: 'High-rise 3 BHK corner residence overlooking Neopolis skyline with clubhouse, sky lounge, and dual covered parking.',
    amenities: ['Clubhouse', 'Swimming Pool', 'Lift', 'EV Charging', '24x7 Security', 'Power Backup'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-buy-apt-kondapur-02',
    name: 'Botanica Crest · 3 BHK Flat',
    locality: 'Kondapur',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Buy',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 12800000,
    area: 1840,
    builtUpArea: 1840,
    width: 0,
    depth: 0,
    bedrooms: 3,
    bathrooms: 3,
    balconies: 2,
    floors: 12,
    facing: 'North-East',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    propertyAge: '1-5 years',
    reraRegistered: true,
    approvalAuthority: 'GHMC',
    gatedCommunity: true,
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    listedAt: '2026-12-18',
    image: '/images/home/contemporary-design.jpg',
    description: 'Spacious 3 BHK apartment opposite Botanical Gardens with modular kitchen, cross ventilation, and metro access.',
    amenities: ['Gymnasium', 'Lift', 'Children Play Area', 'Power Backup', 'Landscaped Park'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-buy-apt-tellapur-03',
    name: 'Solstice Park Towers · 2 BHK',
    locality: 'Tellapur',
    district: 'Sangareddy',
    kind: 'apartment',
    purpose: 'Buy',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 8900000,
    area: 1360,
    builtUpArea: 1360,
    width: 0,
    depth: 0,
    bedrooms: 2,
    bathrooms: 2,
    balconies: 1,
    floors: 15,
    facing: 'East',
    furnishing: 'Unfurnished',
    construction: 'Under construction',
    propertyAge: 'New',
    reraRegistered: true,
    approvalAuthority: 'HMDA',
    gatedCommunity: true,
    liftAvailable: true,
    isNewProject: true,
    listedAt: '2026-12-25',
    image: '/images/home/construction-project.jpg',
    description: 'New launch RERA-registered gated tower in Tellapur ORR corridor with 72% open green cover and co-working lounge.',
    amenities: ['Co-working Lounge', 'Swimming Pool', 'Jogging Track', 'Lift', 'Solar Power'],
    sample: true,
    verifiedSeller: true,
  },

  // --- BUY: Independent Houses ---
  {
    id: 'rh-buy-house-kompally-01',
    name: 'Teakwood Courtyard Residence · 4 BHK Independent House',
    locality: 'Kompally',
    district: 'Medchal-Malkajgiri',
    kind: 'villa',
    purpose: 'Buy',
    subCategory: 'Independent Houses',
    status: 'Available',
    price: 21500000,
    area: 2700,
    builtUpArea: 3400,
    width: 45,
    depth: 60,
    bedrooms: 4,
    bathrooms: 4,
    balconies: 2,
    floors: 2,
    facing: 'North',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    propertyAge: '1-5 years',
    approvalAuthority: 'GHMC',
    reraRegistered: false,
    privateGarden: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    featured: true,
    listedAt: '2026-12-20',
    image: '/images/home/independent-house.jpg',
    description: 'Freehold G+1 independent residence on a 300 sq.yd plot with Burma teak joinery, private terrace garden, and borewell.',
    amenities: ['Private Terrace', 'Solar Water Heater', 'Covered Car Porch', 'CCTV Security', 'Vastu Compliant'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-buy-house-banjara-02',
    name: 'Road No. 12 Heritage Bungalow · 5 BHK',
    locality: 'Banjara Hills',
    district: 'Hyderabad',
    kind: 'villa',
    purpose: 'Buy',
    subCategory: 'Independent Houses',
    status: 'Available',
    price: 68000000,
    area: 4500,
    builtUpArea: 5600,
    width: 50,
    depth: 90,
    bedrooms: 5,
    bathrooms: 6,
    balconies: 3,
    floors: 3,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    propertyAge: '5-10 years',
    approvalAuthority: 'GHMC',
    privateGarden: true,
    parkingType: 'Covered',
    parkingCapacity: 4,
    featured: true,
    listedAt: '2026-12-14',
    image: '/images/home/luxury-villa.jpg',
    description: 'Signature independent residence in a quiet Banjara Hills cul-de-sac with home elevator, landscaped lawn, and staff quarters.',
    amenities: ['Home Elevator', 'Private Lawn', 'Home Theatre', '4-Car Garage', 'Power Backup'],
    sample: true,
    verifiedSeller: true,
  },

  // --- BUY: Farm Houses ---
  {
    id: 'rh-buy-farm-shankarpally-01',
    name: 'Banyan Grove Estate · 4 BHK Farm House',
    locality: 'Shankarpally',
    district: 'Rangareddy',
    kind: 'villa',
    purpose: 'Buy',
    subCategory: 'Farm Houses',
    status: 'Available',
    price: 34000000,
    area: 21780,
    builtUpArea: 4200,
    width: 110,
    depth: 198,
    bedrooms: 4,
    bathrooms: 5,
    floors: 2,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    propertyAge: '1-5 years',
    approvalAuthority: 'DTCP',
    privateGarden: true,
    privatePool: true,
    parkingType: 'Open',
    parkingCapacity: 6,
    featured: true,
    listedAt: '2026-12-21',
    image: '/images/properties/courtyard-villa.jpg',
    description: 'Half-acre gated orchard farmhouse with private plunge pool, mango & teak plantation, gazebo deck, and drip irrigation.',
    amenities: ['Private Pool', 'Orchard Lawn', 'Outdoor Gazebo', 'Caretaker Suite', 'Solar Backup'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-buy-farm-mokila-02',
    name: 'Meadowbrook Retreat · 3 BHK Weekend Farm Villa',
    locality: 'Mokila',
    district: 'Rangareddy',
    kind: 'villa',
    purpose: 'Buy',
    subCategory: 'Farm Houses',
    status: 'Available',
    price: 24500000,
    area: 10890,
    builtUpArea: 2950,
    width: 90,
    depth: 121,
    bedrooms: 3,
    bathrooms: 3,
    floors: 1,
    facing: 'North',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    approvalAuthority: 'HMDA',
    privateGarden: true,
    parkingType: 'Open',
    parkingCapacity: 4,
    listedAt: '2026-12-16',
    image: '/images/properties/terrace-villa.jpg',
    description: 'Quarter-acre weekend farm retreat 20 minutes from Financial District with wraparound veranda and organic kitchen garden.',
    amenities: ['Wraparound Veranda', 'Organic Garden', 'Barbecue Deck', 'Borewell', 'Gated Enclave'],
    sample: true,
    verifiedSeller: true,
  },

  // --- BUY: Commercial Properties & New Projects ---
  {
    id: 'rh-buy-comm-findist-01',
    name: 'Meridian Business Plaza · Grade-A Commercial Suite',
    locality: 'Financial District',
    district: 'Rangareddy',
    kind: 'office',
    purpose: 'Buy',
    subCategory: 'Commercial Properties',
    status: 'Available',
    price: 29500000,
    area: 2850,
    builtUpArea: 2850,
    width: 0,
    depth: 0,
    floors: 1,
    facing: 'East',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    reraRegistered: true,
    approvalAuthority: 'HMDA',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 4,
    seatingCapacity: 45,
    meetingRoomAvailable: true,
    internetAvailable: true,
    access24x7: true,
    featured: true,
    isNewProject: true,
    listedAt: '2026-12-26',
    image: '/images/home/commercial.jpg',
    description: 'Freehold Grade-A commercial floor plate in Financial District with high rental yield potential and 100% DG backup.',
    amenities: ['High-Speed Elevators', '100% DG Backup', '4 Reserved Bays', 'BMS Security', 'Visitor Lounge'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-buy-comm-jubilee-02',
    name: ' Galleria High-Street Retail Showroom',
    locality: 'Jubilee Hills',
    district: 'Hyderabad',
    kind: 'shop',
    purpose: 'Buy',
    subCategory: 'Commercial Properties',
    status: 'Available',
    price: 42000000,
    area: 2200,
    builtUpArea: 2200,
    width: 40,
    depth: 55,
    floors: 1,
    facing: 'North',
    furnishing: 'Unfurnished',
    construction: 'Ready to move',
    approvalAuthority: 'GHMC',
    powerBackup: true,
    parkingType: 'Open',
    parkingCapacity: 4,
    listedAt: '2026-12-19',
    image: '/images/ai-interior/rooms/commercial-space.jpg',
    description: '40-ft double-height glass frontage retail showroom on Jubilee Hills Road No. 36 ideal for luxury retail or flagship dining.',
    amenities: ['40ft Glass Frontage', 'Valet Drop-Off', 'Power Backup', 'Dedicated Signage'],
    sample: true,
    verifiedSeller: true,
  },

  // ==================== RENT CATALOG ====================
  // --- RENT: Apartments / Flats ---
  {
    id: 'rh-rent-apt-gachibowli-01',
    name: 'Myscape Loft Residences · 3 BHK Furnished Flat',
    locality: 'Gachibowli',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Rent',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 68000,
    securityDeposit: 136000,
    availableFrom: 'Immediate',
    preferredTenant: 'Family & Working Professionals',
    area: 1960,
    builtUpArea: 1960,
    width: 0,
    depth: 0,
    bedrooms: 3,
    bathrooms: 3,
    balconies: 2,
    floors: 14,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    gatedCommunity: true,
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    monthlyMaintenance: 5200,
    featured: true,
    listedAt: '2026-12-26',
    image: '/images/ai-interior/rooms/living-room.jpg',
    description: 'Designer fully furnished 3 BHK rental 5 mins from Wipro Circle with split ACs, modular appliances, and clubhouse access.',
    amenities: ['Split ACs', 'Modular Kitchen', 'Swimming Pool', 'Gym', '2 Covered Car Parks', '24x7 Security'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-apt-kondapur-02',
    name: 'Greenfield Aura · 2 BHK Semi-Furnished Apartment',
    locality: 'Kondapur',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Rent',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 36000,
    securityDeposit: 72000,
    availableFrom: 'Within 15 Days',
    preferredTenant: 'Family',
    area: 1290,
    builtUpArea: 1290,
    width: 0,
    depth: 0,
    bedrooms: 2,
    bathrooms: 2,
    balconies: 1,
    floors: 8,
    facing: 'North',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    gatedCommunity: true,
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 1,
    monthlyMaintenance: 3000,
    listedAt: '2026-12-23',
    image: '/images/home/apartments.jpg',
    description: 'Bright 2 BHK family apartment with wardrobes, modular kitchen, chimney, geysers, and walking access to schools & supermarkets.',
    amenities: ['Wardrobes', 'Lift', 'Power Backup', 'Children Play Area', 'Covered Parking'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-apt-kukatpally-03',
    name: 'Metro View Enclave · 2 BHK Unfurnished Flat',
    locality: 'Kukatpally',
    district: 'Medchal-Malkajgiri',
    kind: 'apartment',
    purpose: 'Rent',
    subCategory: 'Apartments / Flats',
    status: 'Available',
    price: 24000,
    securityDeposit: 48000,
    availableFrom: 'Immediate',
    preferredTenant: 'Any',
    area: 1150,
    builtUpArea: 1150,
    width: 0,
    depth: 0,
    bedrooms: 2,
    bathrooms: 2,
    balconies: 1,
    floors: 5,
    facing: 'East',
    furnishing: 'Unfurnished',
    construction: 'Ready to move',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 1,
    monthlyMaintenance: 2000,
    listedAt: '2026-12-20',
    image: '/images/home/sustainable-building.jpg',
    description: 'Well-ventilated 2 BHK flat 400m from Kukatpally Metro Station with municipal water and covered parking.',
    amenities: ['Lift', 'Municipal Water', 'CCTV', 'Covered Bike & Car Parking'],
    sample: true,
    verifiedSeller: true,
  },

  // --- RENT: Villas ---
  {
    id: 'rh-rent-villa-kokapet-01',
    name: 'The Courtyards at Kokapet · 4 BHK Luxury Villa',
    locality: 'Kokapet',
    district: 'Rangareddy',
    kind: 'villa',
    purpose: 'Rent',
    subCategory: 'Villas',
    status: 'Available',
    price: 145000,
    securityDeposit: 435000,
    availableFrom: 'Immediate',
    preferredTenant: 'Family',
    area: 3200,
    builtUpArea: 3850,
    width: 45,
    depth: 71,
    bedrooms: 4,
    bathrooms: 5,
    balconies: 2,
    floors: 3,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    gatedCommunity: true,
    privateGarden: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    monthlyMaintenance: 9500,
    featured: true,
    listedAt: '2026-12-27',
    image: '/images/home/luxury-villa.jpg',
    description: 'Executive triplex gated villa in Kokapet with private landscaped lawn, island kitchen, home office, and resort clubhouse.',
    amenities: ['Private Lawn', 'Clubhouse & Lap Pool', 'Island Kitchen', 'Home Office', '24x7 Security'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-villa-tellapur-02',
    name: 'Cedar Woods Gated Villa · 3 BHK',
    locality: 'Tellapur',
    district: 'Sangareddy',
    kind: 'villa',
    purpose: 'Rent',
    subCategory: 'Villas',
    status: 'Available',
    price: 78000,
    securityDeposit: 156000,
    availableFrom: 'Within 15 Days',
    preferredTenant: 'Family & Working Professionals',
    area: 2400,
    builtUpArea: 2750,
    width: 40,
    depth: 60,
    bedrooms: 3,
    bathrooms: 3,
    floors: 2,
    facing: 'North',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    gatedCommunity: true,
    privateGarden: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    monthlyMaintenance: 6200,
    listedAt: '2026-12-19',
    image: '/images/properties/terrace-villa.jpg',
    description: 'Peaceful duplex villa near Gaudium & Birla Open Minds schools with private garden sit-out and solar backup.',
    amenities: ['Tennis Court', 'Swimming Pool', 'Private Garden', 'Power Backup', 'EV Socket'],
    sample: true,
    verifiedSeller: true,
  },

  // --- RENT: Independent Houses ---
  {
    id: 'rh-rent-house-jubilee-01',
    name: 'Jubilee Enclave · 3 BHK Independent Portion',
    locality: 'Jubilee Hills',
    district: 'Hyderabad',
    kind: 'villa',
    purpose: 'Rent',
    subCategory: 'Independent Houses',
    status: 'Available',
    price: 85000,
    securityDeposit: 255000,
    availableFrom: 'Immediate',
    preferredTenant: 'Family',
    area: 2600,
    builtUpArea: 2600,
    width: 40,
    depth: 65,
    bedrooms: 3,
    bathrooms: 3,
    balconies: 2,
    floors: 2,
    facing: 'East',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    parkingType: 'Covered',
    parkingCapacity: 2,
    monthlyMaintenance: 0,
    listedAt: '2026-12-22',
    image: '/images/home/independent-house.jpg',
    description: 'Zero-maintenance independent duplex house on a quiet tree-lined street in Jubilee Hills with private gate and terrace.',
    amenities: ['Independent Gate', 'Private Terrace', '2 Covered Car Parks', 'Cauvery/Manjeera Water'],
    sample: true,
    verifiedSeller: true,
  },

  // --- RENT: PG / Co-living Spaces ---
  {
    id: 'rh-rent-pg-gachibowli-01',
    name: 'HiveStudio Co-Living · Executive Private Suite',
    locality: 'Gachibowli',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Rent',
    subCategory: 'PG / Co-living Spaces',
    status: 'Available',
    price: 18500,
    securityDeposit: 18500,
    availableFrom: 'Immediate',
    preferredTenant: 'Bachelors',
    area: 380,
    builtUpArea: 380,
    width: 0,
    depth: 0,
    bedrooms: 1,
    bathrooms: 1,
    floors: 4,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Two-wheeler',
    parkingCapacity: 1,
    monthlyMaintenance: 0,
    featured: true,
    listedAt: '2026-12-28',
    image: '/images/ai-interior/rooms/master-bedroom.jpg',
    description: 'Managed luxury co-living studio near DLF Cybercity with high-speed Wi-Fi, housekeeping, coworking lounge, and community kitchen.',
    amenities: ['300 Mbps Wi-Fi', 'Daily Housekeeping', 'Co-working Zone', 'Laundry Lounge', 'Biometric Access'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-pg-kondapur-02',
    name: 'UrbanNest Co-Living · Twin & Solo Suites',
    locality: 'Kondapur',
    district: 'Rangareddy',
    kind: 'apartment',
    purpose: 'Rent',
    subCategory: 'PG / Co-living Spaces',
    status: 'Available',
    price: 15000,
    securityDeposit: 15000,
    availableFrom: 'Immediate',
    preferredTenant: 'Bachelors',
    area: 320,
    builtUpArea: 320,
    width: 0,
    depth: 0,
    bedrooms: 1,
    bathrooms: 1,
    floors: 5,
    facing: 'North',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Two-wheeler',
    parkingCapacity: 1,
    monthlyMaintenance: 0,
    listedAt: '2026-12-24',
    image: '/images/ai-interior/styles/modern.jpg',
    description: 'Bachelor-friendly furnished co-living suite in Kondapur IT corridor with AC, ergonomic work desk, meals option, and gym.',
    amenities: ['AC & Work Desk', 'Fitness Studio', 'High-Speed Internet', 'RO Water', '24x7 Power Backup'],
    sample: true,
    verifiedSeller: true,
  },

  // --- RENT: Commercial / Office Spaces / Shops / Farm Houses ---
  {
    id: 'rh-rent-office-findist-01',
    name: ' Waverock Corridor · Plug & Play 35-Seat Office',
    locality: 'Financial District',
    district: 'Rangareddy',
    kind: 'office',
    purpose: 'Rent',
    subCategory: 'Office Spaces',
    status: 'Available',
    price: 165000,
    securityDeposit: 990000,
    availableFrom: 'Immediate',
    preferredTenant: 'Company Lease',
    area: 2400,
    builtUpArea: 2400,
    width: 0,
    depth: 0,
    bathrooms: 2,
    floors: 9,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 3,
    seatingCapacity: 35,
    meetingRoomAvailable: true,
    internetAvailable: true,
    access24x7: true,
    monthlyMaintenance: 14000,
    featured: true,
    listedAt: '2026-12-25',
    image: '/images/ai-interior/rooms/home-office.jpg',
    description: 'Turnkey Grade-A managed office with 35 workstations, 10-seater boardroom, server room, pantry, and 24x7 access.',
    amenities: ['35 Workstations', '10-Seat Boardroom', '100% DG Backup', '3 Car Bays', '24x7 Access'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-comm-begumpet-01',
    name: 'Begumpet Main Road · Commercial Floor Plate',
    locality: 'Begumpet',
    district: 'Hyderabad',
    kind: 'office',
    purpose: 'Rent',
    subCategory: 'Commercial Properties',
    status: 'Available',
    price: 115000,
    securityDeposit: 690000,
    availableFrom: 'Within 15 Days',
    preferredTenant: 'Company Lease',
    area: 2100,
    builtUpArea: 2100,
    width: 0,
    depth: 0,
    bathrooms: 2,
    floors: 3,
    facing: 'North',
    furnishing: 'Semi-furnished',
    construction: 'Ready to move',
    liftAvailable: true,
    powerBackup: true,
    parkingType: 'Covered',
    parkingCapacity: 2,
    access24x7: true,
    monthlyMaintenance: 8500,
    listedAt: '2026-12-17',
    image: '/images/home/commercial.jpg',
    description: 'Main-road commercial floor opposite Begumpet Metro suitable for clinics, design studios, or corporate regional offices.',
    amenities: ['Metro Frontage', 'Passenger Lift', 'DG Backup', 'Visitor Parking'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-shop-banjara-01',
    name: 'Banjara Avenue · Ground-Floor Retail Boutique Shop',
    locality: 'Banjara Hills',
    district: 'Hyderabad',
    kind: 'shop',
    purpose: 'Rent',
    subCategory: 'Shops',
    status: 'Available',
    price: 92000,
    securityDeposit: 552000,
    availableFrom: 'Immediate',
    preferredTenant: 'Company Lease',
    area: 980,
    builtUpArea: 980,
    width: 24,
    depth: 41,
    bathrooms: 1,
    floors: 1,
    facing: 'East',
    furnishing: 'Unfurnished',
    construction: 'Ready to move',
    powerBackup: true,
    parkingType: 'Open',
    parkingCapacity: 2,
    monthlyMaintenance: 4500,
    listedAt: '2026-12-21',
    image: '/images/ai-interior/rooms/commercial-space.jpg',
    description: 'High-visibility ground-floor retail shop on Banjara Hills Road No. 10 ideal for specialty café, boutique salon, or studio.',
    amenities: ['24ft Glass Frontage', 'Customer Parking', '3-Phase Power', 'Water Connection'],
    sample: true,
    verifiedSeller: true,
  },
  {
    id: 'rh-rent-farm-shankarpally-01',
    name: 'Palm Courtyard · Long-Lease Garden Farm House',
    locality: 'Shankarpally',
    district: 'Rangareddy',
    kind: 'villa',
    purpose: 'Rent',
    subCategory: 'Farm Houses',
    status: 'Available',
    price: 95000,
    securityDeposit: 285000,
    availableFrom: 'Within 30 Days',
    preferredTenant: 'Family',
    area: 14500,
    builtUpArea: 3100,
    width: 100,
    depth: 145,
    bedrooms: 3,
    bathrooms: 4,
    floors: 1,
    facing: 'East',
    furnishing: 'Fully furnished',
    construction: 'Ready to move',
    privateGarden: true,
    privatePool: true,
    powerBackup: true,
    parkingType: 'Open',
    parkingCapacity: 4,
    monthlyMaintenance: 6000,
    listedAt: '2026-12-15',
    image: '/images/properties/courtyard-villa.jpg',
    description: 'Serene furnished 3 BHK farmhouse available on annual residential lease with private swimming pool and landscaped lawn.',
    amenities: ['Private Swimming Pool', 'Expansive Lawn', 'Furnished Interiors', 'Caretaker Quarter'],
    sample: true,
    verifiedSeller: true,
  },
];

export const EXTENDED_BUY_RENT_LISTINGS: DiscoverProperty[] = RAW_EXTENDED_LISTINGS.map((item) => {
  const normalized = normalizeBaseListing({
    ...item,
    coordinates: coordsForLocality(item.locality),
  });
  return enrichBuyRentMetadata(normalized);
});

export function inferSubCategory(prop: DiscoverProperty): NonNullable<DiscoverProperty['subCategory']> {
  if (prop.subCategory) return prop.subCategory;
  const text = `${prop.name} ${prop.description}`.toLowerCase();
  if (text.includes('pg') || text.includes('co-living') || text.includes('coliving')) {
    return 'PG / Co-living Spaces';
  }
  if (text.includes('farm house') || text.includes('farmhouse') || text.includes('orchard')) {
    return 'Farm Houses';
  }
  if (text.includes('independent house') || text.includes('bungalow')) {
    return 'Independent Houses';
  }
  if (prop.kind === 'plot') {
    return prop.landUse === 'Commercial' ? 'Commercial Properties' : 'Plots / Land';
  }
  if (prop.kind === 'apartment') return 'Apartments / Flats';
  if (prop.kind === 'office') {
    return prop.purpose === 'Buy' ? 'Commercial Properties' : 'Office Spaces';
  }
  if (prop.kind === 'shop') {
    return prop.purpose === 'Buy' ? 'Commercial Properties' : 'Shops';
  }
  return 'Villas';
}

export function enrichBuyRentMetadata(prop: DiscoverProperty): DiscoverProperty {
  const subCategory = inferSubCategory(prop);
  const isNewProject =
    prop.isNewProject ??
    (prop.propertyAge === 'New' ||
      prop.construction === 'Under construction' ||
      prop.construction === 'Upcoming');
  const featured =
    prop.featured ??
    Boolean(
      prop.activeDiscount ||
        (!prop.sample && prop.verifiedSeller) ||
        prop.reraRegistered && prop.price >= 20000000 ||
        (prop.purpose === 'Rent' && prop.price >= 65000),
    );

  if (prop.purpose === 'Rent') {
    const months =
      subCategory === 'PG / Co-living Spaces'
        ? 1
        : prop.kind === 'office' || prop.kind === 'shop'
          ? 6
          : 2;
    return {
      ...prop,
      subCategory,
      isNewProject,
      featured,
      securityDeposit: prop.securityDeposit ?? Math.round(prop.price * months),
      availableFrom: prop.availableFrom ?? 'Immediate',
      preferredTenant:
        prop.preferredTenant ??
        (prop.kind === 'office' || prop.kind === 'shop'
          ? 'Company Lease'
          : subCategory === 'PG / Co-living Spaces'
            ? 'Bachelors'
            : 'Family & Working Professionals'),
    };
  }

  return {
    ...prop,
    subCategory,
    isNewProject,
    featured,
  };
}

export function matchesBuyCategory(prop: DiscoverProperty, category: BuyCategorySlug): boolean {
  if (category === 'all') return true;
  const sub = inferSubCategory(prop);
  switch (category) {
    case 'plots':
      return prop.kind === 'plot' || sub === 'Plots / Land';
    case 'villas':
      return sub === 'Villas' || (prop.kind === 'villa' && sub !== 'Independent Houses' && sub !== 'Farm Houses');
    case 'apartments':
      return prop.kind === 'apartment' || sub === 'Apartments / Flats';
    case 'independent-houses':
      return sub === 'Independent Houses';
    case 'farm-houses':
      return sub === 'Farm Houses';
    case 'commercial':
      return (
        prop.kind === 'office' ||
        prop.kind === 'shop' ||
        prop.landUse === 'Commercial' ||
        sub === 'Commercial Properties' ||
        sub === 'Office Spaces' ||
        sub === 'Shops'
      );
    case 'new-projects':
      return Boolean(prop.isNewProject || prop.construction === 'Under construction' || prop.construction === 'Upcoming' || prop.propertyAge === 'New');
    default:
      return true;
  }
}

export function matchesRentCategory(prop: DiscoverProperty, category: RentCategorySlug): boolean {
  if (category === 'all') return true;
  const sub = inferSubCategory(prop);
  switch (category) {
    case 'apartments':
      return (prop.kind === 'apartment' && sub !== 'PG / Co-living Spaces') || sub === 'Apartments / Flats';
    case 'villas':
      return sub === 'Villas' || (prop.kind === 'villa' && sub !== 'Independent Houses' && sub !== 'Farm Houses');
    case 'independent-houses':
      return sub === 'Independent Houses';
    case 'pg-coliving':
      return sub === 'PG / Co-living Spaces';
    case 'commercial':
      return (
        prop.kind === 'office' ||
        prop.kind === 'shop' ||
        sub === 'Commercial Properties' ||
        sub === 'Office Spaces' ||
        sub === 'Shops'
      );
    case 'office':
      return prop.kind === 'office' || sub === 'Office Spaces';
    case 'shops':
      return prop.kind === 'shop' || sub === 'Shops';
    case 'farm-houses':
      return sub === 'Farm Houses';
    default:
      return true;
  }
}
