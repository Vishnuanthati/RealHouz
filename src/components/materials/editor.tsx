'use client';
import {useState} from 'react';
import {MATERIAL_CATEGORY_FIELDS} from '@/lib/professional-catalog';
import {productSchema,units,type Product,type Shop,type Details} from '@/lib/materials/catalog';
import {PartnerDialog} from '../agents/dialog';
import {Feedback,upload,type Model} from './client';
export function MaterialEditor({model,shop,product:p,close}:{model:Model;shop:Shop;product?:Product;close:()=>void}) {
  const [category,setCategory]=useState(p?.category||shop.categories[0]),[unit,setUnit]=useState(p?.unit||units[category]?.[0]||'piece');
  const [offer,setOffer]=useState(!!p?.offer),[kind,setKind]=useState(p?.offer?.kind||'Percentage'),[images,setImages]=useState(p?.images||[]);
  const [video,setVideo]=useState(p?.video||null),[cert,setCert]=useState(p?.certificate||null);
  const [fieldErrors,setFieldErrors]=useState<Record<string,string>>({});
  const spec=(MATERIAL_CATEGORY_FIELDS[category]||[{key:'type',label:'Material type',placeholder:''},{key:'size',label:'Dimensions / capacity',placeholder:''}]).filter(f=>!/price|deliveryCharges|^quantity$|^unit$|brand/i.test(f.key));
  const field=(label:string,name:string,value:string|number|undefined='',type='text',required=false,min?:number)=><label>{label}<input name={name} defaultValue={value} type={type} required={required} min={min} step={type==='number'?'any':undefined} onChange={()=>{if(fieldErrors[name])setFieldErrors(prev=>{const n={...prev};delete n[name];return n;});}}/>{fieldErrors[name]&&<span className="mt-1 block text-xs font-medium text-red-700" role="alert">{fieldErrors[name]}</span>}</label>;
  return <PartnerDialog title={p?'Edit '+p.name:'Add material'} onClose={close}><form className="mm" onSubmit={e=>{
    e.preventDefault();setFieldErrors({});const f=new FormData(e.currentTarget),str=(key:string)=>String(f.get(key)||'').trim(),num=(key:string)=>Number(str(key)),optional=(key:string)=>str(key)===''?null:num(key);
    const stockVal=p?p.stock:num('stock');
    if(!p&&(!Number.isFinite(stockVal)||stockVal<0||!Number.isInteger(stockVal))){setFieldErrors({stock:'Enter a valid whole number for stock quantity (0 or more).'});return;}
    void model.run(async()=>{
      const uploaded=[...images];for(const file of f.getAll('images') as File[])if(file.size)uploaded.push(await upload(file,'image'));
      const file=async(key:string,kind:string,existing:string|null)=>{const v=f.get(key) as File;return v?.size?upload(v,kind):existing;};
      const details:Details={name:str('name'),brand:str('brand'),grade:str('grade'),category,unit,description:str('description'),specifications:Object.fromEntries(spec.map(s=>[s.label,str('spec-'+s.key)]).filter(([,v])=>v)),
        original:num('original'),price:num('price'),minimum:num('minimum'),maximum:optional('maximum'),bulkPrice:optional('bulkPrice'),bulkQuantity:optional('bulkQuantity'),tax:num('tax'),delivery:f.has('delivery'),
        freight:num('freight'),eta:str('eta'),policy:str('policy'),images:uploaded,video:await file('video','video',video),certificate:await file('certificate','certificate',cert),
        offer:offer?{label:str('label'),kind,value:kind==='Free delivery'?0:num('value'),threshold:num('threshold'),start:str('start'),end:str('end'),coupon:str('coupon').toUpperCase()}:null};
      const parsed=productSchema.safeParse(details);
      if(!parsed.success){
        const errs:Record<string,string>={};
        for(const issue of parsed.error.issues){const key=String(issue.path[0]||'form');if(!errs[key])errs[key]=issue.message;}
        setFieldErrors(errs);
        throw new Error(parsed.error.issues[0]?.message||'Please check the highlighted fields.');
      }
      await model.send({action:'product',id:p?.id,revision:p?.revision,details:parsed.data,stock:stockVal});close();
    },'Material saved.');
  }}>
  <div className="mm-fields"><label>Material category<select value={category} onChange={e=>{setCategory(e.target.value);setUnit(units[e.target.value]?.[0]||'piece');}}>{shop.categories.map(c=><option key={c}>{c}</option>)}</select></label>
  {field('Material name','name',p?.name,'text',true)}{field('Brand','brand',p?.brand)}{field('Grade / type','grade',p?.grade)}
  <label>Measurement unit<select value={unit} onChange={e=>setUnit(e.target.value)}>{[...new Set([unit,...units[category]||['piece','set','box','kg','metre','day']])].map(u=><option key={u}>{u}</option>)}</select></label>
  {spec.map(s=><label key={category+s.key}>{s.label}<input name={'spec-'+s.key} placeholder={s.placeholder} defaultValue={p?.specifications[s.label]||p?.specifications[s.key]||''}/></label>)}
  <label>Description<textarea name="description" defaultValue={p?.description}/></label>
  {field('Original price (₹)','original',p?.original,'number',true,.01)}{field('Selling price (₹)','price',p?.price,'number',true,.01)}
  {!p&&field('Stock quantity','stock',0,'number',true,0)}{field('Minimum booking','minimum',p?.minimum??1,'number',true,1)}{field('Maximum booking (optional)','maximum',p?.maximum??'','number',false,1)}
  {field('Bulk unit price','bulkPrice',p?.bulkPrice??'','number',false,.01)}{field('Bulk quantity threshold','bulkQuantity',p?.bulkQuantity??'','number',false,1)}
  {field('Tax (%)','tax',p?.tax??0,'number',true,0)}{field('Delivery charge per material line (₹)','freight',p?.freight??0,'number',true,0)}{field('Estimated delivery duration','eta',p?.eta)}
  <label>Delivery available<input name="delivery" type="checkbox" defaultChecked={p?.delivery}/></label><label>Returns and cancellation policy<textarea name="policy" defaultValue={p?.policy}/></label>
  <label>Product images (up to 6)<input name="images" type="file" multiple accept="image/jpeg,image/png,image/webp"/></label>
  <label>Product video (MP4)<input name="video" type="file" accept="video/mp4"/></label><label>Quality certificate (PDF)<input name="certificate" type="file" accept="application/pdf"/></label></div>
  <div className="mm-row">{images.map((src,i)=><button type="button" key={src} onClick={()=>setImages(images.filter(v=>v!==src))}>Remove image {i+1}</button>)}{video&&<button type="button" onClick={()=>setVideo(null)}>Remove video</button>}{cert&&<button type="button" onClick={()=>setCert(null)}>Remove certificate</button>}</div>
  <label>Discount or offer<input type="checkbox" checked={offer} onChange={e=>setOffer(e.target.checked)}/></label>{offer&&<div className="mm-fields">{field('Offer title','label',p?.offer?.label,'text',true)}
  <label>Offer type<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>{['Percentage','Fixed amount','Free delivery'].map(x=><option key={x}>{x}</option>)}</select></label>
  {kind!=='Free delivery'&&field(kind==='Percentage'?'Percentage off':'Amount off per unit','value',p?.offer?.value,'number',true,0)}
  {field('Minimum quantity for offer','threshold',p?.offer?.threshold||1,'number',true,1)}{field('Starts','start',p?.offer?.start,'date',true)}{field('Expires','end',p?.offer?.end,'date',true)}{field('Coupon (optional)','coupon',p?.offer?.coupon)}</div>}
  <Feedback model={model}/><div className="mm-row"><button className="primary" disabled={model.busy}>Save material</button><button type="button" onClick={close}>Cancel</button></div></form></PartnerDialog>;
}
