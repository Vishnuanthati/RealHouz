import { listBuildingProjects } from '../building-projects-store';
import { cookies } from 'next/headers';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
import { getSessionUser } from '../auth-server';
import { serverDb } from '../supabase-server';
import { getAuthenticatedAdmin } from '../admin-store';
import { hasAdminPermission } from '../admin-rbac';
import { hydrateSharedFiles } from '../cloud-store';
import { listPublicApprovedProfessionals,findProfessionalById,findProfessionalByEmailOrUsername } from '../professional-store';
import { canonicalCategory,productSchema,type Shop } from './catalog';
import { defaultMaterialShops } from './defaults';
import { MarketError,type Actor } from './commerce';
import type { Query } from './database';

export async function marketContext(adminScope=false,includeProjects=false) {
  await hydrateSharedFiles(['professionals.json']);
  const profiles=listPublicApprovedProfessionals({category:'materials'});
  const registeredShops:Shop[]=profiles.map(p=>{
    const record=findProfessionalById(p.id)!;
    const info=p.categoryDetails;
    const coord=(v:unknown,max:number)=> v!=='' && v!=null && Number.isFinite(Number(v)) && Math.abs(Number(v))<=max ? Number(v):null;
    const text=(v:unknown)=>typeof v==='string'?v:'';
    return {id:p.id,name:p.displayName,owner:p.fullName,city:p.city,locality:p.locality,address:record.address,phone:record.phone,
      areas:p.serviceLocations,categories:[...new Set([...p.subcategories,p.primarySubcategory].map(canonicalCategory).filter(Boolean))],
      description:p.description,hours:[info.opens,info.closes].map(text).filter(Boolean).join(' – '),photo:record.documents?.shopExterior ? '/api/public/professionals/'+encodeURIComponent(p.id)+'/photo?kind=shopExterior' : p.profilePhotoUrl||'',
      banner:/^\/api\/materials\/files\/[a-f0-9-]{36}$/.test(text(info.banner))?text(info.banner):record.documents?.shopInterior?'/api/public/professionals/'+encodeURIComponent(p.id)+'/photo?kind=shopInterior':'',
      lat:coord(info.latitude,90),lng:coord(info.longitude,180)};
  });
  const shops:Shop[]=[...defaultMaterialShops,...registeredShops];
  const session=await getSessionUser();
  let user=session?.id||'';
  let projects:{id:string;name:string}[]=includeProjects&&user?listBuildingProjects(user).map(({id,name})=>({id,name})):[];
  if((!user || includeProjects) && (await cookies()).getAll().some(c=>c.name.startsWith('sb-'))) {
    const db=await serverDb(),sb=(await db.auth.getUser()).data.user;
    if(!user)user=sb?.id||'';
    if(includeProjects && sb?.id===user && sb) {const rows=await db.from('projects').select('id,name').eq('owner_id',user);projects.push(...(rows.data||[]).filter(p=>!projects.some(x=>x.id===p.id)));}
  }
  const pro=session?.role==='professional' ? findProfessionalById(session.id) || findProfessionalByEmailOrUsername(session.email) : null;
  const owner=shops.some(s=>s.id===pro?.id) ? pro!.id : '';
  const admin=adminScope ? await getAuthenticatedAdmin() : null;
  if(adminScope && !hasAdminPermission(admin,'materials:view')) throw new MarketError('Marketplace administrator access required.',403);
  const actor:Actor={user,owner,admin:!!admin,manage:hasAdminPermission(admin,'materials:manage'),refund:hasAdminPermission(admin,'bookings:refund'),support:hasAdminPermission(admin,'support:manage')};
  actor.projects=projects.map(p=>p.id);
  return {shops,profiles,actor,projects};
}

// Import approved registration catalogue entries once, keeping their IDs stable across edits.
export async function importRegistrations(q:Query,ctx:Awaited<ReturnType<typeof marketContext>>) {
  for(const p of ctx.profiles) {
    for(const entry of p.products||[]) {
      if(!entry?.id || !entry.productName || !canonicalCategory(String(entry.materialCategory))) continue;
      const id=p.id+'/'+String(entry.id);
      const values=productSchema.safeParse({name:entry.productName,category:canonicalCategory(entry.materialCategory),brand:entry.brandName||'',grade:entry.qualityGrade||'',
        specifications:entry.categorySpecificFields||{},description:entry.description||'',original:Number(entry.unitPrice),price:Number(entry.unitPrice),
        unit:entry.measurementUnit||'piece',minimum:Math.max(1,Number(entry.minOrderQuantity)||1),maximum:null,bulkPrice:null,bulkQuantity:null,tax:0,
        delivery:false,freight:0,eta:'',policy:'',images:[],video:null,certificate:null,offer:null});
      if(values.success && Number.isSafeInteger(Number(entry.availableQuantity)) && Number(entry.availableQuantity)>=0)
        await q('insert into rh_materials(id,shop,details,stock) values(?,?,?,?) on conflict(id) do nothing',[id,p.id,JSON.stringify(values.data),Number(entry.availableQuantity)]);
    }
  }
}
export async function marketEndpoint(work:()=>Promise<Response>) {
  try { const response=await work();response.headers.set('Cache-Control','private, no-store');return response; }
  catch(e) {
    if(e instanceof ZodError) return Response.json({error:e.issues[0].message},{status:400});
    if(e instanceof MarketError) return Response.json({error:e.message},{status:e.status});
    if(e instanceof SyntaxError) return Response.json({error:'Invalid request.'},{status:400});
    const ref=randomUUID().slice(0,8);
    console.error('Marketplace failure',ref,e instanceof Error?e.name:'UnknownError',(e as {code?:string})?.code);
    return Response.json({error:'Marketplace temporarily unavailable. Reference '+ref},{status:503});
  }
}
