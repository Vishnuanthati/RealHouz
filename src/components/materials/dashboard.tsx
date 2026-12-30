'use client';
import {useState} from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react';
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
 const SHOP_TABS = [
   'Overview',
   'My Shop',
   'My Materials',
   'Bookings & Orders',
   'Inventory',
   'Quotation Requests',
   'Delivery Management',
   'Payments',
   'Customer Reviews',
   'Notifications',
   'Profile & Settings',
 ] as const;

 return <section className="mm mm-panel space-y-5">
 <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-xs">
   <div>
     <h1 className="!m-0 text-xl font-bold tracking-tight text-[#926C15] sm:text-2xl">
       {shop?.name || profile.companyName}
     </h1>
     <p className="!m-0 text-xs font-semibold text-[#6B5E48]">
       Shop Owner Dashboard
     </p>
   </div>
 </div>

 <nav
   aria-label="Shop dashboard"
   className="flex w-full items-center gap-1 overflow-x-auto border-b border-[#E6DEC8] bg-white px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
 >
   {SHOP_TABS.map((t) => {
     const active = tab === t;
     return (
       <button
         key={t}
         type="button"
         aria-pressed={active}
         onClick={() => setTab(t)}
         className={`relative shrink-0 whitespace-nowrap px-3.5 py-3 text-xs font-semibold transition-all duration-200 ${
           active
             ? 'bg-[#FAF5E4]/70 text-[#926C15]'
             : 'text-[#6B5E48] hover:bg-[#FAF7EF] hover:text-[#1C1710]'
         }`}
       >
         {t}
         <span
           aria-hidden="true"
           className={`absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#926C15] transition-transform duration-200 ${
             active ? 'scale-x-100' : 'scale-x-0'
           }`}
         />
       </button>
     );
   })}
 </nav>

 <Feedback model={m}/>{d&&shop&&<div className="mm-box space-y-4">
 {tab==='Overview'&&(()=>{
   const availableCount = products.filter(p=>p.active&&p.stock-p.reserved>=p.minimum).length;
   const outOfStockCount = products.filter(p=>p.stock-p.reserved<p.minimum).length;
   const lowOnlyCount = Math.max(0, low.length - outOfStockCount);
   const healthyCount = Math.max(0, products.length - lowOnlyCount - outOfStockCount);
   const totalPie = Math.max(healthyCount + lowOnlyCount + outOfStockCount, 1);
   const radius = 56;
   const circ = 2 * Math.PI * radius;
   const healthyLen = (healthyCount / totalPie) * circ;
   const lowLen = (lowOnlyCount / totalPie) * circ;
   const outLen = (outOfStockCount / totalPie) * circ;

   const revenueTotal = orders.reduce((s,o)=>s+(o.payment==='Paid'?o.details.total:o.payment==='Partially paid'?o.details.paidAmount||0:0),0);
   const newReqCount = orders.filter(o=>o.status==='Requested'&&o.created.slice(0,10)===day()).length;
   const pendingCount = orders.filter(o=>o.status==='Requested').length;
   const confirmedCount = orders.filter(o=>!['Cancelled','Rejected','Delivered','Requested'].includes(o.status)).length;
   const completedCount = orders.filter(o=>o.status==='Delivered').length;
   const cancelledCount = orders.filter(o=>['Cancelled','Rejected'].includes(o.status)).length;

   const barGroups = [
     { label: 'Requested', count: recent.filter(o=>o.status==='Requested').length, color: '#C5A049' },
     { label: 'Confirmed', count: recent.filter(o=>o.status==='Supplier confirmed'||o.status==='Order confirmed').length, color: '#926C15' },
     { label: 'Preparing', count: recent.filter(o=>o.status==='Preparing materials').length, color: '#76550F' },
     { label: 'In Transit', count: recent.filter(o=>['Dispatched','Ready for pickup','Out for delivery'].includes(o.status)).length, color: '#4A3F2D' },
     { label: 'Delivered', count: recent.filter(o=>o.status==='Delivered').length, color: '#1C1710' },
     { label: 'Cancelled', count: recent.filter(o=>o.status==='Cancelled'||o.status==='Rejected').length, color: '#B5A88F' },
   ];
   const maxBar = Math.max(...barGroups.map(b=>b.count), 1);

   const topCards = [
     { label: 'Revenue Received', value: formatMoney(revenueTotal), icon: IndianRupee, highlight: true },
     { label: 'Listed Materials', value: products.length, icon: Package, highlight: false },
     { label: 'Available', value: availableCount, icon: CheckCircle2, highlight: false },
     { label: 'Out of Stock', value: outOfStockCount, icon: AlertOctagon, highlight: false },
     { label: 'Low Stock Alerts', value: low.length, icon: AlertTriangle, highlight: false },
   ];

   const bookingCards = [
     { label: 'New Requests', value: newReqCount, icon: Sparkles },
     { label: 'Pending Bookings', value: pendingCount, icon: Clock },
     { label: 'Confirmed', value: confirmedCount, icon: ShieldCheck },
     { label: 'Completed', value: completedCount, icon: Truck },
     { label: 'Cancelled', value: cancelledCount, icon: XCircle },
   ];

   return <div className="space-y-6">
     {/* Bold Executive KPI Cards */}
     <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
       {topCards.map(({ label, value, icon: Icon, highlight }) => (
         <div
           key={label}
           className={`group rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(146,108,21,0.14)] ${
             highlight
               ? 'border-[#76550F] bg-gradient-to-br from-[#926C15] to-[#6B4E0C] text-white shadow-[0_10px_24px_rgba(146,108,21,0.28)]'
               : 'border-[#E6DEC8] bg-gradient-to-b from-white to-[#FAF7EF]/60 shadow-[0_4px_14px_rgba(28,23,16,0.05)]'
           }`}
         >
           <div className="flex items-center justify-between gap-2">
             <span className={`text-xs font-semibold uppercase tracking-[0.06em] ${highlight ? 'text-white/85' : 'text-[#6B5E48]'}`}>{label}</span>
             <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
               highlight ? 'bg-white/15 text-white' : 'bg-[#FAF5E4] text-[#926C15]'
             }`}>
               <Icon size={18} />
             </span>
           </div>
           <strong className={`mt-4 block text-3xl font-extrabold tracking-tight tabular-nums ${highlight ? 'text-white' : 'text-[#1C1710]'}`}>{value}</strong>
         </div>
       ))}
     </div>

     {/* Generous Booking Status Cards */}
     <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-5">
       {bookingCards.map(({ label, value, icon: Icon }) => (
         <div
           key={label}
           className="group flex items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white px-5 py-4 shadow-[0_4px_12px_rgba(28,23,16,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#926C15]/60 hover:bg-[#FAF7EF]/50 hover:shadow-md"
         >
           <div>
             <span className="block text-xs font-semibold text-[#6B5E48]">{label}</span>
             <strong className="mt-1 block text-2xl font-extrabold text-[#1C1710] tabular-nums">{value}</strong>
           </div>
           <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBF7EC] text-[#926C15]">
             <Icon size={18} />
           </span>
         </div>
       ))}
     </div>

     {/* Larger Executive Analytics Row */}
     <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
       {/* Tall Gold-Gradient Bar Chart */}
       <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-[0_6px_20px_rgba(28,23,16,0.05)] lg:col-span-2">
         <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EAE0] pb-4">
           <div>
             <strong className="block text-base font-bold text-[#1C1710]">
               Booking Pipeline
             </strong>
             <span className="text-xs text-[#6B5E48]">
               {recent.length} total booking{recent.length === 1 ? '' : 's'} · Last {period} days
             </span>
           </div>
           <select
             value={period}
             onChange={e=>setPeriod(Number(e.target.value))}
             className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] px-3.5 py-2 text-xs font-semibold text-[#1C1710] focus:border-[#926C15] focus:outline-none"
           >
             {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}
           </select>
         </div>

         <div className="relative h-72 px-3 pb-2">
           <div className="pointer-events-none absolute inset-x-3 top-0 bottom-8 flex flex-col justify-between">
             {[0,1,2,3,4].map(i=><div key={i} className="border-t border-dashed border-[#E8E0CE]"/>)}
           </div>
           <div className="relative flex h-full items-end justify-around gap-5">
             {barGroups.map((bar) => {
               const pct = bar.count === 0 ? 5 : Math.max(12, Math.round((bar.count / maxBar) * 100));
               return (
                 <div key={bar.label} className="group flex h-full flex-1 flex-col items-center justify-end">
                   <span className="mb-2 text-sm font-bold text-[#1C1710] tabular-nums">
                     {bar.count}
                   </span>
                   <div className="flex h-[calc(100%-52px)] w-full max-w-[56px] items-end">
                     <div
                       className="w-full rounded-t-lg shadow-[0_6px_14px_rgba(146,108,21,0.18)] transition-all duration-500 group-hover:brightness-110"
                       style={{ height: `${pct}%`, background: `linear-gradient(180deg, ${bar.color} 0%, #5B430C 100%)` }}
                     />
                   </div>
                   <span className="mt-2.5 truncate text-xs font-semibold text-[#6B5E48]">{bar.label}</span>
                 </div>
               );
             })}
           </div>
         </div>
       </div>

       {/* Larger Donut Chart */}
       <div className="flex flex-col justify-between rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-[0_6px_20px_rgba(28,23,16,0.05)]">
         <div className="border-b border-[#F0EAE0] pb-4">
           <strong className="block text-base font-bold text-[#1C1710]">
             Inventory Health
           </strong>
           <span className="text-xs text-[#6B5E48]">Live distribution across materials</span>
         </div>

         <div className="relative mx-auto my-5 flex h-52 w-52 items-center justify-center">
           <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90 drop-shadow-[0_10px_18px_rgba(146,108,21,0.18)]">
             <circle cx="75" cy="75" r={radius} fill="none" stroke="#F0EAE0" strokeWidth="18" />
             {products.length > 0 && (
               <>
                 <circle
                   cx="75"
                   cy="75"
                   r={radius}
                   fill="none"
                   stroke="#1C1710"
                   strokeWidth="18"
                   strokeDasharray={`${healthyLen} ${circ}`}
                   strokeDashoffset={0}
                   className="transition-all duration-700"
                 />
                 <circle
                   cx="75"
                   cy="75"
                   r={radius}
                   fill="none"
                   stroke="#B88E26"
                   strokeWidth="18"
                   strokeDasharray={`${lowLen} ${circ}`}
                   strokeDashoffset={-healthyLen}
                   className="transition-all duration-700"
                 />
                 <circle
                   cx="75"
                   cy="75"
                   r={radius}
                   fill="none"
                   stroke="#C9BFA9"
                   strokeWidth="18"
                   strokeDasharray={`${outLen} ${circ}`}
                   strokeDashoffset={-(healthyLen + lowLen)}
                   className="transition-all duration-700"
                 />
               </>
             )}
           </svg>
           <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
             <strong className="text-3xl font-extrabold text-[#1C1710] tabular-nums">{products.length}</strong>
             <span className="text-xs font-semibold uppercase tracking-wider text-[#6B5E48]">Materials</span>
           </div>
         </div>

         <div className="space-y-2 border-t border-[#F0EAE0] pt-4 text-xs">
           {[
             { label: 'Healthy Stock', count: healthyCount, dot: 'bg-[#1C1710]' },
             { label: 'Low Stock', count: lowOnlyCount, dot: 'bg-[#B88E26]' },
             { label: 'Out of Stock', count: outOfStockCount, dot: 'bg-[#C9BFA9]' },
           ].map((row) => (
             <div key={row.label} className="flex items-center justify-between rounded-lg bg-[#FAF7EF]/60 px-3 py-2">
               <span className="inline-flex items-center gap-2 font-medium text-[#1C1710]">
                 <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} />
                 {row.label}
               </span>
               <strong className="font-bold text-[#1C1710] tabular-nums">
                 {row.count}{' '}
                 <span className="font-medium text-[#6B5E48]">
                   ({products.length ? Math.round((row.count / products.length) * 100) : 0}%)
                 </span>
               </strong>
             </div>
           ))}
         </div>
       </div>
     </div>
   </div>;
 })()}
 {['My Shop','Profile & Settings'].includes(tab)&&<form key={tab} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void m.run(async()=>{
   const banner=f.get('banner') as File;
   await jsonRequest('/api/professionals/dashboard',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:f.get('description'),serviceLocations:String(f.get('areas')).split(',').map(s=>s.trim()).filter(Boolean),categoryDetails:{...profile.categoryDetails,opens:f.get('opens'),closes:f.get('closes'),latitude:f.get('lat'),longitude:f.get('lng'),banner:banner.size?await upload(banner,'image'):shop.banner}})});
 },'Shop profile saved.');}}><p>{shop.name} · {shop.owner} · {shop.phone} · {shop.address}</p><div className="mm-fields"><label>Shop description<textarea required name="description" defaultValue={shop.description}/></label>
 <label>Delivery areas<input name="areas" defaultValue={shop.areas.join(', ')}/></label><label>Opens<input name="opens" type="time" defaultValue={shop.hours.split(' – ')[0]}/></label><label>Closes<input name="closes" type="time" defaultValue={shop.hours.split(' – ')[1]}/></label>
 <label>Shop latitude<input type="number" step="any" min={-90} max={90} defaultValue={shop.lat??''} name="lat"/></label><label>Shop longitude<input type="number" step="any" min={-180} max={180} defaultValue={shop.lng??''} name="lng"/></label><label>Shop banner<input type="file" name="banner" accept="image/png,image/jpeg,image/webp"/></label></div><button className="primary" disabled={m.busy}>Save shop details</button></form>}
 {['My Materials','Inventory'].includes(tab)&&<div className="space-y-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
     <div>
       <h3 className="!m-0 text-base font-bold text-[#1C1710]">{tab}</h3>
       <span className="text-xs text-[#6B5E48]">Manage materials, stock levels, and per-material discounts</span>
     </div>
     <button
       type="button"
       onClick={()=>setEditing('new')}
       className="rounded-xl bg-[#926C15] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#76550F]"
     >
       + Add Material
     </button>
   </div>
   {!products.length&&<p className="text-xs text-[#6B5E48]">Add your first construction material.</p>}
   <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
     {products.map(p=><article key={p.id} className="mm-box rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#926C15]/50 hover:shadow-[0_12px_24px_rgba(146,108,21,0.1)]">
       <div className="flex items-start justify-between gap-2">
         <h3 className="!m-0 text-sm font-bold text-[#1C1710]">{p.name}</h3>
         {p.offer&&<span className="rounded-full bg-[#FAF5E4] px-2.5 py-0.5 text-[10px] font-bold text-[#926C15]">{p.offer.label}</span>}
       </div>
       <p className="mt-1 text-xs text-[#6B5E48]">{formatMoney(p.price)} / {p.unit} · {p.stock-p.reserved} available · {p.reserved} reserved · {p.active?'Active':'Inactive'} {low.includes(p)&&' · Low stock'}</p>
       {p.offer&&<p className="mt-1 text-[11px] text-[#926C15]">{p.offer.start} – {p.offer.end} · {activeOffer(p)?'Active offer':'Outside offer dates'}</p>}
       <div className="mm-row mt-2">
         <button type="button" onClick={()=>setEditing(p)}>Edit &amp; Discount</button>
         <button type="button" disabled={m.busy} onClick={()=>void m.act({action:p.active?'deactivate':'activate',id:p.id})}>{p.active?'Deactivate':'Activate'}</button>
         <button type="button" disabled={m.busy||!!p.reserved} onClick={()=>{if(confirm('Delete '+p.name+' from the marketplace?'))void m.act({action:'delete',id:p.id});}}>Delete</button>
       </div>
       <form className="mm-row mt-2" onSubmit={e=>{e.preventDefault();void m.act({action:'stock',id:p.id,quantity:Number(new FormData(e.currentTarget).get('quantity'))},'Stock updated.');}}><label>Restock quantity<input name="quantity" type="number" min="1" required/></label><button disabled={m.busy}>Restock</button></form>
     </article>)}
   </div>
 </div>}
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
