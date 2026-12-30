'use client';
import {useEffect,useState} from 'react';
import { PartnerDialog,jsonRequest } from '../agents/dialog';
import {day,formatMoney,priceLine,type Product,type Quote} from '@/lib/materials/catalog';
import {Feedback,upload,type Model} from './client';
import {useSiteShell} from '../site-shell';
export type Selection={id:string;quantity:number}[];
export function CheckoutDialog({model,initial,fromCart=false,quotation=false,offer,close}:{model:Model;initial:Selection;fromCart?:boolean;quotation?:boolean;offer?:Quote;close:()=>void}) {
  const {user}=useSiteShell(),data=model.data!;
  const [lines,setLines]=useState(initial),[method,setMethod]=useState<'Delivery'|'Pickup'>(initial.every(l=>data.products.find(p=>p.id===l.id)?.delivery)?'Delivery':'Pickup');
  const [coupon,setCoupon]=useState(''),[payment,setPayment]=useState(''),[request]=useState(()=>crypto.randomUUID());
  const [projects,setProjects]=useState<{id:string;name:string}[]>([]);
  useEffect(()=>{void jsonRequest<{projects:{id:string;name:string}[]}>('/api/materials?projects=1').then(r=>setProjects(r.projects)).catch(()=>{});},[]);
  const items=lines.map(l=>({p:data.products.find(p=>p.id===l.id),quantity:l.quantity})).filter((l):l is {p:Product;quantity:number}=>!!l.p);
  const groups=[...new Set(items.map(l=>l.p.shop))];
  const totals={cost:0,discount:0,tax:0,freight:0,total:0};
  const summaries=groups.map(shop=>{
    const entries=items.filter(l=>l.p.shop===shop).map(({p,quantity},index)=>{
      const line=priceLine(p,quantity,method,coupon,offer?.details.lines.find(l=>l.id===p.id)?.price);
      if(offer){line.freight=method==='Delivery' && index===0?offer.details.freight||0:0;line.total=line.subtotal+line.tax+line.freight;}
      totals.cost+=p.original*quantity;totals.discount+=line.discount;totals.tax+=line.tax;totals.freight+=line.freight;totals.total+=line.total;
      return {p,quantity,line};
    });return {shop,entries};
  });
  const offline=method==='Delivery'?'Cash on delivery':'Pay at shop';
  return <PartnerDialog title={quotation?'Request bulk quotation':fromCart?'Checkout':'Book materials'} onClose={close}><form className="mm" onSubmit={async e=>{
    e.preventDefault();const form=new FormData(e.currentTarget),values=Object.fromEntries(form);
    await model.run(async()=>{
      if(items.length!==lines.length)throw Error('A selected material is no longer available.');
      if(quotation) {
        const file=form.get('requirement') as File;
        await model.send({action:'quotation',lines,location:values.address,date:values.date,budget:Number(values.budget),attachment:file?.size?await upload(file,'requirement'):''});
        close();return;
      }
      const result=await model.send({...values,action:'checkout',lines,method,payment:payment||offline,request,coupon,quote:offer?.id,fromCart});
      model.setMessage('Booking requested. '+result.ids?.join(', '));close();
    },quotation?'Quotation sent to the selected suppliers.':'Booking requested. Track it in Material Bookings.');
  }}>
    {summaries.map(({shop,entries})=><section className="mm-box" key={shop}><h3>{data.shops.find(s=>s.id===shop)?.name}</h3>{entries.map(({p,quantity,line})=><div key={p.id} className="mm-row between"><div><b>{p.name}</b><p>{formatMoney(line.unitPrice)} / {p.unit} · {p.stock-p.reserved} available</p></div>
    <label>Quantity ({p.unit})<input type="number" required min={quotation?1:p.minimum} max={quotation?1000000:Math.min(p.maximum??1000000,p.stock-p.reserved)} value={quantity||''} disabled={!!offer} onChange={e=>setLines(prev=>prev.map(l=>l.id===p.id?{...l,quantity:Number(e.target.value)}:l))}/></label></div>)}<b>Shop total {formatMoney(entries.reduce((s,e)=>s+e.line.total,0))}</b></section>)}
    <div className="mm-fields">
    {!quotation && <><label>Customer name<input name="name" defaultValue={user?.name} required minLength={2}/></label><label>Mobile number<input name="phone" type="tel" required pattern="[+0-9 ()\-]{10,18}"/></label>
    <label>Delivery method<select value={method} onChange={e=>{setMethod(e.target.value as typeof method);setPayment('');}}><option>Pickup</option><option disabled={items.some(l=>!l.p.delivery)}>Delivery</option></select></label>
    <label>Payment method<select value={payment||offline} onChange={e=>setPayment(e.target.value)}>{[offline,...(data.online?['UPI','Online payment','Advance payment']:[])].map(x=><option key={x}>{x}</option>)}</select></label></>}
    <label>{quotation||method==='Delivery'?'Construction site address':'Site address (optional)'}<input name="address" defaultValue={offer?.details.location||new URLSearchParams(location.search).get('location')||''} required={quotation||method==='Delivery'}/></label>
    <label>Preferred date<input name="date" type="date" required min={day()} defaultValue={offer?.details.schedule}/></label>
    {quotation?<><label>Expected budget (₹)<input name="budget" type="number" min="0" step=".01" required/></label><label>Requirement list (PDF)<input name="requirement" type="file" accept="application/pdf"/></label></>:<>
    <label>Preferred time<input name="time" type="time" required/></label><label>Coupon<input value={coupon} onChange={e=>setCoupon(e.target.value)}/></label>
    <label>Project<select name="project" defaultValue={new URLSearchParams(location.search).get('project')||''}><option value="">Independent purchase</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Construction stage<input name="stage" placeholder="e.g. Foundation"/></label><label>Additional requirements<textarea name="notes"/></label></>}
    </div>
    {!quotation && <div className="mm-box"><div className="mm-row">{[['Materials',totals.cost],['Discount',totals.discount],['Tax',totals.tax],['Delivery',totals.freight]].map(([label,v])=><span key={label}>{label} {formatMoney(Number(v))}</span>)}</div><strong>Total {formatMoney(totals.total)}</strong></div>}
    <Feedback model={model}/><div className="mm-row"><button className="primary" disabled={model.busy||!items.length}>{quotation?'Send quotation request':'Confirm booking'}</button><button type="button" onClick={close}>Close</button></div>
  </form></PartnerDialog>;
}
