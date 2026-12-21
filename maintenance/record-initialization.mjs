// Record the permitted source change and verify unrelated source retention.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mother='D:/Codex_洸研管理系統';
const deploy=mother+'/work/lumirax-hr-server-deploy';
const travel='D:/Codex_HR出差系統';
const record=path.join(project,'maintenance/records/20261215_初始化與母系統入口同步');
const normalize=file=>path.resolve(file).replaceAll('\\','/');
const changes=[mother+'/AGENTS.md',...[
 'AGENTS.md','src/platform.js','test/platform.test.mjs',
 'server/test/platform.test.mjs','server/test/module-catalog-links.test.mjs',
 'scripts/audit-subsystem-links.mjs','docs/母系統與子系統介接說明.txt',
].map(file=>deploy+'/'+file)].map(normalize);
const skip=new Set(['node_modules','.git','__pycache__','.deployment-secrets','work']);
async function walk(root,ignore=skip){
 const stat=await fs.stat(root).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
 if(!stat)return [];
 if(stat.isFile())return [root];
 const result=[];
 for(const entry of await fs.readdir(root,{withFileTypes:true})){
  if(ignore.has(entry.name)||entry.isSymbolicLink())continue;
  result.push(...await walk(path.join(root,entry.name),ignore));
 }
 return result;
}
async function inventory(){
 const roots=[mother+'/AGENTS.md',...[
  'AGENTS.md','package.json','package-lock.json','src','test','server','scripts','docs',
 ].map(name=>deploy+'/'+name),...[
  'AGENTS.md','README.md','docs','prototype/AGENTS.md','prototype/src',
  'prototype/integration','prototype/public','prototype/package.json','prototype/package-lock.json',
 ].map(name=>travel+'/'+name)];
 const files=[];
 for(const root of roots)files.push(...await walk(root));
 for(const directory of ['module-releases','selfhost-client-releases']){
  const releases=await walk(deploy+'/work/'+directory);
  files.push(...releases.filter(file=>['.asar','.json','.zip'].includes(path.extname(file))));
 }
 const result={};
 for(const file of [...new Set(files)].sort()){
  result[normalize(file)]=createHash('sha256').update(await fs.readFile(file)).digest('hex');
 }
 return result;
}
const writeNew=(name,data)=>fs.writeFile(path.join(record,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
await fs.mkdir(record,{recursive:true});
if(process.argv[2]==='before'){
 await writeNew('before.json',await inventory());
 for(const file of changes){
  const destination=path.join(record,'before',path.relative(mother,file));
  await fs.mkdir(path.dirname(destination),{recursive:true});
  await fs.copyFile(file,destination,fs.constants.COPYFILE_EXCL);
 }
 console.log('Recorded source and release baseline; backed up 8 permitted files');
}else if(process.argv[2]==='verify'){
 const before=JSON.parse(await fs.readFile(path.join(record,'before.json'),'utf8'));
 const after=await inventory();
 const changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(file=>before[file]!==after[file]).sort();
 const unexpected=changed.filter(file=>!changes.includes(file));
 const report={passed:unexpected.length===0,checkedFiles:Object.keys(before).length,
  changedFiles:changed,unexpectedChanges:unexpected,
  scope:'Inventoried mother/travel sources and existing local release files; no live Server comparison'};
 await writeNew('source-retention.json',report);
 console.log(JSON.stringify(report,null,2));
 if(!report.passed)process.exitCode=1;
}else throw Error('Use before or verify');
