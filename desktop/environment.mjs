import {mkdirSync}from'node:fs';
import {resolve}from'node:path';

export function configureDesktopPaths(app,root,url){
  if(!['http://127.0.0.1:5198/','http://127.0.0.1:5210/'].includes(url))throw Error('桌面預覽僅接受本機工作台');
  const validation=url==='http://127.0.0.1:5210/',data=resolve(root,validation?'qa/flaticon-browser-session':'.studio-data/desktop-browser'),profile=resolve(data,'profile');
  // Electron setPath requires an existing directory, before app.ready.
  mkdirSync(profile,{recursive:true});mkdirSync(resolve(data,'downloads'),{recursive:true});
  app.setPath('userData',profile);app.setPath('sessionData',profile);
  return {data,validation,title:'官網管理 · 素材瀏覽工作台'+(validation?' · 隔離驗收':'')};
}
