'use client';
import {useState} from 'react';
import {activeOffer,day,formatMoney,type Product} from '@/lib/materials/catalog';
import type {AdminProfessionalDTO,ProfessionalNotificationRecord} from '@/lib/professional-store';
import {Feedback,upload,useMarketplace,type Model} from './client';
import {Notices,OrderList,QuotationList} from './activity';
import {MaterialEditor} from './editor';
import {jsonRequest} from '../agents/dialog';
export function ShopDashboard({profile,notifications,signOut}:{profile:AdminProfessionalDTO;notifications:ProfessionalNotificationRecord[];signOut:()=>void}) {
 const m=useMarketplace(false,profile.id),d=m.data,shop=d?.shops.find(s=>s.id===d.owner);
 const [tab,setTab]=useState('Overview'),[editing,setEditing]=useState<Product|'new'|null>(null),[period,setPeriod]=useState(30);
 const products=d?.products.filter(p=>p.shop===d.owner)||[],orders=d?.orders.filter(o=>o.shop===d.owner)||[];
 const recent=orders.filter(o=>Date.now()-Date.parse(o.created)<period*86400000);
 const low=products.filter(p=>p.stock-p.reserved<=Math.max(5,p.minimum));
 return <section className="mm mm-panel"><div className="mm-row between"><div><small>{shop?.name||profile.companyName}</small><h2>Shop Owner Dashboard</h2></div><button onClick={signOut}>Sign out</button></div>
 <nav className="mm-row" aria-label="Shop dashboard">{['Overview','My Shop','My Materials','Add Materials','Bookings & Orders','Inventory','Discounts & Offers','Quotation Requests','Delivery Management','Payments','Customer Reviews','Notifications','Profile & Settings'].map(t=><button key={t} aria-pressed={tab===t} disabled={t==='Add Materials'&&!shop} onClick={()=>t==='Add Materials'?setEditing('new'):setTab(t)}>{t}</button>)}</nav>
 <Feedback model={m}/>{d&&shop&&<div className="mm-box"><h3>{tab}</h3>
 {tab==='Overview'&&<><div className="mm-grid">{[['Listed materials',products.length],['Available',products.filter(p=>p.active&&p.stock-p.reserved>=p.minimum).length],['Out of stock',products.filter(p=>p.stock-p.reserved<p.minimum).length],['New requests',orders.filter(o=>o.status==='Requested'&&o.created.slice(0,10)===day()).length],['Pending bookings',orders.filter(o=>o.status==='Requested').length],['Confirmed',orders.filter(o=>!['Cancelled','Rejected','Delivered','Requested'].includes(o.status)).length],['Completed',orders.filter(o=>o.status==='Delivered').length],['Cancelled',orders.filter(o=>['Cancelled','Rejected'].includes(o.status)).length],['Revenue received',formatMoney(orders.reduce((s,o)=>s+(o.payment==='Paid'?o.details.total:o.payment==='Partially paid'?o.details.paidAmount||0:0),0))],['Low stock',low.length]].map(([label,v])=><div className="mm-box" key={label}><small>{label}</small><h3>{v}</h3></div>)}</div>
 <label>Booking and sales activity<select value={period} onChange={e=>setPeriod(Number(e.target.value))}>{[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select></label>
 {['Requested','Supplier confirmed','Order confirmed','Preparing materials','Dispatched','Ready for pickup','Out for delivery','Delivered','Cancelled','Rejected'].map(status=>{const rows=recent.filter(o=>o.status===status);return <div key={status}><small>{status} · {rows.length} · {formatMoney(rows.reduce((s,o)=>s+o.details.total,0))}</small><meter min={0} max={Math.max(recent.length,1)} value={rows.length}/></div>;})}</>}
 {['My Shop','Profile & Settings'].includes(tab)&&<form key={tab} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void m.run(async()=>{
   const banner=f.get('banner') as File;
   await jsonRequest('/api/professionals/dashboard',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:f.get('description'),serviceLocations:String(f.get('areas')).split(',').map(s=>s.trim()).filter(Boolean),categoryDetails:{...profile.categoryDetails,opens:f.get('opens'),closes:f.get('closes'),latitude:f.get('lat'),longitude:f.get('lng'),banner:banner.size?await upload(banner,'image'):shop.banner}})});
 },'Shop profile saved.');}}><p>{shop.name} · {shop.owner} · {shop.phone} · {shop.address}</p><div className="mm-fields"><label>Shop description<textarea required name="description" defaultValue={shop.description}/></label>
 <label>Delivery areas<input name="areas" defaultValue={shop.areas.join(', ')}/></label><label>Opens<input name="opens" type="time" defaultValue={shop.hours.split(' – ')[0]}/></label><label>Closes<input name="closes" type="time" defaultValue={shop.hours.split(' – ')[1]}/></label>
 <label>Shop latitude<input type="number" step="any" min={-90} max={90} defaultValue={shop.lat??''} name="lat"/></label><label>Shop longitude<input type="number" step="any" min={-180} max={180} defaultValue={shop.lng??''} name="lng"/></label><label>Shop banner<input type="file" name="banner" accept="image/png,image/jpeg,image/webp"/></label></div><button className="primary" disabled={m.busy}>Save shop details</button></form>}
 {['My Materials','Inventory','Discounts & Offers'].includes(tab)&&<><button onClick={()=>setEditing('new')}>Add material</button>{!products.length&&<p>Add your first construction material.</p>}{products.map(p=><article key={p.id} className="mm-box"><h3>{p.name}</h3><p>{formatMoney(p.price)} / {p.unit} · {p.stock-p.reserved} available · {p.reserved} reserved · {p.active?'Active':'Inactive'} {low.includes(p)&&' · Low stock'}</p>{p.offer&&<p>{p.offer.label} · {p.offer.start} – {p.offer.end} · {activeOffer(p)?'Active offer':'Outside offer dates'}</p>}
 <div className="mm-row"><button onClick={()=>setEditing(p)}>{tab==='Discounts & Offers'?'Manage offer':'Edit'}</button><button disabled={m.busy} onClick={()=>void m.act({action:p.active?'deactivate':'activate',id:p.id})}>{p.active?'Deactivate':'Activate'}</button>
 <button disabled={m.busy||!!p.reserved} onClick={()=>{if(confirm('Delete '+p.name+' from the marketplace?'))void m.act({action:'delete',id:p.id});}}>Delete</button></div>
 <form className="mm-row" onSubmit={e=>{e.preventDefault();void m.act({action:'stock',id:p.id,quantity:Number(new FormData(e.currentTarget).get('quantity'))},'Stock updated.');}}><label>Restock quantity<input name="quantity" type="number" min="1" required/></label><button disabled={m.busy}>Restock</button></form></article>)}</>}
 {['Bookings & Orders','Delivery Management','Payments'].includes(tab)&&<OrderList scope="owner" model={m}/>}
 {tab==='Quotation Requests'&&<QuotationList scope="owner" model={m}/>}
 {tab==='Customer Reviews'&&<>{!d.reviews.some(r=>products.some(p=>p.id===r.product))&&<p>No customer reviews yet.</p>}{d.reviews.filter(r=>products.some(p=>p.id===r.product)).map(r=><p key={r.booking+r.product}>{products.find(p=>p.id===r.product)?.name} · {r.rating} / 5 · {r.comment}</p>)}</>}
 {tab==='Notifications'&&<><Notices model={m}/>{notifications.map(n=><p key={n.id}>{n.title} · {n.message}</p>)}{low.map(p=><p key={p.id}>Low stock · {p.name} · {p.stock-p.reserved} available</p>)}{orders.map(o=><p key={o.id}>{o.id} · {o.status} · {o.payment}</p>)}{d.quotes.filter(q=>q.shop===shop.id).map(q=><p key={q.id}>Quotation · {q.status} · {q.details.location}</p>)}</>}
 </div>}{shop&&editing&&<MaterialEditor close={()=>setEditing(null)} model={m} shop={shop} product={editing==='new'?undefined:editing}/>}</section>;
}
export function MarketplaceAdmin() {
 const m=useMarketplace(true),d=m.data;
 const [tab,setTab]=useState('Inventory');
 return <section className="mm mm-box"><h2>BuildConnect materials marketplace</h2><Feedback model={m}/>{d&&<><div className="mm-row">{['Inventory','Bookings & payments','Quotations','Reviews','Reports'].map(t=><button aria-pressed={tab===t} key={t} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==='Inventory'&&<><p>{d.shops.length} approved shops · {d.products.length} materials</p>{d.products.map(p=><div className="mm-box" key={p.id}><b>{p.name}</b><p>{d.shops.find(s=>s.id===p.shop)?.name||'Inactive supplier'} · {p.category} · {p.stock-p.reserved} available · {p.reserved} reserved · {formatMoney(p.price)} · {p.active?'Active':'Inactive'} · {p.offer?.label}</p>{d.manage&&<div className="mm-row"><button onClick={()=>void m.act({action:p.active?'deactivate':'activate',id:p.id})}>{p.active?'Deactivate':'Activate'}</button><button disabled={!!p.reserved} onClick={()=>{if(confirm('Remove marketplace listing?'))void m.act({action:'delete',id:p.id});}}>Remove listing</button></div>}</div>)}</>}
 {tab==='Bookings & payments'&&<OrderList scope="admin" model={m}/>}
 {tab==='Quotations'&&<QuotationList scope="admin" model={m}/>}
 {tab==='Reviews'&&<>{!d.reviews.length&&<p>No customer reviews yet.</p>}{d.reviews.map(r=><p key={r.booking+r.product}>{d.products.find(p=>p.id===r.product)?.name} · {r.rating} / 5 · {r.comment}</p>)}</>}
 {tab==='Reports'&&<><p>{d.orders.length} bookings · {d.issues.filter(i=>!i.resolution).length} open complaints</p><button onClick={()=>downloadReport(m)}>Download marketplace report</button></>}</>}</section>;
}
function downloadReport(m:Model) {
 const d=m.data!,rows=[['Booking','Supplier','Date','Status','Payment','Total (INR)'],...d.orders.map(o=>[o.id,o.details.shopName,o.created,o.status,o.payment,String(o.details.total)])];
 const csv=rows.map(row=>row.map(v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='realhouz-material-bookings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
