import { chromium } from 'playwright';
const BASE='http://localhost:3000';
const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();
const r=await fetch('http://localhost:4000/api/meetings');const ms=await r.json();
const id=ms.find(m=>m.title.includes('Sprint Planning')).id;
await p.goto(`${BASE}/meetings/${id}`,{waitUntil:'networkidle'});
await p.screenshot({path:'shots/02b-detail-real.png',fullPage:true});
console.log('detail buttons:', await p.$$eval('button,a',es=>es.map(e=>(e.innerText||'').trim()).filter(Boolean)));
await b.close();
