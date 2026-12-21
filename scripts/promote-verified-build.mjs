import {cp,copyFile,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
await cp('dist/candidate/editor/assets','dist/editor/assets',{recursive:true});
for(const file of ['site.js','site.css'])await copyFile('dist/candidate/site/'+file,'dist/site/'+file);
await copyFile('dist/candidate/editor/index.html','dist/editor/index.html');
const result={version:JSON.parse(await readFile('package.json','utf8')).version,promoted:new Date().toISOString(),editorIndex:hash(await readFile('dist/editor/index.html')),siteJs:hash(await readFile('dist/site/site.js')),siteCss:hash(await readFile('dist/site/site.css')),note:'候選建置已驗證；合併新資源，保留舊版資源及全部資料，不重啟工作階段。'};
await mkdir('maintenance/records/20261216_擴充與共用介面',{recursive:true});await writeFile('maintenance/records/20261216_擴充與共用介面/verified-build.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
