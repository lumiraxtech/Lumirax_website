import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {sanitizeSvg} from '../server/security.mjs';
import {openDatabase,putAsset} from '../server/db.mjs';
const dir=resolve('maintenance/records/20261216_產業素材重整');
const data=resolve(process.env.STUDIO_DATA_DIR||'qa/industry-materials');
const db=openDatabase(resolve(data,'studio.sqlite'));
const specs=[
 ['gemini-icons-24.txt','tech','科技與設備','b6a0e6459514eece'],
 ['gemini-icons-40.txt','techb','科技與設備','7ad57691fbf8ae9e'],
];
const industries={architecture:'建築與空間',creative:'文創與媒體',medical:'醫療與健康',gaming:'電競與娛樂',dining:'餐飲與食物',interface:'介面與操作'};
for(const file of (await readdir(dir)).sort()){
 const match=file.match(/^gemini-icons-(architecture|creative|medical|gaming|dining|interface)-(\d+)\.txt$/);
 if(match)specs.push([file,match[1]+'-'+match[2],industries[match[1]],'d3ab8f9b735fad03']);
}
await mkdir('public/library/icons/gemini',{recursive:true});
const assets=[],rejected=[],shapes=new Set();
for(const[file,prefix,folder,chat]of specs){
 const raw=await readFile(resolve(dir,file),'utf8');
 const rows=JSON.parse(raw.slice(raw.indexOf('['),raw.lastIndexOf(']')+1));
 let i=0;
 for(const row of rows){i++;try{
  if(typeof row.name!=='string'||typeof row.svg!=='string')throw Error('欄位不完整');
  const svg=sanitizeSvg(row.svg),dynamic=/<(?:animate|animateTransform)\b/.test(svg);
  if(dynamic!==!!row.dynamic)throw Error('動畫型別與內容不符');
  if((svg.match(/<(?:path|rect|circle|ellipse|line|polygon|polyline)\b/g)||[]).length<3)throw Error('缺乏可辨識的物件細節');
  const shape=svg.replace(/<title>[^<]*<\/title>/g,'').replace(/#[0-9a-f]{3,8}/gi,'COLOR');
  if(shapes.has(shape))throw Error('與同批圖示幾何及動作重複');shapes.add(shape);
  const id='gemini-icon-'+prefix+'-'+String(i).padStart(3,'0');
  const path='/library/icons/gemini/'+id+'.svg',poster='/library/icons/gemini/'+id+'.png';
  await writeFile('public'+path,svg);
  const posterSvg=svg.replace(/<(animate|animateTransform)\b[^>]*(?:\/>|>[\s\S]*?<\/\1>)/g,'');
  const staticPoster='/library/icons/gemini/'+id+'-static.svg';if(dynamic)await writeFile('public'+staticPoster,posterSvg);
  await sharp(Buffer.from(posterSvg)).resize(192,192).png().toFile('public'+poster);
  const asset={id,name:row.name,type:'icon',category:folder,tags:folder+' '+row.name+' '+(dynamic?'動態':'靜態')+' 原創',path,license:'自有素材',source:'https://gemini.google.com/app/'+chat,author:'本案原創規格 · Gemini SVG 協作',sha256:createHash('sha256').update(svg).digest('hex'),meta:{folder,dynamic,staticPoster:dynamic?poster:'',countsAs:1,origin:'Gemini SVG 協作',productionEvidence:{reviewed:true,method:'安全SVG與幾何去重、可繪製性、零件動畫與成品縮圖核對；減少動態時使用內部靜態預覽',reference:file,date:'2026-12-16'}}};
  asset.meta.cover=poster;asset.meta.staticPoster=dynamic?staticPoster:'';
  assets.push(asset);
  const exists=db.prepare('SELECT id FROM assets WHERE id=?').get(id);
  const refresh=process.env.STUDIO_REFRESH_STAGED_CATALOG==='1'&&data.startsWith(resolve('qa')+'\\');
  if(!exists||refresh)putAsset(db,asset);
 }catch(error){rejected.push({file,index:i,name:row.name,error:error.message});}}
}
const cells=await Promise.all(assets.map(async(a,i)=>({input:await sharp('public'+a.path).resize(96,96).png().toBuffer(),left:(i%8)*128+16,top:Math.floor(i/8)*128+12})));
if(cells.length)await sharp({create:{width:1024,height:Math.ceil(assets.length/8)*128,channels:3,background:'#f4f7fb'}}).composite(cells).png().toFile(resolve(dir,'icons-review.png'));
await writeFile('public/library/gemini-icons-catalog.json',JSON.stringify(assets,null,2));
await writeFile(resolve(dir,'icons-import.json'),JSON.stringify({accepted:assets.length,static:assets.filter(a=>!a.meta.dynamic).length,dynamic:assets.filter(a=>a.meta.dynamic).length,rejected},null,2));
db.close();console.log(JSON.stringify({accepted:assets.length,rejected}));
