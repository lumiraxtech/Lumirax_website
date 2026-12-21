import {writeFile,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import sharp from 'sharp';

// Internal frames remain references, never separate output material rows.
export async function sequenceInput(asset,directory,resolvePath){
  const frames=asset.meta?.frames,duration=asset.meta?.duration;
  if(!Array.isArray(frames)||frames.length<2||frames.length>240||!Number.isFinite(duration)||duration<.25||duration>120)
    throw new Error('影格動畫缺少完整影格或有效時長');
  const originals=frames.map(resolvePath);
  for(const file of originals)await access(file);
  // Normalize SVG/raster input in the task directory, leaving originals intact.
  const first=await sharp(originals[0]).metadata(),scale=Math.min(1,1920/Math.max(first.width,first.height)),width=Math.max(2,Math.round(first.width*scale)),height=Math.max(2,Math.round(first.height*scale)),files=[];
  for(let index=0;index<originals.length;index++){
    const path=resolve(directory,'source-frame-'+index+'.png');
    await sharp(originals[index]).resize(width,height,{fit:'contain',background:'#000000'}).flatten({background:'#000000'}).toColourspace('srgb').png().toFile(path);files.push(path);
  }
  const quote=file=>"'"+file.replaceAll('\\','/').replaceAll("'","'\\''")+"'";
  const manifest=['ffconcat version 1.0',...files.flatMap(file=>['file '+quote(file),'duration '+(duration/files.length).toFixed(9)]),'file '+quote(files.at(-1))].join('\n')+'\n';
  const path=resolve(directory,'source-frames.ffconcat');await writeFile(path,manifest);
  return path;
}
