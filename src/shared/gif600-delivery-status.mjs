import {industries,materialFolder} from './material-folders.mjs';

export function gif600DeliveryStatus({baseline,catalog,mainRows,progress,ui,checked=new Date().toISOString()}){
 const counts=Object.fromEntries(industries.map(i=>[i,0]));
 const present=new Map(mainRows.map(a=>[a.id,a]));
 const completed=new Map(progress.results.map(a=>[a.assetId,a]));
 const proofs=new Map(ui.results.map(a=>[a.assetId,a]));
 const ids=new Set(),digests=new Set();
 function add(a,eligible){
  const current=present.get(a.id),proof=proofs.get(a.id);
  if(!eligible||!current||current.sha256!==a.sha256||!proof?.storedHistoryVerified||!proof.fullProjectRestored||proof.sha256!==a.sha256||ids.has(a.id)||digests.has(a.sha256))return;
  const meta=typeof a.meta==='string'?JSON.parse(a.meta):a.meta;
  if(meta?.parentIds?.length)return;
  const industry=materialFolder({...a,meta});
  if(!industries.includes(industry))return;
  ids.add(a.id);digests.add(a.sha256);counts[industry]++;
 }
 for(const a of baseline)add(a,true);
 for(const a of catalog){const review=completed.get(a.id);add(a,review?.readyToDeliver===true&&review.accepted===true&&review.sha256===a.sha256);}
 return {schemaVersion:1,checked,targetPerIndustry:100,targetTotal:600,total:Object.values(counts).reduce((a,b)=>a+b,0),counts};
}

export function validGif600DeliveryStatus(value){
 return value?.schemaVersion===1&&value.targetPerIndustry===100&&value.targetTotal===600&&typeof value.checked==='string'&&Number.isFinite(Date.parse(value.checked))&&value.counts&&industries.every(i=>Number.isSafeInteger(value.counts[i])&&value.counts[i]>=0)&&value.total===industries.reduce((n,i)=>n+value.counts[i],0);
}
