const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('websiteStudioGemini',Object.freeze({
 open:bounds=>ipcRenderer.invoke('studio-gemini:open',{bounds}),
 bounds:bounds=>ipcRenderer.invoke('studio-gemini:bounds',bounds),
 hide:()=>ipcRenderer.invoke('studio-gemini:hide'),
 status:()=>ipcRenderer.invoke('studio-gemini:status'),
 run:id=>ipcRenderer.invoke('studio-gemini:run',id),
 cancel:()=>ipcRenderer.invoke('studio-gemini:cancel'),
 onStatus:listener=>{const handler=(_,value)=>listener(value);ipcRenderer.on('studio-gemini:status',handler);return()=>ipcRenderer.removeListener('studio-gemini:status',handler);},
 onImport:listener=>{const handler=(_,value)=>listener(value);ipcRenderer.on('studio-gemini:import',handler);return()=>ipcRenderer.removeListener('studio-gemini:import',handler);}
}));
contextBridge.exposeInMainWorld('websiteStudioBrowser',Object.freeze({
 open:(url,bounds)=>ipcRenderer.invoke('studio-browser:open',{url,bounds}),
 bounds:bounds=>ipcRenderer.invoke('studio-browser:bounds',bounds),
 hide:()=>ipcRenderer.invoke('studio-browser:hide'),
 back:()=>ipcRenderer.invoke('studio-browser:back'),
 forward:()=>ipcRenderer.invoke('studio-browser:forward'),
 reload:()=>ipcRenderer.invoke('studio-browser:reload'),
 onStatus:listener=>{const handler=(_,value)=>listener(value);ipcRenderer.on('studio-browser:status',handler);return()=>ipcRenderer.removeListener('studio-browser:status',handler);},
 onImport:listener=>{const handler=(_,value)=>listener(value);ipcRenderer.on('studio-browser:import',handler);return()=>ipcRenderer.removeListener('studio-browser:import',handler);}
}));
