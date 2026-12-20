import type { CharacterId } from './characters';

export type Presentation = (surface:'receipt'|'overview'|'weekly', id?:CharacterId)=>void|(()=>void);

// Coordinates in the local PNGs' native pixel grids. Both stocks share a silhouette.
const details:Record<CharacterId,[number,number,string,number,number]> = {
  collector:[386,315,'M14 159L19 177Q20 184 28 179 M29 174L35 191Q37 198 45 192 M44 184L51 202Q54 210 63 202',-3,2],
  minimalist:[370,353,'M116 122L120 108Q122 100 133 102L239 105Q249 105 245 116',0,-1],
  owl:[350,316,'M98 279L88 207Q86 195 100 196H164',-3,2],
  rabbit:[333,309,'M30 70L274 66',2,-3],
  regular:[366,323,'M232 179Q251 185 273 179',-2,-3],
  diver:[379,353,'M290 62L316 60Q325 59 319 71L291 72Z',3,-3],
  explorer:[349,353,'M176 151L207 128L194 163Z',3,-3],
  surfer:[349,353,'M112 225Q191 183 248 166',3,2],
};

const seen = new Set<string>();
const still = '(prefers-reduced-motion: reduce), (forced-colors: active), print';

export const present:Presentation = (surface,id)=>{
  const paper=surface==='receipt';
  if((!paper&&seen.has(surface))||document.visibilityState!=='visible'||!document.hasFocus()||matchMedia(still).matches)return;
  const target=document.querySelector<HTMLElement>(paper?'.private-receipt-col > .paper':surface==='weekly'?'.scene-2 .art':'.aside-character .art');
  if(!target||(!paper&&!id))return;
  const box=target.getBoundingClientRect();
  if(!box.width||box.top<0||box.top>=innerHeight-48||(!paper&&box.bottom>innerHeight))return;

  if(!paper)seen.add(surface);
  const controller=new AbortController(),{signal}=controller;
  const layer=document.createElement('span');
  layer.setAttribute('aria-hidden','true');
  const finish=()=>{
    controller.abort();
    layer.remove();
    target.classList.remove('releasing','lifting-hem','impression');
  };
  for(const event of ['pointerdown','keydown','wheel','resize','blur','pagehide','visibilitychange']){
    window.addEventListener(event,finish,{capture:true,passive:true,signal});
  }
  // App navigation may have reset scroll before this entry's first paint.
  const startY=scrollY;
  window.addEventListener('scroll',event=>{
    if(event.target!==document||scrollY!==startY)finish();
  },{capture:true,passive:true,signal});
  for(const query of [still,'(prefers-color-scheme: dark)'])matchMedia(query).addEventListener('change',finish,{signal});

  if(paper){
    layer.className='release';
    layer.style.height=Math.min(box.height-2,innerHeight-box.top)+'px';
    for(const name of ['offcut','curl left','curl right','contact']){
      const part=document.createElement('span');
      part.className=name;
      layer.append(part);
    }
    layer.lastElementChild!.addEventListener('animationend',finish,{signal});
    target.append(layer);
    target.classList.toggle('lifting-hem',box.bottom+8<=innerHeight);
    target.classList.add('releasing');
  }else if(id){
    const img=Array.from(target.querySelectorAll('img')).find(node=>node.offsetWidth);
    if(!img){finish();return;}
    const started=performance.now();
    const stamp=()=>{
      const [w,h,d,x,y]=details[id];
      if(!img.naturalWidth||img.naturalWidth!==w||img.naturalHeight!==h||performance.now()-started>100){finish();return;}
      layer.className='ink-detail';
      layer.style.setProperty('--dx',x+'px');
      layer.style.setProperty('--dy',y+'px');
      if(id==='minimalist')layer.style.setProperty('--duration','215ms');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',d);
      if(d.endsWith('Z'))path.setAttribute('fill','currentColor');
      svg.append(path);
      layer.append(svg);
      layer.addEventListener('animationend',finish,{signal});
      target.append(layer);
      target.classList.add('impression');
    };
    if(img.complete)stamp();
    else{
      img.addEventListener('load',stamp,{signal});
      img.addEventListener('error',finish,{signal});
    }
  }
  return finish;
};
