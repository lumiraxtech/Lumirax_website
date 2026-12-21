import {DatabaseSync} from 'node:sqlite';
import {openDatabase,putAsset,getProject} from '../server/db.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const dir=resolve('qa/materials-0.3.0-'+Date.now());await mkdir(dir,{recursive:true});
const primary=new DatabaseSync(resolve('.studio-data/studio.sqlite'),{readOnly:true});primary.prepare('VACUUM INTO ?').run(resolve(dir,'studio.sqlite'));primary.close();
const db=openDatabase(resolve(dir,'studio.sqlite')),catalog=JSON.parse(await readFile('public/library/material-catalog.json','utf8'));let added=0;for(const a of catalog)if(!db.prepare('SELECT id FROM assets WHERE id=?').get(a.id)){putAsset(db,a);added++;}const record={directory:dir,revision:getProject(db).revision,added};await writeFile('maintenance/current-materials-stage.json',JSON.stringify(record,null,2));db.close();console.log(JSON.stringify(record));
