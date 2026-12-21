import test from'node:test';import assert from'node:assert/strict';import{mkdtempSync,existsSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{resolve}from'node:path';import{configureDesktopPaths}from'../desktop/environment.mjs';
test('首次桌面啟動先建目錄再設定 Electron 路徑，主工作台與隔離驗收登入下載資料分開，拒絕其他網址',()=>{
 const root=mkdtempSync(resolve(tmpdir(),'website-desktop-')),calls=[],app={setPath(name,path){assert.ok(existsSync(path));calls.push({name,path});}};
 try{const main=configureDesktopPaths(app,root,'http://127.0.0.1:5198/'),qa=configureDesktopPaths(app,root,'http://127.0.0.1:5210/');assert.equal(main.validation,false);assert.equal(qa.validation,true);assert.notEqual(main.data,qa.data);assert.ok(existsSync(resolve(qa.data,'downloads')));assert.equal(calls.length,4);assert.throws(()=>configureDesktopPaths(app,root,'http://127.0.0.1:5198/evil'),/本機/);assert.equal(calls.length,4);}
 finally{const absolute=resolve(root);assert.ok(absolute.startsWith(resolve(tmpdir())+'\\'));rmSync(absolute,{recursive:true,force:true});}
});
