import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {StudioNode} from '../shared/types';
import {assetPath} from '../shared/core.mjs';
import {createScrollVideoSeeker,scrollVideoProgress} from '../shared/video-scroll.mjs';
import {useReducedMotion} from './motion';

export function ScrollPrincipleVideo({node,design,scrub}:{node:StudioNode;design:boolean;scrub:number|null}){
 const container=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const seeker=useRef<ReturnType<typeof createScrollVideoSeeker>|null>(null);
 const [scrolled,setScrolled]=useState(0),[manual,setManual]=useState(0);
 const reduced=useReducedMotion(),active=!design&&!reduced;
 const progress=design?(scrub??manual):scrolled;
 const src=assetPath(node.props.src),distance=Math.min(6000,Math.max(800,Number(node.props.scrollDistance)||1600));
 useEffect(()=>{
  if(!active)return;
  let frame=0;
  const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   if(container.current){const r=container.current.getBoundingClientRect();setScrolled(scrollVideoProgress(r.top,r.height,innerHeight));}
  });};
  addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update();
  return()=>{cancelAnimationFrame(frame);removeEventListener('scroll',update);removeEventListener('resize',update);};
 },[active,distance]);
 useEffect(()=>{
  if(!video.current||reduced)return;
  const control=createScrollVideoSeeker(video.current,Number(node.props.frameRate)||30);seeker.current=control;control.setProgress(progress);
  return()=>{control.dispose();seeker.current=null;};
 },[src,reduced,node.props.frameRate]);
 useEffect(()=>{seeker.current?.setProgress(progress);},[progress]);
 const navigate=(value:number)=>{
  if(!active){setManual(value);return;}
  if(container.current){const r=container.current.getBoundingClientRect();window.scrollTo({top:scrollY+r.top+value*Math.max(0,r.height-innerHeight),behavior:'instant'});}
 };
 const percent=Math.round(progress*100);
 const phase=progress<.2?'01 發射與穿透':progress<.7?'02 介面反射':'03 接收回波';
 return <div ref={container} className={'principle-scrub'+(active?'':' is-static')} style={{'--principle-scroll-distance':distance+'px'} as CSSProperties}>
  <div className="principle-scrub-stage">
   <div className="principle-scrub-heading"><strong>{reduced?'亞太赫茲成像原理':phase}</strong><span>{reduced?'使用影片控制項觀看':design?'拖曳下方進度預覽':'向下前進 · 向上倒轉'}</span></div>
   <div className="principle-scrub-media"><video ref={video} src={src} poster={assetPath(node.props.poster)} aria-label={node.props.title||node.name} preload="auto" muted playsInline controls={reduced} onPlay={e=>{if(!reduced)e.currentTarget.pause();}}/></div>
   {!reduced&&<label className="principle-scrub-timeline"><span><span>成像進度</span><output>{percent}%</output></span><input type="range" aria-label="成像進度" aria-valuetext={percent+'%'} min={0} max={1000} step={1} value={Math.round(progress*1000)} onChange={e=>navigate(Number(e.target.value)/1000)}/><small>{design?'可預覽每個步驟':'滑動頁面或拖曳進度，逐步查看波束與回波'}</small></label>}
  </div>
 </div>;
}
