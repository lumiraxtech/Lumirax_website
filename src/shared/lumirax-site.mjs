// Editable LUMIRAX website. Source facts: company-supplied 2026-12-17 catalog.
// Representative imagery, proposed applications and unpublished information are labelled.
import {installLumiraxContact} from './lumirax-contact.mjs';
import {safeLink,walk} from './core.mjs';

export function linkLumiraxNavigationCards(project) {
  if (project.settings.siteIdentity !== 'lumirax') throw new Error('此操作只適用洸研官網');
  const linked = [];
  for (const page of project.pages) {
    walk(page.nodes, card => {
      if (card.type !== 'section' || card.props.layoutRole !== 'card' || card.props.href) return;
      const copy = card.children.find(child => child.props.layoutRole === 'card-copy');
      const buttons = [];
      walk(card.children, child => {
        if (child.type === 'button') buttons.push(child);
      });
      const [button] = buttons;
      if (buttons.length !== 1 || !copy?.children.includes(button) || button.props.text !== '深入了解') return;
      const href = safeLink(button.props.href);
      if (href === '#') return;
      card.props.href = href;
      if (button.props.newTab) card.props.newTab = true;
      else delete card.props.newTab;
      copy.children = copy.children.filter(child => child !== button);
      linked.push({pageId:page.id, cardId:card.id, buttonId:button.id, href});
    });
  }
  return linked;
}

export function createLumiraxSite() {
  const project = installLumiraxContact(buildLumiraxSite());
  linkLumiraxNavigationCards(project);
  return project;
}
const ROOT='/library/lumirax';
export const lumiraxMedia={hero:ROOT+'/inspection-hero.png',software:ROOT+'/platform-hero.png',logo:ROOT+'/logo-horizontal.png',device:ROOT+'/device-catalog.png',platform:ROOT+'/platform-catalog.png',aerospace:'/library/generated/gemini-technology-32.jpeg',factory:'/library/generated/gemini-technology-10.png',wafer:'/library/generated/gemini-wafer-inspection.png',architecture:'/library/generated/gemini-architecture.jpeg',digital:'/library/generated/gemini-technology-42.jpeg',chemical:'/library/generated/gemini-dining-47.jpeg',catalog:ROOT+'/lumirax-catalog-20261217.pdf'};
export const lumiraxProductsHero={
 src:'/library/uploads/63a9cd20-8bbd-44fb-88a0-8016ab2b70ce.webp',
 alt:'工業檢測與分析流程示意圖，呈現掃描設備、分析工作站及航空維修場域',
};
export const industries=[
 ['aerospace','航太','AEROSPACE','讓複材的每一層，都有跡可循。','雷達罩、整流罩與機翼複材的積水、層間剝離及維修資料追溯。',lumiraxMedia.aerospace,['雷達罩內部積水','蜂巢夾層分層','機身結構數位履歷']],
 ['chemical','化工','CHEMICAL','從保溫層之外，洞察潛在風險。','以保溫層含水與 FRP 儲槽內襯為切入，規劃非接觸快篩流程。',lumiraxMedia.chemical,['保溫層含水普查','FRP 槽體內襯檢查','風險基準巡檢']],
 ['automotive','汽車','AUTOMOTIVE','為輕量化製造，補上內部品質視野。','車用複合材料與黏著結構的檢測方案示範，依實際試片評估可行性。',lumiraxMedia.factory,['複材結構件品管','黏著層品質評估','自動化工站整合']],
 ['construction','建築','BUILT ENVIRONMENT','看見牆體之內，守護空間之外。','外牆空鼓、滲水路徑與建築立面健康履歷的檢測規劃。',lumiraxMedia.architecture,['外牆磁磚空鼓','隱藏滲水路徑','立面檢測圖資']],
 ['wood','木材','WOOD & MATERIALS','讓天然材質的差異，成為可理解的數據。','木質材料的含水、層合結構與異常區域檢測應用構想。',lumiraxMedia.architecture,['含水分布評估','層合材料觀察','製程品質追蹤']],
 ['electronics','電子與半導體','ELECTRONICS','以多模態資料，連結精密製造的每一站。','電子封裝與非金屬材料檢測的應用示範，實際解析度與材質適用性須驗證。',lumiraxMedia.wafer,['封裝材料評估','多設備資料整合','檢測履歷追溯']],
 ['food','餐飲','FOOD & PROCESS','從原料到包裝，讓品質資訊更完整。','食品含水與包裝材料檢查的概念方案；依樣品與食品安全流程另行驗證。',lumiraxMedia.chemical,['原料含水評估','包裝材料觀察','品質流程數位化']],
];
export const technologyGroups=[
 {label:'自動化',slug:'automation',intro:'讓檢測融入既有節拍。',items:[['production-quality','產線品質','以機械手臂、龍門掃描架與輸送帶整合掃描、瑕疵標記及產品履歷。'],['aerospace-maintenance','航太維修','從機上快篩到維修資料索引，串接機身座標與歷次結構檢測紀錄。']]},
 {label:'無人載具',slug:'unmanned',intro:'讓感測器抵達更難到達的位置。',items:[['drone','無人機','輕量化感測模組搭配飛行載具，規劃高空外牆與大型構件的巡檢路徑。'],['rail','無人軌道','依場域配置固定軌道巡檢，記錄位置、掃描資料與異常事件。'],['robotic-arm','機器手臂','六軸姿態規劃配合曲面工件，維持感測器與材料表面的適當距離。']]},
 {label:'AI損傷分析',slug:'damage-analysis',intro:'讓影像成為可採取行動的判讀。',items:[['intelligent-analysis','智慧分析','彙整不同設備數據，輔助辨識損傷區域，連結維修手冊與報告。'],['penetration','穿透檢查','觀察不同材料介面對亞太赫茲訊號的反應，建立內部異常的影像資訊。']]},
];
export const companyGroups=[
 {label:'關於洸研',slug:'about',items:[['company-profile','公司簡介'],['history','歷史沿革'],['team','經營團隊'],['quality','品管政策']]},
 {label:'財務資訊',slug:'financial',items:[['operations','營運報告'],['annual-reports','公司年報'],['financial-statements','財務報表']]},
 {label:'股東專區',slug:'investors',items:[['shareholder-meetings','股東會'],['investor-conferences','法說會'],['investor-information','相關資訊']]},
];
export const supportItems=[['documents','產品文件'],['knowledge','知識中心'],['faq','常見問題'],['customer-service','客服中心']];
export const policies=[['refund','退款政策'],['warranty','保固政策'],['privacy','隱私權條款'],['repair','維修政策']];
function buildLumiraxSite(){
 let seq=0;
 const n=(type,name,props={},style={},children=[])=>({id:'lx-'+(++seq),name,type,props:type==='video'?{controls:true,...props}:props,style,children});
 const txt=(text,role='body')=>n('text',text.slice(0,40),{text,layoutRole:role});
 const h=(text,level=2)=>({...n('heading',text,{text,level},{fontSize:level===1?60:level===2?42:23,lineHeight:1.4,fontWeight:600,letterSpacing:'-.035em'}),responsive:{mobile:{fontSize:level===1?38:level===2?29:21}}});
 const btn=(text,href,role='primary')=>n('button',text,{text,href,layoutRole:role});
 const image=(src,alt,role='visual')=>n('image',alt,{src,alt,layoutRole:role,...(src==='/library/generated/gemini-technology-wafer-inspection.gif'?{staticPoster:'/library/previews/upload-gemini-technology-wafer-inspection-static.webp'}:{})});
 const motion=(node,preset='rise',trigger='entrance')=>({...node,motion:{preset,trigger,duration:900,delay:0,start:4,end:70,strength:.5,easing:'smooth'}});
 const box=(name,children,role='box',style={})=>n('section',name,{layoutRole:role},style,children);
 const grid=(name,children,columns=3,role='cards')=>n('grid',name,{layoutRole:role},{display:'grid',gridTemplateColumns:`repeat(${columns}, minmax(0, 1fr))`,gap:26},children);
 const section=(label,title,body,children=[],role='section')=>box(title,[txt(label,'eyebrow'),motion(h(title)),...(body?[txt(body,'lead')]:[]),...children],role);
 const card=(label,title,body,href,src)=>motion(box(title,[...(src?[image(src,title)]:[]),box(title+'內容',[txt(label,'eyebrow'),h(title,3),txt(body),btn('深入了解',href,'text-link')],'card-copy')],'card'));
 const page=(slug,name,nodes,group)=>({id:'lx-page-'+(slug||'home'),slug,name,nodes,seo:{title:`${name}｜洸研科技 LUMIRAX`,description:slug?`洸研科技${name}。亞太赫茲檢測、多模態資料與智慧分析的完整檢測服務。`:'看見不可見。洸研科技結合亞太赫茲檢測與智慧分析，連結材料內部資訊與可追溯的檢測決策。',noindex:true},locale:'zh-Hant',group});
 const cta=()=>section('START A CONVERSATION','下一個檢測挑戰，從對話開始。','告訴我們材料、場域與檢測目標，一起規劃適合的驗證路徑。',[btn('與洸研討論需求','/inquiry'),btn('探索合作可能','/partnership','secondary')],'cta');
 const banner=(label,title,body,src,{light=!src,alt=title,fit}={})=>{
  const copy=box('頁首文字',[txt(label,'eyebrow'),h(title,1),txt(body,'lead'),txt('向下探索 ↓','scroll-cue')],'intro-copy');
  const visual=motion(image(src,alt,'intro-image'),'parallax','scroll');
  if(light)visual.props.imageTone='light';
  if(fit)visual.style.objectFit=fit;
  // Keep the original node numbering for scripts and saved layouts.
  return box(title,src?[copy,visual]:[copy],'intro',light?{background:'#f7f9fc'}:{});
 };
 const demoNote=(text='本區為示範內容，正式資料待公司確認後替換。')=>txt(text,'demo-note');
 const steps=(items)=>grid('流程',items.map(([title,body],i)=>motion(box(title,[txt(String(i+1).padStart(2,'0'),'step-index'),h(title,3),txt(body)],'step'))),items.length,'steps');
 const productCards=()=>grid('兩大檢測核心',[
 card('HARDWARE / 01','亞太赫茲手持探傷儀','以非接觸方式取得材料內部訊號，適用性依材料與現場工況評估。','/sub-thz',lumiraxMedia.device),
 card('SOFTWARE / 02','NDT智慧分析平台','整合檢測數據、損傷判讀、維修索引與報告，讓資料成為可追溯的決策。','/ndt-platform',lumiraxMedia.platform)
 ],2,'product-cards');
 const pages=[];
 pages.push(page('','首頁',[
 n('carousel','首頁產品焦點',{layoutRole:'home-hero',autoplay:true,interval:7500,transition:'fade',caption:'SEE BEYOND THE SURFACE',slides:[
 {eyebrow:'SUB-THz / MATERIAL INTELLIGENCE',title:'看見不可見。\n每一層，都有答案。',description:'亞太赫茲手持探傷儀，從材料表面深入內部訊號，讓檢測更有依據。',button:'探索亞太赫茲手持探傷儀',href:'/sub-thz',image:lumiraxMedia.hero,imageAlt:'代表性工業檢測儀生成情境圖，非實際產品外觀',tone:'light'},
 {eyebrow:'NDT / INTELLIGENT ANALYSIS',title:'從一筆訊號，\n到完整的洞察。',description:'NDT智慧分析平台，連結多模態檢測資料、智慧判讀與維修流程。',button:'探索NDT智慧分析平台',href:'/ndt-platform',image:lumiraxMedia.software,imageAlt:'NDT分析平台示範情境圖，介面及設備待替換',tone:'light'}]}),
 box('品牌定位',[txt('LUMIRAX TECHNOLOGIES','eyebrow'),h('讓隱藏的損傷，\n成為清晰的判斷。'),txt('從高速掃描、數據建模到智慧分析，洸研科技提供檢測與分析的全端服務。以亞太赫茲技術連結多種感測器，為高安全性產業建立可追溯的材料資訊。','lead'),btn('認識洸研','/company-profile','text-link')],'manifesto'),
 section('TWO CORES. ONE WORKFLOW.','硬體看得深入，軟體想得完整。','從現場取得訊號，到整合分析與報告的連續流程。',[productCards()]),
 section('ENGINEERED FOR YOUR INDUSTRY','不同行業，同樣重視每一次檢測。','從航空維修到先進製造，依材料、結構與場域建立專屬驗證方案。',[grid('產業場域',industries.map(([slug,label,en,title,body,src])=>card(en,label,body,'/industry-'+slug,src)),3,'industry-cards')],'industries'),
 section('FROM SIGNAL TO INSIGHT','沿著訊號，理解材料內部。','滾動探索掃描、分析與報告的連續視野。以下為可替換的互動模型示意，非實際產品結構。',[
 n('scroll-product','亞太赫茲產品互動示意',{title:'從外部輪廓，到核心訊號。',description:'使用滾輪查看分層結構；拖曳模型改變觀看角度。實際產品模型可於編輯器替換。',model:'sensor',color:'#25489c',dark:true,height:1500,explode:.55,eyebrow:'SCROLL TO EXPLORE',annotations:['示意外殼結構','示意感測核心','示意連接模組']}),
 steps([['掃描','取得材料訊號，記錄位置與檢測條件。'],['分析','整合多模態資料，輔助標記損傷區域。'],['輸出','連結維修資訊與報告，建立可追溯履歷。']])
 ],'story'),
 section('APPLICATION STORIES','從現場問題，走向可驗證的解方。','以下案例布局為應用情境示範，未代表已交付客戶實績。',[
 grid('應用案例',[
 card('CASE / AEROSPACE','機翼複材的內部資訊','以掃描路徑與結構座標連結異常訊號，規劃可重現的快篩方式。','/case-aerospace',lumiraxMedia.aerospace),
 card('CASE / AUTOMATION','製程資料的共同語言','從量測工站到資料整合，讓多種檢測結果進入同一分析流程。','/case-production',lumiraxMedia.factory)
 ],2),grid('動態檢測場景',[image('/library/generated/gemini-technology-wafer-inspection.gif','晶圓移動與掃描動態示意'),box('動態圖展示',[h('每一次移動，都留下可追溯的資訊。',3),txt('動態圖示範檢測平台的移動與掃描概念。可直接從左側素材庫拖曳替換，或放入實際產品動畫。'),demoNote('原創生成場域動態示意，非洸研設備實測。')])],2,'split'),n('video','自動化檢測場域動態示範',{src:'/library/generated/gemini-wafer-scan.mp4',poster:lumiraxMedia.wafer,autoplay:true,loop:true,muted:true,layoutRole:'case-video'}),demoNote('動態畫面為光學晶圓檢測的場域示意，不代表本公司亞太赫茲設備實測。')]),
 section('NEWS & PERSPECTIVES','洸研的新動向。','研究、產業與每一個新的連結。',[grid('新聞精選',[
 card('2026 / COMPANY','從研究到產業，持續向前','以公司型錄所載團隊歷程為基礎，探索洸研的研發方向。','/news-company',lumiraxMedia.digital),
 card('EVENT / DEMO','走進智慧檢測的下一站','展會與技術交流的示範文章，活動日期與資訊待補。','/news-event',lumiraxMedia.factory),
 card('VIDEO / DEMO','看懂一次檢測的流程','以動畫介紹掃描、分析與輸出的概念流程。','/videos',lumiraxMedia.wafer)
 ])]),cta()
 ],'首頁'));
 pages.push(page('products','產品服務',[banner('PRODUCTS & SERVICES','檢測與分析，\n在同一條路徑上。','以亞太赫茲硬體與智慧分析軟體，連結材料訊號到維修資訊。',lumiraxProductsHero.src,{light:true,alt:lumiraxProductsHero.alt,fit:'contain'}),section('OUR SOLUTIONS','兩大核心，完整串接。','產品形象圖為示意，可直接於工作台替換。',[productCards()]),cta()],'產品服務'));
 for(const software of [false,true]){
 const name=software?'NDT智慧分析平台':'亞太赫茲手持探傷儀',slug=software?'ndt-platform':'sub-thz';
 pages.push(page(slug,name,[
 banner(software?'NDT INTELLIGENCE PLATFORM':'SUB-TERAHERTZ 3D INSPECTION',software?'把訊號串起來，\n讓決策更清楚。':'深入材料，\n看見更完整的結構。',software?'跨設備資料整合、輔助損傷分析、維修手冊索引與報告的完整工作流程。':'非接觸亞太赫茲掃描，為複合材料、層合結構與含水異常提供內部訊號資訊。',software?lumiraxMedia.software:lumiraxMedia.hero),
 box('產品頁快速導覽',[btn('產品介紹','#overview','text-link'),btn('應用介紹','#applications','text-link'),btn('技術介紹','#technology','text-link'),btn('規格介紹','#specifications','text-link'),btn('預約產品洽詢','/inquiry')],'product-subnav'),
 {...section('OVERVIEW',software?'資料越完整，判讀越有依據。':'為現場檢測，打開新的觀察維度。',software?'平台以型錄中的 FEM Insight AI 為基礎，規劃統一的 NDT 資料分析介面。':'以型錄中的 Damage Analyzer Lite 手持設備為基礎，呈現可攜式掃描與模組化整合方向。',[
 grid('產品總覽',[box('產品介紹',[h(software?'從檔案到維修資訊。':'以訊號理解材料。',3),txt(software?'支援整合亞太赫茲、超音波、X-ray、渦電流與熱像等檢測資料。透過輔助分析、人工覆核與報告輸出，保存每一次判讀的依據。':'發射與接收亞太赫茲訊號，觀察材料介面與異常區域的反射、散射及吸收差異，協助建立非接觸檢測流程。'),btn('下載產品型錄',lumiraxMedia.catalog,'secondary')]),image(software?lumiraxMedia.platform:lumiraxMedia.device,software?'型錄所載分析工具示意，可替換為正式介面截圖':'型錄所載手持檢測工具示意，可替換為正式產品照片')],2,'split'),demoNote('主橫幅為生成情境圖；產品圖片摘自使用者提供型錄。正式外觀、版本與性能以確認後資料為準。')]),props:{layoutRole:'section',anchor:'overview'}},
 {...section('APPLICATIONS','讓每個場域，找到適合的檢測方式。','依樣品材質、厚度、幾何、環境與需求共同驗證。',[grid('產品應用',industries.slice(0,software?4:3).map(([s,l,en,t,b,src])=>card(en,l,b,'/industry-'+s,src)),software?2:3)]),props:{layoutRole:'section',anchor:'applications'}},
 {...section('TECHNOLOGY',software?'讓分析流程清晰可追溯。':'隨著滾動，看見檢測的核心。','互動示意可以替換成正式產品的動畫、影片與三維模型。',[
 ...(software?[n('tabs','分析平台工作流程',{presentation:'content',title:'探索分析流程',items:[{title:'01 資料匯入',body:'依設備與檔案格式建立匯入流程，保留檢測條件、樣品識別及來源資訊。'},{title:'02 輔助分析',body:'標記異常區域並保留人工覆核機制；模型適用範圍與表現須以實際資料驗證。'},{title:'03 維修索引',body:'依公司授權的維修手冊及版本資訊建立索引與查閱流程。'},{title:'04 報告追溯',body:'整合檢測影像、判讀與覆核紀錄，輸出可追溯的報告。'}]}),n('video','平台動畫展示位置',{src:'/library/generated/gemini-overhead-transport.mp4',poster:lumiraxMedia.wafer,autoplay:false,loop:true,muted:true}),demoNote('影片為資料流／場域動態的替代示意，請換成正式軟體操作錄影。')]:[n('scroll-product','手持探傷儀分解模型示意',{title:'精密感測，模組化整合。',description:'滾輪控制分解進度，拖曳改變視角。此模型僅為展示位置示意，不代表真實機構。',model:'sensor',color:'#25489c',height:1600,dark:true,explode:.65,eyebrow:'PRODUCT EXPLORER',annotations:['外殼示意','感測模組示意','連接介面示意']}),demoNote('互動建模展示位置：可匯入正式 GLB／GLTF 產品模型。')]),
 steps(software?[['匯入','串接多模態資料。'],['判讀','智慧輔助與人工覆核。'],['報告','連結維修索引與履歷。']]:[['發射','規劃訊號與量測配置。'],['接收','觀察材料介面反應。'],['成像','建立異常區域資訊。']])]),props:{layoutRole:'section',anchor:'technology'}},
 {...section('SPECIFICATIONS','對的配置，從確認需求開始。','以下為規格展示布局；未確認欄位先以示範值呈現，不作為採購或性能承諾。',[
 box('規格表',[
 ...(software?[['平台定位','多模態 NDT 智慧分析'],['資料來源','亞太赫茲、超音波、X-ray、渦電流、熱像（依串接確認）'],['部署方式','示範：地端工作站／私有環境'],['檔案格式','待依設備與版本確認'],['輸出格式','示範：PDF 報告／CSV 資料'],['權限角色','示範：管理者、分析人員、覆核人員'],['硬體需求','待提供正式規格'],['整合方式','依專案需求評估']]:[['技術原理','亞太赫茲（Sub-THz）訊號檢測'],['檢測方式','非接觸掃描'],['適用材料','依材質與樣品驗證'],['掃描範圍','示範：300 × 300 mm'],['頻率範圍','待提供正式規格'],['空間解析度','待依量測條件確認'],['設備重量','示範：1.8 kg'],['資料連接','示範：USB／乙太網路'],['整合配置','手持、機械手臂、龍門與載具（依專案評估）']]).map(([k,v])=>grid(k,[txt(k,'spec-key'),txt(v,'spec-value')],2,'spec-row'))
 ],'spec-table'),demoNote('標註「示範」的數值及配置為版面測試用，請於正式公開前替換及覆核。'),btn('討論專屬配置','/inquiry')]),props:{layoutRole:'section',anchor:'specifications'}},cta()
 ],'產品服務'));
 }
 pages.push(page('industries','產業應用',[banner('INDUSTRIES','每個產業，\n都有值得看得更深的地方。','從材料特性到現場流程，建立可驗證的檢測方案。',lumiraxMedia.factory),section('EXPLORE INDUSTRIES','探索您的應用場域。','實際適用範圍與效能依樣品測試確認。',[grid('七大產業',industries.map(([s,l,en,t,b,src])=>card(en,l,b,'/industry-'+s,src)))]),cta()],'產業應用'));
 for(const [s,l,en,title,body,src,topics] of industries)pages.push(page('industry-'+s,l+'產業應用',[banner(en,title,body,src),section('YOUR CHALLENGE','從真實的現場問題開始。',body,[steps(topics.map(t=>[t,'先確認材料、結構與檢測目標，再建立取樣、掃描及判讀流程。']))]),section('A CONNECTED APPROACH','從現場訊號，到可追溯的材料資訊。','以下為應用規劃示範；案例與效能需依實際驗證結果補充。',[grid('應用方案',[image(src,l+'應用場域示意'),box('整合方案',[h('掃描 × 分析 × 履歷',3),txt('依樣品條件規劃掃描路徑，整合多模態資料並建立異常區域的覆核流程。資料以工件、時間與位置作為追溯線索。'),btn('探索檢測設備','/sub-thz','text-link'),btn('了解分析平台','/ndt-platform','text-link')])],2,'split'),demoNote()]),section('IMPLEMENTATION','用有依據的流程，逐步落地。','從需求到現場驗證，不以未確認的性能取代測試。',[steps([['需求訪談','確認缺陷類型、材料與成功條件。'],['樣品評估','建立實驗配置與資料標記。'],['場域驗證','驗證工況與流程並交付結果。']])]),cta()],'產業應用'));
 pages.push(page('technologies','技術應用',[banner('TECHNOLOGY & INTEGRATION','從感測到行動，\n連結下一個可能。','自動化、無人載具與智慧分析，形成連續的檢測工作流程。',lumiraxMedia.digital),...technologyGroups.map(g=>section(g.slug.toUpperCase(),g.label,g.intro,[grid(g.label,g.items.map(([s,l,b])=>card('APPLICATION',l,b,'/technology-'+s,g.slug==='damage-analysis'?lumiraxMedia.wafer:lumiraxMedia.factory)),g.items.length)])),cta()],'技術應用'));
 for(const g of technologyGroups){pages.push(page('technology-'+g.slug,g.label,[banner('TECHNOLOGY',g.label,g.intro,lumiraxMedia.factory),section('APPLICATIONS','把檢測整合進工作的每一步。','依實際設備與場域條件規劃。',[grid(g.label,g.items.map(([s,l,b])=>card('INTEGRATION',l,b,'/technology-'+s,lumiraxMedia.factory)),g.items.length)]),cta()],'技術應用'));for(const [s,l,b]of g.items)pages.push(page('technology-'+s,l,[banner(g.label.toUpperCase(),l,b,g.slug==='damage-analysis'?lumiraxMedia.wafer:lumiraxMedia.factory),section('HOW IT WORKS','以場域需求，串起完整流程。',b,[steps([['定義任務','確認材料、路徑、資料與操作限制。'],['整合配置','規劃感測器、載具與資料連線。'],['驗證結果','覆核檢測訊號與輸出，建立可重現程序。']]),demoNote('此頁為技術整合的示範方案，配置與性能須依專案驗證。')]),section('SYSTEM CONNECTION','硬體與軟體，在這裡連結。','從量測到分析，不留下資料斷點。',[productCards()]),cta()],'技術應用'));}
 pages.push(page('company','公司資訊',[banner('ABOUT LUMIRAX','以研究為根，\n向產業的深處前進。','結合學術研究與系統開發經驗，專注高安全性工業領域的檢測挑戰。',lumiraxMedia.digital),...companyGroups.map(g=>section('CORPORATE',g.label,'透明、清晰且持續更新的公司資訊。',[grid(g.label,g.items.map(([s,l])=>card(g.label,l,'查看'+l+'與相關資訊。','/'+s)),g.items.length===4?2:3)])),cta()],'公司資訊'));
 pages.push(page('company-profile','公司簡介',[banner('WHO WE ARE','看見不可見。\n讓判斷更有依據。','洸研科技股份有限公司｜LUMIRAX TECHNOLOGIES',lumiraxMedia.digital),section('OUR PURPOSE','檢測／分析全端服務專家。','洸研科技結合亞太赫茲技術與多種感測器，提供從掃描、分析到輸出的檢測分析服務。',[grid('公司願景',[box('研究根基',[h('研究與產業經驗的交會',3),txt('團隊源自國立臺北科技大學實驗室，由具系統廠經驗的研發成員與研究員共同創立。以材料資訊的取得、智慧分析與維修流程為核心，推動檢測的數位化。')]),image(lumiraxMedia.factory,'工業檢測場域示意')],2,'split')]),section('OUR FOCUS','從訊號到決策，持續向前。','專注航空、化工、建築及複合材料檢測需求。',[steps([['檢測','觀察表面之外的材料訊號。'],['分析','連結數據、損傷與維修依據。'],['服務','從樣品驗證走向場域整合。']])]),cta()],'公司資訊'));
 pages.push(page('history','歷史沿革',[banner('MILESTONES','每一次探索，\n都是下一步的起點。','依公司產品型錄所載歷程整理。',lumiraxMedia.aerospace),section('OUR JOURNEY','從技術研究，走向產業應用。','以下年份與獎項引用使用者提供的型錄。',[box('公司沿革',[
 box('2026',[txt('2026','year'),h('持續獲選與技術肯定',3),txt('獲選經濟部 Hi-Po star 潛力新創；連續榮獲未來科技獎；台灣創新技術博覽會發明競賽榮獲 1 金與 1 企業特別獎；國科會科研創業計畫拔尖案通過。')],'timeline-item'),
 box('2025',[txt('2025','year'),h('研究成果逐步發光',3),txt('首次榮獲未來科技獎；台灣創新技術博覽會發明競賽榮獲 2 金與 1 銀；國科會科研創業計畫萌芽案通過。')],'timeline-item'),
 box('2024',[txt('2024','year'),h('創業與原創技術的起點',3),txt('國科會 FITI 創新創業激勵計畫榮獲創業傑出獎；投入原創太赫茲技術發表與實作。')],'timeline-item')
 ],'timeline')]),cta()],'公司資訊'));
 pages.push(page('team','經營團隊',[banner('OUR PEOPLE','跨領域的專業，\n朝同一個方向前進。','研究、工程與場域整合，讓不同經驗成為共同的解題能力。',lumiraxMedia.factory),section('LEADERSHIP','讓專業彼此連結。','以下為團隊介紹的示範布局，姓名、照片及職稱待公司提供。',[grid('團隊', [['研發與技術','材料檢測、電磁量測與感測系統。'],['產品與工程','機構、硬體、軟體與系統整合。'],['營運與合作','場域需求、專案管理與產業合作。']].map(([t,b])=>box(t,[txt('TEAM / 待補正式成員','eyebrow'),h(t,3),txt(b),demoNote('成員姓名與照片待補。')],'team-card'))),demoNote()]),cta()],'公司資訊'));
 pages.push(page('quality','品管政策',[banner('QUALITY','每一次檢測，\n都應有可追溯的依據。','以下品管架構為網站內容草案，正式政策與認證資訊待公司確認。',lumiraxMedia.wafer),section('OUR COMMITMENT','讓品質成為流程的一部分。','涵蓋需求確認、量測紀錄、結果覆核及持續改善。',[steps([['流程一致','建立清楚的檢測程序與版本紀錄。'],['數據完整','保留原始訊號、條件與來源。'],['結果覆核','明確標示適用範圍與異常處理。']]),demoNote('本頁未宣稱取得任何 ISO、適航或產品認證。')]),cta()],'公司資訊'));
 for(const g of companyGroups.slice(1))for(const [s,l]of g.items)pages.push(page(s,l,[banner(g.label==='財務資訊'?'FINANCIAL INFORMATION':'INVESTOR RELATIONS',l,'資訊揭露專區｜正式文件、日期與內容待公司提供。',lumiraxMedia.digital),section('INFORMATION CENTER',l+'資料一覽','本頁先提供可編輯的文件與資訊展示布局。',[grid('文件分類',[box('最新資料',[txt('LATEST / 待上架','eyebrow'),h('最新'+l,3),txt('目前尚未提供正式文件。核定後可在此放入摘要、日期與 PDF 下載。'),btn('聯絡公司窗口','/contact','secondary')],'document-card'),box('歷年資料',[txt('ARCHIVE / 示範分類','eyebrow'),h('歷年'+l,3),txt('示範：依年度整理資料；不以虛構財務數字或未核定文件作為正式揭露。'),n('accordion','歷年資料分類',{items:[{title:'2026 年度｜資料待補',body:'正式文件、會議日期與下載連結尚未提供。'},{title:'歷年資料｜待建立',body:'可於編輯器新增年度分類與對應文件。'}]})],'document-card')],2),demoNote('示範資料架構；尚無正式財務揭露、股東會或法說會公告。')]),cta()],'公司資訊'));
 const news=[['news-company','最新消息','從研究到產業，持續向前。',lumiraxMedia.digital,'依公司型錄所載，洸研團隊結合研究背景與系統開發經驗，持續投入亞太赫茲檢測與智慧分析技術。'],['news-event','活動消息','在交流之中，讓技術走得更遠。',lumiraxMedia.factory,'技術展會與交流活動的文章布局示範。活動名稱、日期、地點與報名方式待公司確認。']];
 pages.push(page('news','新聞中心',[banner('NEWSROOM','每個新進展，\n都值得被看見。','關注洸研的研究、產業與交流。',lumiraxMedia.digital),section('LATEST STORIES','最新動向。','消息、活動與影片，一次掌握。',[grid('新聞分類',[...news.map(([s,c,t,src,b])=>card(c,t,b,'/'+s,src)),card('VIDEOS','讓影像說明技術','透過動態示意認識智慧檢測的概念與流程。','/videos',lumiraxMedia.wafer)])]),cta()],'新聞中心'));
 for(const [s,c,t,src,b]of news)pages.push(page(s,c,[banner('NEWS / '+c,t,b,src),section('FEATURE',c+'文章示範',b,[image(src,'新聞情境示意'),h('從現場需求出發',3),txt('每一次技術交流，都從材料、工況與檢測目標展開。洸研希望讓不同來源的檢測資訊形成完整的理解路徑，協助工程團隊作出有依據的判斷。'),demoNote('文章日期、活動資訊及新聞圖片為示範布局，正式發布前請替換與覆核。'),btn('返回新聞中心','/news','secondary')]),cta()],'新聞中心'));
 pages.push(page('videos','影片花絮',[banner('WATCH & EXPLORE','以動態，看懂\n檢測的更多可能。','產品動畫與場域影片的展示專區。',lumiraxMedia.wafer),section('FILM LIBRARY','從掃描到資料，跟著畫面探索。','以下為場域動態示意，可替換為正式產品與活動影片。',[n('video','光學檢測場域示範影片',{src:'/library/generated/gemini-wafer-scan.mp4',poster:lumiraxMedia.wafer,muted:true,autoplay:false,loop:true}),demoNote('原創生成場域示意，非洸研設備實測或客戶實績。'),n('video','自動搬運場域示範影片',{src:'/library/generated/gemini-overhead-transport.mp4',poster:lumiraxMedia.wafer,muted:true,autoplay:false,loop:true})]),cta()],'新聞中心'));
 pages.push(page('support','支援',[banner('SUPPORT','讓每一次使用，\n都有清楚的下一步。','產品文件、檢測知識與服務資訊。',lumiraxMedia.software),section('HOW CAN WE HELP?','找到您需要的支援。','從產品資料到服務洽詢。',[grid('支援分類',supportItems.map(([s,l])=>card('SUPPORT',l,'查找'+l+'與相關協助。','/'+s)),2)]),section('SERVICE POLICIES','清楚的政策，安心的合作。','正式條款待公司及專業人員確認。',[grid('政策',policies.map(([s,l])=>card('POLICY',l,'查看政策草案與服務窗口。','/policy-'+s)),2)]),cta()],'支援'));
 pages.push(page('documents','產品文件',[banner('DOCUMENTATION','重要資料，\n從這裡開始。','型錄、操作說明與技術文件。',lumiraxMedia.device),section('DOWNLOAD CENTER','產品資料下載。','產品型錄來自公司提供原檔；其他文件尚待補齊。',[grid('文件',[box('中文型錄',[txt('PDF / 中文','eyebrow'),h('洸研科技產品型錄',3),txt('2026.12.17｜公司、技術、產品與應用介紹。'),btn('下載中文型錄',lumiraxMedia.catalog)],'document-card'),box('操作文件',[txt('MANUAL / 待提供','eyebrow'),h('產品操作與安裝',3),txt('預留操作手冊、安裝說明、軟體版本及更新紀錄。'),btn('洽詢產品文件','/customer-service','secondary')],'document-card')],2)]),cta()],'支援'));
 pages.push(page('knowledge','知識中心',[banner('KNOWLEDGE','從原理開始，\n把檢測看得更清楚。','亞太赫茲、多模態分析與檢測流程的基礎知識。',lumiraxMedia.wafer),section('THE BASICS','什麼是亞太赫茲檢測？','利用材料對高頻電磁波訊號的反應，觀察內部介面與異常資訊。',[steps([['材料與訊號','不同材料、含水與結構影響訊號傳播與吸收。'],['介面與損傷','觀察反射、折射、散射等變化。'],['分析與驗證','結合量測條件與參考樣本進行判讀。']]),txt('穿透能力與解析度取決於頻率、材料、厚度及量測配置。金屬通常具有高反射特性，並非所有材質皆可穿透；是否適用須以樣品測試確認。'),btn('閱讀常見問題','/faq','secondary')]),cta()],'支援'));
 pages.push(page('faq','常見問題',[banner('FAQ','您的問題，\n值得清楚的回答。','開始評估檢測方案前，先了解基本條件。',lumiraxMedia.hero),section('FREQUENTLY ASKED','關於檢測與整合。','實際適用性請與洸研討論樣品條件。',[n('accordion','常見問題',{items:[{title:'所有材料都能穿透檢測嗎？',body:'不一定。材料介電特性、導電性、厚度與頻率會影響結果。金屬通常高反射，需依樣品測試決定適用方法。'},{title:'如何開始產品評估？',body:'提供材料、厚度、缺陷類型、樣品照片與現場工況，先確認量測目標，再規劃樣品測試。'},{title:'能整合機械手臂或無人載具嗎？',body:'可依模組、載重、姿態、通訊及安全條件評估整合配置，實際能力須以專案驗證。'},{title:'智慧判讀可以完全取代人工嗎？',body:'分析結果應由合格人員覆核，並依適用範圍與現場標準作出判斷。'},{title:'正式產品規格與報價在哪裡取得？',body:'請透過業務詢價提供需求。示範網站中的待確認規格不能作為採購承諾。'}]})]),cta()],'支援'));
 pages.push(page('customer-service','客服中心',[banner('CUSTOMER SERVICE','讓您的問題，\n抵達對的窗口。','產品支援、文件需求與維修協助。',lumiraxMedia.software),section('GET SUPPORT','先整理資訊，協助更有效率。','請準備產品型號、序號、軟體版本、問題描述及相關畫面。',[steps([['整理資訊','記錄問題發生條件與設備狀態。'],['聯絡支援','提供可聯絡方式與需求內容。'],['追蹤處理','依窗口回覆確認後續程序。']]),btn('聯絡服務窗口','/contact'),demoNote('本機表單僅供流程測試，尚未串接對外寄信或客服工單服務。')]),cta()],'支援'));
 for(const [s,l]of policies)pages.push(page('policy-'+s,l,[banner('SERVICE POLICY / DRAFT',l,'政策草案展示頁｜正式條款與生效日期待公司確認。',lumiraxMedia.digital),section('POLICY FRAMEWORK',l+'內容架構','本頁為可編輯的政策布局，並非已生效的交易條款。',[
 n('accordion',l+'段落',{items:[{title:'適用範圍｜待確認',body:'請填入適用的產品、服務、地區與交易類型。'},{title:s==='privacy'?'蒐集目的與資料項目｜待確認':'申請流程與條件｜待確認',body:s==='privacy'?'請依實際表單、收件系統與分析服務，填入資料項目、處理目的、保存期間與權利行使窗口。':'請填入申請方式、必要文件、處理程序與聯絡方式。'},{title:s==='privacy'?'保存期間與權利行使｜待確認':'費用、期間與例外｜待確認',body:'請由公司及適任專業人員依實際營運與所在地要求覆核後填入。'},{title:'聯絡窗口與修訂紀錄｜待確認',body:'請填入正式聯絡窗口、生效日期及版本。'}]}),demoNote('正式上線前須完成政策及法務確認；此頁未提供虛構承諾。'),btn('聯絡我們','/contact','secondary')]),cta()],'支援'));
 const contactIntro=()=>grid('聯絡資訊',[box('公司窗口',[h('洸研科技股份有限公司',3),txt('LUMIRAX TECHNOLOGIES','eyebrow'),btn('official.team@lumiraxtech.com','mailto:official.team@lumiraxtech.com','text-link'),btn('+886 2 2226 0186','tel:+886222260186','text-link'),txt('公司地址與接待時間待補。','demo-note')]),box('需求準備',[h('讓我們先了解您的挑戰。',3),txt('材料與厚度、缺陷類型、樣品照片、檢測尺寸、產線節拍與現場環境。'),txt('公開網站寄信服務尚未設定，目前送出僅保存於本機測試收件。','demo-note')])],2,'split');
 pages.push(page('contact','聯絡我們',[banner('CONTACT','把您的檢測挑戰，\n交給一次深入的對話。','從產品詢價到跨領域合作，洸研期待與您交流。'),section('LET’S CONNECT','選擇適合的聯絡方式。','產品與方案洽詢，或一起探索新的應用。',[grid('聯絡分類',[card('BUSINESS','業務詢價','產品配置、樣品評估、專案需求與報價。','/inquiry',lumiraxMedia.device),card('PARTNERSHIP','合作洽談','技術整合、研究合作與產業應用。','/partnership',lumiraxMedia.factory)],2),contactIntro()]),cta()],'聯絡我們'));
 for(const partner of [false,true])pages.push(page(partner?'partnership':'inquiry',partner?'合作洽談':'業務詢價',[banner(partner?'PARTNERSHIP':'BUSINESS INQUIRY',partner?'讓不同專業，\n一起看見新的可能。':'讓需求更清楚，\n讓方案更合適。',partner?'技術整合、共同驗證與產業合作。':'告訴我們您的材料、工況與檢測目標。',partner?lumiraxMedia.factory:lumiraxMedia.hero),section('CONTACT OUR TEAM',partner?'開始合作的第一步。':'討論您的產品需求。','此為本機測試表單，資料只儲存在此工作區。',[grid('需求表單',[n('form',partner?'合作洽談表單':'業務詢價表單',{title:partner?'合作洽談':'業務詢價',button:'儲存本機測試需求',success:'需求已儲存於此本機工作區，尚未對外寄送。',fields:[{name:'field_topic',label:partner?'合作方向':'感興趣的產品',type:'select',required:true,options:partner?['技術整合','共同驗證','研究合作','其他合作']:['亞太赫茲手持探傷儀','NDT智慧分析平台','整合方案']},{name:'field_industry',label:'應用產業',type:'select',options:industries.map(i=>i[1])}]}),box('聯絡窗口',[h('洸研科技股份有限公司',3),txt('由需求開始，共同確認合適的下一步。'),btn('official.team@lumiraxtech.com','mailto:official.team@lumiraxtech.com','text-link'),btn('+886 2 2226 0186','tel:+886222260186','text-link'),demoNote('正式寄信與客服服務稍後設定。')])],2,'contact-grid')])],'聯絡我們'));
 for(const [s,l,src]of [['aerospace','航太複材快篩',lumiraxMedia.aerospace],['production','製程檢測資料整合',lumiraxMedia.factory]])pages.push(page('case-'+s,l+'案例示範',[banner('APPLICATION STORY / DEMO',l,'應用案例展示布局；非正式客戶實績。',src),section('THE CHALLENGE','把現場問題，轉成可以驗證的流程。','依材料與檢測目標建立取樣、掃描與分析步驟。',[steps([['現場挑戰','確認幾何限制、材料與異常種類。'],['規劃解方','整合掃描位置、檢測資料及覆核。'],['驗證依據','保存測試條件與結果，建立追溯線索。']]),image(src,'應用情境示意'),demoNote('客戶名稱、效能數字、現場照片與實測結果待補；本頁不構成實績宣稱。')]),cta()],'產業應用'));
 const navigation=[
 {label:'首頁',href:'/'},
 {label:'產品服務',href:'/products',groups:[{label:'硬體檢測',image:lumiraxMedia.device,items:[{label:'亞太赫茲手持探傷儀',href:'/sub-thz',description:'非接觸掃描與材料內部訊號'}]},{label:'軟體分析',image:lumiraxMedia.platform,items:[{label:'NDT智慧分析平台',href:'/ndt-platform',description:'多模態資料與損傷分析'}]}]},
 {label:'產業應用',href:'/industries',groups:[{label:'高安全性產業',items:industries.slice(0,4).map(i=>({label:i[1],href:'/industry-'+i[0]}))},{label:'材料與製程',items:industries.slice(4).map(i=>({label:i[1],href:'/industry-'+i[0]}))}]},
 {label:'技術應用',href:'/technologies',groups:technologyGroups.map(g=>({label:g.label,href:'/technology-'+g.slug,items:g.items.map(i=>({label:i[1],href:'/technology-'+i[0]}))}))},
 {label:'公司資訊',href:'/company',groups:companyGroups.map(g=>({label:g.label,items:g.items.map(i=>({label:i[1],href:'/'+i[0]}))}))},
 {label:'新聞中心',href:'/news',groups:[{label:'洸研動向',items:[{label:'最新消息',href:'/news-company'},{label:'活動消息',href:'/news-event'},{label:'影片花絮',href:'/videos'}]}]},
 {label:'支援',href:'/support',groups:[{label:'產品與服務支援',items:supportItems.map(i=>({label:i[1],href:'/'+i[0]}))},{label:'相關政策',items:policies.map(i=>({label:i[1],href:'/policy-'+i[0]}))}]},
 {label:'聯絡我們',href:'/contact',groups:[{label:'與洸研連結',items:[{label:'合作洽談',href:'/partnership'},{label:'業務詢價',href:'/inquiry'}]}]}
 ];
 return {id:'lumirax',schemaVersion:1,name:'洸研科技官方網站',brand:'LUMIRAX',tagline:'洸研科技股份有限公司',theme:{accent:'#25489c',dark:'#0b192d',background:'#ffffff',font:'Inter, "Noto Sans TC Variable", "Noto Sans TC", sans-serif',radius:8},pages,collections:{},components:[],settings:{siteUrl:'https://www.lumiraxtech.com',locale:'zh-Hant',siteIdentity:'lumirax',logo:lumiraxMedia.logo,navigation,footerText:'看見不可見。從材料訊號到智慧決策。',draftNotice:'本機設計預覽｜生成形象與示範內容待確認',contentSources:[{name:'洸研科技產品型錄',date:'2026-12-17',path:lumiraxMedia.catalog},{name:'公司 VI',colors:['#25489C','#6BAAB0','#524298'],note:'VI 文字與實際色塊存在色碼差異；以標示藍／青綠／紫為設計依據。'}],editorNotes:'首頁與產品主視覺為代表性生成圖。保留待替換照片、影片、3D模型、示範規格、公司及政策資料。所有頁面先 noindex。尚未公開發布，表單只收本機測試資料。'}};
}
