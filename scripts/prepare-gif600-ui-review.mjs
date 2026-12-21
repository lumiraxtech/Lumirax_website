import {DatabaseSync} from 'node:sqlite';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openDatabase,getProject,saveProject,putAsset} from '../server/db.mjs';
import {createSeed,node} from '../src/shared/seed.mjs';
const directory=resolve('qa/gif600-ui-review'),file=resolve(directory,'studio.sqlite'),record='maintenance/records/20261217_素材差異與動態圖600';
await mkdir(directory,{recursive:true});
const exists=await access(file).then(()=>true,()=>false);
if(!exists){
 const source=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});source.prepare('VACUUM INTO ?').run(file);source.close();
 const db=openDatabase(file),before=getProject(db),project=createSeed();
 project.name='動圖逐件隔離驗收';project.theme=before.project.theme;project.collections={};project.components=[];
 project.pages=[
  {id:'gif600-review-home',name:'動圖驗收畫布',slug:'',locale:'zh-Hant',seo:{title:'動圖逐件隔離驗收',description:'測試用途，與使用者網站分離'},nodes:[{id:'gif600-review-carousel',type:'carousel',name:'動圖驗收輪播',style:{},children:[],props:{autoplay:false,interval:6000,transition:'fade',slides:[{eyebrow:'ISOLATED MATERIAL REVIEW',title:'動畫預覽與拖曳',description:'每件套用後復原，不變更使用者網站',image:'/library/generated/gemini-wafer-inspection.png',imageAlt:'驗收原圖',imageFit:'cover',tone:'dark',button:'驗收內頁',href:'/review-secondary'}]}}]},
  {id:'gif600-review-secondary',name:'驗收內頁',slug:'review-secondary',locale:'zh-Hant',seo:{title:'驗收內頁',description:'測試頁面切換'},nodes:[node('heading','驗收內頁',{text:'逐件套用後返回檢查',level:1},{fontSize:48})]},
 ];
 project.settings.navigation=[{label:'動圖驗收畫布',href:'/'},{label:'驗收內頁',href:'/review-secondary'}];project.settings.footerText='隔離驗收 · 不公開發布';
 const saved=saveProject(db,project,before.revision,'建立獨立動圖逐件驗收畫布');
 const baseline={created:new Date().toISOString(),directory,port:5214,revision:saved.revision,documentSha256:createHash('sha256').update(JSON.stringify(project)).digest('hex'),project,sourceMainRevision:before.revision,mainModified:false};
 await writeFile(record+'/ui-review-baseline.json',JSON.stringify(baseline,null,2));db.close();
}
const db=openDatabase(file),current=getProject(db);assert.equal(current.project.name,'動圖逐件隔離驗收','只能使用本輪專用驗收資料庫');
const qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true}),progress=JSON.parse(await readFile(record+'/gif600-progress.json','utf8'));
let inserted=0;
db.exec('BEGIN IMMEDIATE');try{
 for(const result of progress.results.filter(r=>r.technical&&r.visualReview?.accepted!==false)){
  const source=qa.prepare('SELECT * FROM assets WHERE id=?').get(result.assetId),existing=db.prepare('SELECT sha256 FROM assets WHERE id=?').get(source.id);
  if(existing){assert.equal(existing.sha256,source.sha256);continue;}
  putAsset(db,{...source,meta:JSON.parse(source.meta)});inserted++;
 }db.exec('COMMIT');
}catch(e){db.exec('ROLLBACK');throw e;}
qa.close();db.close();console.log(JSON.stringify({directory,port:5214,inserted,revision:current.revision,mainModified:false}));
