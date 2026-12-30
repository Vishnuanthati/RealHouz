import { marketContext,marketEndpoint } from '@/lib/materials/context';
import { MarketError,notify } from '@/lib/materials/commerce';
import { materialTransaction } from '@/lib/materials/database';
import { isOnline,onlineEnabled } from '@/lib/materials/payment';
import type { Order } from '@/lib/materials/catalog';
import { z } from 'zod';

type Link={id:string;short_url:string;reference_id:string;amount:number;currency:string;amount_paid:number;status:string};
async function gateway(path:string,body?:object) {
  const response=await fetch('https://api.razorpay.com/v1/payment_links'+path,{method:body?'POST':'GET',cache:'no-store',
    signal:AbortSignal.timeout(8000),headers:{Authorization:'Basic '+Buffer.from(process.env.RAZORPAY_KEY_ID+':'+process.env.RAZORPAY_KEY_SECRET).toString('base64'),'Content-Type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{})});
  if(!response.ok) throw new MarketError('The payment provider could not complete this request. Try again.',502);
  return response.json();
}
export async function POST(req:Request) {
  return marketEndpoint(async()=>{
    const {actor}=await marketContext();
    if(!actor.user) throw new MarketError('Sign in to check this payment.',401);
    if(!onlineEnabled()) throw new MarketError('Online payments are unavailable.',503);
    const {id}=z.object({id:z.string().max(64)}).parse(await req.json());
    return materialTransaction(async q=>{
      const [row]=await q<Omit<Order,'details'> & {details:string}>('select * from rh_material_orders where id=? for update',[id]);
      if(!row || (row.customer!==actor.user && row.shop!==actor.owner)) throw new MarketError('Booking unavailable.',404);
      const details=JSON.parse(row.details) as Order['details'];
      if(!isOnline(details.payment) || ['Requested','Rejected','Cancelled'].includes(row.status)) throw new MarketError('The supplier must confirm this booking before payment.');
      const amount=Math.round(details.total*100);
      let link:Link;
      if(details.gatewayId) link=await gateway('/'+encodeURIComponent(details.gatewayId));
      else {
        const previous=await gateway('?reference_id='+encodeURIComponent(id));
        link=previous.payment_links?.find((l:Link)=>l.reference_id===id);
        if(!link) {
          if(row.customer!==actor.user) throw new MarketError('The customer has not started payment.');
          link=await gateway('',{amount,currency:'INR',reference_id:id,description:'RealHouz material booking',accept_partial:details.payment==='Advance payment',
            ...(details.payment==='UPI'?{upi_link:true}:{}),...(details.payment==='Advance payment'?{first_min_partial_amount:Math.max(100,Math.round(amount*0.2))}:{})});
        }
      }
      if(link.amount!==amount || link.reference_id!==id || link.currency!=='INR' || !link.id) throw new MarketError('Payment verification failed.',409);
      details.gatewayId=link.id;details.paidAmount=link.amount_paid/100;
      const status=link.status==='paid' && link.amount_paid===amount?'Paid':link.amount_paid>0?'Partially paid':'Unpaid';
      if(status!==row.payment) {await notify(q,row.customer,'Payment '+status.toLowerCase(),id);await notify(q,row.shop,'Payment '+status.toLowerCase(),id);}
      await q('update rh_material_orders set payment=?,details=? where id=?',[status,JSON.stringify(details),id]);
      return Response.json({status,url:row.customer===actor.user && ['created','partially_paid'].includes(link.status) && /^https:\/\//.test(link.short_url)?link.short_url:null});
    });
  });
}
