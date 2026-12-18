import { characters } from './characters';
import type { PrintStyle, PublicPrint, Ratio } from './projection';

export function duration(ms:number){
  if(ms>0&&ms<60000)return '<1 min';
  const minutes=Math.floor(ms/60000);
  const h=Math.floor(minutes/60),m=minutes%60;
  return h?h+'h '+String(m).padStart(2,'0')+'m':m+' min';
}

export const dimensions={story:[1080,1920],portrait:[1080,1350],square:[1080,1080]} as const;
const palettes={
  original:{stock:'#F7F5ED',ink:'#171717',rule:'#171717',accent:'#DDF568'},
  midnight:{stock:'#171717',ink:'#F7F5ED',rule:'#F7F5ED',accent:'#DDF568'},
  terminal:{stock:'#0E1B14',ink:'#AEF6B8',rule:'#82BD93',accent:'#AEF6B8'},
};
export const styleLabel={original:'Original',midnight:'Midnight',terminal:'Terminal'};
export const ratioLabel={story:'Story',portrait:'Portrait',square:'Square'};
export type RenderedPrint={blob:Blob; text:string[]; notices:string[]};

// Adapted from the approved fictional renderer. Only public fields reach this canvas.
export async function renderPrint(model:PublicPrint,style:PrintStyle,ratio:Ratio):Promise<RenderedPrint>{
  const fonts=await Promise.all([
    document.fonts.load('400 36px "Geist Mono"'),document.fonts.load('500 36px "Geist Mono"'),
    document.fonts.load('600 104px "Geist Mono"'),document.fonts.load('600 52px "Geist"'),
  ]);
  if(fonts.some(loaded=>!loaded.length))throw Error('Local fonts could not be loaded.');
  await document.fonts.ready;
  const canvas=document.createElement('canvas');
  [canvas.width,canvas.height]=dimensions[ratio];
  const ctx=canvas.getContext('2d',{alpha:false,colorSpace:'srgb'});
  if(!ctx)throw Error('Print canvas is unavailable.');
  const {stock,ink,rule,accent}=palettes[style],w=canvas.width,h=canvas.height;
  const top=ratio==='story'?250:72,bottom=ratio==='story'?1600:h-72;
  const equivalent:string[]=[],notices:string[]=[];
  ctx.fillStyle=stock;ctx.fillRect(0,0,w,h);
  if(style!=='terminal'){
    ctx.fillStyle=style==='original'?'#E8E5DC':'#292927';
    for(let x=0;x<w;x+=24)for(const y of [0,h]){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+12,y===0?12:h-12);ctx.lineTo(x+24,y);ctx.closePath();ctx.fill();
    }
  }
  ctx.textBaseline='alphabetic';ctx.direction='ltr';
  const measure=(value:string,size=36,weight=400,family='Geist Mono')=>{
    ctx.font=`${weight} ${size}px "${family}"`;
    return ctx.measureText(value).width;
  };
  const text=(value:string,x:number,y:number,size=36,weight=400,align:CanvasTextAlign='left',color=ink,family='Geist Mono')=>{
    const width=measure(value,size,weight,family);
    const left=align==='center'?x-width/2:align==='right'?x-width:x;
    if(left<71.9||left+width>1008.1||y>bottom||y-size<top-5)throw Error('Print text could not fit.');
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y);equivalent.push(value);
  };
  const center=(value:string,y:number,size=36,weight=400,color=ink)=>text(value,w/2,y,size,weight,'center',color);
  const ruleAt=(y:number)=>{
    ctx.strokeStyle=rule;ctx.lineWidth=3;ctx.setLineDash(style==='midnight'?[]:style==='terminal'?[18,10]:[12,9]);
    ctx.beginPath();ctx.moveTo(72,y);ctx.lineTo(w-72,y);ctx.stroke();
    if(style==='midnight'){
      ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(72,y+7);ctx.lineTo(w-72,y+7);ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  const wordmark=(y:number)=>text('InternetReceipt',w/2,y,49,600,'center',ink,style==='terminal'?'Geist Mono':'Geist');
  const row=(label:string,value:string,y:number)=>{
    const maximum=936-measure(value,36,500)-30;
    let key=label;
    if(measure(key)>maximum){
      let left=Math.ceil((key.length-1)/2),right=left;
      while(left>0&&measure(key.slice(0,left)+'…'+key.slice(right))>maximum){
        if(left>key.length-right)left--;else right++;
      }
      // Keep a distinguishable prefix and the registrable suffix.
      if(!left||right>=key.lastIndexOf('.')||!label.includes('.'))throw Error('A website name or number is too long. Hide a website and try again.');
      key=key.slice(0,left)+'…'+key.slice(right);
    }
    text(key,72,y);text(value,w-72,y,36,500,'right');return key;
  };
  const drawArt=async(id:string,x:number,y:number,width:number,height:number)=>{
    if(height<=0||width<=0)throw Error('Illustration could not fit.');
    const img=new Image();img.src=`/assets/${id}-${style}.png`;await img.decode();
    const scale=Math.min(width/img.naturalWidth,height/img.naturalHeight),aw=img.naturalWidth*scale,ah=img.naturalHeight*scale;
    ctx.drawImage(img,x+(width-aw)/2,y+(height-ah)/2,aw,ah);
    equivalent.push(characters[id as keyof typeof characters].alt);
  };
  const wrap=(line:string,size:number,maxWidth:number)=>{
    const lines:string[]=[];let current='';
    for(const word of line.split(' ')){
      const next=current?`${current} ${word}`:word;
      if(measure(next,size)>maxWidth&&current){lines.push(current);current=word;}else current=next;
    }
    if(current)lines.push(current);return lines;
  };
  if(model.mode==='personality'){
    const character=characters[model.character];
    wordmark(top+57);ruleAt(top+85);
    const titleY=bottom-90,artTop=top+115;
    await drawArt(character.id,105,artTop,870,titleY-artTop-70);
    center(character.title,titleY,58,600);
    center(character.caption,titleY+58,32);
    ruleAt(bottom-2);
  }else if(model.mode==='fingerprint'){
    const {densityBin,curveBin,whorlBin,branchBin}=model.vector;
    wordmark(top+57);ruleAt(top+85);
    const artTop=top+130,artBottom=bottom-135;
    const cy=(artTop+artBottom)/2;
    const rx=ratio==='square'?275:315,ry=Math.min(435,(artBottom-artTop)/2-24);
    const ridges=[18,22,26,30][densityBin]!;
    const curveAmp=[0.03,0.065,0.10,0.135][curveBin]!;
    const whorlOffsets=[[-16,-24],[0,0],[16,24]] as const;
    const [wx,wy]=whorlOffsets[whorlBin]!;
    const channelCount=branchBin+2; // 2, 3, or 4 flowing channels
    const channelBase=[0.5,2.6,4.4,5.4];
    ctx.lineCap='round';
    ctx.lineWidth=style==='midnight'?2.6:style==='terminal'?2.8:3.1;
    const steps=240;
    const angleDiff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    for(let i=1;i<=ridges;i++){
      const t=0.12+0.88*(i/ridges);
      const cx=w/2+(1-t)*wx,cyi=cy+(1-t)*wy;
      ctx.strokeStyle=style==='terminal'&&t<0.45?'#82BD93':ink;
      let drawing=false;
      ctx.beginPath();
      for(let s=0;s<=steps;s++){
        const theta=(s/steps)*Math.PI*2;
        const warp=Math.sin(2*theta+whorlBin*0.7)+0.45*Math.cos(3*theta-curveBin*0.4);
        const rScale=t*(1+curveAmp*warp);
        const px=cx+rx*rScale*Math.cos(theta);
        const py=cyi+ry*rScale*Math.sin(theta);
        let masked=false;
        for(let c=0;c<channelCount;c++){
          const centerAngle=channelBase[c]!+0.42*t+(i%2===0?0.06:-0.04);
          const halfGap=(0.065+0.035*(1-t))*(c===0||i%3!==0?1:0.35);
          if(angleDiff(theta,centerAngle)<halfGap){masked=true;break;}
        }
        if(masked){
          if(drawing){ctx.stroke();ctx.beginPath();drawing=false;}
        }else{
          if(!drawing){ctx.moveTo(px,py);drawing=true;}
          else ctx.lineTo(px,py);
        }
      }
      if(drawing)ctx.stroke();
    }
    equivalent.push('An abstract oval print of curved ink ridges representing coarse weekly browsing patterns without websites, dates, or figures.');
    text('Internet Fingerprint',w/2,bottom-66,50,600,'center',ink,'Geist');
    ruleAt(bottom-40);
    center('Your internet, itemized.',bottom-2,30,500);
  }else if(model.mode==='valuation'){
    wordmark(top+57);ruleAt(top+85);
    const pill=style==='terminal'?'[ HYPOTHETICAL VALUE ]':'HYPOTHETICAL VALUE';
    const pillWidth=measure(pill,32,500)+36;
    const midY=(top+bottom)/2;
    ctx.fillStyle=accent;ctx.fillRect((w-pillWidth)/2,midY-140,pillWidth,46);
    center(pill,midY-106,32,500,'#171717');
    center(model.ongoing?'Hypothetical value of recorded time · so far':'Hypothetical value of recorded time',midY-52,28,500);
    let size=104;
    while(size>44&&measure(model.formattedTotal,size,600)>920)size-=4;
    center(model.formattedTotal,midY+48,size,600);
    const disclaimer=wrap('No money was spent or lost in this calculation.',32,900);
    disclaimer.forEach((line,i)=>center(line,midY+130+i*42,32,400));
    ruleAt(bottom-42);
    center('Your internet, itemized.',bottom-2,30,500);
  }else{
    wordmark(top+49);center(model.printDate,top+91,34,500);
    const label=style==='terminal'?'[ EST. BROWSING TIME ]':'EST. BROWSING TIME';
    const labelWidth=measure(label,32,500)+32;
    ctx.fillStyle=accent;ctx.fillRect((w-labelWidth)/2,top+111,labelWidth,43);
    center(label,top+143,32,500,'#171717');
    center(duration(model.total),top+246,104,600);ruleAt(top+266);
    const itemCount=model.rows.length?model.rows.length+(model.hiddenMs?1:0):5;
    const roomier=!model.character&&!model.observation&&!model.joke&&ratio!=='square';
    const leading=roomier?Math.min(88,Math.floor((bottom-top-430)/itemCount)):48;
    let y=top+311+(roomier?26:0);
    if(model.rows.length){
      const names=new Set<string>();
      for(const item of model.rows){
        const key=row(item.key,duration(item.ms),y);
        if(names.has(key))throw Error('Two website names look the same. Hide one and try again.');
        if(key!==item.key&&!notices.includes('Long website names are shortened in the print.'))notices.push('Long website names are shortened in the print.');
        names.add(key);y+=leading;
      }
      if(model.hiddenMs){row('Other sites',duration(model.hiddenMs),y);y+=leading;}
      ruleAt(y-22);y+=25;
      const opens=`${model.opens} tabs opened`,sites=`${model.siteCount} sites`;
      if(measure(opens,32,500)+measure(sites,32,500)+24>936){
        center(opens,y,32,500);y+=42;center(sites,y,32,500);
      }else{
        text(opens,72,y,32,500);text(sites,1008,y,32,500,'right');
      }
      y+=24;
    }else{
      const rows:[string,string][]=[['Tabs opened',String(model.opens)],['Tabs closed',String(model.closes)],['Sites visited',String(model.siteCount)],['Site visits',String(model.visits)],['Longest stretch',duration(model.longest)]];
      for(const [label,value] of rows){row(label,value,y);y+=leading;}
      ruleAt(y-22);y+=6;
    }
    // Reserve the footer and a minimum illustration block before fitting optional copy.
    const footerRule=bottom-51;
    const supporting:string[]=[];
    for(const {line,label} of [{line:model.observation,label:'The playful observation'},{line:model.joke,label:'The selected site joke'}])if(line){
      const wrapped=wrap(line,32,936);
      const space=footerRule-y-(model.character?112:0)-30;
      if(wrapped.length+supporting.length>2||(wrapped.length+supporting.length)*42>space)
        notices.push(`${label} does not fit this format and is omitted.`);
      else supporting.push(...wrapped);
    }
    const copyStart=footerRule-22-(supporting.length-1)*42;
    const artEnd=supporting.length?copyStart-42:footerRule-16;
    if(model.character){
      const character=characters[model.character],available=artEnd-y;
      if(available>=290){
        await drawArt(character.id,155,y,770,available-90);
        center(character.title,artEnd-48,44,600);center(character.caption,artEnd-5,30);
      }else{
        const artWidth=Math.min(270,available*1.6),titleWidth=measure(character.title,39,600),captionWidth=measure(character.caption,30);
        const rightWidth=Math.max(titleWidth,captionWidth),left=(w-artWidth-24-rightWidth)/2;
        if(available<88||left<72)throw Error('Hide a website or choose a taller format to fit the illustration.');
        await drawArt(character.id,left,y,artWidth,available);
        text(character.title,left+artWidth+24,y+available/2-2,39,600);
        text(character.caption,left+artWidth+24,y+available/2+37,30);
      }
    }
    supporting.forEach((line,i)=>center(line,copyStart+i*42,32));
    ruleAt(footerRule);
    center('Your internet, itemized.',footerRule+41,30,500);
  }
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('PNG encoding failed.')),'image/png'));
  return {blob,text:equivalent,notices};
}
