'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import { jsonRequest } from '../agents/dialog';
import type { Market } from '@/lib/materials/catalog';
export type Snapshot=Market & {online:boolean;owner:string;customer:string;manage:boolean;refund:boolean;support:boolean};
export function useMarketplace(admin=false,identity='') {
  const url='/api/materials'+(admin?'?scope=admin':'');
  const [data,setData]=useState<Snapshot|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const version=useRef(0),lock=useRef(false);
  const refresh=useCallback(async()=>{
    const sequence=++version.current;
    try {
      const next=await jsonRequest<Snapshot>(url);
      if(sequence===version.current){setData(next);setError('');}
    } catch(e){if(sequence===version.current)setError(e instanceof Error?e.message:'Unable to load materials.');}
  },[url,identity]);
  useEffect(()=>{
    setData(null);void refresh();
    const update=()=>{if(!document.hidden)void refresh();};
    const timer=setInterval(update,12000);
    window.addEventListener('focus',update);window.addEventListener('material-change',update);
    return ()=>{version.current++;clearInterval(timer);window.removeEventListener('focus',update);window.removeEventListener('material-change',update);};
  },[refresh]);
  async function run<T>(work:()=>Promise<T>,success='') {
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try {const result=await work();setMessage(success);await refresh();window.dispatchEvent(new Event('material-change'));return result;}
    catch(e){setError(e instanceof Error?e.message:'This request failed.');}
    finally {lock.current=false;setBusy(false);}
  }
  const send=(body:object)=>jsonRequest<{ok?:boolean;ids?:string[]}>(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const act=(body:object,success='Saved.')=>run(()=>send(body),success);
  return {data,message,error,busy,refresh,run,send,act,setMessage,setError};
}
export type Model=ReturnType<typeof useMarketplace>;
export function Feedback({model}:{model:Model}) {
  return <>{model.error && <p role="alert" className="mm-alert">{model.error} <button type="button" onClick={()=>void model.refresh()}>Refresh</button></p>}
  {model.message && <p role="status" className="mm-feedback">{model.message}</p>}{!model.data && !model.error && <p role="status">Loading marketplace…</p>}</>;
}
export async function upload(file:File,kind:string) {
  const form=new FormData();form.set('kind',kind);form.set('file',file);
  return (await jsonRequest<{url:string}>('/api/materials/files',{method:'POST',body:form})).url;
}
export function materialLink(options:{requirements?:{name:string;quantity:number;unit:string}[];location?:string;project?:string;brief?:string}={}) {
  const params=new URLSearchParams({tab:'materials'});
  if(options.location)params.set('location',options.location);
  if(options.project)params.set('project',options.project);
  if(options.brief)params.set('brief',options.brief);
  if(options.requirements?.length)params.set('requirements',JSON.stringify(options.requirements.map(({name,quantity,unit})=>({name,quantity,unit}))));
  return '/buildconnect?'+params;
}
export function MaterialLink(props:Parameters<typeof materialLink>[0]) {return <a className="button secondary" href={materialLink(props)}>Find Materials &amp; Suppliers</a>;}
