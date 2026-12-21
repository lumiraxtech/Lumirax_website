import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const record='maintenance/records/20261217_素材差異與動態圖600';
const progress=JSON.parse(await readFile(record+'/gif600-progress.json','utf8'));
const baseline=JSON.parse(await readFile(record+'/baseline-ui-review-assets.json','utf8'));
const cachePath=record+'/visual-fingerprint-cache.json';
const cache=JSON.parse(await readFile(cachePath,'utf8').catch(e=>{if(e.code==='ENOENT')return '{}';throw e;}));
const rows=[...baseline,...progress.results.filter(r=>r.technical)];
for(const row of rows){
 const bytes=await readFile('public'+row.path),sha=createHash('sha256').update(bytes).digest('hex');
 if(row.sha256!==sha)throw Error('素材已變更：'+row.assetId);
 if(cache[sha])continue;
 const metadata=await sharp(bytes,{animated:true}).metadata(),pages=metadata.pages||1,samples=[];
 for(const fraction of [.2,.5,.8]){
  const pixels=await sharp(bytes,{page:Math.min(pages-1,Math.floor(pages*fraction)),pages:1}).resize(9,8,{fit:'fill'}).removeAlpha().greyscale().raw().toBuffer();
  let hash=0n;for(let y=0;y<8;y++)for(let x=0;x<8;x++)hash=(hash<<1n)|BigInt(pixels[y*9+x]>pixels[y*9+x+1]);
  samples.push(hash.toString(16).padStart(16,'0'));
 }
 cache[sha]={samples};
}
const distance=(a,b)=>{let bits=BigInt('0x'+a)^BigInt('0x'+b),n=0;while(bits){n++;bits&=bits-1n;}return n;};
const candidates=[];
for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
 const a=rows[i],b=rows[j],left=cache[a.sha256].samples,right=cache[b.sha256].samples;
 const d=Math.min(...left.flatMap(x=>right.map(y=>distance(x,y))));
 if(d<=10)candidates.push({left:{id:a.assetId,name:a.name},right:{id:b.assetId,name:b.name},hammingDistance:d,requiresManualComparison:true});
}
await writeFile(cachePath,JSON.stringify(cache,null,2));
await writeFile(record+'/visual-similarity-candidates.json',JSON.stringify({checked:new Date().toISOString(),assets:rows.length,candidates:candidates.sort((a,b)=>a.hammingDistance-b.hammingDistance),note:'僅供人工比對的近似候選，不作自動通過、刪除或獨立素材數量依據。'},null,2));
console.log(JSON.stringify({assets:rows.length,similarityCandidates:candidates.length}));
