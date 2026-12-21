import {spawn} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),base='http://127.0.0.1:5221';
async function healthy(){try{const r=await fetch(base+'/api/health',{signal:AbortSignal.timeout(1500)});const v=await r.json();return v.moduleId==='website-management'&&v.mode==='development';}catch{return false;}}
if(!await healthy()){
 if(!existsSync(resolve(root,'dist/candidate/editor/index.html')))throw Error('缺少候選工作區建置，請先完成建置。');
 const p=spawn(process.execPath,['server/index.mjs','--built'],{cwd:root,env:{...process.env,STUDIO_PORT:'5221',STUDIO_DATA_DIR:'.studio-data',STUDIO_CANDIDATE:'1'},detached:true,windowsHide:true,stdio:'ignore'});p.unref();
 for(let i=0;i<40&&!await healthy();i++)await new Promise(r=>setTimeout(r,250));
 if(!await healthy())throw Error('洸研官網本機工作區未能啟動，請確認 5221 連接埠。');
}
if(!process.argv.includes('--serve-only')){
 const p=spawn('rundll32.exe',['url.dll,FileProtocolHandler',base+'/?project=lumirax'],{detached:true,windowsHide:true,stdio:'ignore'});p.unref();
}
console.log('洸研官網編輯器：'+base+'/?project=lumirax');
console.log('洸研官網預覽：'+base+'/preview/lumirax/');
