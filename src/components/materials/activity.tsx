'use client';
import {useState} from 'react';
import {day,formatMoney,stages,type Order,type Quote} from '@/lib/materials/catalog';
import {Feedback,useMarketplace,type Model} from './client';
import {CheckoutDialog} from './checkout';
import {jsonRequest} from '../agents/dialog';

function invoice(o:Order) {
  const lines=['RealHouz · Material invoice',o.id,o.details.shopName,o.created.slice(0,10),o.details.name,o.details.address,
    ...o.details.lines.map(l=>l.name+' · '+l.quantity+' '+l.unit+' × '+formatMoney(l.unitPrice)+' · tax '+formatMoney(l.tax)+' · freight '+formatMoney(l.freight)+' · '+formatMoney(l.total)),
    'Total '+formatMoney(o.details.total),'Payment '+o.payment+' · '+o.details.payment];
  const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=o.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
export function OrderList({model,scope,only}:{model:Model;scope:'customer'|'owner'|'admin';only?:string}) {
  const d=model.data!,orders=d.orders.filter(o=>(scope==='admin' || (scope==='owner'?o.shop===d.owner:o.customer===d.customer)) && (!only||only===o.status));
  return <div>{!orders.length&&<p>No material bookings here yet.</p>}{orders.map(o=>{
    const path=stages(o.details.method),index=path.indexOf(o.status),issue=d.issues.find(i=>i.booking===o.id);
    const update=(status:string,reason='',date='')=>model.act({action:'order',id:o.id,status,reason,date},'Booking updated.');
    const online=['UPI','Online payment','Advance payment'].includes(o.details.payment);
    return <details key={o.id} className="mm-box"><summary>{o.details.shopName} · {formatMoney(o.details.total)} · {o.status}</summary>
    <p>{o.id} · {new Date(o.created).toLocaleDateString('en-IN')} · {o.payment} ({o.details.payment})</p>
    <p>{o.details.name} · <a href={'tel:'+o.details.phone}>{o.details.phone}</a> · {o.details.method} · {o.details.address} · {o.details.date} {o.details.time}</p>
    {o.details.stage && <p>Construction stage · {o.details.stage}</p>}{o.details.notes && <p>{o.details.notes}</p>}{o.details.reason&&<p>{o.details.reason}</p>}
    <ul className="mm-track">{path.map((step,i)=><li key={step} className={index>=i?'done':''}>{step}</li>)}</ul>
    {o.details.lines.map(l=><p key={l.id}>{l.name} · {l.quantity} {l.unit} · {formatMoney(l.total)}</p>)}
    <div className="mm-row"><button onClick={()=>invoice(o)}>Download invoice</button>
    {scope!=='admin' && index>=0 && index<=2 && !o.details.gatewayId && <button disabled={model.busy} onClick={()=>void update('Cancelled')}>Cancel booking</button>}
    {scope==='customer' && <button disabled={model.busy} onClick={()=>void model.run(async()=>{await model.send({action:'cartBatch',lines:o.details.lines.map(({id,quantity})=>({id,quantity}))});},'Materials added to cart.')}>Reorder</button>}
    {online && scope!=='admin' && index>0 && o.payment!=='Paid' && <button disabled={model.busy} onClick={()=>void model.run(async()=>{const r=await jsonRequest<{url:string|null;status:string}>('/api/materials/payments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:o.id})});if(r.url)location.assign(r.url);},'Payment status refreshed.')}>{scope==='owner'?'Verify gateway payment':'Pay / check payment'}</button>}
    {scope==='owner' && !online && o.status==='Delivered' && o.payment==='Unpaid' && <button onClick={()=>void model.act({action:'payment',id:o.id,status:'Paid'},'Payment recorded.')}>Record payment received</button>}
    {scope==='admin' && d.refund && !online && o.payment==='Paid' && <button onClick={()=>void model.act({action:'payment',id:o.id,status:'Refunded'})}>Record offline refund</button>}</div>
    {scope==='owner' && index>=0 && index<path.length-1 && <form className="mm-row" onSubmit={e=>{e.preventDefault();void update(path[index+1],'',String(new FormData(e.currentTarget).get('date')||''));}}>
      {index<2 && <label>Confirm date<input type="date" name="date" min={day()} defaultValue={o.details.date}/></label>}<button className="primary" disabled={model.busy}>{index===0?'Accept booking':'Mark '+path[index+1]}</button></form>}
    {scope==='owner' && index===0 && <form className="mm-row" onSubmit={e=>{e.preventDefault();void update('Rejected',String(new FormData(e.currentTarget).get('reason')));}}><label>Rejection reason<input required name="reason" minLength={2}/></label><button disabled={model.busy}>Reject booking</button></form>}
    {scope==='customer' && o.status==='Delivered' && o.details.lines.map(l=><form className="mm-row" key={l.id} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void model.act({action:'review',id:o.id,product:l.id,rating:Number(f.get('rating')),comment:f.get('comment')},'Review saved.');}}><label>Rate {l.name}<select name="rating">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><label>Review<input name="comment" maxLength={1500}/></label><button disabled={model.busy}>Save review</button></form>)}
    {issue&&<p>Support · {issue.complaint} · {issue.resolution||'Open'}</p>}
    {(scope==='customer'||(scope==='admin' && d.support && issue))&&<form className="mm-row" onSubmit={e=>{e.preventDefault();void model.act({action:scope==='admin'?'resolve':'complaint',id:o.id,reason:new FormData(e.currentTarget).get('reason')});}}><label>{scope==='admin'?'Resolution':'Report an issue'}<input name="reason" required minLength={3}/></label><button disabled={model.busy}>Submit</button></form>}
    </details>;
  })}</div>;
}
export function QuotationList({model,scope}:{model:Model;scope:'customer'|'owner'|'admin'}) {
  const [offer,setOffer]=useState<Quote|null>(null),d=model.data!;
  const quotes=d.quotes.filter(q=>scope==='admin'||(scope==='owner'?q.shop===d.owner:q.customer===d.customer));
  return <>{!quotes.length&&<p>No quotation requests yet.</p>}{quotes.map(q=><article className="mm-box" key={q.id}><h3>{d.shops.find(s=>s.id===q.shop)?.name||'Supplier'} · {q.status}</h3><p>{q.details.location} · {q.details.date} · Budget {formatMoney(q.details.budget)}</p>
  {q.details.attachment&&<a href={q.details.attachment+(scope==='admin'?'?scope=admin':'')}>Download requirement list</a>}
  <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void model.act({action:'respond',id:q.id,prices:f.getAll('price').map(Number),freight:Number(f.get('freight')),schedule:f.get('schedule')},'Offer sent.');}}>
  {q.details.lines.map(l=><div key={l.id} className="mm-row"><span>{l.name} · {l.quantity} {l.unit}</span>{l.price!==undefined && <b>{formatMoney(l.price)} / {l.unit}</b>}{scope==='owner' && q.status==='Requested' && <label>Quoted unit price<input name="price" type="number" min=".01" step=".01" required/></label>}</div>)}
  {scope==='owner' && q.status==='Requested' && <div className="mm-row"><label>Transportation cost<input type="number" step=".01" min="0" name="freight" required/></label><label>Delivery date<input type="date" min={day()} name="schedule" required/></label><button disabled={model.busy}>Send offer</button></div>}</form>
  {q.details.freight!=null&&<p>Transport {formatMoney(q.details.freight)} · Delivery {q.details.schedule} · Before tax {formatMoney(q.details.lines.reduce((s,l)=>s+(l.price||0)*l.quantity,0)+q.details.freight)}</p>}
  {scope==='customer' && q.status==='Offered' && <button onClick={()=>setOffer(q)}>Accept and book</button>}</article>)}
  {offer&&<CheckoutDialog model={model} offer={offer} initial={offer.details.lines} close={()=>setOffer(null)}/>}</>;
}
export function Notices({model}:{model:Model}) {
 const rows=model.data!.notices;
 return <details><summary>Notifications ({rows.filter(r=>!r.seen).length} unread)</summary>{rows.map(n=><p key={n.id}><strong>{n.title}</strong> · {n.message}</p>)}{rows.some(r=>!r.seen)&&<button onClick={()=>void model.act({action:'readNotices'})}>Mark all read</button>}</details>;
}
export function BookingHistory({userId}:{userId:string}) {
  const model=useMarketplace(false,userId);
  return <details className="mm mm-box"><summary>Material Bookings</summary><Feedback model={model}/>{model.data&&<><Notices model={model}/><OrderList model={model} scope="customer"/><h3>Bulk quotations</h3><QuotationList model={model} scope="customer"/></>}</details>;
}
