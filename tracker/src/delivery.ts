export type DeliveryAdapter = {
  canShare?: (data:ShareData)=>boolean;
  share?: (data:ShareData)=>Promise<void>;
  active:()=>boolean;
  save:(url:string,filename:string)=>void;
};
export const browserDelivery:DeliveryAdapter = {
  canShare:data=>typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare(data),
  share:async data=>navigator.share(data),
  active:()=>navigator.userActivation.isActive,
  save:(url,filename)=>{const link=document.createElement('a');link.href=url;link.download=filename;link.click();},
};
export function supportsShare(adapter:DeliveryAdapter,file:File):boolean {
  try{return !!adapter.share&&!!adapter.canShare?.({files:[file]});}catch{return false;}
}
export type DeliveryResult = 'saved'|'shared'|'cancelled'|'stale'|'unsupported'|'activation'|'failed';
// Validation runs on each deliberate click, immediately before using the reviewed file.
export async function deliver(action:'save'|'share',file:File,url:string,adapter:DeliveryAdapter,validate:()=>Promise<boolean>,current:()=>boolean):Promise<DeliveryResult>{
  try{
    if(!current()||!await validate()||!current())return 'stale';
    if(action==='save'){adapter.save(url,file.name);return 'saved';}
    if(!supportsShare(adapter,file))return 'unsupported';
    if(!adapter.active())return 'activation';
    await adapter.share!({files:[file]});
    return 'shared';
  }catch(error){return error instanceof DOMException&&error.name==='AbortError'?'cancelled':'failed';}
}
