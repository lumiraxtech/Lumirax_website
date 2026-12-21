export const FONT_SCALES={small:1,normal:1.125,large:1.375,'extra-large':1.75};
export const READING_LEVELS=[.75,.8,.9,1,1.1,1.25,1.5];
export function platformPreferences(value={}){return {theme:['light','dark','system'].includes(value.theme)?value.theme:'light',fontSize:Object.hasOwn(FONT_SCALES,value.fontSize)?value.fontSize:'normal',readingZoom:READING_LEVELS.includes(value.readingZoom)?value.readingZoom:1};}
export const platformPalette={light:{canvas:'#f1f4f9',surface:'#ffffff',soft:'#eaf0f8',text:'#172b43',muted:'#455971',line:'#c7d2df',blue:'#25489c',teal:'#19645d'},dark:{canvas:'#101723',surface:'#1b2636',soft:'#26374d',text:'#f2f6fc',muted:'#c3d0df',line:'#50627b',blue:'#b4cdff',teal:'#9be4cd'}};
