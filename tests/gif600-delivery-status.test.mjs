import test from 'node:test';
import assert from 'node:assert/strict';
import {gif600DeliveryStatus,validGif600DeliveryStatus} from '../src/shared/gif600-delivery-status.mjs';
const asset=(id,industry='科技',sha256=id,meta={})=>({id,sha256,type:'animated-image',name:industry+'｜'+id+'｜完整動圖',category:industry,meta:{folder:industry,...meta}});
const proof=a=>({assetId:a.id,sha256:a.sha256,storedHistoryVerified:true,fullProjectRestored:true});
const ready=a=>({assetId:a.id,sha256:a.sha256,received:true,accepted:true,readyToDeliver:true});
test('入庫計數只收主庫可用且品質、操作均通過的獨立完整檔，不把收到、規格或派生計入',()=>{
 const original=asset('original'),derived=asset('derived','科技','derived',{parentIds:['original']}),good=asset('good','醫療'),raw=asset('raw'),rejected=asset('rejected'),notDelivered=asset('not-delivered'),changed=asset('changed');
 const catalog=[good,raw,rejected,notDelivered,changed];
 const progress={results:[ready(good),{...ready(raw),accepted:false,readyToDeliver:false},{...ready(rejected),accepted:false,readyToDeliver:false},ready(notDelivered),ready(changed)]};
 const status=gif600DeliveryStatus({baseline:[original,derived],catalog,mainRows:[original,derived,good,raw,rejected,{...changed,sha256:'other'}],progress,ui:{results:[original,derived,...catalog].map(proof)},checked:'2026-12-17T11:20:00.000Z'});
 assert.equal(status.total,2);assert.equal(status.counts.科技,1);assert.equal(status.counts.醫療,1);assert.ok(validGif600DeliveryStatus(status));
});
test('同一完整檔案與欠缺儲存／復原證據均不重複計數',()=>{
 const a=asset('first'),b=asset('copy','科技','first'),c=asset('no-restore','建築'),d=asset('no-store','文創');
 const status=gif600DeliveryStatus({baseline:[a],catalog:[b,c,d],mainRows:[a,b,c,d],progress:{results:[b,c,d].map(ready)},ui:{results:[proof(a),proof(b),{...proof(c),fullProjectRestored:false},{...proof(d),storedHistoryVerified:false}]}});
 assert.equal(status.total,1);assert.equal(status.counts.科技,1);assert.equal(status.counts.建築,0);assert.equal(status.counts.文創,0);
});
