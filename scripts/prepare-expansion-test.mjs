import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openDatabase,getProject,saveProject} from '../server/db.mjs';
import {expandDemo} from '../src/shared/expansion-seed.mjs';
const directory='qa/expansion-'+Date.now();await mkdir(directory,{recursive:true});const db=openDatabase();db.prepare('VACUUM INTO ?').run(resolve(directory,'studio.sqlite'));db.close();const test=openDatabase(resolve(directory,'studio.sqlite')),before=getProject(test),result=expandDemo(before.project);saveProject(test,result.project,before.revision,'擴充功能隔離示範');test.close();await writeFile('qa/current-expansion.json',JSON.stringify({directory,port:5200},null,2));console.log(directory);
