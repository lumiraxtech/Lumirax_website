import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const {record}=JSON.parse(readFileSync('maintenance/current-lumirax-industries-hd.json','utf8'));
const manifest=JSON.parse(readFileSync(record+'/generated.json','utf8')),args=process.argv.slice(2);
assert.ok(args.length&&args.length%3===0,'每件需提供 key、實際下載檔名中的識別碼、原對話ID');
for(let i=0;i<args.length;i+=3){
 const [key,id,chat]=args.slice(i,i+3);assert.match(key,/^(aerospace|chemical|composites|automotive|construction|wood|electronics|food)-0[123]$/);assert.match(id,/^[a-f0-9]{16}$/);assert.match(chat,/^[a-f0-9]{16}$/);assert.ok(!manifest.some(a=>a.key===key),'重複素材：'+key);
 const from='C:/Users/home/Downloads/Gemini_Generated_Image_'+id+'.jpeg',file=record+'/generated/'+key+'.jpeg',bytes=readFileSync(from),m=await sharp(bytes).metadata();assert.ok(m.width>=2560&&m.height>=1440,'原圖解析度不足');
 const sha=createHash('sha256').update(bytes).digest('hex');assert.ok(!manifest.some(a=>a.sha===sha),'重複原圖');copyFileSync(from,file);manifest.push({key,file,download:from,width:m.width,height:m.height,source:'https://gemini.google.com/app/'+chat,sha,quality:'pending'});
}
writeFileSync(record+'/generated.json',JSON.stringify(manifest,null,2));console.log(JSON.stringify({registered:args.length/3,total:manifest.length,keys:manifest.map(a=>a.key)}));
