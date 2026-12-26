'use strict';
// Public repository smoke only: desktop and narrow desktop emulation in
// hosted headless Chromium with software WebGL; no deployment or secrets.
// A failed render, fallback to 2D, JS error or incorrect readout is a failure.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const base = 'http://127.0.0.1:8000';
const out = path.resolve(process.env.BROWSER_SMOKE_OUT || 'test-results/public-browser');
fs.mkdirSync(out, { recursive: true });
const file = name => path.join(out, name);
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function pixels(buf) {
  const png = PNG.sync.read(buf);
  const bins = new Map();
  let total = 0, dark = 0;
  for (let y = 0; y < png.height; y += 3) {
    for (let x = 0; x < png.width; x += 3) {
      const i = 4*(y*png.width+x), r=png.data[i], g=png.data[i+1], b=png.data[i+2];
      if (png.data[i+3] < 16) continue;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      bins.set(key, (bins.get(key) || 0) + 1);
      total++;
      if (Math.min(r,g,b) < 185) dark++;
    }
  }
  const dominant = Math.max(0, ...bins.values());
  assert.ok(png.width >= 120 && png.height >= 120, 'canvas screenshot too small');
  assert.ok(total > 100 && bins.size >= 8 && dominant/total < .98 && dark/total > .005,
    'canvas must contain observable, non-uniform apparatus pixels');
  return { width: png.width, height: png.height, bins: bins.size, dominantFraction: dominant/total, darkFraction: dark/total, sha256: hash(buf) };
}
async function text(page, selector, expected) {
  await page.waitForFunction(({selector, expected}) =>
    document.querySelector(selector)?.textContent?.trim().includes(expected), {selector, expected}, {timeout: 12000});
  const v = (await page.locator(selector).innerText()).trim();
  assert.ok(v.includes(expected), selector + ': ' + v);
  return v;
}
async function capture(page, canvas, name) {
  const c = page.locator(canvas);
  await c.waitFor({state:'visible'});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const buf = await c.screenshot({animations:'disabled', timeout:12000});
  fs.writeFileSync(file(name + '.png'), buf);
  return pixels(buf);
}
async function lens(page, id) {
  await page.goto(base + '/optical/imaging.html', {waitUntil:'load'});
  await page.waitForFunction(() => {
    const lab = document.querySelector('#experiment'), c = document.querySelector('#imaging-canvas');
    return lab?.dataset.gpuReady === 'true' && lab.dataset.renderMode === '3d' &&
      c && !c.hidden && getComputedStyle(c).visibility !== 'hidden';
  }, undefined, {timeout:20000});
  await page.locator('#light-toggle').click();
  await text(page,'#value-v','右 12.0 cm');
  await page.locator('#focus-screen').click();
  const records = [];
  records.push({u:12, screen:await text(page,'#value-s','12.0 cm'),image:await text(page,'#value-image-type','倒立实像'), result:await text(page,'#value-surface','已对焦'), canvas:await capture(page,'#imaging-canvas',id+'-lens-12')});
  await page.locator('button[data-distance="7"]').click();
  records.push({u:7,image:await text(page,'#value-image-type','倒立实像'),v:await text(page,'#value-v','右 42.0 cm'), result:await text(page,'#value-surface','像在导轨外'),canvas:await capture(page,'#imaging-canvas',id+'-lens-7')});
  assert.equal(await page.locator('#focus-screen').isEnabled(),false);
  await page.locator('button[data-distance="4"]').click();
  records.push({u:4,image:await text(page,'#value-image-type','正立虚像'),v:await text(page,'#value-v','左 12.0 cm'),result:await text(page,'#value-surface','接不到虚像'),canvas:await capture(page,'#imaging-canvas',id+'-lens-4')});
  assert.equal(await page.locator('#focus-screen').isEnabled(),false);
  assert.equal(new Set(records.map(x=>x.canvas.sha256)).size,3,'three different apparatus screenshots');
  return records;
}
async function buoyancy(page,id) {
  await page.goto(base + '/fluids/buoyancy-lab.html',{waitUntil:'load'});
  await page.waitForFunction(() => {
    const c=document.querySelector('#buoy-canvas'),s=document.querySelector('#buoy-side-diagram');
    return c && !c.hidden && s?.hidden && c.getBoundingClientRect().width>120;
  },undefined,{timeout:20000});
  await page.locator('#buoy-mass').selectOption('160');
  await page.locator('#buoy-density').selectOption('1000');
  await page.locator('#buoy-half').click();
  await page.locator('#buoy-solutions').check();
  const A={mass:160,volume:await text(page,'#buoy-volume','40.00'), tension:await text(page,'#buoy-tension','1.176 N'), forces:await text(page,'#buoy-difference','浮力 0.392 N'), canvas:await capture(page,'#buoy-canvas',id+'-buoy-160')};
  await page.locator('#buoy-mass').selectOption('240');
  const B={mass:240,volume:await text(page,'#buoy-volume','40.00'), tension:await text(page,'#buoy-tension','1.960 N'), forces:await text(page,'#buoy-difference','浮力 0.392 N'), canvas:await capture(page,'#buoy-canvas',id+'-buoy-240')};
  assert.equal(A.volume,B.volume);
  assert.notEqual(A.canvas.sha256,B.canvas.sha256,'different mass model responds visibly');
  assert.ok(A.forces.includes('1.568 N') && B.forces.includes('2.352 N'),'original weight and tension ledger');
  return [A,B];
}
async function run() {
  const receipt={commit:process.env.GITHUB_SHA||'local-unpublished', playwright:require('playwright/package.json').version, scope:'public static source; hosted headless Chromium software-WebGL; narrow desktop emulation; not GPT.site, phone, physical instrument or GPU hardware', runs:[]};
  let browser;
  try {
    browser=await chromium.launch({headless:true,channel:'chromium',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    receipt.browser=browser.version();
    for (const viewport of [{width:1280,height:900},{width:390,height:844}]) {
      const id=String(viewport.width), context=await browser.newContext({viewport,deviceScaleFactor:1});
      const errors=[], external=[], network=[];
      await context.route('**/*', async route=>{
        const url=route.request().url();
        if (url.startsWith(base+'/') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
        external.push(url);
        await route.abort();
      });
      await context.tracing.start({screenshots:true,snapshots:true,sources:true});
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))network.push([r.status(),r.url()]);});
      try {
        const r={viewport,lens:await lens(page,id),buoyancy:await buoyancy(page,id),errors,network,external};
        receipt.runs.push(r);
        assert.deepEqual(errors,[],'uncaught public page errors');
        assert.deepEqual(network,[],'failed local assets');
        assert.deepEqual(external,[],'no external runtime network');
      } catch(e) {
        receipt.failure={viewport,error:String(e),errors,network,external};
        try { await page.screenshot({path:file(id+'-failure.png'),fullPage:true}); } catch {}
        throw e;
      } finally {
        try { await context.tracing.stop({path:file(id+'-trace.zip')}); } catch (e) { receipt.traceFailure=String(e); }
        try { await context.close(); } catch (e) { receipt.contextCloseFailure=String(e); }
      }
    }
    if(receipt.traceFailure||receipt.contextCloseFailure) throw new Error(receipt.traceFailure||receipt.contextCloseFailure);
    receipt.status='passed';
  } catch(e) {
    receipt.status='failed'; receipt.error=String(e); process.exitCode=1;
  } finally {
    if(browser) try { await browser.close(); } catch(e) { receipt.browserCloseFailure=String(e); receipt.status='failed'; process.exitCode=1; }
    fs.writeFileSync(file('receipt.json'),JSON.stringify(receipt,null,2));
    console.log(JSON.stringify(receipt,null,2));
  }
}
if(require.main===module) run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={pixels};
