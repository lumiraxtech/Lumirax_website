import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

// This is a maintenance snapshot, not a generator or an automatic retry.
// Supply a state only after observing the native workbench.
const state=process.argv[2];
assert.ok(['generating_technology_priority','paused_provider_capacity','paused_awaiting_provider_result','paused_target_reached'].includes(state),'需要原生UI已觀察的狀態');
const root='maintenance/records/20261217_素材差異與動態圖600';
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=x=>createHash('sha256').update(x).digest('hex');
const previous=json(root+'/continuation-current.json');
const progress=json(root+'/gif600-progress.json');
const plan=json('public/library/gif600-scenes.json');
const verified=json(root+'/ui-review-verified.json');
const qa=new DatabaseSync('qa/flaticon-1797477904519/studio.sqlite',{readOnly:true});
const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
const fixture=new DatabaseSync('qa/gif600-ui-review/studio.sqlite',{readOnly:true});
const batch=qa.prepare("SELECT revision,document FROM creation_drafts WHERE kind='image-batch'").get();
const entries=JSON.parse(batch.document).entries;
const project=qa.prepare("SELECT revision,document FROM projects WHERE id='orbita'").get();
assert.equal(project.revision,35);
assert.equal(sha(project.document),'6e5993bebf67abfe20f1f4d4e4e05d4dd103fca0908dcad8c65ddd90e55357af');
const mainProject=main.prepare("SELECT revision,document FROM projects WHERE id='orbita'").get();
assert.equal(mainProject.revision,46);
assert.equal(JSON.parse(mainProject.document).pages.length,28);
const pending=entries.filter(e=>!e.received&&!e.deferred).map(e=>{
  const job=JSON.parse(qa.prepare('SELECT document FROM production_jobs WHERE id=?').get(e.jobId).document);
  return {...e,name:job.name,status:job.status,resultId:job.resultId,conversation:job.webConversation};
});
const awaitingProvider=pending.filter(entry=>entry.status==='awaiting_web_result');
const completedAwaitingBatchReconciliation=pending.filter(entry=>entry.status==='completed');
const counts=Object.fromEntries(Object.entries(progress.counts).map(([industry,count])=>{
  const delivered=progress.results.filter(a=>a.industry===industry&&a.readyToDeliver&&main.prepare('SELECT id FROM assets WHERE id=?').get(a.assetId)).length;
  assert.equal(count.added,delivered,'驗收通過但尚未交付，請先追加再更新接續快照');
  return [industry,count.existing+delivered];
}));
const total=Object.values(counts).reduce((a,b)=>a+b,0);
const baseline=progress.existingRaw-progress.excludedDerivatives.length;
for(const [file,hash] of Object.entries(json(root+'/gemini-preserved.json').files))assert.equal(sha(fs.readFileSync(file)),hash);
assert.equal(sha(fs.readFileSync('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js')),'0409eb8f39ec8b43897f4f4b9e9fc9679c340a02d14e898ffcb7d732691f8850');
const result={...previous,checked:new Date().toISOString(),state,
  qaRevision:project.revision,qaProjectSha256:sha(project.document),
  fixtureRevision:fixture.prepare("SELECT revision FROM projects WHERE id='orbita'").get().revision,
  uiVerified:verified.results.length,added:total-baseline,total,remaining:600-total,counts,
  batch:{revision:batch.revision,entries:entries.length,received:entries.filter(e=>e.received).length,deferred:entries.filter(e=>e.deferred),pending,awaitingProvider,completedAwaitingBatchReconciliation},
  currentJobId:awaitingProvider[0]?.jobId,currentConversation:awaitingProvider[0]?.conversation,
  providerState:state==='paused_provider_capacity'?'provider_capacity_limit':state==='paused_target_reached'?'capacity_recovered_target_reached':previous.providerState,
  focusIndustry:plan.focusIndustry,focusTarget:100,focusQualified:counts['科技'],focusRemaining:Math.max(0,100-counts['科技']),
  sourcePlanRevision:plan.planRevision,supplementRevision:plan.supplementRevision,supplementalSpecifications:plan.supplementalScenes?.length||0,
  note:'合格數只計實際主庫中具品質決策及完整逐件UI歷史的完整動圖。原600份與已建立場景／job保持；補充規格不計成品。主46／28頁、使用者QA35完整SHA、五個Gemini來源及母平台SHA保持；不重啟主Node或Electron，不停用閒置規則。',
};
qa.close();main.close();fixture.close();
fs.writeFileSync(root+'/continuation-current.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({state,total,technology:counts['科技'],remainingTechnology:result.focusRemaining,batchRevision:batch.revision,pending:pending.map(p=>({jobId:p.jobId,name:p.name,conversation:p.conversation}))}));
