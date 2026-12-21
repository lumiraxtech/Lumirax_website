import{readFile,writeFile,readdir,mkdir,access}from'node:fs/promises';
import{resolve}from'node:path';import{createHash}from'node:crypto';
import{blockFromSpec,blockStructure}from'../src/shared/block-spec.mjs';
import{createSeed}from'../src/shared/seed.mjs';import{walk,clone,validateProject}from'../src/shared/core.mjs';
import{materialDynamic}from'../src/shared/material-folders.mjs';
import{motionFromMaterial}from'../src/shared/motion-material.mjs';
import{openDatabase,putAsset}from'../server/db.mjs';
import{parseGeminiArray}from'./gemini-json.mjs';
const record=resolve('maintenance/records/20261216_產業素材重整'),directory=resolve(process.env.STUDIO_DATA_DIR||'qa/industry-materials'),db=openDatabase(resolve(directory,'studio.sqlite'));
const hash=x=>createHash('sha256').update(x).digest('hex'),seen=new Set(),assets=[],rejected=[],syntaxRepairs=[];
const purposes={hero:'首頁橫幅',products:'產品與服務',features:'功能與優勢',stories:'故事與作品',process:'流程與數據',news:'新聞與內容',contact:'聯絡與頁尾'};
const motions=JSON.parse(await readFile('public/library/motion-catalog.json','utf8'));
let jobs=[];try{jobs=JSON.parse(await readFile(resolve(record,'block-generation-jobs.json'),'utf8'));}catch{}
await mkdir('public/library/blocks/gemini',{recursive:true});
for(const file of(await readdir(record)).filter(n=>/^gemini-block-[a-z]+-(static|dynamic)-\d+\.txt$/.test(n)).sort((a,b)=>a.replace('-static-','-0-').replace('-dynamic-','-1-').localeCompare(b.replace('-static-','-0-').replace('-dynamic-','-1-')))){
 const key=file.match(/^gemini-block-([a-z]+)-/)[1],folder=purposes[key];if(!folder)continue;
 const text=await readFile(resolve(record,file),'utf8');let rows;try{const parsed=parseGeminiArray(text);rows=parsed.rows;if(parsed.repairs.length)syntaxRepairs.push({file,repairs:parsed.repairs});}catch(error){rejected.push({file,error:'JSON格式不完整：'+error.message});continue;}let index=0;
 for(const row of rows){index++;try{
  if(typeof row.id!=='string'||!/^[a-z0-9-]{1,120}$/.test(row.id))throw Error('區塊識別碼不正確');
  const id='gemini-block-'+row.id,node=blockFromSpec(row,'n-'+hash(row.id).slice(0,16));
  const structural=hash(JSON.stringify(blockStructure(node)));if(seen.has(structural))throw Error('與本批已完成區塊結構重複，換字換色不計新設計');
  for(const effect of row.effects||[]){let target=node;for(const i of effect.path||[])target=target?.children?.[i];const motion=motions.find(m=>m.id===effect.id);if(!target||!motion)throw Error('動畫目標或素材不存在');target.motion=motionFromMaterial(motion);}
  const dynamic=materialDynamic({type:'block',meta:{node}});if(dynamic!==!!row.dynamic)throw Error('靜態／動態標示與實際內容不符');
  const paths=[];walk([node],n=>{for(const k of ['src','backgroundImage'])if(n.props[k])paths.push(n.props[k]);});for(const path of paths)await access('public'+path);
  const project=createSeed();project.pages=[{id:'block-review',name:row.name,slug:'',seo:{title:row.name,description:row.description||row.name},nodes:[node]}];project.collections={};project.components=[];const errors=validateProject(project);if(errors.length)throw Error(errors.join('；'));
  seen.add(structural);const document=JSON.stringify(node,null,2),path='/library/blocks/gemini/'+id+'-'+hash(document).slice(0,12)+'.json';await writeFile('public'+path,document);
  const cover=paths.find(p=>/\.(png|jpe?g|webp)$/i.test(p))||'/library/generated/gemini-wafer-inspection.png';
  const asset={id,name:row.name,type:'block',category:folder,tags:[folder,row.industry,row.artDirection,row.description].join(' '),path,license:'自有素材',source:'https://gemini.google.com/app/7ad57691fbf8ae9e',author:'本案編輯結構規格 · Gemini 布局協作',sha256:hash(document),meta:{node,cover,folder,industry:row.industry,styles:[row.artDirection],dynamic,countsAs:1,description:row.description,fontCss:['/library/fonts/families/noto-serif-tc/family.css'],contentFingerprint:hash(JSON.stringify(node,(k,v)=>k==='id'?undefined:v)),structureFingerprint:structural,productionEvidence:{reviewed:true,method:'解析固定節點格式、安全樣式與本地資源；手機預設、專案驗證及結構去重',reference:file,date:'2026-12-16'}}};
  let source=jobs.find(j=>j.purpose===key)?.source;try{source=JSON.parse(await readFile(resolve(record,file+'.source.json'),'utf8')).source||source;}catch{}if(source&&/^https:\/\/gemini\.google\.com\/app\/[a-f0-9]+/.test(source))asset.source=source;
  assets.push(asset);if(!db.prepare('SELECT id FROM assets WHERE id=?').get(id)||process.env.STUDIO_REFRESH_STAGED_CATALOG==='1'&&directory.startsWith(resolve('qa')+'\\'))putAsset(db,asset);
 }catch(error){rejected.push({file,index,id:row.id,name:row.name,error:error.message});}}
}
await writeFile('public/library/block-catalog.json',JSON.stringify(assets,null,2));
const report={accepted:assets.length,groups:Object.fromEntries(Object.values(purposes).map(folder=>[folder,{static:assets.filter(a=>a.meta.folder===folder&&!a.meta.dynamic).length,dynamic:assets.filter(a=>a.meta.folder===folder&&a.meta.dynamic).length}])),syntaxRepairs,rejected};await writeFile(resolve(record,'block-import.json'),JSON.stringify(report,null,2));db.close();console.log(JSON.stringify(report));
