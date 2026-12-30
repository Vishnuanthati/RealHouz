'use client';
import {useEffect,useState} from 'react';
import {formatMoney,priceLine,type Product} from '@/lib/materials/catalog';
import type {Model} from './client';
type Requirement={name:string;quantity:number;unit:string;selected:string};
const normalize=(value:string)=>value.toLowerCase().replace(/^bags?\s*\(50 kg\)$/,'bag').replace(/^units?$/,'piece').replace(/\./g,'').replace(/\s/g,'').replace(/s$/,'');
export function EstimateSelection({model,products,signedIn}:{model:Model;products:Product[];signedIn:()=>boolean}) {
 const [rows,setRows]=useState<Requirement[]>([]);
 useEffect(()=>{try{const raw=JSON.parse(new URLSearchParams(location.search).get('requirements')||'[]');if(Array.isArray(raw))setRows(raw.slice(0,80).filter(r=>r&&typeof r.name==='string'&&typeof r.unit==='string'&&Number.isFinite(r.quantity)).map(r=>({...r,quantity:Math.ceil(r.quantity),selected:''})));}catch{}},[]);
 if(!rows.length)return null;
 const edit=(index:number,changes:Partial<Requirement>)=>setRows(prev=>prev.map((r,i)=>i===index?{...r,...changes}:r));
 const lines=rows.filter(r=>r.selected).map(r=>({id:r.selected,quantity:r.quantity}));
 return <details open className="mm-box"><summary>Project material requirements</summary><p>Estimated quantities require professional validation. Select listings with matching units.</p>
 {rows.map((r,i)=>{const p=products.find(p=>p.id===r.selected);return <div className="mm-fields" key={i}><label>{r.name} ({r.unit})<input type="number" min="1" value={r.quantity} onChange={e=>edit(i,{quantity:Math.max(1,Number(e.target.value))})}/></label><label>Brand and supplier<select value={r.selected} onChange={e=>edit(i,{selected:e.target.value})}><option value="">Select a material</option>{products.filter(p=>normalize(p.unit)===normalize(r.unit)).map(p=><option key={p.id} value={p.id}>{p.name} · {p.brand} · {model.data?.shops.find(s=>s.id===p.shop)?.name} · {formatMoney(p.price)}</option>)}</select></label>{p&&<p>{formatMoney(priceLine(p,r.quantity,'Pickup','').total)} before delivery</p>}</div>;})}
 <button disabled={!lines.length||model.busy} onClick={()=>{if(signedIn())void model.act({action:'cartBatch',lines},'Selected project materials added to cart.');}}>Add selected materials to cart</button></details>;
}
