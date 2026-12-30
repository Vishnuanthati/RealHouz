import type { Details, Shop } from './catalog';
import type { Query } from './database';

const demoDescription = 'Sample marketplace listing using a real material brand. This is not a verified seller or live inventory; confirm supplier, price, location and stock before ordering.';

const suppliers = [
  { id: 'ultratech', name: 'UltraTech Cement — Sample listing', brand: 'UltraTech', price: 395 },
  { id: 'acc', name: 'ACC Cement — Sample listing', brand: 'ACC', price: 385 },
  { id: 'ambuja', name: 'Ambuja Cement — Sample listing', brand: 'Ambuja', price: 380 },
  { id: 'shree', name: 'Shree Cement — Sample listing', brand: 'Shree Cement', price: 370 },
  { id: 'dalmia', name: 'Dalmia Cement — Sample listing', brand: 'Dalmia', price: 375 },
  { id: 'ramco', name: 'Ramco Cement — Sample listing', brand: 'Ramco', price: 390 },
  { id: 'jsw', name: 'JSW Cement — Sample listing', brand: 'JSW', price: 365 },
  { id: 'birla', name: 'Birla Cement — Sample listing', brand: 'Birla', price: 360 },
  { id: 'penna', name: 'Penna Cement — Sample listing', brand: 'Penna', price: 355 },
  { id: 'bharathi', name: 'Bharathi Cement — Sample listing', brand: 'Bharathi', price: 350 },
] as const;

export const defaultMaterialShops: Shop[] = suppliers.map(({ id, name }) => ({
  id: `default-cement-${id}`,
  name,
  owner: '',
  city: 'Hyderabad',
  locality: '',
  address: 'Sample listing · seller location not verified',
  phone: '',
  areas: [],
  categories: ['Cement Suppliers'],
  description: demoDescription,
  hours: '',
  photo: '',
  banner: '',
  lat: null,
  lng: null,
  sample: true,
}));

export async function seedDefaultMaterials(query: Query) {
  for (const [index, supplier] of suppliers.entries()) {
    const details: Details = {
      name: `${supplier.brand} OPC 53 Grade Cement · 50 kg`,
      category: 'Cement Suppliers',
      brand: supplier.brand,
      grade: 'OPC 53',
      specifications: { 'Bag weight': '50 kg', 'Grade': 'OPC 53' },
      description: 'Sample product listing for marketplace testing. Price and availability are illustrative, not a live quote.',
      original: supplier.price,
      price: supplier.price,
      unit: 'bag',
      minimum: 1,
      maximum: null,
      bulkPrice: null,
      bulkQuantity: null,
      tax: 0,
      delivery: false,
      freight: 0,
      eta: '',
      policy: 'Sample listing; verify current product details and terms with the seller.',
      images: [],
      video: null,
      certificate: null,
      offer: null,
    };
    await query(
      'insert into rh_materials(id,shop,details,stock) values(?,?,?,?) on conflict(id) do nothing',
      [`default-cement-product-${index + 1}`, `default-cement-${supplier.id}`, JSON.stringify(details), 100],
    );
  }
}
