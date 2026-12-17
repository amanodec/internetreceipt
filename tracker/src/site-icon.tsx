import { useEffect, useState } from 'react';
import { canonicalSite } from './site';

// Chromium returns a default bitmap for uncached pages. Compare its decoded pixels with
// an invalid, fixed hostname so missing icons keep the distinct receipt monogram.
function localIcon(address:string){
  const url=new URL(chrome.runtime.getURL('_favicon/'));
  url.searchParams.set('pageUrl',address);
  url.searchParams.set('size','32');
  return url.href;
}
async function pixels(src:string){
  const image=new Image();image.src=src;
  await image.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const context=canvas.getContext('2d');if(!context)throw Error('Icon unavailable');
  context.drawImage(image,0,0,32,32);
  return canvas.toDataURL();
}
let missingIcon:Promise<string|null>|undefined;
function defaultPixels(){
  missingIcon??=Promise.all([
    pixels(localIcon('https://internetreceipt-icon-unavailable.invalid/')),
    pixels(localIcon('https://internetreceipt-icon-missing.invalid/')),
  ]).then(([first,second])=>first===second?first:null,()=>null);
  return missingIcon;
}
export function iconRoots(key:string):string[]{
  if(canonicalSite('https://'+key)!==key)return [];
  // A conventional www alias stays within the same ICANN group. No visited subdomain,
  // path, query, Tab.favIconUrl, or network URL is supplied to an image element.
  const hosts=[key,`www.${key}`].filter(host=>canonicalSite('https://'+host)===key);
  return ['https:','http:'].flatMap(scheme=>hosts.map(host=>`${scheme}//${host}/`));
}
async function cachedIcon(key:string){
  const fallback=await defaultPixels();if(!fallback)return null;
  for(const root of iconRoots(key)){
    const url=localIcon(root);
    try{if(await pixels(url)!==fallback)return url;}catch{/* Keep the monogram on unreadable or unavailable local data. */}
  }
  return null;
}
export function SiteIcon({name,index=3}:{name:string;index?:number}){
  const [icon,setIcon]=useState<string|null>(null);
  useEffect(()=>{
    let current=true;setIcon(null);
    void cachedIcon(name).then(url=>{if(current)setIcon(url);},()=>{if(current)setIcon(null);});
    return()=>{current=false;};
  },[name]);
  return <span className={`monogram key-${index}${icon?' has-favicon':''}`} aria-hidden="true">
    {icon?<img className="site-favicon" src={icon} alt="" onError={()=>setIcon(null)}/>:name[0]?.toUpperCase()}
  </span>;
}
