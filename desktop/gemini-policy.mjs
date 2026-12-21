import {resolve,sep} from 'node:path';
export function geminiNavigation(value){
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&['gemini.google.com','accounts.google.com','myaccount.google.com'].includes(u.hostname)&&!u.pathname.startsWith('/o/oauth2/');}catch{return false;}
}
export function geminiPage(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname==='gemini.google.com';}catch{return false;}}
export function geminiDownload(name){return /\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(name)&&!/[\\/\0]/.test(name);}
export function geminiOutputPath(root,jobId,name,data){
  if(!/^[a-f0-9-]{36}$/.test(jobId)||!geminiDownload(name))throw Error('生成下載資料不正確');
  const directory=resolve(data||resolve(root,'.studio-data/desktop-browser'));
  if(!directory.startsWith(resolve(root)+sep))throw Error('生成下載必須在本專案內');
  const base=resolve(directory,'gemini-downloads',jobId),path=resolve(base,name);
  if(!path.startsWith(base+sep))throw Error('下載路徑不正確');return path;
}
export function geminiReferencePath(root,path){const base=resolve(root,'public/library');const file=resolve(root,'public'+path);if(!path?.startsWith('/library/')||!file.startsWith(base+sep))throw Error('參考素材路徑不正確');return file;}

export function sameGeminiConversation(a,b){if(!geminiPage(a)||!geminiPage(b))return false;return new URL(a).pathname===new URL(b).pathname&&/^\/app\/[a-zA-Z0-9_-]+$/.test(new URL(a).pathname);}
