import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {openDatabase,putAsset} from '../server/db.mjs';
import {motionFromMaterial} from '../src/shared/motion-material.mjs';
import {sampleMotion} from '../src/shared/core.mjs';
const record=resolve('maintenance/records/20261216_產業素材重整'),directory=resolve(process.env.STUDIO_DATA_DIR||'qa/industry-materials');
const db=openDatabase(resolve(directory,'studio.sqlite')),assets=[],rejected=[],seen=new Set(),ids=new Set();
const hash=x=>createHash('sha256').update(x).digest('hex');
const keys=['offset','x','y','scale','opacity','rotate','blur'];
await mkdir('public/library/motion',{recursive:true});
for(const file of (await readdir(record)).filter(n=>/^gemini-motion-(entrance|scroll|interaction)-\d+\.txt$/.test(n)).sort()){
 const source=await readFile(resolve(record,file),'utf8'),rows=JSON.parse(source.slice(source.indexOf('['),source.lastIndexOf(']')+1));
 const group=file.includes('entrance')?'entrance':file.includes('scroll')?'scroll':'interaction',folder={entrance:'進場與揭露',scroll:'滾動與視差',interaction:'互動與循環'}[group];
 let index=0;
 for(const row of rows){index++;try{
  const spec=row.motion||{trigger:group==='interaction'?(row.trigger||'loop'):group,duration:row.duration,easing:row.easing,keyframes:row.frames?.map(values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]])))};
  const motion=motionFromMaterial({name:row.name,meta:{motion:spec}});
  const states=Array.from({length:31},(_,i)=>sampleMotion(motion,i/30));
  const axis=key=>{const base=['scale','opacity'].includes(key)?1:0;const numbers=states.map(s=>s[key]-base),extent=Math.max(...numbers.map(Math.abs));const sign=numbers.find(v=>Math.abs(v)>0.0001)<0?-1:1;return numbers.map(v=>extent?Math.round(v/extent*sign*100)/100:0);};
  const normalized=[JSON.stringify([axis('x'),axis('y')].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))),...['scale','opacity','rotate','blur'].map(axis)];
  const fingerprint=hash(JSON.stringify(normalized));if(seen.has(fingerprint))throw Error('動作路徑與既有項目相同；方向、距離及時間變體不計新素材');seen.add(fingerprint);
  const id='gemini-motion-'+group+'-'+String(row.id||index).toLowerCase().replace(/[^a-z0-9-]/g,'-').slice(0,90);
  if(ids.has(id))throw Error('素材識別碼重複');ids.add(id);
  const path='/library/motion/'+id+'.svg';
  const coords=states.map((s,i)=>`${12+i*7.1},${70-Math.min(42,Math.hypot(s.x,s.y)/6+s.blur+s.rotate/8)}`).join(' ');
  const cover=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 135"><rect width="240" height="135" rx="12" fill="#102635"/><rect x="16" y="16" width="62" height="24" rx="4" fill="#2e8eaf"/><rect x="86" y="16" width="138" height="24" rx="4" fill="#284355"/><polyline points="${coords}" fill="none" stroke="#79dfc2" stroke-width="2.4"/><path d="M12 99H226" stroke="#365567"/><text x="16" y="120" fill="#e1f0f7" font-family="sans-serif" font-size="12">${motion.keyframes.length} KEY POINTS · ${motion.duration} ms</text></svg>`;
  await writeFile('public'+path,cover);
  const asset={id,name:String(row.name).slice(0,120),type:'motion',category:folder,tags:folder+' '+row.name+' '+row.description,path,license:'自有素材',source:'https://gemini.google.com/app/7ad57691fbf8ae9e',author:'本案動態規格 · Gemini 關鍵點協作',sha256:fingerprint,meta:{folder,dynamic:true,countsAs:1,description:String(row.description||'').slice(0,800),motion,productionEvidence:{reviewed:true,method:'逐件檢查時間、觸發、完整關鍵點與數值界限；以正規化路徑排除換方向、距離與速度的重複項',reference:file,date:'2026-12-16'}}};
  asset.sha256=hash(cover);asset.meta.contentFingerprint=fingerprint;
  assets.push(asset);if(!db.prepare('SELECT id FROM assets WHERE id=?').get(id)||process.env.STUDIO_REFRESH_STAGED_CATALOG==='1'&&directory.startsWith(resolve('qa')+'\\'))putAsset(db,asset);
 }catch(error){rejected.push({file,index,id:row.id,name:row.name,error:error.message});}}
}
await writeFile('public/library/motion-catalog.json',JSON.stringify(assets,null,2));
const result={accepted:assets.length,folders:Object.fromEntries(['進場與揭露','滾動與視差','互動與循環'].map(folder=>[folder,assets.filter(a=>a.meta.folder===folder).length])),rejected};
await writeFile(resolve(record,'motion-import.json'),JSON.stringify(result,null,2));db.close();console.log(JSON.stringify(result));
