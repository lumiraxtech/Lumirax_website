import {readFile,writeFile}from'node:fs/promises';
const record='maintenance/records/20261217_素材預覽與擴充',excluded=[];
// The TC font already installed covers WenKai; language and subset packages
// must not be counted as additional typeface designs. Prefer Iansui over its
// Japanese parent Klee One for this Chinese library.
const aliases=new Map([
 ['community-font-lxgw-wenkai-gb','既有霞鶩文楷的字集版本'],
 ['community-font-lxgw-wenkai-lite','既有霞鶩文楷的精簡字集'],
 ['font-klee-one','與本批芫荽同一基本設計家族，優先收繁中芫荽'],
 ['font-ibm-plex-sans-jp','既有 IBM Plex 的語言版本'],
]);
for(const name of ['quality-fonts','quality-cjk-fonts','quality-community-fonts']){
 const rows=JSON.parse(await readFile('public/library/'+name+'-catalog.json','utf8')),kept=[];
 for(const a of rows){if(aliases.has(a.id)){excluded.push({id:a.id,reason:aliases.get(a.id)});continue;}
  a.meta.familyKey||='font-family:'+a.id.replace(/^(community-)?font-/,'').replace(/[^a-z0-9]/g,'');
  const evidence=a.meta.productionEvidence;
  if(evidence&&!evidence.collaboration){const file=evidence.reference?evidence.reference.replace(/\.json$/,'.source.json'):name==='quality-cjk-fonts'?'gemini-cjk-fontsource.source.json':'gemini-english-fonts.source.json';const receipt=JSON.parse(await readFile(record+'/'+file,'utf8'));evidence.collaboration=receipt.source||receipt.url;}
  kept.push(a);
 }
 await writeFile('public/library/'+name+'-catalog.json',JSON.stringify(kept,null,2));
}
let previous=[];try{previous=JSON.parse(await readFile(record+'/font-family-deduplication.json','utf8')).excluded||[];}catch{}
const history=[...new Map([...previous,...excluded].map(row=>[row.id,row])).values()];
await writeFile(record+'/font-family-deduplication.json',JSON.stringify({excluded:history,note:'原檔保留於專案，不將相同設計的語言版／精簡字集新增成另一素材。既有主庫不變。'},null,2));console.log(JSON.stringify({excluded,previous:previous.length}));
