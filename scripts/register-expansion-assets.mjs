import {openDatabase,putAsset} from '../server/db.mjs';
import {extraBlocks} from '../src/shared/expansion-seed.mjs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const directory=resolve(process.env.STUDIO_DATA_DIR||'.studio-data'),root=resolve('.');
if(!directory.startsWith(root+'\\'))throw new Error('只允許本專案資料庫');
const db=openDatabase(resolve(directory,'studio.sqlite'));let added=0;
for(const b of extraBlocks()){const id='block-'+b.id;if(db.prepare('SELECT id FROM assets WHERE id=?').get(id))continue;putAsset(db,{id,name:b.name,type:'block',category:b.category,tags:b.category+' 版型 區塊',path:'',license:'CC0',source:'本專案原創區塊',author:'ORBITA demonstration studio',sha256:createHash('sha256').update(JSON.stringify(b.node)).digest('hex'),meta:{templateId:b.id}});added++;}
console.log(JSON.stringify({added,total:db.prepare('SELECT count(*) n FROM assets').get().n}));db.close();
