/* Run: node science-v2-stage/optical/engine.test.cjs
 * Expectations are independent calculations, not snapshots of implementation.
 */
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const E=require('./engine.js');
const d=Math.PI/180, abs=Math.abs;
const tol=(a,b,eps=1e-7,message='')=>{
  assert(Number.isFinite(a)&&Number.isFinite(b)&&abs(a-b)<eps,`${message}: ${a} != ${b}`);
};
const obj=(type,id,params={})=>({...E.parts[type].defaults,id,...params});
const source=(o={})=>obj('source',1,{x:-10,y:0,angle:0,mode:'red',...o});
const raw=(...objects)=>({version:1,objects});
const first=(t,type)=>t.events.find(x=>x.event===type);
const span=t=>{const p=t.hits.map(x=>x.offset);return Math.max(...p)-Math.min(...p);};
const close=(actual,expected,epsilon=1e-6)=>actual.forEach((a,i)=>tol(a,expected[i],epsilon));
function ordered(t){
  assert(t.rays.length);
  for(const ray of t.rays){
    let last;
    for(const s of ray.segments){
      assert(s.a.every(Number.isFinite)&&s.b.every(Number.isFinite));
      assert(Math.hypot(...s.a.map((a,i)=>a-s.b[i]))>0);
      if(last)close(last,s.a);
      last=s.b;
    }
  }
}

// CommonJS and script tag expose the same callable library without network.
const scope={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('./engine.js'),'utf8'),scope);
assert.equal(typeof scope.window.OpticalEngine.trace,'function');
const defaults=E.normalize({objects:[{type:'source',id:2},{type:'lens',id:2,f:0},{type:'screen',x:Infinity},{type:'__proto__',id:0},{type:'glass',id:9,angle:720,size:999}]});
assert.deepEqual(defaults.objects.map(o=>o.id),[2,1,3,9]);
assert.equal(defaults.objects[1].f,1);
assert.equal(defaults.objects[2].x,0);
assert.equal(defaults.objects[3].angle,0);
assert.equal(defaults.objects[3].size,22);
assert.equal(E.normalize({objects:Array.from({length:51},()=>obj('screen',4))}).objects.length,E.limits.objects);
assert.match(E.color(550),/^#[a-f\d]{6}$/);
assert.notEqual(E.color(400),E.color(700));
assert.equal(E.parts.glass.defaults.type,'glass');
assert.equal(E.trace({}).issues[0].code,'no-source');

// Air propagation and frame definitions. Plane angle is its normal, not its tangent.
const lead=E.trace(raw(source({y:2}),obj('screen',2,{x:9,angle:0})));
assert.equal(lead.events.length,1);
assert.equal(lead.rays[0].status,'screen');
close([lead.hits[0].x,lead.hits[0].y,lead.hits[0].offset],[9,2,2]);
const wall=E.trace(raw(source({x:-2,y:1,angle:180})));
close(wall.rays[0].segments.at(-1).b,[E.bounds.minX,1]);
assert.equal(wall.rays[0].status,'escape');
const reversedScreen=E.trace(raw(source({y:2}),obj('screen',2,{x:9,angle:180})));
tol(reversedScreen.hits[0].offset,-2);
const thin=E.outline(obj('mirror',2,{x:1,y:2,angle:90,size:8}));
close(thin[0],[5,2]);close(thin[1],[-3,2]);
const prism=E.outline(obj('prism',3,{angle:17,size:8}));
for(let i=0;i<3;i++)tol(Math.hypot(...prism[i].map((x,j)=>x-prism[(i+1)%3][j])),8);

// The aperture actually blocks a beam; outside the physical board it passes.
const slit=E.trace(raw(source({mode:'fan',size:4}),obj('slit',2,{x:0,aperture:2.1,size:4.3}),obj('screen',3,{x:7})));
assert.equal(slit.hits.length,3);
assert.equal(slit.events.filter(x=>x.event==='slit-pass').length,3);
assert.equal(slit.events.filter(x=>x.event==='slit-block').length,2);
const open=E.trace(raw(source({y:4}),obj('slit',2,{x:0,aperture:0,size:4}),obj('screen',3,{x:7})));
assert.equal(open.hits.length,1);
assert.equal(open.events.some(x=>x.id===2),false);

// Snell at both faces, and emergent ray parallel to incident ray in a slab.
const glass=obj('glass',2,{x:0,y:0,size:18,thickness:4,index:1.5,dispersion:0});
const slab=E.trace(raw(source({x:-6,y:-4,angle:30}),glass,obj('screen',3,{x:8,size:20})));
const refraction=slab.events.filter(x=>x.event==='refraction');
assert.equal(refraction.length,2);
tol(refraction[0].inc,30);
tol(refraction[0].out,Math.asin(.5/1.5)/d);
tol(refraction[1].inc,Math.asin(.5/1.5)/d);
tol(refraction[1].out,30);
tol(slab.hits[0].y,-4+4*Math.tan(30*d)+4*Math.tan(refraction[0].out*d)+6*Math.tan(30*d));
const absent=E.trace(raw(source({x:-6,y:-4,angle:30}),obj('screen',3,{x:8,size:20})));
assert(slab.hits[0].y<absent.hits[0].y);
for(const ev of refraction)tol(ev.n1*Math.sin(ev.inc*d),ev.n2*Math.sin(ev.out*d));

// White inputs + movement: moving a single prism changes actual hit locations.
const dispersion=E.presets.dispersion();
const full=E.trace(dispersion);
assert.equal(full.hits.length,7);
assert.equal(full.events.filter(x=>x.event==='refraction').length,14);
assert.equal(new Set(full.hits.map(h=>h.nm)).size,7);
assert(full.hits.every((h,i)=>i===0||h.offset>full.hits[i-1].offset));
const originalSpan=span(full);
const rotate=E.presets.dispersion();
rotate.objects[1].angle=-5;
const smaller=E.trace(rotate);
assert.equal(smaller.hits.length,7);
assert(smaller.hits.every((h,i)=>i===0||h.offset>smaller.hits[i-1].offset));
assert(smaller.hits[0].offset!==full.hits[0].offset);
tol(originalSpan,2.079,.00051);
tol(span(smaller),1.389,.00051);
assert(originalSpan>span(smaller)+.65);
assert.notDeepEqual(dispersion,rotate);
assert.equal(E.presets.dispersion().objects[1].angle,0);
const noDispersion=raw(...dispersion.objects.map(o=>o.type==='prism'?{...o,dispersion:0}:o));
tol(span(E.trace(noDispersion)),0);

// Each parallel ray from either lens side intersects x=f physically after a thin converging lens.
const defocus=E.presets.focus(),tight=E.presets.focus();
tight.objects[2].x=4;
tol(span(E.trace(defocus)),2.5);
const focal=E.trace(tight);
tol(span(focal),0);
assert.equal(focal.hits.length,5);
for(const h of focal.hits)close([h.x,h.y],[4,0]);
const backward=E.trace(raw(source({x:11,angle:180,mode:'fan',size:5}),obj('lens',2,{x:0,f:7}),obj('screen',3,{x:-7})));
assert.equal(backward.hits.length,5);tol(span(backward),0);
const concave=E.trace(raw(source({mode:'fan',size:4}),obj('lens',2,{x:0,f:-8}),obj('screen',3,{x:8,size:18})));
tol(span(concave),8);
const angular=E.trace(raw(source({mode:'fan',size:3,spread:30,nm:480}),obj('screen',2,{x:0,size:14})));
assert.equal(angular.hits.length,5);tol(span(angular),20*Math.tan(15*d));
for(const ray of angular.rays)tol(ray.nm,480);

// Rotate a mirror: a 5° tilt change causes a 10° rotation of the reflected ray.
const mirror=E.presets.reflection(),m0=E.trace(mirror);
tol(first(m0,'reflection').inc,45);
tol(first(m0,'reflection').out,45);
tol(m0.hits[0].offset,0);
mirror.objects[1].angle=40;
const m1=E.trace(mirror);
tol(first(m1,'reflection').inc,40);
tol(first(m1,'reflection').out,40);
tol(m1.hits[0].offset,8*Math.tan(10*d));
const reverse=E.trace(raw(source({x:5,angle:180}),obj('mirror',2,{angle:45}),obj('screen',3,{y:5,angle:90,size:8})));
close([reverse.hits[0].x,reverse.hits[0].y],[0,5]);

// Total internal reflection can only go from high to low index; terminal screen really changes.
const inside=E.presets.tir(),t1=E.trace(inside);
assert.equal(t1.events[0].event,'tir');
tol(t1.events[0].inc,54);
tol(t1.events[0].out,54);
tol(t1.events[0].critical,Math.asin(1/t1.events[0].n1)/d);
assert(t1.events[0].critical<54);
assert.equal(t1.hits[0].id,3);
inside.objects[0].angle=38;
const t2=E.trace(inside);
assert.equal(t2.events[0].event,'refraction');
assert.equal(t2.hits[0].id,4);
tol(t2.events[0].n1*Math.sin(38*d),Math.sin(t2.events[0].out*d));
const critical=Math.asin(1/1.5)/d;
for(const [delta,event] of [[-.001,'refraction'],[.001,'tir']]) {
  const result=E.trace(raw(source({x:0,y:0,angle:critical+delta}),glass));
  assert.equal(result.events[0].event,event);
}

// Explicit degeneracies: double bodies, coincident elements, corners, impossible source.
const same=E.trace(raw(source(),glass,{...glass,id:3}));
assert.equal(same.rays.length,0);
assert.equal(same.issues[0].code,'overlapping-media');
const touching=E.trace(raw(source(),glass,{...glass,id:3,x:4}));
assert.equal(touching.rays.length,0);
assert.equal(touching.issues[0].code,'overlapping-media');
const separate=E.trace(raw(source(),glass,{...glass,id:3,x:4.1},obj('screen',4,{x:13})));
assert.equal(separate.hits.length,1);
assert.equal(separate.events.filter(e=>e.event==='refraction').length,4);
const coincident=E.trace(raw(source(),obj('mirror',2,{x:2}),obj('screen',3,{x:2})));
assert.equal(coincident.rays[0].status,'coincident');assert.deepEqual(coincident.issues[0].ids,[2,3]);
const apex=E.trace(raw(source({y:Math.sqrt(3)*3*2/3}),obj('prism',2,{size:6})));
assert.equal(apex.rays[0].status,'corner');assert.equal(apex.hits.length,0);
const boundary=E.trace(raw(source({x:-2}),glass));
assert.equal(boundary.rays[0].status,'boundary-source');assert.equal(boundary.issues[0].code,'boundary-source');
const immersed=E.trace(raw(source({x:0}),{...glass,thickness:8},obj('lens',3,{x:1})));
assert.equal(immersed.rays[0].status,'immersed-lens');
const trapped=E.trace(raw(source({x:0,y:1,angle:45}),obj('glass',2,{size:8,thickness:8,index:1.5,dispersion:0})));
assert.equal(trapped.rays[0].status,'limit');assert.equal(trapped.rays[0].segments.length,E.limits.events);
assert(trapped.events.every(e=>e.event==='tir'));
ordered(trapped);

// Sample 3 axes × 181 source orientations × three wavelength settings.
// Independently check conservation of the tangential wave vector, reflection angle,
// screen coordinates, geometric continuity and finite compute.
let scenarios=0,invariants=0;
for(const a of [-38,0,71]){
  for(let theta=-180;theta<=180;theta+=2){
    for(const m of ['white','red','violet']){
      const test=E.trace(raw(source({x:0,y:2,angle:theta,mode:m}),obj('glass',2,{x:0,y:0,size:9,index:1.54,dispersion:.009,angle:a,thickness:7})));
      ordered(test);
      for(const o of test.events){
        if(o.event==='refraction')tol(o.n1*Math.sin(o.inc*d),o.n2*Math.sin(o.out*d),2e-7);
        else if(o.event==='tir'){
          assert(o.n1>o.n2);
          assert(o.inc>=o.critical-1e-7);
          tol(o.inc,o.out,2e-7);
        }else continue;
        invariants++;
      }
      scenarios++;
    }
  }
}
console.log('PASS: 4 presets + moved-component numeric regressions, signed lens, two-faced Snell, TIR boundaries, slit, invalid geometry, finite loops.');
console.log(`PASS: ${scenarios} sweep scenarios; ${invariants} optical invariants checked.`);
