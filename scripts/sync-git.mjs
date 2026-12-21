import {spawnSync} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
const args=process.argv.slice(2),at=args.indexOf('--message'),message=at<0?'同步官網與系統更新':args[at+1];
if(!message||args.some((a,i)=>a!=='--message'&&i!==at+1))throw Error('用法：npm run git:sync -- --message "本次修改內容"');
function run(command,args,{capture=false,allowed=[0]}={}){const r=spawnSync(command,args,{encoding:'utf8',stdio:capture?'pipe':'inherit',windowsHide:true,maxBuffer:32*1024*1024});if(r.error)throw r.error;if(!allowed.includes(r.status))throw Error(command+'執行失敗'+(capture?'：'+r.stderr:''));return capture?r.stdout.trim():r.status;}
const remote='git@github.com:lumiraxtech/Lumirax_website.git';
if(run('git',['remote','get-url','origin'],{capture:true})!==remote)throw Error('origin與授權儲存庫不一致，停止同步');
if(run('git',['branch','--show-current'],{capture:true})!=='main')throw Error('請先確認分支；同步工具僅處理main，不切換或強制推送');
run('git',['fetch','origin']);
const ref=spawnSync('git',['show-ref','--verify','--quiet','refs/remotes/origin/main'],{windowsHide:true});
if(ref.status===0&&spawnSync('git',['merge-base','--is-ancestor','origin/main','HEAD'],{windowsHide:true}).status!==0)throw Error('遠端有尚未整合的修改，請先合併並驗證；不覆蓋遠端');
run(process.execPath,['scripts/export-git-content.mjs']);
run('git',['add','--all']);
const files=run('git',['diff','--cached','--name-only','--diff-filter=ACMR','-z'],{capture:true}).split('\0').filter(Boolean);
const patterns=[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/\bghp_[A-Za-z0-9]{30,}\b/,/\bgithub_pat_[A-Za-z0-9_]{40,}\b/,/\bAIza[0-9A-Za-z_-]{30,}\b/,/\bsk-[A-Za-z0-9]{32,}\b/];
for(const f of files){if(/(?:^|\/)(?:\.env(?:\.|$)|id_rsa|id_ed25519)|\.(?:sqlite|pem|key)(?:$|-)/i.test(f))throw Error('禁止提交登入／私鑰／本機資料庫：'+f);if(statSync(f).size>100*1024*1024&&!run('git',['show',':'+f],{capture:true}).startsWith('version https://git-lfs.github.com/spec/v1'))throw Error('大型檔案未使用LFS：'+f);if(/\.(?:[cm]?js|tsx?|json|md|txt|ps1|cmd|html|css|ya?ml)$/i.test(f)){const text=readFileSync(f,'utf8');if(patterns.some(p=>p.test(text)))throw Error('疑似憑證，已停止提交（不輸出內容）：'+f);}}
const changed=spawnSync('git',['diff','--cached','--quiet'],{windowsHide:true});
if(changed.status===1)run('git',['commit','--quiet','-m',message]);else if(changed.status!==0)throw Error('無法檢查暫存區');
run('git',['push','-u','origin','main']);
const local=run('git',['rev-parse','HEAD'],{capture:true}),remoteHead=run('git',['ls-remote','origin','refs/heads/main'],{capture:true}).split(/\s/)[0];
if(local!==remoteHead)throw Error('推送後遠端版本不一致，請檢查');
console.log(JSON.stringify({synced:true,remote,branch:'main',commit:local}));
