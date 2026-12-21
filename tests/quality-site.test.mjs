import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
import{compileQualitySite}from'../src/shared/quality-site.mjs';import{validateProject,walk}from'../src/shared/core.mjs';import{materialDynamic}from'../src/shared/material-folders.mjs';import{applySiteTemplate}from'../src/shared/site-templates.mjs';import{createSeed}from'../src/shared/seed.mjs';
const record='maintenance/records/20261217_素材預覽與擴充';
const rows=JSON.parse((await readFile(record+'/gemini-quality-technology-001.txt','utf8')).replace('"slug "/advisory"','"slug": "/advisory"'));const photos=JSON.parse(await readFile('public/library/industry-catalog.json','utf8'));
test('原創美術規格編成有實際照片、多頁導覽及聯絡表單的完整網站，靜態／動態如實分類',()=>{
 const original=createSeed(),before=structuredClone(original),spec=rows[0],designs=compileQualitySite(spec,photos);
 for(const d of designs){assert.equal(d.project.pages.length,5);assert.deepEqual(validateProject(d.project),[]);assert.equal(materialDynamic({type:'template',meta:d}),d.dynamic);assert.ok(d.media.length>=4);const allowed=new Set(photos.map(a=>a.path));for(const path of d.media)assert.ok(allowed.has(path));assert.ok(d.project.pages.find(p=>p.slug==='contact').nodes.some(n=>{let form=false;walk([n],r=>{if(r.type==='form')form=true;});return form;}));const applied=applySiteTemplate(original,{...d.project,materialId:d.id});assert.deepEqual(applied.project.pages.slice(0,original.pages.length),original.pages);assert.deepEqual(validateProject(applied.project),[]);}
 assert.deepEqual(original,before);
});
test('已有聯絡內頁會保留文案並加入表單，不重複網址；無照片、惡意色彩或不完整內頁拒絕',()=>{
 const spec=structuredClone(rows[0]);spec.pages[2].slug='/contact';const designs=compileQualitySite(spec,photos);assert.equal(designs[0].pageCount,4);assert.ok(JSON.stringify(designs[0].project).includes(spec.pages[2].headline));assert.throws(()=>compileQualitySite(spec,[]),/照片/);spec.palette.background='url(https://evil.test)';assert.throws(()=>compileQualitySite(spec,photos),/色彩/);spec.palette.background='#ffffff';spec.pages[1].slug=spec.pages[0].slug;assert.throws(()=>compileQualitySite(spec,photos),/網址/);
});
