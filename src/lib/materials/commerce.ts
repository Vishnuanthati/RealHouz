import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Query } from './database';
import { activeOffer, canonicalCategory, checkoutSchema, day, fileRef, lineSchema, priceLine, productSchema, stages,
  type Details, type Market, type Order, type Product, type Quote, type Shop } from './catalog';
import { onlineEnabled,isOnline } from './payment';
import { listBuildingProjects } from '../building-projects-store';

export class MarketError extends Error {
  constructor(message:string, readonly status=400) { super(message); }
}
export type Actor = { projects?:string[];user:string;owner:string;admin:boolean;manage:boolean;refund:boolean;support:boolean };
type MaterialRow = Omit<Product,keyof Details> & {details:string;deleted:number};
const product = ({details,...row}:MaterialRow):Product => ({...JSON.parse(details),...row});
type Encoded<T extends {details:unknown}> = Omit<T,'details'> & {details:string};
function decode<T extends {details:unknown}>(row:Encoded<T>) { return {...row,details:JSON.parse(row.details)} as T; }
export async function notify(q:Query,recipient:string,title:string,message:string) {
  await q('insert into rh_material_notifications(id,recipient,title,message,created) values(?,?,?,?,?)',[randomUUID(),recipient,title,message,new Date().toISOString()]);
}
const idSchema=z.string().min(1).max(180);
const qty=z.number().int().min(0).max(1000000);
export async function readMarket(q:Query,shops:Shop[],actor:Actor):Promise<Market> {
  const ids = new Set(shops.map(s=>s.id));
  const products = (await q<MaterialRow>('select * from rh_materials where deleted=0')).filter(p=>actor.admin || (ids.has(p.shop) && (p.active || actor.owner===p.shop))).map(product);
  const condition = actor.admin ? '' : ' where customer=? or shop=?';
  const args = actor.admin ? [] : [actor.user,actor.owner];
  const orders = (await q<Encoded<Order>>('select * from rh_material_orders'+condition+' order by created desc',args)).map(decode<Order>);
  const quotes = (await q<Encoded<Quote>>('select * from rh_material_quotes'+condition,args)).map(decode<Quote>);
  const cart = actor.user ? await q<Market['cart'][number]>('select product,quantity,saved from rh_material_cart where customer=?',[actor.user]) : [];
  const reviews = await q<Market['reviews'][number]>('select * from rh_material_reviews');
  const issues = await q<Market['issues'][number]>('select i.* from rh_material_issues i join rh_material_orders o on o.id=i.booking'+condition,args);
  const notices=actor.user ? await q<Market['notices'][number]>('select * from rh_material_notifications where recipient=? or recipient=? order by created desc limit 100',[actor.user,actor.owner]) : [];
  return {products,shops,orders,quotes,cart,reviews,issues,notices};
}

async function loadProduct(q:Query,id:string) {
  const [row]=await q<MaterialRow>('select * from rh_materials where id=? and deleted=0 for update',[id]);
  if (!row) throw new MarketError('This material is no longer listed.',404);
  return product(row);
}
function available(p:Product,n:number,shops:Shop[]) {
  if (!shops.some(s=>s.id===p.shop) || !p.active || n < p.minimum || (p.maximum && n>p.maximum) || n>p.stock-p.reserved)
    throw new MarketError('Check availability and booking limits for '+p.name+'.',409);
}
async function validateFiles(q:Query,refs:string[],owner:string,kind:string) {
  for (const ref of refs) {
    const rows=await q('select id from rh_material_files where id=? and owner=? and kind=?',[ref.split('/').pop()!,owner,kind]);
    if (!rows.length) throw new MarketError('Choose a file uploaded for this listing.');
  }
}
export async function changeMarket(q:Query,shops:Shop[],actor:Actor,input:unknown) {
  const body=z.record(z.string(),z.unknown()).parse(input);
  const action=z.string().parse(body.action);
  if (!actor.user && !actor.admin) throw new MarketError('Sign in to continue.',401);
  if(actor.admin && !['activate','deactivate','delete','stock','resolve','payment'].includes(action)) throw new MarketError('Choose an administrative marketplace action.',403);
  const ownerShop=shops.find(s=>s.id===actor.owner);
  switch(action) {
    case 'readNotices': {
      await q('update rh_material_notifications set seen=1 where recipient=? or recipient=?',[actor.user,actor.owner]);break;
    }
    case 'product': {
      if (!ownerShop) throw new MarketError('An approved shop account is required.',403);
      const details=productSchema.parse(body.details);
      if (!ownerShop.categories.includes(canonicalCategory(details.category))) throw new MarketError('Select an approved shop category.');
      await validateFiles(q,details.images,actor.user,'image');
      if(details.video) await validateFiles(q,[details.video],actor.user,'video');
      if(details.certificate) await validateFiles(q,[details.certificate],actor.user,'certificate');
      if (body.id) {
        const p=await loadProduct(q,idSchema.parse(body.id));
        if(p.shop!==actor.owner) throw new MarketError('Access denied.',403);
        if(p.revision!==body.revision) throw new MarketError('Inventory changed. Reopen the material to edit it.',409);
        if(details.offer && JSON.stringify(details.offer)!==JSON.stringify(p.offer) && activeOffer(details)) {
          const followers=await q<{customer:string}>('select customer from rh_material_cart where product=?',[p.id]);
          for(const f of followers) await notify(q,f.customer,'New material offer',details.name+' · '+details.offer.label);
        }
        if(p.reserved && p.unit!==details.unit) throw new MarketError('Complete reserved orders before changing units.');
        await q('update rh_materials set details=?,revision=revision+1 where id=?',[JSON.stringify(details),p.id]);
      } else {
        await q('insert into rh_materials(id,shop,details,stock) values(?,?,?,?)',[randomUUID(),actor.owner,JSON.stringify(details),qty.parse(body.stock)]);
      }
      break;
    }
    case 'stock': case 'activate': case 'deactivate': case 'delete': {
      const p=await loadProduct(q,idSchema.parse(body.id));
      if(!(actor.owner===p.shop || actor.manage)) throw new MarketError('Access denied.',403);
      if(action==='stock') await q('update rh_materials set stock=stock+?,revision=revision+1 where id=?',[qty.min(1).parse(body.quantity),p.id]);
      else if(action==='delete') {
        if(p.reserved) throw new MarketError('Complete or cancel reserved orders first.');
        await q('update rh_materials set deleted=1,active=0,revision=revision+1 where id=?',[p.id]);
      } else await q('update rh_materials set active=?,revision=revision+1 where id=?',[Number(action==='activate'),p.id]);
      break;
    }
    case 'cartBatch': {
      const lines=z.array(lineSchema).min(1).max(100).parse(body.lines);
      const totals=new Map<string,number>();
      for(const l of lines) totals.set(l.id,(totals.get(l.id)||0)+l.quantity);
      for(const [id,quantity] of [...totals].sort(([a],[b])=>a.localeCompare(b))) {
        await changeMarket(q,shops,actor,{action:'cart',id,quantity});
      }
      break;
    }
    case 'cart': {
      const id=idSchema.parse(body.id),quantity=qty.parse(body.quantity);
      if(!quantity) await q('delete from rh_material_cart where customer=? and product=?',[actor.user,id]);
      else {
        const p=await loadProduct(q,id);
        if(!body.saved) available(p,quantity,shops);
        await q('insert into rh_material_cart(customer,product,quantity,saved) values(?,?,?,?) on conflict(customer,product) do update set quantity=excluded.quantity,saved=excluded.saved',
        [actor.user,id,quantity,Number(body.saved===true)]);
      }
      break;
    }
    case 'checkout': {
      const form=checkoutSchema.parse(body);
      // Serialize retries of the same checkout, even when the first request has not committed.
      if (process.env.DATABASE_URL && !process.env.REALHOUZ_DATA_DIR)
        await q('select pg_advisory_xact_lock(hashtext(?))',[actor.user+form.request]);
      const existing=await q<{id:string}>('select id from rh_material_orders where customer=? and request=?',[actor.user,form.request]);
      if(existing.length) return {ids:existing.map(o=>o.id)};
      if(isOnline(form.payment) && !onlineEnabled()) throw new MarketError('Online payments are unavailable.');
      if(form.date<day()) throw new MarketError('Select today or a future delivery date.');
      if(form.project && !actor.projects?.includes(form.project) && !listBuildingProjects(actor.user).some(p=>p.id===form.project)) throw new MarketError('Select one of your saved projects.');
      let quote:Quote|undefined;
      if(form.quote) {
        const [row]=await q<Encoded<Quote>>('select * from rh_material_quotes where id=? and customer=? and status=? for update',[form.quote,actor.user,'Offered']);
        if(!row) throw new MarketError('This quotation is unavailable.');
        quote=decode<Quote>(row);
        form.lines=quote.details.lines.map(({id,quantity})=>({id,quantity}));
      }
      if(new Set(form.lines.map(l=>l.id)).size!==form.lines.length) throw new MarketError('Duplicate material.');
      let couponApplied=false;
      const groups=new Map<string,Order['details']['lines']>();
      for(const item of [...form.lines].sort((a,b)=>a.id.localeCompare(b.id))) {
        const p=await loadProduct(q,item.id);
        available(p,item.quantity,shops);
        if(form.method==='Delivery' && !p.delivery) throw new MarketError(p.name+' is pickup only.');
        const offer=activeOffer(p);
        if(form.coupon && offer?.coupon.toUpperCase()===form.coupon.trim().toUpperCase() && item.quantity>=offer.threshold) couponApplied=true;
        const price=priceLine(p,item.quantity,form.method,form.coupon,quote?.details.lines.find(l=>l.id===p.id)?.price);
        const lines=groups.get(p.shop)??[];
        lines.push({...price,id:p.id,name:p.name,unit:p.unit,quantity:item.quantity});
        groups.set(p.shop,lines);
        await q('update rh_materials set reserved=reserved+?,revision=revision+1 where id=?',[item.quantity,p.id]);
        if(p.stock-p.reserved-item.quantity<=Math.max(5,p.minimum)) await notify(q,p.shop,'Low stock',p.name+' · '+(p.stock-p.reserved-item.quantity)+' '+p.unit+' available');
        if(form.fromCart) await q('delete from rh_material_cart where product=? and customer=? and saved=0',[p.id,actor.user]);
      }
      if(form.coupon && !couponApplied) throw new MarketError('This coupon does not apply to the selected materials.');
      const ids:string[]=[];
      for(const [shop,lines] of groups) {
        if(quote) lines.forEach((line,i)=>{line.freight=form.method==='Delivery' && i===0 ? quote.details.freight??0 : 0;line.total=line.subtotal+line.tax+line.freight;});
        const id='MAT-'+randomUUID();
        const details={...form,shopName:shops.find(s=>s.id===shop)!.name,lines,total:Number(lines.reduce((sum,l)=>sum+l.total,0).toFixed(2))};
        await q('insert into rh_material_orders(id,shop,customer,request,created,status,payment,details) values(?,?,?,?,?,?,?,?)',
          [id,shop,actor.user,form.request,new Date().toISOString(),'Requested','Unpaid',JSON.stringify(details)]);
        await notify(q,shop,'New material booking',id+' · '+details.name);
        await notify(q,actor.user,'Booking requested',id+' · '+details.shopName);
        ids.push(id);
      }
      if(quote) await q('update rh_material_quotes set status=? where id=?',['Booked',quote.id]);
      return {ids};
    }
    case 'order': case 'review': case 'complaint': case 'resolve': case 'payment': {
      const [row]=await q<Encoded<Order>>('select * from rh_material_orders where id=? for update',[idSchema.parse(body.id)]);
      if(!row) throw new MarketError('Booking unavailable.',404);
      const o=decode<Order>(row),customer=o.customer===actor.user,owner=o.shop===actor.owner;
      if(action==='resolve') {
        if(!actor.support) throw new MarketError('Support access required.',403);
        await q('update rh_material_issues set resolution=? where booking=?',[z.string().trim().min(2).max(1000).parse(body.reason),o.id]);
      } else if(action==='complaint') {
        if(!customer) throw new MarketError('Access denied.',403);
        await q('insert into rh_material_issues(booking,complaint) values(?,?) on conflict(booking) do update set complaint=excluded.complaint,resolution=\'\'',[o.id,z.string().trim().min(3).max(1000).parse(body.reason)]);
      } else if(action==='payment') {
        if(isOnline(o.details.payment)) throw new MarketError('Online payments are verified by the gateway.');
        const refund=body.status==='Refunded';
        if(refund ? !(actor.refund && o.payment==='Paid') : !(owner && o.status==='Delivered' && o.payment==='Unpaid')) throw new MarketError('Payment change unavailable.',403);
        await notify(q,o.customer,refund?'Refund recorded':'Payment confirmed',o.id);
        await q('update rh_material_orders set payment=? where id=?',[refund?'Refunded':'Paid',o.id]);
      } else if(action==='review') {
        const product=idSchema.parse(body.product);
        if(!customer || o.status!=='Delivered' || !o.details.lines.some(l=>l.id===product)) throw new MarketError('Review a delivered material from your booking.');
        await q('insert into rh_material_reviews(booking,product,rating,comment) values(?,?,?,?) on conflict(booking,product) do update set rating=excluded.rating,comment=excluded.comment',
        [o.id,product,z.number().int().min(1).max(5).parse(body.rating),z.string().trim().max(1500).parse(body.comment)]);
      } else {
        const next=z.string().parse(body.status),path=stages(o.details.method),i=path.indexOf(o.status);
        const cancel=next==='Cancelled' || next==='Rejected';
        if(cancel && o.details.gatewayId) throw new MarketError('Contact support to cancel a booking with an issued payment link.');
        if(next==='Delivered' && isOnline(o.details.payment) && o.payment!=='Paid') throw new MarketError('Verify full payment before completing this delivery.');
        if(i<0 || o.status==='Delivered' || (cancel ? (i>2 || (next==='Rejected' ? !owner || i!==0 : !owner && !customer)) : !owner || path[i+1]!==next))
          throw new MarketError('This booking cannot be changed to that status.',409);
        if(next==='Rejected') o.details.reason=z.string().trim().min(2).max(500).parse(body.reason);
        if(body.date && owner) {o.details.date=z.iso.date().parse(body.date);if(o.details.date<day()) throw new MarketError('Choose today or a future date.');}
        if(cancel || next==='Delivered') for(const l of [...o.details.lines].sort((a,b)=>a.id.localeCompare(b.id))) {
          await q('update rh_materials set reserved=reserved-?,stock=stock-?,revision=revision+1 where id=?',[l.quantity,cancel?0:l.quantity,l.id]);
        }
        await notify(q,o.customer,'Material booking '+next.toLowerCase(),o.id);
        await notify(q,o.shop,'Material booking '+next.toLowerCase(),o.id);
        await q('update rh_material_orders set status=?,details=? where id=?',[next,JSON.stringify(o.details),o.id]);
      }
      break;
    }
    case 'quotation': {
      const data=z.object({lines:z.array(lineSchema).min(1).max(100),location:z.string().trim().min(3).max(500),budget:z.number().nonnegative(),date:z.iso.date(),attachment:z.union([z.literal(''),fileRef])}).parse(body);
      if(data.date<day() || new Set(data.lines.map(l=>l.id)).size!==data.lines.length) throw new MarketError('Check the required date and quantities.');
      if(data.attachment) await validateFiles(q,[data.attachment],actor.user,'requirement');
      const group=randomUUID(),groups=new Map<string,Quote['details']['lines']>();
      for(const line of data.lines) {
        const p=await loadProduct(q,line.id);
        if(!p.active || !shops.some(s=>s.id===p.shop)) throw new MarketError('Choose a listed material.');
        const lines=groups.get(p.shop)??[];
        lines.push({...line,name:p.name,unit:p.unit}); groups.set(p.shop,lines);
      }
      for(const [shop,lines] of groups) {await notify(q,shop,'New bulk quotation',data.location);await q('insert into rh_material_quotes(id,shop,customer,status,details) values(?,?,?,?,?)',[randomUUID(),shop,actor.user,'Requested',JSON.stringify({...data,lines,group})]);}
      break;
    }
    case 'respond': {
      const [row]=await q<Encoded<Quote>>('select * from rh_material_quotes where id=? and shop=? and status=? for update',[idSchema.parse(body.id),actor.owner,'Requested']);
      if(!row) throw new MarketError('Quotation unavailable.',403);
      const quote=decode<Quote>(row);
      const answer=z.object({prices:z.array(z.number().positive().max(10000000)),freight:z.number().nonnegative().max(10000000),schedule:z.iso.date()}).parse(body);
      if(answer.prices.length!==quote.details.lines.length || answer.schedule<day()) throw new MarketError('Check prices and delivery schedule.');
      quote.details.lines.forEach((l,i)=>l.price=answer.prices[i]);
      await notify(q,quote.customer,'Supplier quotation received',quote.details.location);
      Object.assign(quote.details,{freight:answer.freight,schedule:answer.schedule});
      await q('update rh_material_quotes set status=?,details=? where id=?',['Offered',JSON.stringify(quote.details),quote.id]);
      break;
    }
    default: throw new MarketError('Unknown marketplace action.');
  }
  return {ok:true};
}
