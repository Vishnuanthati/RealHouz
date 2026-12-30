'use client';
import {useEffect,useState} from 'react';
import {formatMoney,priceLine,type Product} from '@/lib/materials/catalog';
import {Feedback,useMarketplace} from './client';
const key='realhouz-material-compare';
export function comparisonIds():string[] {try {const parsed=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(parsed)?parsed.filter(x=>typeof x==='string').slice(0,6):[];}catch{return [];}}
export function toggleComparison(id:string) {
  const ids=comparisonIds();if(!ids.includes(id) && ids.length>=6)throw Error('Compare up to six materials.');
  const next=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event('material-compare'));return next;
}
export function MaterialComparison() {
  const [ids,setIds]=useState<string[]>([]);
  useEffect(()=>{const read=()=>setIds(comparisonIds());read();window.addEventListener('material-compare',read);return()=>window.removeEventListener('material-compare',read);},[]);
  if(!ids.length)return null;
  return <ComparisonTable ids={ids}/>;
}
function ComparisonTable({ids}:{ids:string[]}) {
  const model=useMarketplace(),[qty,setQty]=useState(1),[method,setMethod]=useState('Delivery');
  const d=model.data,products=(d?.products||[]).filter(p=>ids.includes(p.id));
  const rows:[string,(p:Product)=>string|number][]=[
    ['Supplier',p=>d?.shops.find(s=>s.id===p.shop)?.name||''],['Location',p=>d?.shops.find(s=>s.id===p.shop)?.city||''],
    ['Brand / grade',p=>[p.brand,p.grade].filter(Boolean).join(' · ')],['Specifications',p=>Object.values(p.specifications).join(' · ')],
    ['Unit price',p=>formatMoney(priceLine(p,qty,method,'').unitPrice)+' / '+p.unit],['Available',p=>(p.stock-p.reserved)+' '+p.unit],
    ['Customer rating',p=>{const scores=d!.reviews.filter(r=>r.product===p.id);return scores.length?(scores.reduce((s,r)=>s+r.rating,0)/scores.length).toFixed(1):'No reviews';}],
    ['Discount',p=>formatMoney(priceLine(p,qty,method,'').discount)],['Freight',p=>formatMoney(priceLine(p,qty,method,'').freight)],
    ['Total including tax',p=>qty<p.minimum||qty>Math.min(p.maximum??Infinity,p.stock-p.reserved)||method==='Delivery'&&!p.delivery?'Unavailable for this selection':formatMoney(priceLine(p,qty,method,'').total)]];
  return <section className="mm mm-box"><h2>Material comparison</h2><Feedback model={model}/><div className="mm-row"><label>Quantity per listing<input type="number" min="1" value={qty} onChange={e=>setQty(Math.max(1,Number(e.target.value)))}/></label><label>Method<select value={method} onChange={e=>setMethod(e.target.value)}><option>Delivery</option><option>Pickup</option></select></label></div>
  <div className="mm-scroll"><table><thead><tr><th>Material</th>{products.map(p=><th key={p.id}>{p.name} <button onClick={()=>toggleComparison(p.id)}>Remove</button></th>)}</tr></thead><tbody>{rows.map(([label,fn])=><tr key={label}><th>{label}</th>{products.map(p=><td key={p.id}>{fn(p)}</td>)}</tr>)}</tbody></table></div>
  {d&&ids.filter(id=>!products.some(p=>p.id===id)).map(id=><button key={id} onClick={()=>toggleComparison(id)}>Remove unavailable listing</button>)}</section>;
}
