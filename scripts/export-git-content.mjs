import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync,writeFileSync,mkdirSync,statSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {resolve,relative} from 'node:path';

const root=resolve('.'),content=resolve('content');
const hash=x=>createHash('sha256').update(x).digest('hex');
const json=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const cacheFile=resolve('maintenance/git/file-hashes.json');
const previous=existsSync(cacheFile)?JSON.parse(readFileSync(cacheFile,'utf8')):{};
const manifestPath=resolve(content,'manifest.json');
const previousProjects=new Map(
  (existsSync(manifestPath)?JSON.parse(readFileSync(manifestPath,'utf8')).projects:[]).map(project=>[project.id,project]),
);
const nextCache={};
if(!existsSync('.studio-data/studio.sqlite'))throw Error('找不到本機主稿資料庫，停止匯出，不覆蓋Git快照。');
mkdirSync(content+'/projects',{recursive:true});
const db=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
let projects,assets,state;
try{
 db.exec('BEGIN');
 projects=db.prepare('SELECT id,revision,document FROM projects ORDER BY id').all();
 assets=db.prepare('SELECT * FROM assets ORDER BY id').all();
 state=db.prepare('SELECT * FROM material_asset_state ORDER BY asset_id').all();
 db.exec('COMMIT');
}finally{db.close();}
const projectList=[];
for(const row of projects){
 if(!/^[a-z0-9-]+$/i.test(row.id))throw Error('不合法的專案ID');
 const project=JSON.parse(row.document),path='projects/'+row.id+'.json';
 json(content+'/'+path,project);
 const sha256=hash(readFileSync(content+'/'+path));
 const previousProject=previousProjects.get(row.id);
 const sourceRevision=previousProject?.sha256===sha256?previousProject.sourceRevision:row.revision;
 projectList.push({id:row.id,sourceRevision,path,sha256,pages:project.pages.length});
}
const catalog=JSON.stringify(assets);
if([/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/\bghp_[A-Za-z0-9]{30,}\b/,/\bgithub_pat_[A-Za-z0-9_]{40,}\b/,/\bAIza[0-9A-Za-z_-]{30,}\b/,/\bsk-[A-Za-z0-9]{32,}\b/].some(p=>p.test(catalog)))throw Error('素材中繼資料疑似包含憑證，停止匯出；不輸出內容。');
writeFileSync(content+'/assets.json.gz',gzipSync(Buffer.from(catalog),{level:9}));
json(content+'/material-state.json',state);
const files=[];
function scan(directory){for(const entry of readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){const path=directory+'/'+entry.name;if(entry.isSymbolicLink())throw Error('素材目錄含符號連結，請先確認範圍：'+path);if(entry.isDirectory())scan(path);else{const key=relative(root,path).replaceAll('\\','/'),before=statSync(path),cached=previous[key];let sha256;if(cached&&cached.bytes===before.size&&cached.mtime===before.mtimeMs&&cached.ctime===before.ctimeMs)sha256=cached.sha256;else{sha256=hash(readFileSync(path));const after=statSync(path);if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs)throw Error('匯出期間素材發生修改，請待保存完成後重試：'+key);}files.push({path:key,bytes:before.size,sha256});nextCache[key]={bytes:before.size,mtime:before.mtimeMs,ctime:before.ctimeMs,sha256};}}}
scan(resolve('public'));
json(content+'/files.json',files);
json(manifestPath,{schema:1,projects:projectList,assets:{path:'assets.json.gz',count:assets.length,sha256:hash(readFileSync(content+'/assets.json.gz'))},state:{path:'material-state.json',count:state.length,sha256:hash(readFileSync(content+'/material-state.json'))},files:{path:'files.json',count:files.length,sha256:hash(readFileSync(content+'/files.json'))},excluded:'登入狀態、帳號、收件、訂單、瀏覽統計、生成佇列、本機歷史備份'});
const large=[...files.filter(f=>f.bytes>=1024*1024).map(f=>f.path),'content/assets.json.gz'];
const attrs=['# 保留原始位元組；大型素材由Git LFS管理。由export-git-content.mjs維護。','* -text',...large.sort().map(p=>{if(/[\s"\\\r\n]/.test(p))throw Error('LFS路徑需人工處理：'+p);return '/'+p+' filter=lfs diff=lfs merge=lfs -text';})];
writeFileSync('.gitattributes',attrs.join('\n')+'\n');
mkdirSync(resolve('maintenance/git'),{recursive:true});json(cacheFile,nextCache);
console.log(JSON.stringify({projects:projectList.map(({id,sourceRevision,pages})=>({id,sourceRevision,pages})),assets:assets.length,publicFiles:files.length,lfsFiles:large.length,lfsMB:Math.round(files.filter(f=>f.bytes>=1024*1024).reduce((n,f)=>n+f.bytes,0)/1048576)}));
