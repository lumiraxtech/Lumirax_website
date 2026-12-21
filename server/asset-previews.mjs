import {mkdir,writeFile}from'node:fs/promises';import{resolve}from'node:path';import sharp from'sharp';
export async function createImagePreview(root,id,bytes,{svg=false,animated=false}={}){
 const source=svg?Buffer.from(bytes.toString().replace(/<(animate|animateTransform)\b[^>]*(?:\/>|>[\s\S]*?<\/\1>)/g,'')):bytes;
 const cover='/library/previews/upload-'+id+'.webp';await mkdir(resolve(root,'public/library/previews'),{recursive:true});
 const image=sharp(source,{limitInputPixels:64_000_000}),info=await image.metadata();
 await image.resize({width:480,height:320,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toFile(resolve(root,'public','.'+cover));
 let staticPoster='';
 if(animated){staticPoster='/library/previews/upload-'+id+'-static.'+(svg?'svg':'webp');if(svg)await writeFile(resolve(root,'public','.'+staticPoster),source);else await sharp(source,{limitInputPixels:64_000_000}).webp({quality:88}).toFile(resolve(root,'public','.'+staticPoster));}
 return {cover,...(staticPoster?{staticPoster}:{}),width:info.width,height:info.pageHeight||info.height};
}
