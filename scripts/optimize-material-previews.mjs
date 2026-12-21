import{readFile,writeFile,mkdir,access}from'node:fs/promises';import{createHash}from'node:crypto';import sharp from'sharp';
await mkdir('public/library/previews',{recursive:true});let count=0;
for(const name of ['industry','block','site-blueprints']){
 const file='public/library/'+name+'-catalog.json';let assets;try{assets=JSON.parse(await readFile(file,'utf8'));}catch{continue;}
 for(const asset of assets){
  const source=asset.meta.originalCover||asset.meta.cover||(asset.type==='image'?asset.path:'');if(!/\.(png|jpe?g|webp)$/i.test(source))continue;
  const bytes=await readFile('public'+source),id=createHash('sha256').update(bytes).digest('hex'),cover='/library/previews/industry-'+id+'.webp';
  try{await access('public'+cover);}catch{await sharp(bytes).resize({width:480,height:320,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toFile('public'+cover);}
  asset.meta.originalCover=source;asset.meta.cover=cover;count++;
 }
 await writeFile(file,JSON.stringify(assets,null,2));
}
console.log(JSON.stringify({assetsWithPreview:count,note:'預覽為內部檔案，不另建素材項目。'}));
