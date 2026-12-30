import { z } from 'zod';
import { getCategoryDef } from '../professional-catalog';

export const categories = [...getCategoryDef('materials').subcategories];
export function canonicalCategory(value: string) {
  if (/^doors? & windows? (vendors|suppliers)$/i.test(value)) return 'Door & Window Vendors';
  return categories.find(c => c.toLowerCase() === value.toLowerCase()) || '';
}
export const units: Record<string, string[]> = {
  'Cement Suppliers': ['bag', 'kg'], 'Steel Suppliers': ['kg','tonne','piece'],
  'Sand Suppliers': ['tonne','cu ft','load'], 'Brick Suppliers': ['piece','pallet'],
  'Tile Suppliers': ['sq ft','box'], 'Granite & Marble Vendors': ['sq ft','slab'],
  'Paint Dealers': ['litre','can'], 'Electrical Vendors': ['piece','metre','coil'],
  'Plumbing Suppliers': ['piece','metre','set'], 'Roofing Material Suppliers': ['sq ft','sheet','piece'],
  'Waterproofing Material Suppliers': ['kg','litre','roll']
};
const short = z.string().trim().max(180);
const money = z.number().min(0).max(10000000).multipleOf(0.01);
const count = z.number().int().min(1).max(1000000);
export const fileRef = z.string().regex(/^\/api\/materials\/files\/[a-f0-9-]{36}$/);
export const offerSchema = z.object({
  label: short.min(1), kind: z.enum(['Percentage','Fixed amount','Free delivery']),
  value: money, threshold: count, start: z.iso.date(), end: z.iso.date(), coupon: short
}).refine(o => o.start <= o.end && (o.kind !== 'Percentage' || o.value <= 100), 'Check the offer dates and value.');
export const productSchema = z.object({
  name: short.min(1), category: short.refine(v => !!canonicalCategory(v), 'Choose a material category.'),
  brand: short, grade: short, specifications: z.record(short,z.string().max(500)), description: z.string().max(2500),
  original: money, price: money.positive(), unit: short.min(1), minimum: count, maximum: count.nullable(),
  bulkPrice: money.nullable(), bulkQuantity: count.nullable(), tax: z.number().min(0).max(100),
  delivery: z.boolean(), freight: money, eta: short, policy: z.string().max(1500),
  images: z.array(fileRef).max(6), video: fileRef.nullable(), certificate: fileRef.nullable(),
  offer: offerSchema.nullable()
}).superRefine((p, ctx) => {
  if (p.original < p.price) {
    ctx.addIssue({
      code: 'custom',
      path: ['price'],
      message: 'Selling price cannot be greater than original price.',
    });
  }
  if (p.maximum !== null && p.maximum < p.minimum) {
    ctx.addIssue({
      code: 'custom',
      path: ['maximum'],
      message: 'Maximum booking quantity must be at least the minimum booking quantity.',
    });
  }
  if (p.bulkPrice !== null && p.bulkQuantity === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['bulkQuantity'],
      message: 'Enter a bulk quantity threshold when bulk unit price is set.',
    });
  }
  if (p.bulkQuantity !== null && p.bulkPrice === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['bulkPrice'],
      message: 'Enter a bulk unit price when bulk quantity threshold is set.',
    });
  }
  if (p.bulkPrice !== null && p.bulkPrice <= 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['bulkPrice'],
      message: 'Bulk unit price must be greater than 0.',
    });
  }
  if (p.bulkPrice !== null && p.bulkPrice > p.price) {
    ctx.addIssue({
      code: 'custom',
      path: ['bulkPrice'],
      message: 'Bulk unit price cannot exceed the selling price.',
    });
  }
});
export type Details = z.infer<typeof productSchema>;
export type Product = Details & {id:string;shop:string;stock:number;reserved:number;active:number;revision:number};
export type Shop = {id:string;name:string;owner:string;city:string;locality:string;address:string;phone:string;areas:string[];categories:string[];description:string;hours:string;photo:string;banner:string;lat:number|null;lng:number|null;sample?:boolean};
export const day = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
export function activeOffer(p: Details) { const o = p.offer; return o && o.start <= day() && o.end >= day() ? o : null; }
const round = (v:number) => Math.round((v + Number.EPSILON)*100)/100;
export function priceLine(p: Details, qty:number, method:string, coupon:string, quotedPrice?:number) {
  const offer = activeOffer(p);
  const eligible = offer && qty >= offer.threshold && (!offer.coupon || offer.coupon.toUpperCase() === coupon.trim().toUpperCase());
  let unitPrice = quotedPrice ?? (p.bulkPrice && p.bulkQuantity && qty >= p.bulkQuantity ? p.bulkPrice : p.price);
  if (eligible && quotedPrice === undefined) {
    if (offer.kind === 'Percentage') unitPrice *= 1-offer.value/100;
    if (offer.kind === 'Fixed amount') unitPrice = Math.max(0,unitPrice-offer.value);
  }
  unitPrice = round(unitPrice);
  const subtotal = round(unitPrice * qty), tax = round(subtotal*p.tax/100);
  const freight = method === 'Delivery' && !(eligible && offer.kind === 'Free delivery') ? p.freight : 0;
  return {unitPrice, subtotal, discount:round(p.original*qty-subtotal),tax,freight,total:round(subtotal+tax+freight)};
}
export const formatMoney = (n:number) => n.toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
export const stages = (method:string) => ['Requested','Supplier confirmed','Order confirmed','Preparing materials',...(method === 'Delivery' ? ['Dispatched','Out for delivery'] : ['Ready for pickup']),'Delivered'];
export const lineSchema=z.object({id:short.min(1),quantity:count});
export const checkoutSchema=z.object({
  request:z.uuid(),lines:z.array(lineSchema).min(1).max(100),name:short.min(2),
  phone:z.string().regex(/^\+?[\d ()-]{10,18}$/).refine(v=>v.replace(/\D/g,'').length>=10,'Enter a valid mobile number.'),
  method:z.enum(['Delivery','Pickup']),address:z.string().trim().max(500),date:z.iso.date(),time:short.min(1),
  payment:z.enum(['Cash on delivery','Pay at shop','UPI','Online payment','Advance payment']),coupon:short,notes:z.string().max(1500),project:short,stage:short,quote:short.optional(),fromCart:z.boolean()
}).refine(v=>v.method==='Pickup' || v.address.length>=5,'Enter the construction site address.')
.refine(v=>!['Cash on delivery','Pay at shop'].includes(v.payment) || (v.method==='Pickup')===(v.payment==='Pay at shop'),'Choose the payment method for this delivery option.');
export type Checkout = z.infer<typeof checkoutSchema>;
export type OrderLine = ReturnType<typeof priceLine> & {id:string;name:string;unit:string;quantity:number};
export type Order = {id:string;customer:string;shop:string;status:string;payment:string;created:string;details:Omit<Checkout,'lines'> & {shopName:string;lines:OrderLine[];total:number;reason?:string;gatewayId?:string;paidAmount?:number}};
export type Quote = {id:string;shop:string;customer:string;status:string;details:{group:string;lines:{id:string;quantity:number;name:string;unit:string;price?:number}[];location:string;budget:number;date:string;attachment:string;freight?:number;schedule?:string}};
export type Review = {booking:string;product:string;rating:number;comment:string};
export type Issue = {booking:string;complaint:string;resolution:string};
export type Notice = {id:string;recipient:string;title:string;message:string;created:string;seen:number};
export type Market = {notices:Notice[];shops:Shop[];products:Product[];orders:Order[];quotes:Quote[];reviews:Review[];issues:Issue[];cart:{product:string;quantity:number;saved:number}[]};
