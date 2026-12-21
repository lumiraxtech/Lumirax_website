import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {openDatabase,getProject,saveProject,putAsset} from '../server/db.mjs';
import {migrateMaterialGroups,materialStats} from '../server/materials.mjs';
import {addMaterialDemo} from '../src/shared/material-demo.mjs';
const base=resolve('maintenance/records/20261216_素材與生成'),dir=resolve(base,'before-apply-'+Date.now());await mkdir(dir,{recursive:true});
const primaryPath=resolve('.studio-data/studio.sqlite'),reader=new DatabaseSync(primaryPath,{readOnly:true});reader.prepare('VACUUM INTO ?').run(resolve(dir,'before.sqlite'));const oldProject=reader.prepare("SELECT * FROM projects WHERE id='orbita'").get();await writeFile(resolve(dir,'before-project.json'),JSON.stringify(oldProject,null,2));reader.close();
const motherPath='D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js',motherHash=createHash('sha256').update(await readFile(motherPath)).digest('hex');
const db=openDatabase(primaryPath),current=getProject(db);if(current.revision!==oldProject.revision)throw new Error('草稿已更新，請重新備份後重試');const assets=[...JSON.parse(await readFile('public/library/material-catalog.json','utf8')),...JSON.parse(await readFile('public/library/material-examples.json','utf8'))];let added=0;
for(const a of assets)if(!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id)){putAsset(db,a);added++;}
migrateMaterialGroups(db);const demo=addMaterialDemo(current.project,assets);if(demo.added)saveProject(db,demo.project,current.revision,'追加素材與動態示範；原有內容保留');const result={version:'0.3.0',directory:dir,created:new Date().toISOString(),beforeRevision:current.revision,revision:getProject(db).revision,addedAssets:added,visible:materialStats(db),motherPath,motherHash,primaryPath,pages:getProject(db).project.pages.length};await writeFile('maintenance/current-materials-apply.json',JSON.stringify(result,null,2));db.close();console.log(JSON.stringify(result,null,2));
