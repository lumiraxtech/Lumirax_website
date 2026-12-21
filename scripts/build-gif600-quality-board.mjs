import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import sharp from 'sharp';
import {materialFolder,industries} from '../src/shared/material-folders.mjs';
const record='maintenance/records/20261217_素材差異與動態圖600';
const directory=record+'/industry-review';await mkdir(directory,{recursive:true});
const progress=JSON.parse(await readFile(record+'/gif600-progress.json','utf8'));
const baseline=JSON.parse(await readFile(record+'/baseline-ui-review-assets.json','utf8'));
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const old=baseline.map(a=>{const row=db.prepare('SELECT * FROM assets WHERE id=?').get(a.assetId);return{...a,industry:materialFolder({...row,meta:JSON.parse(row.meta)})};});db.close();
const assets=[...old,...progress.results.filter(a=>a.readyToDeliver)];
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const boards=[];
for(const industry of industries){
 const items=assets.filter(a=>a.industry===industry),layers=[];
 for(let i=0;i<items.length;i++){
  const a=items[i],bytes=await readFile('public'+a.path),metadata=await sharp(bytes,{animated:true}).metadata();
  const input=await sharp(bytes,{page:Math.floor((metadata.pages-1)/2),pages:1}).resize(320,180,{fit:'contain',background:'#16212d'}).webp().toBuffer();
  const left=(i%4)*320,top=Math.floor(i/4)*218;layers.push({input,left,top});
  const label=(i+1)+'. '+a.name.replace(new RegExp('^'+industry+'[ ·｜]*'),'').replace(/｜完整動圖$/,'');
  layers.push({input:Buffer.from('<svg width="320" height="38"><rect width="320" height="38" fill="#f1f4f8"/><text x="8" y="17" font-family="Microsoft JhengHei" font-size="12" fill="#172d44">'+escape(label.slice(0,24))+'</text><text x="8" y="32" font-family="Arial" font-size="9" fill="#506175">'+escape(a.assetId)+'</text></svg>'),left,top:top+180});
 }
 const file=directory+'/'+industry+'.webp';await sharp({create:{width:1280,height:Math.max(218,Math.ceil(items.length/4)*218),channels:3,background:'#16212d'}}).composite(layers).webp({quality:85}).toFile(file);
 boards.push({industry,count:items.length,file,assets:items.map(a=>({id:a.assetId,name:a.name}))});
}
await writeFile(directory+'/index.json',JSON.stringify({checked:new Date().toISOString(),boards,note:'僅供人工並列檢查，預覽取樣不另計素材。'},null,2));
console.log(JSON.stringify(boards.map(({assets,...board})=>board)));
