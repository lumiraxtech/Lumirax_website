import test from'node:test';import assert from'node:assert/strict';import{resolve}from'node:path';
import{geminiPage,geminiNavigation,sameGeminiConversation,geminiDownload,geminiOutputPath,geminiReferencePath}from'../desktop/gemini-policy.mjs';
test('Gemini 只接受指定來源與生成媒體，拒絕外部來源、登入憑證網址、OAuth 內嵌授權及執行檔',()=>{
 assert.equal(geminiPage('https://gemini.google.com/app/123'),true);assert.equal(geminiPage('https://accounts.google.com/'),false);for(const u of ['https://gemini.google.com.evil.test/','https://user:secret@gemini.google.com/','file:///C:/secret','http://gemini.google.com/'])assert.equal(geminiPage(u),false);
 assert.equal(geminiNavigation('https://accounts.google.com/v3/signin/identifier'),true);assert.equal(geminiNavigation('https://accounts.google.com/o/oauth2/auth'),false);assert.equal(geminiNavigation('https://drive.google.com/'),false);assert.equal(geminiDownload('result.mp4'),true);assert.equal(geminiDownload('../result.png'),false);assert.equal(geminiDownload('run.exe'),false);
});
test('Gemini 下載與參考檔路徑限制在本專案，隔離驗收與主工作台各有自己的輸出目錄',()=>{
 const root=resolve('.'),id='75fb8f53-e747-4482-94d1-6c8847602731';const main=geminiOutputPath(root,id,'image.png'),qa=geminiOutputPath(root,id,'image.png',resolve(root,'qa/session'));assert.notEqual(main,qa);assert.match(main,/gemini-downloads/);assert.throws(()=>geminiOutputPath(root,id,'../../image.png'));assert.throws(()=>geminiOutputPath(root,'invalid','image.png'));assert.throws(()=>geminiOutputPath(root,id,'image.png',resolve(root,'../elsewhere')));
 assert.equal(geminiReferencePath(root,'/library/generated/result.png'),resolve(root,'public/library/generated/result.png'));assert.throws(()=>geminiReferencePath(root,'/library/../../outside.png'));assert.throws(()=>geminiReferencePath(root,'https://example.com/private.png'));
});

test('生成任務只接收原本Gemini對話，切到其他對話、登入頁或假網址不得錯配結果',()=>{assert.equal(sameGeminiConversation('https://gemini.google.com/app/abc?mode=test','https://gemini.google.com/app/abc'),true);for(const url of ['https://gemini.google.com/app/else','https://gemini.google.com/app','https://accounts.google.com/','https://gemini.google.com.evil.test/app/abc'])assert.equal(sameGeminiConversation('https://gemini.google.com/app/abc',url),false);});
