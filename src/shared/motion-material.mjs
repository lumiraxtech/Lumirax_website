import {clone} from './core.mjs';
const neutral={x:0,y:0,scale:1,opacity:1,rotate:0,blur:0};
/** @returns {any} */
export function motionFromMaterial(asset){
  const spec=asset.meta?.motion;
  if(!spec)return {preset:asset.meta.id,trigger:'entrance',duration:900,delay:0,start:10,end:85,strength:1,easing:'smooth'};
  if(!['entrance','scroll','hover','click','loop'].includes(spec.trigger)||!['linear','smooth','out'].includes(spec.easing)||!Number.isFinite(spec.duration)||spec.duration<100||spec.duration>10000)throw new Error('動畫觸發或時間設定不正確');
  const frames=spec.keyframes;
  if(!Array.isArray(frames)||frames.length<2||frames.length>12)throw new Error('動畫需有2至12個關鍵點');
  let previous=-1;
  const keyframes=frames.map(f=>{
    if(!f||typeof f!=='object'||Object.keys(f).some(k=>!['offset',...Object.keys(neutral)].includes(k))||Object.values(f).some(v=>!Number.isFinite(v)))throw new Error('動畫關鍵點格式不正確');
    if(f.offset<0||f.offset>1||f.offset<=previous)throw new Error('動畫關鍵點時間需依序排列');previous=f.offset;
    const out={...neutral,...f};
    if(Math.abs(out.x)>2000||Math.abs(out.y)>2000||out.scale<0.05||out.scale>4||out.opacity<0||out.opacity>1||Math.abs(out.rotate)>720||out.blur<0||out.blur>40)throw new Error('動畫位移或效果超過限制');
    return out;
  });
  if(keyframes[0].offset!==0||keyframes.at(-1).offset!==1)throw new Error('動畫需包含開始與結束關鍵點');
  return {preset:'none',name:String(asset.name||'自訂動態').slice(0,120),trigger:spec.trigger,duration:spec.duration,delay:0,start:10,end:85,strength:1,easing:spec.easing,keyframes:clone(keyframes)};
}
