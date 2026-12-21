import {readFile,readdir,stat,writeFile} from 'node:fs/promises';import {homedir} from 'node:os';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import ffmpeg from 'ffmpeg-static';
const folder=join(homedir(),'Downloads'),hash=b=>createHash('sha256').update(b).digest('hex');
const sourceNames=['gemini-wafer-scan.mp4','gemini-video-review-2.mp4','gemini-overhead-transport.mp4'];
const sourceHashes=new Map();for(const name of sourceNames)sourceHashes.set(hash(await readFile('public/library/generated/'+name)),name);
const files=[];
for(const name of await readdir(folder)){
 if(!/^(?:gemini.*|video(?: \(\d+\))?)\.(?:mp4|webm|mov|gif|jpe?g|png|webp)$/i.test(name))continue;
 const path=join(folder,name),info=await stat(path);if(!info.isFile()||info.mtimeMs<Date.now()-2*86400_000)continue;
 const sha256=hash(await readFile(path)),item={name,path,bytes:info.size,modified:info.mtime.toISOString(),sha256,projectSource:sourceHashes.get(sha256)||null};
 if(/\.(mp4|webm|mov)$/i.test(name)){
  let text='';try{execFileSync(ffmpeg,['-hide_banner','-i',path,'-map','0:v:0','-an','-f','null','-'],{stdio:['ignore','ignore','pipe'],timeout:20000});item.decodeCompleted=true;}catch(error){item.decodeCompleted=false;text=String(error.stderr||'');item.decodeError=text.slice(-500);}
  try{execFileSync(ffmpeg,['-hide_banner','-i',path],{stdio:['ignore','ignore','pipe'],timeout:10000});}catch(error){text=String(error.stderr||'');}
  item.duration=text.match(/Duration:\s*([0-9:.]+)/)?.[1]||'';
 }
 files.push(item);
}
const videos=files.filter(f=>/\.(mp4|webm|mov)$/i.test(f.name));
const report={checked:new Date().toISOString(),folder,scope:'最近兩日、Gemini命名或本次video命名的媒體；不改動下載資料夾',files,videos:videos.length,uniqueVideoFiles:new Set(videos.map(f=>f.sha256)).size,note:'20秒影片前10秒與已匯入的晶圓掃描重複；素材庫只另外保留後10秒天車搬運，不把合輯或重複檔另計一件。'};
await writeFile(resolve('maintenance/records/20261216_產業素材重整/gemini-downloads-audit.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
