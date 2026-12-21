import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {validateGifScenePlan} from '../src/shared/gemini-image-batch.mjs';
const sources=['001','002'];
const industryByPrefix={technology:'科技',architecture:'建築',creative:'文創',medical:'醫療',gaming:'電競',food:'餐飲'};
const scenes=(await Promise.all(sources.map(async n=>{const path='maintenance/records/20261217_素材預覽與擴充/gemini-gif-scenes-'+n;const receipt=JSON.parse(await readFile(path+'.source.json','utf8'));return JSON.parse(await readFile(path+'.json','utf8')).map(scene=>({...scene,source:receipt.source}));}))).flat();
for(const prefix of ['technology','architecture','creative','medical','gaming','food']){
 const path='maintenance/records/20261217_素材差異與動態圖600/gemini-'+prefix+'-021-100';
 const text=await readFile(path+'.json','utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 if(text){const receipt=JSON.parse(await readFile(path+'.source.json','utf8'));const added=JSON.parse(text);if(added.length!==80)throw Error('擴充規格數量不完整：'+prefix);scenes.push(...added.map(scene=>({...scene,industry:scene.industry||industryByPrefix[prefix],source:receipt.source})));}
}
validateGifScenePlan({provider:'Gemini',scenes});
const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true}),qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
const prepared=JSON.parse(await readFile('maintenance/records/20261217_素材差異與動態圖600/prepared-scenes.json','utf8'));
const jobs=qa.prepare('SELECT document FROM production_jobs ORDER BY updated').all().map(r=>JSON.parse(r.document));
const batchRow=qa.prepare("SELECT document FROM creation_drafts WHERE kind='image-batch'").get();
const batchEntries=batchRow?JSON.parse(batchRow.document).entries:[];
const priorPlan=JSON.parse(await readFile('public/library/gif600-scenes.json','utf8').catch(e=>{if(e.code==='ENOENT')return 'null';throw e;}));
const existing=[];
for(const scene of scenes){
 const original=main.prepare('SELECT id FROM assets WHERE id=?').get('gemini-background-'+scene.id);
 if(original){existing.push({sceneId:scene.id,assetId:original.id,received:true});continue;}
 const pending=prepared.find(s=>s.sceneId===scene.id);
 const job=pending?jobs.find(j=>j.id===pending.jobId):jobs.find(j=>j.kind==='animated-image'&&j.mode==='web'&&j.name===scene.industry+'｜'+scene.name+'｜完整動圖'&&j.status!=='cancelled');
 if(job)existing.push({sceneId:scene.id,jobId:job.id,received:job.status==='completed',...(job.resultId?{assetId:job.resultId}:{})});
}
const order=['科技','建築','文創','醫療','電競','餐飲'],sorted=[];
for(let i=0;i<100;i++)for(const industry of order){const scene=scenes.filter(s=>s.industry===industry).sort((a,b)=>a.id.localeCompare(b.id))[i];if(scene)sorted.push(scene);}
if(sorted.length!==scenes.length)throw Error('產業規格數目有誤，停止輸出以免遺漏場景');
const plan=validateGifScenePlan({id:'gif600-scenes-v1',provider:'Gemini',targetPerIndustry:100,countsAsFinished:0,existing,scenes:sorted});
if(priorPlan?.focusIndustry){plan.focusIndustry=priorPlan.focusIndustry;plan.focusTarget=100;validateGifScenePlan(plan);}
if(priorPlan?.supplementalScenes){plan.supplementalScenes=structuredClone(priorPlan.supplementalScenes);validateGifScenePlan(plan);}
const replacements=JSON.parse(await readFile('maintenance/records/20261217_素材差異與動態圖600/gif600-plan-replacements.json','utf8').catch(e=>{if(e.code==='ENOENT')return '[]';throw e;}));
for(const replacement of replacements){
 const index=plan.scenes.findIndex(s=>s.id===replacement.originalSceneId);
 if(index<0||plan.scenes[index].industry!==replacement.scene.industry)throw Error('替代場景產業或原始ID不符');
 if(existing.some(e=>e.sceneId===replacement.originalSceneId))throw Error('已建立任務或收到的場景不可被替換：'+replacement.originalSceneId);
 plan.scenes[index]={...replacement.scene,replacesSceneId:replacement.originalSceneId};
}
validateGifScenePlan(plan);
// Preserve jobs created from replacement scenes as well as original scenes.
// The persisted batch is authoritative; rebuilding a plan must not orphan or
// silently change a request which has already been submitted.
for(const entry of batchEntries){
 const job=entry.jobId?jobs.find(j=>j.id===entry.jobId):null;
 if(!job)continue;
 const scene=[...plan.scenes,...(plan.supplementalScenes||[])].find(s=>s.id===entry.sceneId),previous=[...(priorPlan?.scenes||[]),...(priorPlan?.supplementalScenes||[])].find(s=>s.id===entry.sceneId);
 if(previous&&(!scene||JSON.stringify(previous)!==JSON.stringify(scene)))throw Error('已建立任務的場景不可變更或移除：'+entry.sceneId);
 if(!scene){if(job.status==='awaiting_web_result')throw Error('不可遺漏原待接收任務：'+entry.sceneId);continue;}
 const record={...entry,sceneId:entry.sceneId,jobId:job.id,received:entry.deferred?false:job.status==='completed',...(job.resultId?{assetId:job.resultId}:{})};
 const index=existing.findIndex(e=>e.sceneId===entry.sceneId);
 if(index<0)existing.push(record);else existing[index]=record;
}
for(const industry of order)if(plan.scenes.filter(s=>s.industry===industry).length!==100)throw Error('替換後仍須維持每產業100份規格');
if(replacements.length)plan.planRevision=replacements.reduce((revision,r)=>Math.max(revision,Number(r.scene.id.match(/-r(\d+)-/)?.[1]||0)+1),2);
const priorityById=new Map(replacements.map(r=>[r.scene.id,Number.isInteger(r.priority)?r.priority:0]));
if([...priorityById.values()].some(priority=>priority<0||priority>2))throw Error('場景優先度需介於0至2');
const pendingSceneIds=new Set([...existing,...batchEntries].filter(e=>!e.received&&!e.deferred&&jobs.some(j=>j.id===e.jobId&&['awaiting_web_result','completed'].includes(j.status))).map(e=>e.sceneId));
plan.scenes.sort((a,b)=>Number(pendingSceneIds.has(b.id))-Number(pendingSceneIds.has(a.id))||Number(b.industry===plan.focusIndustry)-Number(a.industry===plan.focusIndustry)||(priorityById.get(b.id)||0)-(priorityById.get(a.id)||0));
plan.prioritySceneIds=plan.scenes.filter(s=>(priorityById.get(s.id)||0)>0).map(s=>s.id);
await writeFile('public/library/gif600-scenes.json',JSON.stringify(plan,null,2));main.close();qa.close();
console.log(JSON.stringify({specifications:scenes.length,existing:existing.filter(e=>e.received).length,remainingSpecifications:scenes.length-existing.filter(e=>e.received).length,target:600,note:'規格與收到數，不代表600件完成或藝術品質全數通過。'}));
