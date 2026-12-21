import {readFile,writeFile} from 'node:fs/promises';import {resolve}from'node:path';import assert from'node:assert/strict';
import {openDatabase,putAsset,getProject}from'../server/db.mjs';import{qualityCatalogs}from'./quality-delivery-catalogs.mjs';
const stage=JSON.parse(await readFile('maintenance/current-library-review.json','utf8')),directory=resolve(stage.directory);assert.ok(directory.startsWith(resolve('qa')+'\\')||directory.startsWith(resolve('qa')+'/'));
const db=openDatabase(resolve(directory,'studio.sqlite')),before=getProject(db);let registered=0;
db.exec('BEGIN IMMEDIATE');try{for(const name of qualityCatalogs)for(const a of JSON.parse(await readFile('public/library/'+name+'-catalog.json','utf8'))){putAsset(db,a);registered++;}db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
assert.deepEqual(getProject(db),before);db.close();const report={directory,registered,revision:before.revision,pages:before.project.pages.length};await writeFile('maintenance/records/20261217_素材預覽與擴充/quality-qa-stage.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
