'use strict';
// Public-source load/visible-canvas smoke for the requested 37 apparatus routes.
// This does not exercise all controls, establish correct pedagogy, or certify a real phone/GPU.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const ROUTES=[
 ['P0','fluids/buoyancy-lab.html','#buoy-canvas'],['P0','optical/imaging.html','#imaging-canvas'],
 ['P0','exhibits/incline.html','#incline-three-canvas'],['P0','exhibits/optics.html','#world'],
 ['P0','optical/index.html','#world'],['P0','circuits/index.html','#circuit-physical-canvas'],
 ['P0','electromagnetism/induction-lab.html','#ind-canvas'],['P0','electromagnetism/transformer-turns-lab.html','#turns-canvas'],
 ['P0','exhibits/molecules.html','#pair .viewport canvas'],['P0','exhibits/crystals.html','#crystal-canvas'],
 ['P0','chemistry/galvanic-cell-lab.html','#gc-canvas'],['P0','biology/microscope-lab.html','#micro-canvas'],
 ['P0','primary/fraction-lab.html','#fraction-spatial'],['P0','primary/circle-roll-lab.html','#wheel-canvas'],
 ['P1','fluids/pressure-lab.html','#pressure-canvas'],['P1','motion/pendulum-period-lab.html','#pendulum-canvas'],
 ['P1','motion/acceleration-lab.html','#accel-canvas'],['P1','thermal/boiling-water-lab.html','#bw-canvas'],
 ['P1','thermal/heat-rail-lab.html','#heat-canvas'],['P1','acoustics/sound-wave-lab.html','#sw-canvas'],
 ['P1','optical/double-slit-lab.html','#slit-canvas'],['P1','chemistry/filtration-lab.html','#wf-canvas'],
 ['P1','chemistry/index.html','#ph-world'],['P1','chemistry/weak-acid-lab.html','#weak-canvas'],
 ['P1','chemistry/mass-lab.html','#mass-canvas'],['P1','chemistry/acid-base-titration-lab.html','#at-canvas'],
 ['P1','chemistry/reaction-rate-lab.html','#rr-canvas'],['P1','biology/cell-model.html','#cell-canvas'],
 ['P1','biology/leaf-light-lab.html','#leaf-canvas'],['P1','primary/stir-dissolve-lab.html','#stir-canvas'],
 ['P1','primary/day-shadow-lab.html','#shadow-canvas'],['P1','primary/condensation-cup-lab.html','#cup-canvas'],
 ['P1','geography/earth-rotation-lab.html','#er-canvas'],['P1','geography/cold-front-lab.html','#cf-canvas'],
 ['P1','technology/water-feedback-lab.html','#wf-canvas'],['P1','information/sensor-sample-lab.html','#sensor-canvas'],
 ['P1','information/ai-reliability-lab.html','#reliability-canvas']
];
function pixelSummary(png) {
 const bins=new Map();let total=0;
 for(let y=0;y<png.height;y+=3)for(let x=0;x<png.width;x+=3){
   const i=(y*png.width+x)*4;if(png.data[i+3]<16)continue;
   const k=((png.data[i]>>4)<<8)|((png.data[i+1]>>4)<<4)|(png.data[i+2]>>4);
   bins.set(k,(bins.get(k)||0)+1);total++;
 }
 const dominantFraction=total?Math.max(...bins.values())/total:1;
 return {width:png.width,height:png.height,total,bins:bins.size,dominantFraction,
   observable:png.width>=100&&png.height>=100&&total>100&&bins.size>=5&&dominantFraction<.995};
}
async function run(){
 const {chromium}=require('playwright'),{PNG}=require('pngjs'),base='http://127.0.0.1:8000';
 const width=Number(process.env.MATRIX_WIDTH||1280),height=Number(process.env.MATRIX_HEIGHT||900);
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<300||height<500)throw new Error('invalid viewport');
 const out=path.resolve(process.env.MATRIX_OUT||'test-results/classroom-matrix');fs.mkdirSync(out,{recursive:true});
 const receipt={scope:'Exact public source only; cold load/contentful designated canvas with hosted software Chromium. No physical device, exhaustive control test, real hardware GPU, or offline ZIP certification.',commit:process.env.GITHUB_SHA||'unpublished-local',viewport:{width,height},runs:[]};
 let browser;
 try{
  browser=await chromium.launch({headless:true,channel:'chromium',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  receipt.browser=browser.version();
  for(const [priority,route,selector] of ROUTES){
   const r={priority,route,selector,errors:[],external:[],assets:[],status:'failed'};let context,page;
   const stem=route.replace(/[\/\.]/g,'-');
   try{
    context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
    await context.route('**/*',async req=>{
       const url=req.request().url();
       if(url.startsWith(base+'/')||url.startsWith('data:')||url.startsWith('blob:'))return req.continue();
       r.external.push(url);return req.abort();
    });
    page=await context.newPage();
    page.on('pageerror',e=>r.errors.push(String(e)));
    page.on('response',res=>{if(res.status()>=400&&!res.url().endsWith('/favicon.ico'))r.assets.push([res.status(),res.url()]);});
    const resp=await page.goto(base+'/'+route,{waitUntil:'load',timeout:15000});
    if(!resp||!resp.ok())throw Error('navigation '+(resp?.status()??'missing'));
    const canvas=page.locator(selector).first();await canvas.waitFor({state:'visible',timeout:15000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    r.canvas=await canvas.evaluate(el=>({tag:el.tagName,width:el.width,height:el.height,rect:{w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height}}));
    if(r.canvas.tag!=='CANVAS'||r.canvas.width<100||r.canvas.height<100)throw Error('designated canvas missing usable backing size');
    const image=await canvas.screenshot({animations:'disabled',timeout:12000});
    fs.writeFileSync(path.join(out,stem+'.png'),image);
    r.pixels=pixelSummary(PNG.sync.read(image));r.pixels.sha256=crypto.createHash('sha256').update(image).digest('hex');
    if(!r.pixels.observable)throw Error('designated canvas appears blank or too small');
    if(r.errors.length||r.external.length||r.assets.length)throw Error('uncaught page error, failed local asset or external runtime request');
    r.status='passed-load';
   }catch(e){r.reason=String(e);try{if(page)await page.screenshot({path:path.join(out,stem+'-failure.png'),fullPage:true,timeout:6000});}catch{}}
   finally {if(context)try{await context.close();}catch(e){r.status='failed';r.closeError=String(e);}}
   receipt.runs.push(r);
   fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(receipt,null,2));
  }
  receipt.status=receipt.runs.length===ROUTES.length&&receipt.runs.every(r=>r.status==='passed-load')?'passed-load-matrix':'failed';
 }catch(e){receipt.status='failed';receipt.fatal=String(e);}
 finally{
  if(browser)try{await browser.close();}catch(e){receipt.status='failed';receipt.closeError=String(e);}
  fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(receipt,null,2));
  console.log(JSON.stringify({scope:receipt.scope,status:receipt.status,total:receipt.runs.length,passed:receipt.runs.filter(r=>r.status==='passed-load').length,failed:receipt.runs.filter(r=>r.status!=='passed-load').map(r=>({path:r.route,reason:r.reason||r.closeError}))},null,2));
  if(receipt.status!=='passed-load-matrix')process.exitCode=1;
 }
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={ROUTES,pixelSummary};
