// Prepare one original scene for the already-connected native Gemini UI.
// This script never drives the browser or marks an unreceived result complete.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const sceneId=process.argv[2];
const sources=['001','002'].map(n=>'maintenance/records/20261217_素材預覽與擴充/gemini-gif-scenes-'+n+'.json');
const scenes=(await Promise.all(sources.map(async path=>JSON.parse(await readFile(path,'utf8'))))).flat();
const scene=scenes.find(s=>s.id===sceneId);
if(!scene)throw Error('找不到已由 Gemini 協作的場景規格');
const record=resolve('maintenance/records/20261217_素材差異與動態圖600');
await mkdir(record,{recursive:true});
const receipt=resolve(record,'prepared-scenes.json');
const old=await readFile(receipt,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return[];throw e;});
if(old.some(s=>s.sceneId===sceneId))throw Error('這個場景已建立需求，不重複排入');
const name=scene.industry+'｜'+scene.name+'｜完整動圖';
const prompt='請實際生成一個可下載的完整 GIF 動態圖片，16:9、約3秒、至少24個不同畫面。不要只提供靜態圖、程式碼、教學、拼貼或影片連結。原創'+scene.industry+'公司官網的背景素材。獨立場景：'+scene.scene+' 固定鏡頭，專業商業攝影、真實實物材質與空間尺度，構圖留適量乾淨區域供標題使用；主體必須有連貫、可信的實際運動。不要只對整張照片平移、縮放、旋轉、換色或閃燈。不要商標、文字、浮水印或抽象線條圓圈占位。請製作一個完整GIF檔供下載。';
const base='http://127.0.0.1:5210/api';
const session=await(await fetch(base+'/session')).json();
const r=await fetch(base+'/production/jobs',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Token':session.token},body:JSON.stringify({kind:'animated-image',studioKind:'image',mode:'web',name,prompt,referenceIds:[]})});
const job=await r.json();if(!r.ok)throw Error(job.error);
old.push({sceneId,industry:scene.industry,name,sourceSpec:sources[scenes.indexOf(scene)<60?0:1],jobId:job.id,prepared:new Date().toISOString(),countsAsFinished:0});
await writeFile(receipt,JSON.stringify(old,null,2));
console.log(JSON.stringify({id:job.id,name,status:job.status,sceneId}));
