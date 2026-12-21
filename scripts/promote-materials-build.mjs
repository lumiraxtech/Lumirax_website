import {cp,copyFile,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
await cp('dist/candidate/editor/assets','dist/editor/assets',{recursive:true});for(const file of ['site.js','site.css'])await copyFile('dist/candidate/site/'+file,'dist/site/'+file);await copyFile('dist/candidate/editor/index.html','dist/editor/index.html');
const result={version:'0.3.0',promoted:new Date().toISOString(),editorIndex:hash(await readFile('dist/editor/index.html')),siteJs:hash(await readFile('dist/site/site.js')),siteCss:hash(await readFile('dist/site/site.css')),note:'只提升本專案候選檔案，保留舊資源與全部資料；沒有母系統發布。'};const dir='maintenance/records/20261216_素材與生成';await mkdir(dir,{recursive:true});await writeFile(dir+'/verified-build.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
