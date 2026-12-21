import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const db=new DatabaseSync(resolve('qa/flaticon-1797477904519/studio.sqlite'),{readOnly:true});
const current=db.prepare('SELECT revision,document FROM projects WHERE id=?').get('orbita');
const before=db.prepare('SELECT document FROM revisions WHERE project_id=? AND revision=25').get('orbita');
const applied=db.prepare('SELECT document FROM revisions WHERE project_id=? AND revision=26').get('orbita');
const original=JSON.parse(before.document), changed=JSON.parse(applied.document), restored=JSON.parse(current.document);
assert.ok([27,29].includes(current.revision),'隔離草稿已由其他作業更新，停止核對');
assert.deepEqual(restored,original,'復原後必須保留原隔離網站');
const asset=db.prepare('SELECT * FROM assets WHERE id=?').get('flaticon-cpu-780477');
const image=changed.pages.find(p=>p.id==='flaticon-validation-page').nodes.flatMap(n=>n.children||[]).find(n=>n.id==='flaticon-validation-image');
assert.ok(image,'找不到驗收圖片');
assert.equal(image.props.src,asset.path);
assert.equal(image.props.alt,asset.name);
assert.notEqual(JSON.stringify(changed),JSON.stringify(original));
const sha=createHash('sha256').update(await readFile(resolve('public'+asset.path))).digest('hex');
assert.equal(sha,asset.sha256);
let carouselResult;
if(current.revision===29){
  const photoProject=JSON.parse(db.prepare('SELECT document FROM revisions WHERE project_id=? AND revision=28').get('orbita').document);
  const oldCarousel=original.pages[0].nodes.find(n=>n.type==='carousel');
  const newCarousel=photoProject.pages[0].nodes.find(n=>n.id===oldCarousel.id);
  assert.equal(newCarousel.props.slides.length,oldCarousel.props.slides.length);
  const changes=newCarousel.props.slides.filter((item,i)=>JSON.stringify(item)!==JSON.stringify(oldCarousel.props.slides[i]));
  assert.equal(changes.length,1);
  assert.equal(changes[0].image,'/library/generated/gemini-wafer-inspection.png');
  for(const field of ['label','title','description','button','href','tone'])assert.equal(changes[0][field],oldCarousel.props.slides[0][field]);
  assert.deepEqual(photoProject.pages.slice(1),original.pages.slice(1));
  carouselResult={appliedRevision:28,restoredRevision:29,replacedItems:1,itemCount:oldCarousel.props.slides.length,textAndOtherPagesPreserved:true,image:changes[0].image};
}
db.close();
const result={checked:new Date().toISOString(),version:'0.6.2',url:'http://127.0.0.1:5210/',appliedRevision:26,restoredRevision:current.revision,pages:restored.pages.length,restoredOriginal:true,assetId:asset.id,assetPath:asset.path,assetSha256:sha,assetExistedBeforeThisTest:true,freshFlaticonDownload:false,flaticonBlock:'403 security filter in the embedded browser',gemini:'embedded page loaded; isolated account not signed in',nativePreview:true,nativePointerDrop:true,incompatibleHeadingRejected:true,workspaceSwitchPreserved:true,websitePageSwitchPreserved:true,carouselResult};
await writeFile(resolve('maintenance/records/20261217_內建素材流程驗收/native-material-result.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
