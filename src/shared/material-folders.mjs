export const industries = ["科技", "建築", "文創", "醫療", "電競", "餐飲"];
export const folderGroups = {
  template: industries,
  block: [
    "首頁橫幅",
    "產品與服務",
    "功能與優勢",
    "故事與作品",
    "流程與數據",
    "新聞與內容",
    "聯絡與頁尾",
  ],
  image: industries,
  video: industries,
  motion: ["進場與揭露", "滾動與視差", "互動與循環"],
  surface: ["金屬與工程","石材與建築","木材與自然","織物與皮革"],
  icon: [
    "科技與設備",
    "建築與空間",
    "文創與媒體",
    "醫療與健康",
    "電競與娛樂",
    "餐飲與食物",
    "介面與操作",
  ],
  hdri: ["棚拍與室內", "城市與建築", "自然與戶外"],
  font: ["中文", "英文"],
  model: ["產品與設備"],
};
export const materialGroup = (type) =>
  ["animated-image", "frame"].includes(type)
    ? "image"
    : type === "sequence"
      ? "video"
      : type;
const iconRules=[
 ['醫療與健康','medical|health|heart|heartbeat|hospital|pill|stethoscope|ambulance|brain|bone|blood|droplet|vaccine|vaccine-bottle|syringe|nurse|first-aid|bandage|band-aid|dental|tooth|lungs|dna|microscope|wheelchair|crutches|thermometer|emergency-bed|scan-eye|eye|eyeglass|ear|disabled|physotherapist|face-mask|test-pipe|flask|accessibility|baby-bottle|body-scan'],
 ['電競與娛樂','game|gamepad|gaming|dice|trophy|joystick|chess|poker|puzzle|arcade|controller|console|vr|esports|ball|bowling|racket|badminton|soccer|stadium|cricket|rugby|golf|hockey|play-card|cards|sword|swords|shield|target|crosshair|medal|laurel|fencing|dumbbell|barbell|jump-rope|skateboard|roller-skating|scoreboard'],
 ['餐飲與食物','food|coffee|cup|chef|pizza|burger|soup|apple|utensils|fork|knife|spoon|salad|carrot|cooking|cook|bread|cake|candy|cookie|cherry|grape|lemon|orange|banana|melon|peach|pear|pepper|mushroom|meat|steak|fish|shrimp|egg|milk|cheese|croissant|bottle|teapot|tea|beer|wine|glass|ice-cream|popsicle|sausage|salt|sushi|bowl|rice|flame|grill|cutlery|noodles|chocolate|avocado|chopsticks|fridge|microwave|kitchen'],
 ['建築與空間','building|house|home|door|window|stairs|stair|fence|gate|bridge|crane|architecture|arch|wall|roof|lamp|armchair|sofa|bed|elevator|escalator|ruler|compass|bath|toilet|shower|air-conditioning|fire-hydrant|bulldozer|backhoe|hammer|pickaxe|trowel'],
 ['文創與媒體','art|camera|paint|book|brush|music|film|palette|photo|pencil|pen|fountain|writing|feather|scissors|guitar|piano|drum|violin|headphones|microphone|vinyl|album|ticket|theater|masks-theater|podcast|typography|printer|ad|speaker|brand'],
 ['科技與設備','cpu|chip|server|circuit|robot|database|cloud|device|computer|smartphone|phone|tablet|battery|plug|usb|wifi|router|antenna|satellite|sensor|scan|bluetooth|drone|engine|motor|code|terminal|binary|network|api|ai|automation|gear|settings|transform|function|cable|electric|magnet|bolt|laser|radar|solar|wind|power|beaker'],
].map(([folder,words])=>[folder,new RegExp('(?:^|[\\s_-])(?:'+words+')(?:$|[\\s_-])','i')]);
const matchIndustry = (text) =>
  /gaming|電競|遊戲|电竞/i.test(text)
    ? "電競"
    : /medical|health|clinic|醫療|照護|健康|生醫/i.test(text)
      ? "醫療"
      : /architect|住宅|建築|空間|房地/i.test(text)
        ? "建築"
        : /coffee|food|restaurant|餐飲|烘焙|食物|咖啡/i.test(text)
          ? "餐飲"
          : /creative|art|文化|文創|藝術|出版/i.test(text)
            ? "文創"
            : /technology|industrial|科技|軟體|工業|運算|AI|能源/i.test(text)
              ? "科技"
              : null;
export function materialFolder(a) {
  if (a.meta?.folder) return a.meta.folder;
  const g = materialGroup(a.type),
    text = [a.name, a.category, a.tags, a.meta?.industry].join(" ");
  if (
    g === "image" &&
    /\/library\/original\/(?:pattern-\d+|orbit-grid)\.svg$/.test(a.path || "")
  )
    return "舊版圖案";
  if (["template", "image", "video"].includes(g))
    return matchIndustry(a.meta?.industry||a.category||'') || matchIndustry(text) || "未分類";
  if (g === "font")
    return /中文|TC|SC|HK|Chiron|WenKai|Huninn|Noto Sans C|Noto Serif C/i.test(
      text,
    )
      ? "中文"
      : "英文";
  if (g === "block")
    return /輪播|橫幅|首屏|hero/i.test(text)
      ? "首頁橫幅"
      : /新聞|文章|部落格|news|內容/i.test(text)
        ? "新聞與內容"
        : /聯絡|表單|頁尾|訂閱|contact|footer/i.test(text)
          ? "聯絡與頁尾"
          : /數據|步驟|統計|流程|stats/i.test(text)
            ? "流程與數據"
            : /關於|團隊|作品|故事|about|gallery/i.test(text)
              ? "故事與作品"
              : /產品|設備|方案|服務|product|price/i.test(text)
                ? "產品與服務"
                : "功能與優勢";
  if (g === "motion")
    return /parallax|scroll|shrink|視差|滾動/.test(text)
      ? "滾動與視差"
      : /drift|rotate|循環|漂移|互動/.test(text)
        ? "互動與循環"
        : "進場與揭露";
  if (g === "surface")
    return /glass|玻璃|透明|metal|chrome|silver|gloss|iridescent|金屬|鋁|銀|光澤|亮面|虹彩/.test(text)
      ? "金屬與工程"
        : /stone|ceramic|石|陶/.test(text)
          ? "石材與建築"
          : /silk|fabric|織|絲|皮革/.test(text)?'織物與皮革':'木材與自然';
  if (g === "hdri")
    return /studio|攝影棚|softbox/.test(text)
      ? "棚拍與室內"
      : /室內|interior|room|hall|chapel/.test(text)
        ? "棚拍與室內"
        : /urban|city|城市|建築/.test(text)?'城市與建築':"自然與戶外";
  if(g==='icon'){
    for(const[folder,pattern]of iconRules)if(pattern.test(a.name||a.id||''))return folder;
    return /醫療|健康/.test(text)?'醫療與健康':/電競|遊戲|娛樂/.test(text)?'電競與娛樂':/餐飲|食物/.test(text)?'餐飲與食物':/建築|空間/.test(text)?'建築與空間':/文創|媒體/.test(text)?'文創與媒體':/科技|設備|電路|機器/.test(text)?'科技與設備':'介面與操作';
  }
  return folderGroups[g]?.[0] || "未分類";
}
export function materialDynamic(a) {
  if (["animated-image", "video", "sequence", "motion"].includes(a.type))
    return true;
  if (a.meta?.dynamic !== undefined) return !!a.meta.dynamic;
  const scan = (node) =>
    (!!node.motion && node.motion.trigger!=='none' && (node.motion.preset !== "none"||node.motion.keyframes?.length>=2)) ||
    [
      "carousel",
      "particles",
      "scroll-product",
      "sequence",
      "video",
      "marquee",
    ].includes(node.type) ||
    node.children?.some(scan);
  if (a.type === "block" && a.meta?.node) return !!scan(a.meta.node);
  if (a.type === "template")
    return !!a.meta?.project?.pages?.some((p) => p.nodes.some(scan));
  return false;
}
export function folderCatalog(assets, type) {
  const group = materialGroup(type),
    rows = assets.filter((a) => materialGroup(a.type) === group);
  const names = [
    ...(folderGroups[group] || []),
    ...new Set(rows.map(materialFolder)),
  ].filter((s, i, all) => all.indexOf(s) === i);
  return names.map((name) => {
    const members = rows.filter((a) => materialFolder(a) === name),
      unique = groupMaterialDesigns(members),
      dynamic = unique.filter(a=>a.designVariants?.some(v=>v.dynamic) || materialDynamic(a)).length,
      statics = unique.filter(a=>a.designVariants?.some(v=>!v.dynamic) || !materialDynamic(a)).length;
    return {
      name,
      count: unique.length,
      versions: members.length,
      unique: unique.length,
      static: statics,
      dynamic,
      target: group==='image'?150:100,
      staticTarget:50,
      dynamicTarget:group==='image'?100:50,
      overlap:statics+dynamic-unique.length,
      split: ["block", "image", "icon"].includes(group),
      styles:
        group === "template"
          ? [...new Set(members.flatMap((a) => a.meta?.styles || []))]
          : [],
    };
  });
}

// Motion-only editions are versions of one visual design. Keep their original
// IDs and documents intact so existing sites and references remain valid.
const designKeys=new WeakMap();
function templateVisualFamily(asset){
  // Imported design briefs can still compile to the same photograph and hero
  // arrangement. Different copy, palette or section order is not a new design.
  if(asset.type!=='template'||!asset.meta?.designEvidence||!asset.id.startsWith('quality-'))return null;
  const first=asset.meta.project?.pages?.[0]?.nodes?.[0];
  if(!first)return null;
  const media=[];
  const structural=['display','gridTemplateColumns','gridTemplateRows','flexDirection','position','textAlign','alignItems','justifyContent'];
  const scan=node=>{
    for(const key of ['src','backgroundImage','image','poster'])if(typeof node.props?.[key]==='string'&&node.props[key].startsWith('/library/'))media.push(node.props[key]);
    return {type:node.type,layout:Object.fromEntries(structural.filter(k=>node.style?.[k]!==undefined).map(k=>[k,node.style[k]])),children:(node.children||[]).map(scan)};
  };
  const structure=scan(first);
  return media.length?JSON.stringify({media:[...new Set(media)].sort(),structure}):null;
}
export function materialDesignKey(asset) {
  // Only server-owned immutable snapshots are cached. Editable browser objects
  // must always be evaluated again after a design change.
  if(Object.isFrozen(asset)&&designKeys.has(asset))return designKeys.get(asset);
  const group=materialGroup(asset.type),folder=materialFolder(asset);
  const family=templateVisualFamily(asset);
  if(family){const key=group+'|'+folder+'|visual-family|'+family;if(Object.isFrozen(asset))designKeys.set(asset,key);return key;}
  const content=asset.type==='template'?asset.meta?.project:asset.type==='block'?asset.meta?.node:null;
  if(content){
    const visual=(value)=>{
      if(Array.isArray(value))return value.map(visual);
      if(!value || typeof value!=='object')return value;
      return Object.fromEntries(Object.keys(value).sort().filter(key=>!['id','motion','sourceMotionId'].includes(key)).map(key=>[key,visual(value[key])]));
    };
    const key=group+'|'+folder+'|'+JSON.stringify(visual(content));
    if(Object.isFrozen(asset))designKeys.set(asset,key);
    return key;
  }
  return group+'|'+folder+'|'+(asset.meta?.mapFingerprint||asset.meta?.contentFingerprint||asset.sha256||asset.id);
}
export function groupMaterialDesigns(assets) {
  const groups=new Map();
  for(const asset of assets){const key=materialDesignKey(asset);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(asset);}
  return [...groups.values()].map(members=>{
    if(members.length===1)return members[0];
    const sorted=[...members].sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||Number(materialDynamic(a))-Number(materialDynamic(b))||a.id.localeCompare(b.id));
    const primary=sorted[0];
    return {...primary,designName:primary.name.replace(/\s*[·｜|—-]\s*(?:靜態|動態)(?:版)?\s*$/u,''),designVariants:sorted.map(a=>({id:a.id,name:a.name,dynamic:materialDynamic(a)}))};
  });
}
