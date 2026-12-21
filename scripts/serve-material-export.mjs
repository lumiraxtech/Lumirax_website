import express from 'express';
import {resolve} from 'node:path';
const app=express();app.use(express.static(resolve('exports/site-preview-0.3.0'),{fallthrough:false}));app.listen(5201,'127.0.0.1',()=>console.log('0.3.0 匯出網站隔離檢查 http://127.0.0.1:5201/visual-lab.html'));
