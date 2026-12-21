import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gif600DeliveryStatus} from '../src/shared/gif600-delivery-status.mjs';

export async function writeGif600DeliveryStatus(){
 const record='maintenance/records/20261217_素材差異與動態圖600';
 const baselineDb=new DatabaseSync('maintenance/records/20261217_內建素材流程驗收/promotion-1797489987895/studio-before.sqlite',{readOnly:true});
 const main=new DatabaseSync('.studio-data/studio.sqlite',{readOnly:true});
 const query="SELECT a.* FROM assets a LEFT JOIN material_asset_state s ON s.asset_id=a.id WHERE a.type='animated-image' AND s.deleted_at IS NULL AND COALESCE(s.hidden,0)=0";
 const baseline=baselineDb.prepare(query).all(),mainRows=main.prepare(query).all();
 baselineDb.close();main.close();
 const catalog=JSON.parse(await readFile('public/library/quality-gif600-catalog.json','utf8'));
 const progress=JSON.parse(await readFile(record+'/gif600-progress.json','utf8'));
 const ui=JSON.parse(await readFile(record+'/ui-review-verified.json','utf8'));
 const status=gif600DeliveryStatus({baseline,catalog,mainRows,progress,ui});
 await writeFile('public/library/quality-gif600-status.json',JSON.stringify(status,null,2));
 return status;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await writeGif600DeliveryStatus()));
