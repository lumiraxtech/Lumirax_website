import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {sanitizeSvg} from './security.mjs';
const transform=async(image,o)=>{
 if(o.crop){const{left,top,width,height}=o.crop;if(![left,top,width,height].every(Number.isInteger)||left<0||top<0||width<1||height<1)throw Error('裁切範圍不正確');image=image.extract({left,top,width,height});}
 if(o.rotate)image=image.rotate(o.rotate);if(o.flip)image=image.flip();if(o.flop)image=image.flop();
 // Resolve crop/rotation before resizing so dimensions describe the edited canvas.
 if(o.crop||o.rotate||o.flip||o.flop)image=sharp(await image.png().toBuffer(),{limitInputPixels:64000000});
 return image.resize({width:o.width||1600,withoutEnlargement:true}).modulate({brightness:o.brightness??1,saturation:o.saturation??1});
};
export async function editRasterImage(input,o={},animated=false){
 const metadata=await sharp(input,{limitInputPixels:64000000}).metadata(),pages=animated?(metadata.pages||1):1;
 if(pages===1)return (await transform(sharp(input,{limitInputPixels:64000000}),o)).webp({quality:90}).toBuffer();
 const frames=[];
 for(let page=0;page<pages;page++){
  const frame=await (await transform(sharp(input,{page,pages:1,limitInputPixels:64000000}),o)).png().toBuffer();
  if(page===0){const size=await sharp(frame).metadata();if(size.width*size.height*pages>64000000)throw Error('動態圖片輸出過大，請縮小輸出寬度或改用影片剪輯');}
  frames.push(frame);
 }
 return sharp(frames,{join:{animated:true},limitInputPixels:64000000}).webp({quality:90,loop:metadata.loop??0,delay:metadata.delay?.length===pages?metadata.delay:Array(pages).fill(100)}).toBuffer();
}
export async function editAnimatedSvg(input,o={}){
 const bytes=typeof input==='string'?await readFile(input):input,source=sanitizeSvg(bytes.toString('utf8'));
 const info=await sharp(Buffer.from(source),{limitInputPixels:64000000}).metadata(),doc=new DOMParser().parseFromString(source,'image/svg+xml'),root=doc.documentElement;
 const view=(root.getAttribute('viewBox')||`0 0 ${info.width} ${info.height}`).trim().split(/[ ,]+/).map(Number);if(view.length!==4||view.some(v=>!Number.isFinite(v))||view[2]<=0||view[3]<=0)throw Error('SVG視圖尺寸不正確');
 const crop=o.crop||{left:0,top:0,width:info.width,height:info.height};
 if(!['left','top','width','height'].every(k=>Number.isInteger(crop[k]))||crop.left<0||crop.top<0||crop.width<1||crop.height<1||crop.left+crop.width>info.width||crop.top+crop.height>info.height)throw Error('裁切範圍超過SVG邊界');
 const angle=o.rotate||0;if(![0,90,180,270].includes(angle))throw Error('SVG旋轉角度不正確');
 const width=crop.width*view[2]/info.width,height=crop.height*view[3]/info.height,cx=view[0]+crop.left*view[2]/info.width+width/2,cy=view[1]+crop.top*view[3]/info.height+height/2;
 const w=angle%180?height:width,h=angle%180?width:height,group=doc.createElementNS('http://www.w3.org/2000/svg','g');
 group.setAttribute('transform',`translate(${cx} ${cy}) scale(${o.flop?-1:1} ${o.flip?-1:1}) rotate(${angle}) translate(${-cx} ${-cy})`);
 while(root.firstChild)group.appendChild(root.firstChild);root.appendChild(group);root.setAttribute('viewBox',`${cx-w/2} ${cy-h/2} ${w} ${h}`);
 const outputWidth=Math.min(o.width||1600,angle%180?crop.height:crop.width);root.setAttribute('width',String(outputWidth));root.setAttribute('height',String(outputWidth*h/w));
 const brightness=o.brightness??1,saturation=o.saturation??1;
 const colour=value=>{if(!/^#[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(value))return value;let hex=value.slice(1);if(hex.length===3)hex=[...hex].map(c=>c+c).join('');const c=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)),grey=c[0]*.2126+c[1]*.7152+c[2]*.0722;return '#'+c.map(v=>Math.round(Math.max(0,Math.min(255,(grey+(v-grey)*saturation)*brightness))).toString(16).padStart(2,'0')).join('');};
 if(brightness!==1||saturation!==1)for(const el of[root,...Array.from(root.getElementsByTagName('*'))])for(const attr of['fill','stroke','stop-color','color','from','to','values'])if(el.hasAttribute(attr))el.setAttribute(attr,el.getAttribute(attr).split(';').map(v=>colour(v.trim())).join(';'));
 return Buffer.from(sanitizeSvg(new XMLSerializer().serializeToString(doc)));
}
