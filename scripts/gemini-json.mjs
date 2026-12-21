/** Only repairs a missing closing quote on an ASCII property name before a
 * numeric/boolean/null value. Values and structure are never generated here. */
export function parseGeminiArray(raw){
 const source=raw.slice(raw.indexOf('['),raw.lastIndexOf(']')+1),repairs=[];
 try{return {rows:JSON.parse(source),repairs};}catch{}
 let repaired=source.replace(/^(\s*)"([A-Za-z][A-Za-z0-9]*)\s*:\s*(?=[\d.-]|true|false|null)/gm,(match,space,key,offset)=>{repairs.push({offset,key,operation:'補回屬性名稱結束雙引號'});return space+'"'+key+'": ';});
 return {rows:JSON.parse(repaired),repairs};
}
