import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openDatabase,getProject,saveProject,putAsset} from '../server/db.mjs';
import {addMaterialDemo} from '../src/shared/material-demo.mjs';
const stage=JSON.parse(await readFile('maintenance/current-materials-stage.json','utf8')),db=openDatabase(resolve(stage.directory,'studio.sqlite')),assets=[...JSON.parse(await readFile('public/library/material-catalog.json','utf8')),...JSON.parse(await readFile('public/library/material-examples.json','utf8'))];
for(const a of assets)if(!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id))putAsset(db,a);
const current=getProject(db),result=addMaterialDemo(current.project,assets);if(result.added)saveProject(db,result.project,current.revision,'追加視覺與動態示範；原有頁面保留');console.log(JSON.stringify({pages:result.project.pages.length,added:result.added}));db.close();
