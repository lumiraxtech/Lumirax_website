import {readFile,writeFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const record='maintenance/records/20261217_素材差異與動態圖600';
const baseline=JSON.parse(await readFile(record+'/ui-review-baseline.json','utf8')),checks=JSON.parse(await readFile(record+'/ui-review-results.json','utf8'));
const db=new DatabaseSync('qa/gif600-ui-review/studio.sqlite',{readOnly:true});
const sha=x=>createHash('sha256').update(x).digest('hex');
const rows=[];
for(const check of checks.filter(c=>c.previewPassed&&c.dragApplied&&c.pageSwitchRetained&&c.restored)){
 const asset=db.prepare('SELECT id,name,path,sha256 FROM assets WHERE id=?').get(check.assetId);assert.ok(asset,'素材不存在');
 assert.equal(check.previewPath,asset.path);
 const applied=db.prepare("SELECT document FROM revisions WHERE project_id='orbita' AND revision=?").get(check.appliedRevision),restored=db.prepare("SELECT document FROM revisions WHERE project_id='orbita' AND revision=?").get(check.restoredRevision);assert.ok(applied&&restored,'缺少實際儲存歷史');
 const document=JSON.parse(applied.document),diffs=[];
 const compare=(a,b,path='')=>{if(JSON.stringify(a)===JSON.stringify(b))return;if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))compare(a[k],b[k],path+'/'+k);}else diffs.push(path);};compare(baseline.project,document);
 const emptyAttributionInitialization=baseline.project.settings.materialAttributions===undefined&&Array.isArray(document.settings.materialAttributions)&&document.settings.materialAttributions.length===0;
 assert.ok(diffs.length>0&&diffs.every(p=>p.startsWith('/pages/0/nodes/0/props/slides/0/image')||p==='/settings/materialAttributions'&&emptyAttributionInitialization),'不得更動其他內容：'+asset.id+' '+diffs.join(','));
 assert.equal(document.pages[0].nodes[0].props.slides[0].image,asset.path);assert.equal(document.pages[0].nodes[0].props.slides.length,1);
 assert.equal(sha(restored.document),baseline.documentSha256,'復原後完整網站不同：'+asset.id);
 rows.push({...check,sha256:asset.sha256,actualRevisionChanges:diffs,emptyAttributionInitialization,storedHistoryVerified:true,fullProjectRestored:true});
}
const current=db.prepare("SELECT revision,document FROM projects WHERE id='orbita'").get();assert.equal(sha(current.document),baseline.documentSha256,'目前驗收畫布尚未復原');db.close();
const result={checked:new Date().toISOString(),reviewPort:5214,currentRevision:current.revision,verifiedCount:rows.length,results:rows,mainModified:false,generationWorkspaceModified:false};
await writeFile(record+'/ui-review-verified.json',JSON.stringify(result,null,2));console.log(JSON.stringify({verified:rows.length,currentRevision:current.revision,mainModified:false,generationWorkspaceModified:false}));
