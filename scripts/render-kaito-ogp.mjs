// Run from the repository root using Playwright, Chromium and Noto Sans JP.
// These static PNGs are independent of PDF updates. Re-render after a design or school change.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const {exams}=JSON.parse(fs.readFileSync('scripts/kaito-exams.json','utf8'));
const base=pathToFileURL(process.cwd()+'/').href;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const output='kaito-sokuho/ogp';
fs.mkdirSync(output,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1200,height:630}});
 await page.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html>'}):route.continue());
 await page.goto(base+'kaito-sokuho/index.html');
 await page.setContent(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><base href="${base}">
 <style>
 *{box-sizing:border-box}
 body{margin:0;font-family:"Noto Sans JP",sans-serif;font-weight:900;background:white;line-height:1.1;color:#102753}
 main{isolation:isolate;position:relative;overflow:hidden;width:1200px;height:630px;background:linear-gradient(112deg,#fff 38%,#e5f2ff 98%);padding:54px 0 0 68px}
 main:before{content:"";position:absolute;inset:0;z-index:-2;background-color:#dbeeff;background-image:linear-gradient(to right,#ffffff8a 2px,transparent 2px),linear-gradient(to bottom,#ffffff8a 2px,transparent 2px);background-size:38px 38px;clip-path:polygon(75% 0,100% 0,100% 100%,54% 100%)}
 main:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,#0d368d,#1456c3);clip-path:polygon(0 97.5%,87% 97.5%,100% 71%,100% 100%,0 100%)}
 header{display:flex;align-items:center;gap:18px;color:#103f99;font-size:42px;font-weight:850;letter-spacing:-1px}
 header img{width:58px;height:58px}
 .year{display:inline-flex;align-items:center;font-size:51px;background:#1149a8;color:white;border-radius:9px;padding:5px 23px 9px;letter-spacing:.04em;line-height:1.15;margin-top:46px}
 .year span{font-size:41px;margin-left:5px}
 #label{font-size:108px;display:flex;align-items:center;height:152px;letter-spacing:.02em;white-space:nowrap;width:max-content}
 .title{display:inline-block;position:relative;font-size:151px;letter-spacing:.028em;color:#0b42a7;margin-left:-6px;line-height:1.07}
 .title:after{content:"";position:absolute;z-index:-1;left:6px;bottom:-4px;width:100%;height:38px;transform:rotate(-1.2deg) skew(-11deg);background:#ffdf5c}
 .paper{width:506px;position:absolute;right:14px;top:140px;filter:drop-shadow(5px 14px 0 #0b399412)}
 </style></head>
 <body><main><header><img src="assets/favicon.svg" alt="">Kokuban BASE</header>
 <div class="year">2027<span>年度</span></div><div id="label">中学入試</div>
 <div class="title">解答速報</div><img class="paper" src="kaito-sokuho/sheet.svg" alt=""></main></body></html>`);
 await page.evaluate(async()=>{
   await document.fonts.ready;
   await Promise.all([...document.images].map(i=>i.decode()));
 });
 for(const exam of [{school:'中学入試',key:'index'},...exams]){
   await page.evaluate(({school,round})=>{
     const el=document.querySelector('#label');
     el.textContent=school;
     el.style.fontSize='108px';
     const size=Math.min(120,Math.floor(108*620/el.offsetWidth));
     el.style.fontSize=size+'px';
     document.querySelector('.year span').textContent='年度'+(round?'　'+round:'');
   },exam);
   await page.screenshot({path:output+'/'+exam.key+'.png'});
 }
}finally{await browser.close()}
