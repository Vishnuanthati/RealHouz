import { marketContext,marketEndpoint } from '@/lib/materials/context';
import { MarketError } from '@/lib/materials/commerce';
import { materialTransaction } from '@/lib/materials/database';
import type { Details,Quote } from '@/lib/materials/catalog';
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}) {
  return marketEndpoint(async()=>{
    const {id}=await params,ref='/api/materials/files/'+id;
    const {actor,shops}=await marketContext(new URL(req.url).searchParams.get('scope')==='admin');
    return materialTransaction(async q=>{
      const [file]=await q<{owner:string;kind:string;mime:string}>('select owner,kind,mime from rh_material_files where id=?',[id]);
      if(!file) throw new MarketError('File unavailable.',404);
      let allowed=file.owner===actor.user || actor.admin;
      if(!allowed && file.kind==='requirement' && actor.owner) {
        const quotes=await q<{details:string}>('select details from rh_material_quotes where shop=?',[actor.owner]);
        allowed=quotes.some(row=>(JSON.parse(row.details) as Quote['details']).attachment===ref);
      } else if(!allowed && file.kind!=='requirement') {
        const listings=await q<{shop:string;details:string}>('select shop,details from rh_materials where deleted=0 and active=1 and details like ?',['%'+id+'%']);
        allowed=shops.some(s=>(s.banner===ref && s.id===file.owner) || listings.some(row=>{
          const p=JSON.parse(row.details) as Details;
          return row.shop===s.id && [...p.images,p.video,p.certificate].includes(ref);
        }));
      }
      if(!allowed) throw new MarketError('File unavailable.',404);
      const [row]=await q<{bytes:Uint8Array}>('select bytes from rh_material_files where id=?',[id]);
      return new Response(new Uint8Array(row.bytes),{headers:{'Content-Type':file.mime,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Content-Disposition':file.mime==='application/pdf'?'attachment; filename="document.pdf"':'inline'}});
    });
  });
}
