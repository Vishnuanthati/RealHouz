import { randomUUID } from 'node:crypto';
import { marketContext,marketEndpoint } from '@/lib/materials/context';
import { MarketError } from '@/lib/materials/commerce';
import { materialTransaction } from '@/lib/materials/database';
export async function POST(req:Request) {
  return marketEndpoint(async()=>{
    const {actor}=await marketContext();
    if(!actor.user) throw new MarketError('Sign in to upload files.',401);
    if(Number(req.headers.get('content-length'))>17*1024*1024) throw new MarketError('File too large.',413);
    const form=await req.formData(),file=form.get('file'),kind=String(form.get('kind'));
    if(!['image','video','certificate','requirement'].includes(kind) || (kind!=='requirement' && !actor.owner)) throw new MarketError('Upload unavailable.',403);
    if(!(file instanceof File) || !file.size || file.size>(kind==='video'?16:4)*1024*1024) throw new MarketError('Maximum size is 4 MB per document or image and 16 MB per video.');
    const bytes=Buffer.from(await file.arrayBuffer());
    let mime='';
    if(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) mime='image/png';
    if(bytes.subarray(0,3).toString('hex')==='ffd8ff') mime='image/jpeg';
    if(bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP') mime='image/webp';
    if(bytes.subarray(0,5).toString()==='%PDF-') mime='application/pdf';
    if(bytes.subarray(4,8).toString()==='ftyp') mime='video/mp4';
    if(!(kind==='image'?mime.startsWith('image/'):kind==='video'?mime==='video/mp4':mime==='application/pdf')) throw new MarketError('Unsupported file format.');
    const id=randomUUID();
    await materialTransaction(q=>q('insert into rh_material_files(id,owner,kind,mime,bytes) values(?,?,?,?,?)',[id,actor.user,kind,mime,bytes]));
    return Response.json({url:'/api/materials/files/'+id},{status:201});
  });
}
