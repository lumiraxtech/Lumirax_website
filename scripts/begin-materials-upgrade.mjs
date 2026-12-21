import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openDatabase,getProject} from '../server/db.mjs';
const directory=resolve('maintenance/records/20261216_素材與生成',String(Date.now()));await mkdir(directory,{recursive:true});
const db=openDatabase(),project=getProject(db);db.prepare('VACUUM INTO ?').run(resolve(directory,'before.sqlite'));const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(({name})=>({name,count:db.prepare('SELECT count(*) n FROM "'+name+'"').get().n}));
await writeFile(resolve(directory,'before-project.json'),JSON.stringify(project,null,2));await writeFile(resolve(directory,'baseline.json'),JSON.stringify({created:new Date().toISOString(),revision:project.revision,tables},null,2));await writeFile('maintenance/current-materials-upgrade.json',JSON.stringify({directory,revision:project.revision},null,2));console.log(JSON.stringify({directory,revision:project.revision,tables}));db.close();
