'use client';
import {useEffect,useState} from 'react';
import {Package,Store,ShoppingCart,CheckCircle2} from 'lucide-react';
import {useSiteShell} from '../site-shell';
import {PartnerDialog,jsonRequest} from '../agents/dialog';
import {canonicalCategory,formatMoney,activeOffer,priceLine,type Product,type Shop} from '@/lib/materials/catalog';
import {useMarketplace,Feedback,type Model} from './client';
import {CheckoutDialog,type Selection} from './checkout';
import {comparisonIds,toggleComparison} from './comparison';
import {EstimateSelection} from './requirements';
const urlFor=(key:string,id:string)=>'/buildconnect?'+new URLSearchParams({tab:'materials',[key]:id});
function distance(shop:Shop,here:{lat:number;lng:number}|null) {
  if(!here||shop.lat===null||shop.lng===null)return null;
  const rad=Math.PI/180,a=Math.sin((shop.lat-here.lat)*rad/2)**2+Math.cos(here.lat*rad)*Math.cos(shop.lat*rad)*Math.sin((shop.lng-here.lng)*rad/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(a)));
}
export function Marketplace({category}:{category:string}) {
  const {user,openAuth}=useSiteShell(),m=useMarketplace(false,user?.id),d=m.data;
  const [view,setView]=useState('Browse Shops'),[shopId,setShop]=useState(''),[detail,setDetail]=useState(''),[tab,setTab]=useState('Shop materials');
  const [search,setSearch]=useState(''),[area,setArea]=useState(''),[brand,setBrand]=useState(''),[min,setMin]=useState(''),[max,setMax]=useState(''),[stock,setStock]=useState('All'),[rating,setRating]=useState('0'),[sort,setSort]=useState('Name');
  const [near,setNear]=useState<{lat:number;lng:number}|null>(null),[radius,setRadius]=useState(25);
  const [cart,setCart]=useState(false),[book,setBook]=useState<{items:Selection;fromCart?:boolean;quote?:boolean}|null>(null);
  const [compare,setCompare]=useState<string[]>([]),[preferences,setPreferences]=useState(''),[rank,setRank]=useState<string[]>([]),[rankLabel,setRankLabel]=useState('');
  useEffect(()=>{setShop('');setDetail('');setSearch('');setBrand('');setRank([]);setRankLabel('');},[category]);
  useEffect(()=>{const p=new URLSearchParams(location.search);setShop(p.get('shop')||'');setDetail(p.get('material')||'');setArea(p.get('location')||'');setPreferences(p.get('brief')||'');setCompare(comparisonIds());},[]);
  const login=()=>{if(!user||!d?.customer){openAuth();return false;}return true;};
  const categoryName=canonicalCategory(category),shop=d?.shops.find(s=>s.id===shopId),selected=d?.products.find(p=>p.id===detail && p.active);
  const products=d?.products.filter(p=>p.active && d.shops.some(s=>s.id===p.shop))||[];
  const scores=(ids:string[])=>{const r=d?.reviews.filter(x=>ids.includes(x.product))||[];return r.length?r.reduce((n,x)=>n+x.rating,0)/r.length:0;};
  const scoped=products.filter(p=>shop?p.shop===shop.id:p.category===categoryName);
  const groups=(d?.shops||[]).filter(s=>s.categories.includes(categoryName));
  const relevantOffers=scoped.filter(p=>activeOffer(p));
  function matchShop(s:Shop) {
    const km=distance(s,near);return (!near||(km!==null && km<=radius)) && [s.city,s.locality,s.address,...s.areas].join(' ').toLowerCase().includes(area.trim().toLowerCase());
  }
  const visible=scoped.filter(p=>{const s=d!.shops.find(s=>s.id===p.shop)!,price=priceLine(p,p.minimum,'Pickup','').unitPrice;
    return matchShop(s) && [s.name,p.name,p.brand,p.grade,...Object.values(p.specifications)].join(' ').toLowerCase().includes(search.toLowerCase()) &&
      (!brand||p.brand===brand) && (!min||price>=Number(min)) && (!max||price<=Number(max)) && (stock==='All'||(stock==='In stock')===(p.stock-p.reserved>=p.minimum)) && scores([p.id])>=Number(rating) &&
      (tab!=='Discounts & Offers'||!shop||!!activeOffer(p));}).sort((a,b)=>{
    if(rank.includes(a.id)||rank.includes(b.id))return (rank.includes(a.id)?rank.indexOf(a.id):Infinity)-(rank.includes(b.id)?rank.indexOf(b.id):Infinity);
    const price=(p:Product)=>priceLine(p,p.minimum,'Pickup','').unitPrice;
    return sort==='Price ↑'?price(a)-price(b):sort==='Price ↓'?price(b)-price(a):sort==='Rating'?scores([b.id])-scores([a.id]):a.name.localeCompare(b.name);});
  const visibleShops=groups.filter(s=>matchShop(s) && (visible.some(p=>p.shop===s.id)||(!brand&&!min&&!max&&stock==='All'&&!Number(rating)&&s.name.toLowerCase().includes(search.toLowerCase())))).sort((a,b)=>{
    const first=(s:Shop)=>visible.findIndex(p=>p.shop===s.id);
    return sort==='Name'?a.name.localeCompare(b.name):(first(a)<0?Infinity:first(a))-(first(b)<0?Infinity:first(b));});
  const begin=(items:Selection,quote=false,fromCart=false)=>{if(login()){setCart(false);setDetail('');setBook({items,quote,fromCart});}};
  function add(p:Product){if(login())void m.act({action:'cart',id:p.id,quantity:(d!.cart.find(l=>l.product===p.id&&!l.saved)?.quantity||0)+p.minimum},'Added to cart.');}
  function actions(p:Product){const unavailable=p.stock-p.reserved<p.minimum;
    return <div className="mm-row"><button onClick={()=>setDetail(p.id)}>View details</button><button aria-pressed={compare.includes(p.id)} onClick={()=>{try{setCompare(toggleComparison(p.id));}catch(e){m.setError((e as Error).message);}}}>Compare</button>
    <button disabled={unavailable||m.busy} onClick={()=>add(p)}>Add to cart</button><button className="primary" disabled={unavailable} onClick={()=>begin([{id:p.id,quantity:p.minimum}])}>Book now</button></div>;}
  function card(p:Product){const price=priceLine(p,p.minimum,'Pickup','').unitPrice,s=d!.shops.find(s=>s.id===p.shop)!;
    return <article key={p.id} className="mm-card">{p.images[0]?<img className="mm-cover" src={p.images[0]} alt={p.name}/>:<Package size={24} aria-hidden/>}
    <small>{s.name} · {s.city}</small><h3>{p.name}</h3><p>{[p.brand,p.grade,...Object.values(p.specifications).slice(0,2)].filter(Boolean).join(' · ')}</p>
    <strong>{formatMoney(price)} / {p.unit}</strong> {price<p.original&&<del>{formatMoney(p.original)}</del>}<p>{p.stock-p.reserved} available · Minimum {p.minimum} · {p.delivery?'Delivery or pickup':'Pickup only'}</p>
    <small>{scores([p.id])?scores([p.id]).toFixed(1)+' / 5':'No reviews yet'}</small> {activeOffer(p)&&<span className="mm-tag">{p.offer!.label}</span>}{actions(p)}</article>;}
  return <section className="mm"><Feedback model={m}/>{d&&<>
    {d.shops.some(s=>s.sample)&&<p className="mm-box" role="note">Sample listings use real material brands, but their sellers, prices, locations and stock are not verified or live.</p>}
    {!!relevantOffers.length&&<div className="mm-offers" aria-label="Active material offers"><div>{[...relevantOffers,...relevantOffers].map((p,i)=><button key={i} onClick={()=>setDetail(p.id)}>{p.offer!.label} · {p.name}{p.offer!.coupon?' · '+p.offer!.coupon:''}</button>)}</div></div>}
    <div className="mm-box"><div className="mm-row between"><div className="mm-row">{['Browse Shops','Browse Materials'].map(v=><button key={v} aria-pressed={!shop&&view===v} onClick={()=>{setShop('');setView(v);setTab('Shop materials');}}>{v}</button>)}</div><div className="mm-row">{compare.length>0&&<a className="mm-button" href="/compare">Compare ({compare.length})</a>}<button onClick={()=>{if(login())setCart(true);}}><ShoppingCart size={15} className="inline"/> Cart ({d.cart.filter(l=>!l.saved).length})</button></div></div>
    <div className="mm-fields"><label>Search<input value={search} placeholder="Shop, material or specification" onChange={e=>setSearch(e.target.value)}/></label><label>Location<input value={area} onChange={e=>setArea(e.target.value)} placeholder="City or delivery area"/></label></div>
    <details><summary>Filters and sorting</summary><div className="mm-fields"><label>Brand<select value={brand} onChange={e=>setBrand(e.target.value)}><option value="">All brands</option>{[...new Set(scoped.map(p=>p.brand).filter(Boolean))].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Minimum price<input type="number" min="0" value={min} onChange={e=>setMin(e.target.value)}/></label><label>Maximum price<input type="number" min="0" value={max} onChange={e=>setMax(e.target.value)}/></label>
    <label>Availability<select value={stock} onChange={e=>setStock(e.target.value)}>{['All','In stock','Out of stock'].map(x=><option key={x}>{x}</option>)}</select></label><label>Minimum rating<select value={rating} onChange={e=>setRating(e.target.value)}>{[0,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
    <label>Sort by<select value={sort} onChange={e=>{setSort(e.target.value);setRank([]);setRankLabel('');}}>{['Name','Price ↑','Price ↓','Rating'].map(x=><option key={x}>{x}</option>)}</select></label></div>
    <div className="mm-row"><button onClick={()=>near?setNear(null):navigator.geolocation?.getCurrentPosition(p=>setNear({lat:p.coords.latitude,lng:p.coords.longitude}),()=>m.setError('Location unavailable. Enter your city to filter suppliers.'))}>{near?'Clear nearby filter':'Nearby suppliers'}</button>{near&&<label>Radius (km)<input type="number" min="1" value={radius} onChange={e=>setRadius(Math.max(1,+e.target.value))}/></label>}</div></details></div>
    <EstimateSelection model={m} products={products} signedIn={login}/>
    {shop && <article className="mm-box">{shop.banner&&<img className="mm-cover" src={shop.banner} alt={shop.name}/>}<h2>{shop.name} {!shop.sample&&<CheckCircle2 size={18} className="inline"/>}</h2><p>{shop.address}{shop.hours&&' · '+shop.hours}{shop.phone&&<> · <a href={'tel:'+shop.phone}>{shop.phone}</a></>}</p><div className="mm-row">{['Discounts & Offers','About Shop','Reviews'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='About Shop'&&<><p>{shop.description}</p><p>Owner · {shop.owner}</p><p>Service areas · {shop.areas.join(', ')}</p></>}
    {tab==='Reviews'&&<Reviews model={m} ids={scoped.map(p=>p.id)}/>}</article>}
    {!shop && view==='Browse Shops'? <div className="mm-grid">{visibleShops.map(s=>{const listed=products.filter(p=>p.shop===s.id),km=distance(s,near),r=scores(listed.map(p=>p.id));return <article className="mm-card" key={s.id}>{s.photo?<img className="mm-cover" src={s.photo} alt={s.name}/>:<Store size={26} aria-hidden/>}<small>{s.sample?'Sample listing · demo inventory':'Verified supplier'}</small><h3>{s.name}</h3><p>{s.address} {km!==null&&' · '+km.toFixed(1)+' km'}</p><p>{s.categories.join(' · ')}</p><p>{listed.filter(p=>p.stock>p.reserved).length} available products · {s.hours||'Hours not listed'}</p><p>{r?r.toFixed(1)+' / 5':'No reviews yet'} · {listed.some(p=>p.delivery)?'Delivery available':'Pickup'} · {listed.filter(p=>activeOffer(p)).length} offers</p><a className="mm-button" href={urlFor('shop',s.id)}>View shop</a></article>;})}
    {!visibleShops.length&&<p className="mm-box">{groups.length?'No shops match these filters.':'No Verified '+category+' Listed Yet'}</p>}</div>:
    (!shop||!['About Shop','Reviews'].includes(tab))&&<><div className="mm-grid">{visible.map(card)}</div>{!visible.length&&<p className="mm-box">No materials match this selection.</p>}
    {!!visible.length&&<details className="mm-box"><summary>Material recommendations</summary><label>Project requirements<textarea value={preferences} placeholder="Building type, location, dimensions, floors, stage and budget" onChange={e=>setPreferences(e.target.value)}/></label><button disabled={m.busy} onClick={()=>{if(login())void m.run(async()=>{const result=await jsonRequest<{ids:string[];source:string}>('/api/materials',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'recommend',preferences,ids:visible.slice(0,60).map(p=>p.id)})});setRank(result.ids);setRankLabel(result.source);});}}>Recommend materials</button>{rankLabel&&<p>{rankLabel}</p>}</details>}</>}
    {selected&&<PartnerDialog title={selected.name} onClose={()=>setDetail('')}><div className="mm"><div className="mm-gallery">{selected.images.map(src=><img src={src} key={src} alt={selected.name}/>)}</div>{selected.video&&<video controls src={selected.video}/>}
    <p>{selected.brand} · {selected.grade}</p><p>{selected.description}</p><p>{Object.entries(selected.specifications).map(([k,v])=>k+' · '+v).join(' / ')}</p><p>{formatMoney(priceLine(selected,selected.minimum,'Pickup','').unitPrice)} / {selected.unit} · Original {formatMoney(selected.original)}</p>
    <p>{selected.stock-selected.reserved} available · Minimum {selected.minimum} · {selected.delivery?'Delivery '+formatMoney(selected.freight)+' · '+selected.eta:'Pickup only'}</p><p>{selected.policy}</p>
    <a href={urlFor('shop',selected.shop)}>{d.shops.find(s=>s.id===selected.shop)?.name}</a> {selected.certificate&&<a href={selected.certificate}>Download quality certificate</a>}
    <Reviews model={m} ids={[selected.id]}/>{actions(selected)}<button onClick={()=>begin([{id:selected.id,quantity:selected.minimum}],true)}>Request bulk quotation</button>
    <div className="mm-row">{products.filter(p=>p.category===selected.category && p.id!==selected.id).slice(0,3).map(p=><button key={p.id} onClick={()=>setDetail(p.id)}>Related · {p.name}</button>)}</div><Feedback model={m}/></div></PartnerDialog>}
    {cart&&<PartnerDialog title="Materials cart" onClose={()=>setCart(false)}><div className="mm"><Feedback model={m}/>{!d.cart.length&&<p>Your cart is empty.</p>}
    {d.cart.map(l=>{const p=products.find(p=>p.id===l.product);return <div className="mm-box" key={l.product}><b>{p?.name||'Unavailable material'}</b><p>{d.shops.find(s=>s.id===p?.shop)?.name} · {l.saved?'Saved for later':p?formatMoney(priceLine(p,l.quantity,'Pickup','').subtotal):''}</p><form className="mm-row" onSubmit={e=>{e.preventDefault();void m.act({action:'cart',id:l.product,quantity:Number(new FormData(e.currentTarget).get('qty')),saved:!!l.saved});}}><label>Quantity<input name="qty" type="number" min={p?.minimum||1} defaultValue={l.quantity} key={l.quantity} required/></label><button disabled={m.busy}>Update</button></form><div className="mm-row"><button disabled={m.busy} onClick={()=>void m.act({action:'cart',id:l.product,quantity:0})}>Remove</button><button disabled={m.busy} onClick={()=>void m.act({action:'cart',id:l.product,quantity:l.quantity,saved:!l.saved})}>{l.saved?'Move to cart':'Save for later'}</button></div></div>;})}
    <div className="mm-row">{['Checkout','Request quotation'].map((v,i)=><button key={v} disabled={!d.cart.some(l=>!l.saved)} onClick={()=>begin(d.cart.filter(l=>!l.saved).map(l=>({id:l.product,quantity:l.quantity})),!!i,true)}>{v}</button>)}</div></div></PartnerDialog>}
    {book&&<CheckoutDialog model={m} initial={book.items} fromCart={book.fromCart} quotation={book.quote} close={()=>setBook(null)}/>}</>}</section>;
}
function Reviews({model,ids}:{model:Model;ids:string[]}) {
 const rows=model.data!.reviews.filter(r=>ids.includes(r.product));return <div>{rows.length?rows.map(r=><p key={r.booking+r.product}>{r.rating} / 5 · {r.comment}</p>):<p>No customer reviews yet.</p>}</div>;
}
