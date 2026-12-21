import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {groupMaterialDesigns,folderCatalog} from '../src/shared/material-folders.mjs';
import {openDatabase,seedDatabase,putAsset,queryAssets,getMaterialDesignVariants,getProject,materialRows} from '../server/db.mjs';

test('使用者指出的多代共居靜動態範本合併成一個設計，兩個原始文件保持不變',async()=>{
 const catalog=JSON.parse(await readFile('public/library/quality-sites-catalog.json','utf8'));
 const pair=catalog.filter(a=>a.id.startsWith('quality-architecture-quality-022-'));
 assert.equal(pair.length,2);const before=structuredClone(pair),groups=groupMaterialDesigns(pair);
 assert.equal(groups.length,1);assert.equal(groups[0].designVariants.length,2);assert.equal(groups[0].meta.dynamic,false);
 const folder=folderCatalog(pair,'template').find(f=>f.name==='建築');
 assert.equal(folder.count,1);assert.equal(folder.versions,2);assert.equal(folder.static,1);assert.equal(folder.dynamic,1);assert.equal(folder.overlap,1);
 assert.deepEqual(pair,before);
 const changed=structuredClone(pair[1]);changed.meta.project.pages[0].nodes[0].style.background='#203848';
 assert.equal(groupMaterialDesigns([pair[0],changed]).length,1,'只改色彩不能算新設計');
 changed.meta.project.pages[0].nodes[0].props.backgroundImage='/library/new-scene.webp';
 assert.equal(groupMaterialDesigns([pair[0],changed]).length,2,'不同主視覺須保留獨立卡片');
});
test('素材快取跟隨同連線及另一連線修改，回收、收藏及改名不會讀到舊結果',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'website-design-cache-')),path=join(dir,'studio.sqlite');
 const db=openDatabase(path),other=openDatabase(path);
 try{
  putAsset(db,{id:'one',name:'原名',type:'image',category:'科技',path:'/one.webp',license:'自有',source:'原創',author:'測試',sha256:'one'});
  const first=materialRows(db);assert.equal(materialRows(db),first);
  db.prepare('UPDATE assets SET name=?,favorite=1 WHERE id=?').run('新名','one');
  assert.notEqual(materialRows(db),first);assert.equal(queryAssets(db,{favorite:'1'}).items[0].name,'新名');
  const second=materialRows(db);other.prepare('INSERT INTO material_asset_state VALUES(?,NULL,1,NULL,?)').run('one',new Date().toISOString());
  assert.notEqual(materialRows(db),second);assert.equal(queryAssets(db).total,0);
 }finally{db.close();other.close();await rm(dir,{recursive:true,force:true});}
});
test('去重在分頁前進行，靜動篩選仍可取得原版本，舊 ID 及網站不變',async()=>{
 const catalog=JSON.parse(await readFile('public/library/quality-sites-catalog.json','utf8'));
 const pair=catalog.filter(a=>a.id.startsWith('quality-architecture-quality-022-'));
 const db=openDatabase(':memory:');seedDatabase(db);const project=getProject(db);
 for(const a of pair)putAsset(db,a);
 const other=structuredClone(pair[0]);other.id='quality-different';other.name='另一個建築設計';other.sha256='other';other.meta.project.pages[0].nodes[0].props.backgroundImage='/library/different-scene.webp';putAsset(db,other);
 const first=queryAssets(db,{type:'template',folder:'建築',limit:1});
 const second=queryAssets(db,{type:'template',folder:'建築',limit:1,offset:1});
 assert.equal(first.total,2);assert.equal(first.versionTotal,3);assert.equal(second.items.length,1);assert.notEqual(first.items[0].id,second.items[0].id);
 assert.equal(queryAssets(db,{type:'template',folder:'建築',dynamics:'dynamic'}).items[0].id,pair.find(a=>a.meta.dynamic).id);
 assert.equal(getMaterialDesignVariants(db,pair[0]).length,2);
 assert.equal(db.prepare('SELECT count(*) n FROM assets').get().n,3);assert.deepEqual(getProject(db),project);db.close();
});
