import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const directory=resolve('maintenance/records/20261217_Flaticon官方登入驗收');
const before=JSON.parse(await readFile(resolve(directory,'baseline.json'),'utf8'));
const hash=value=>createHash('sha256').update(value).digest('hex');
const db=new DatabaseSync(resolve('qa/flaticon-1797477904519/studio.sqlite'),{readOnly:true});
db.exec('BEGIN');
for(const [name,entry]of Object.entries(before.tables)){
 assert.match(name,/^[a-z_]+$/);
 const rows=db.prepare('SELECT * FROM "'+name+'"').all().map(row=>hash(JSON.stringify(row))).sort();
 assert.deepEqual(rows,entry.rowHashes,'Flaticon 驗收不得改動既有 QA 資料：'+name);
}
db.exec('COMMIT');db.close();
for(const [file,sha]of Object.entries(before.geminiSources))assert.equal(hash(await readFile(file)),sha,'Gemini 程式應保留：'+file);
const motherSha256=hash(await readFile('D:/Codex_洸研管理系統/work/lumirax-hr-server-deploy/src/platform.js'));
assert.equal(motherSha256,before.motherSha256);
const result={checked:new Date().toISOString(),version:'0.6.4',nativeElectronPid:6776,nativeWindowId:10488190,nativeTitle:'官網管理 · 素材瀏覽工作台 · 隔離驗收 · 0.6.4',officialLoginRequestAcceptedByNewDesktop:true,officialLoginUrl:'https://id.magnific.com/v2/log-in?client_id=flaticon&lang=en',officialLoginResult:'HTTP 403 security filter before the login form',loginFormVisible:false,verificationChallengeVisible:false,loginVerified:false,freshWebsiteDownloadVerified:false,newFlaticonImportPreviewAndDropVerified:false,unchangedQaTables:Object.keys(before.tables).length,qaRevision:33,geminiSourceFilesUnchanged:Object.keys(before.geminiSources).length,motherSha256,motherUnchanged:true,mainServerRestarted:false,qaServerRestarted:false,credentialsEnteredByAssistant:false,securitySettingsChanged:false};
await writeFile(resolve(directory,'official-login-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
