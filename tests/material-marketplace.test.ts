import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {changeMarket,readMarket,type Actor} from '@/lib/materials/commerce';
import {materialTransaction} from '@/lib/materials/database';
import {day,type Details,type Shop} from '@/lib/materials/catalog';
import {defaultMaterialShops,seedDefaultMaterials} from '@/lib/materials/defaults';

const temp=mkdtempSync(path.join(tmpdir(),'rh-material-test-'));
const customer:Actor={user:'buyer',owner:'',admin:false,manage:false,refund:false,support:false};
const shops:Shop[]=['one','two'].map(id=>({id,name:id,owner:id,city:'Hyderabad',locality:'',address:'Shop address',phone:'',categories:['Cement Suppliers'],areas:[],description:'',hours:'',photo:'',banner:'',lat:null,lng:null}));
const owner=(id:string)=>({...customer,user:id,owner:id});
const details:Details={name:'Test material',brand:'Test',category:'Cement Suppliers',unit:'bag',original:120,price:100,minimum:1,maximum:20,bulkPrice:80,bulkQuantity:4,description:'',grade:'',specifications:{},delivery:true,eta:'2 days',freight:30,tax:10,policy:'',images:[],video:null,certificate:null,
offer:{label:'Site purchase',kind:'Percentage',value:10,threshold:2,coupon:'BUILD',start:day(),end:'2099-12-31'}};
const act=(actor:Actor,body:object)=>materialTransaction(q=>changeMarket(q,shops,actor,body));
const read=(actor:Actor)=>materialTransaction(q=>readMarket(q,shops,actor));
const form=(lines:{id:string;quantity:number}[])=>({action:'checkout',request:randomUUID(),lines,method:'Delivery',payment:'Cash on delivery',address:'Test site',name:'Test Buyer',phone:'9999999999',date:day(),time:'11:00',stage:'',project:'',notes:'',coupon:'',fromCart:true});
let a='',b='';
beforeAll(async()=>{
 vi.stubEnv('REALHOUZ_DATA_DIR',temp);
 for(const s of shops)await act(owner(s.id),{action:'product',details,stock:10});
 const d=await read(customer);
 a=d.products.find(p=>p.shop==='one')!.id;b=d.products.find(p=>p.shop==='two')!.id;
});
afterAll(()=>{vi.unstubAllEnvs();rmSync(temp,{recursive:true,force:true});});
describe('material marketplace',()=>{
 it('rejects cross-shop edits, ineligible coupons and partial checkouts without changing stock',async()=>{
  await expect(act(owner('two'),{action:'stock',id:a,quantity:5})).rejects.toThrow('Access denied');
  await expect(act(customer,{...form([{id:a,quantity:2}]),coupon:'INVALID'})).rejects.toThrow('coupon');
  await expect(act(customer,form([{id:a,quantity:3},{id:b,quantity:20}]))).rejects.toThrow('availability');
  expect((await read(customer)).products.every(p=>p.reserved===0)).toBe(true);
 });
 it('splits by shop, calculates totals, deduplicates retries, isolates history and releases reservations once',async()=>{
  await act(customer,{action:'cartBatch',lines:[{id:a,quantity:4},{id:b,quantity:2}]});
  const booking={...form([{id:a,quantity:4},{id:b,quantity:2}]),coupon:'BUILD',total:1};
  const [first,retry]=await Promise.all([act(customer,booking),act(customer,booking)]);
  expect(first.ids?.sort()).toEqual(retry.ids?.sort());
  const state=await read(customer);expect(state.orders).toHaveLength(2);expect(state.cart).toHaveLength(0);
  const order=state.orders.find(o=>o.shop==='one')!;
  expect(order.details.total).toBe(346.8);
  expect((await read({...customer,user:'another user'})).orders).toHaveLength(0);
  await expect(act(owner('two'),{action:'order',id:order.id,status:'Supplier confirmed'})).rejects.toThrow();
  for(const o of state.orders)await act(customer,{action:'order',id:o.id,status:'Cancelled'});
  await expect(act(customer,{action:'order',id:order.id,status:'Cancelled'})).rejects.toThrow();
  expect((await read(customer)).products.every(p=>p.stock===10 && p.reserved===0)).toBe(true);
 });
 it('prevents overselling, consumes reserved stock on delivery and accepts a review from the buyer',async()=>{
  const attempts=await Promise.allSettled([act(customer,form([{id:a,quantity:8}])),act(customer,form([{id:a,quantity:8}]))]);
  expect(attempts.filter(v=>v.status==='fulfilled')).toHaveLength(1);
  const o=(await read(customer)).orders.find(o=>o.status==='Requested')!;
  for(const status of ['Supplier confirmed','Order confirmed','Preparing materials','Dispatched','Out for delivery','Delivered'])await act(owner('one'),{action:'order',id:o.id,status});
  await act(customer,{action:'review',id:o.id,product:a,rating:5,comment:'Delivered'});
  const d=await read(customer);expect(d.products.find(p=>p.id===a)).toMatchObject({stock:2,reserved:0});expect(d.reviews).toHaveLength(1);
 });
 it('converts a supplier offer at its quoted price and prevents a second conversion',async()=>{
  await act(customer,{action:'quotation',lines:[{id:b,quantity:3}],location:'Test site',date:day(),budget:300,attachment:''});
  const quote=(await read(customer)).quotes[0];
  await act(owner('two'),{action:'respond',id:quote.id,prices:[65],freight:11,schedule:day()});
  const input={...form([{id:b,quantity:3}]),quote:quote.id};
  const order=await act(customer,input);
  expect((await read(customer)).orders.find(o=>o.id===order.ids![0])?.details.total).toBe(225.5);
  await expect(act(customer,{...input,request:randomUUID()})).rejects.toThrow('quotation');
 });
 it('loads ten sample cement suppliers idempotently for the marketplace',async()=>{
  const market=await materialTransaction(async q=>{
   await seedDefaultMaterials(q);
   await seedDefaultMaterials(q);
   return readMarket(q,defaultMaterialShops,customer);
  });
  expect(defaultMaterialShops).toHaveLength(10);
  expect(defaultMaterialShops.every(shop=>shop.sample&&shop.categories.includes('Cement Suppliers'))).toBe(true);
  expect(market.products).toHaveLength(10);
  expect(market.products.every(product=>product.stock===100&&product.category==='Cement Suppliers')).toBe(true);
 });
});
