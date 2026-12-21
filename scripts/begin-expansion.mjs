import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {openDatabase,getProject} from '../server/db.mjs';
const source='D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src';
const css=await readFile(source+'/shell.css','utf8');
console.log('MOTHER STYLE CONTRACT',css.slice(0,css.indexOf('body')+350));
console.log('READING ZOOM', (await readFile(source+'/reading-zoom.js','utf8')).slice(0,4600));
await mkdir('public/platform',{recursive:true});const logos=[];
for(const name of ['company-logo-light.svg','company-logo-dark.svg']){const bytes=await readFile(source+'/assets/'+name);await writeFile('public/platform/'+name,bytes);logos.push({name,source:source+'/assets/'+name,sha256:createHash('sha256').update(bytes).digest('hex')});}
const folder='maintenance/records/20261216_擴充與共用介面/'+Date.now();await mkdir(folder,{recursive:true});const db=openDatabase(),current=getProject(db);db.prepare('VACUUM INTO ?').run(resolve(folder,'before.sqlite'));const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t=>({name:t.name,count:db.prepare('SELECT count(*) AS n FROM "'+t.name+'"').get().n}));await writeFile(folder+'/before-project.json',JSON.stringify(current,null,2));await writeFile(folder+'/baseline.json',JSON.stringify({created:new Date().toISOString(),revision:current.revision,projectHash:createHash('sha256').update(JSON.stringify(current.project)).digest('hex'),tables,logos},null,2));console.log('BACKUP',folder);db.close();
