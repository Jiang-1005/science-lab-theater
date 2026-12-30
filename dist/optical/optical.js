/* Renderer-independent native optical workbench model.
 * Original geometry and beam construction moved here, not duplicated.
 * A host supplies THREE, pure optics core, texture-canvas factory and a
 * real parent. There is no renderer, camera, DOM control or animation loop.
 */
(function(root){
'use strict';
function create({T,E,sourceAssembly,observation,makeCanvas}={}){
 if(!E?.bounds||typeof makeCanvas!=='function')throw new TypeError('Optical model needs the original core and a texture canvas factory.');
 const B=E.bounds||{minX:-24,maxX:24,minY:-16,maxY:16},rad=Math.PI/180,deg=1/rad,
   clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),
   rayY=1.32,tableDeck={thickness:.12,center:.015,overhang:.18,sheetY:.084};
 let scene=E.normalize(E.presets.dispersion()),preset='dispersion',selected=null;
 const opticsRef=()=>scene.objects.find(o=>o.id===selected),rigHeight=()=>preset==='focus'?4.4:1,beamHeight=()=>rayY*rigHeight();
 let glScene=null,board,rayLayer,flareLayer,edgeSeatGroup,edgeSeatBox,edgeSeatAlloy,edgeSeatRib,stockSeatGroup,stockSeatKey='';
 const shapes=new Map(),textures=[];
 let parent=null,isDirect=false,anisotropy=1,visible=true,working=false,retired=false,revision=0;
 const slabGauge=d=>preset==='slab'&&observation?.parallelGlass(d,opticsRef());
function wcolor(nm){
 if(typeof E.color==='function'){
   const c=E.color(nm);
   if(typeof c==='string'&&(c[0]==='#'||c.startsWith('rgb')||c.startsWith('hsl')))return c;
   if(Number.isFinite(c))return '#'+(c&0xffffff).toString(16).padStart(6,'0');
   if(Array.isArray(c))return 'rgb('+c.slice(0,3).map(v=>Math.round(Math.min(255,v>1?v:v*255))).join(',')+')';
 }
 const colors=[[400,'#9b7cff'],[440,'#7c8cff'],[480,'#53bef9'],[520,'#66ecbc'],[560,'#e3ed72'],[600,'#ffb16b'],[650,'#fa6e5f'],[700,'#ff5252']];
 const n=clamp(+nm||550,400,700),i=colors.findIndex(c=>c[0]>=n);
 if(i<=0)return colors[0][1];
 const [l,a]=colors[i-1],[r,b]=colors[i],f=(n-l)/(r-l);
 const c=s=>s.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16));
 return 'rgb('+c(a).map((v,i)=>Math.round(v+(c(b)[i]-v)*f)).join(',')+')';
}
function directions(o){
 const a=(o.angle||0)*rad;
 return {u:[Math.cos(a),Math.sin(a)],v:[-Math.sin(a),Math.cos(a)]};
}
function receiverPaintSamples(result){
 const sources=new Map(scene.objects.filter(o=>o.type==='source'&&o.mode==='white').map(o=>[o.id,o])),
   screens=new Map(scene.objects.filter(o=>o.type==='screen').map(o=>[o.id,directions(o).u])), groups=new Map();
 for(const r of result.rays||[]){
   const h=r.segments.at(-1);if(h?.event!=='screen')continue;
   const u=screens.get(h.id);
   if(!u)continue;
   const approach=(h.a[0]-h.b[0])*u[0]+(h.a[1]-h.b[1])*u[1];
   if(!approach)continue;
   const facing=Math.sign(approach),
     key=[h.id,r.source,h.b[0],h.b[1],facing].join(':'),
     group=groups.get(key)??[];
   group.push({r,h,facing});groups.set(key,group);
 }
 const painted=[...groups.values()].flatMap(group=>{
   const source=sources.get(group[0].r.source);
   if(!source||group.length<2)return group;
   const full=E.sourceLaunches(source).map(v=>v.nm),waves=new Set(group.map(v=>v.r.nm));
   return group.length===full.length&&waves.size===full.length&&full.every(w=>waves.has(w))
     ?[{...group[0],white:true,waves:full}]:group;
 });
 // An exactly recombined white spectrum can differ by a few ulps after
 // successive refracting faces (e.g. two opposed, identical plates). Keep
 // the existing exact grouping/order and apply the same centimetre-scale
 // roundoff criterion used by the separate multi-lamp swatches, only to
 // a complete remaining spectrum on one physical incident screen face.
 const tol=receiverCoincidenceTolerance,byFace=new Map(),replacement=new Map(),
   order=new Map(painted.map((m,i)=>[m,i]));
 for(const m of painted){
   if(m.white||!sources.has(m.r.source))continue;
   const k=[m.h.id,m.r.source,m.facing].join(':');
   if(!byFace.has(k))byFace.set(k,[]);
   byFace.get(k).push(m);
 }
 for(const group of byFace.values()){
   group.sort((a,b)=>a.h.offset-b.h.offset||order.get(a)-order.get(b));
   for(let i=0;i<group.length;){
     let j=i+1;while(j<group.length&&group[j].h.offset-group[i].h.offset<=tol)j++;
     const same=group.slice(i,j);i=j;
     if(same.length<2)continue;
     const full=E.sourceLaunches(sources.get(same[0].r.source)).map(v=>v.nm),
       waves=new Set(same.map(v=>v.r.nm));
     if(same.length!==full.length||waves.size!==full.length||!full.every(w=>waves.has(w)))continue;
     // Retain the original solver sample and its physical mark anchor.
     const first=same.reduce((a,b)=>order.get(a)<order.get(b)?a:b);
     for(const m of same)replacement.set(m,null);
     replacement.set(first,{...first,white:true,waves:full});
   }
 }
 return painted.flatMap(m=>replacement.has(m)?replacement.get(m)||[]:[m]);
}
const receiverCoincidenceTolerance=32*Number.EPSILON*Math.max(1,...Object.values(B).map(Math.abs));
const whiteSpot='#faf7e8',whiteEdge='#6e807d';
// Keep the optical trace and each measured row. Combine only the *paint* when
// different lamps actually hit the same physical face at the same coordinate.
// The tolerance is floating-point roundoff on this centimetre-scale bench,
// never a pixel, a beam footprint or a display-rounding threshold.
function oneMarkForCoincidentFan(marks){
 // The same lamp's five monochrome bundle samples are not five lamps.
 // Coincident samples at a model focus retain their five measured rays
 // and readings, but paint a single point/halo on their actual face.
 // Never merge genuinely distinct nearby points by pixel or display size.
 const fans=new Set(scene.objects.filter(o=>o.type==='source'&&o.mode==='fan').map(o=>o.id));
 if(fans.size){
  const groups=new Map(),order=new Map(marks.map((m,i)=>[m,i])),omit=new Set();
  for(const m of marks){
   if(m.white||m.mixed||!fans.has(m.r.source))continue;
   const key=[m.h.id,m.r.source,m.r.nm,m.facing].join(':');
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  }
  for(const group of groups.values()){
   group.sort((a,b)=>a.h.offset-b.h.offset||order.get(a)-order.get(b));
   for(let i=0;i<group.length;){
    const first=group[i];let j=i+1;
    while(j<group.length&&group[j].h.offset-first.h.offset<=receiverCoincidenceTolerance&&
      Math.hypot(group[j].h.b[0]-first.h.b[0],group[j].h.b[1]-first.h.b[1])<=receiverCoincidenceTolerance)j++;
    const same=group.slice(i,j),keep=same.reduce((a,b)=>order.get(a)<order.get(b)?a:b);
    for(const m of same)if(m!==keep)omit.add(m);
    i=j;
   }
  }
  if(omit.size)marks=marks.filter(m=>!omit.has(m));
 }
 return marks;
}
function receiverSurfaceMarks(result){
 const marks=receiverPaintSamples(result);
 if(new Set(marks.map(m=>m.r.source)).size<2)return oneMarkForCoincidentFan(marks);
 const tol=receiverCoincidenceTolerance,byFace=new Map(),replacement=new Map();
 for(const m of marks){
  const k=m.h.id+':'+m.facing;
  if(!byFace.has(k))byFace.set(k,[]);byFace.get(k).push(m);
 }
 for(const face of byFace.values()){
  face.sort((a,b)=>a.h.offset-b.h.offset||a.r.source-b.r.source||a.r.nm-b.r.nm);
  for(let i=0;i<face.length;){
   let j=i+1;while(j<face.length&&face[j].h.offset-face[i].h.offset<=tol)j++;
   const group=face.slice(i,j);i=j;
   const lamps=new Map();
   for(const m of group){
    const id=m.r.source,lamp=lamps.get(id)||{id,white:false,waves:new Set()};
    lamp.white||=!!m.white;
    for(const wave of m.waves||[m.r.nm])lamp.waves.add(wave);
    lamps.set(id,lamp);
   }
   if(lamps.size<2)continue;
   const sources=[...lamps.values()].map(lamp=>({...lamp,waves:[...lamp.waves].sort((a,b)=>a-b)})).sort((a,b)=>a.id-b.id);
   // The solver models neither radiant flux nor a detector/observer response.
   // A classroom swatch therefore weights distinct lamps equally in linear
   // display RGB. Five sampled rays from one lamp are not five brighter lamps.
   const linear=s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4,encoded=l=>l<=.0031308?12.92*l:1.055*l**(1/2.4)-.055;
   const spectra=sources.map(lamp=>lamp.white?[whiteSpot]:lamp.waves.map(wcolor));
   const swatch=onBench=>'#'+[1,3,5].map(k=>{
    const under=linear(parseInt('#134f5d'.slice(k,k+2),16)/255);
    const avg=spectra.map((colors,i)=>colors.reduce((total,col)=>{
     const light=linear(parseInt(col.slice(k,k+2),16)/255);
     return total+(onBench&&!sources[i].white?light*.63+under*.37:light);
    },0)/colors.length).sort((a,b)=>a-b);
    return Math.round(255*encoded(avg.reduce((total,x)=>total+x,0)/avg.length)).toString(16).padStart(2,'0');
   }).join('');
   // Bench ink already softens each single-wavelength ray into the same
   // print colour. Two equal colours must not brighten by adding a second ID.
   const m=group[0],mixed={color:swatch(false),stageColor:swatch(true),sources};
   for(const item of group)replacement.set(item,null);
   replacement.set(m,{...m,white:false,waves:undefined,mixed});
  }
 }
 return oneMarkForCoincidentFan(marks.flatMap(m=>replacement.has(m)?replacement.get(m)||[]:[m]));
}
function gridTexture(){
 const c=makeCanvas();c.width=1440;c.height=960;
 const g=c.getContext('2d'),sx=c.width/(B.maxX-B.minX),sy=c.height/(B.maxY-B.minY);
 const base=g.createLinearGradient(0,0,c.width,c.height);
 base.addColorStop(0,'#d9e7ea');base.addColorStop(.48,'#c2dce0');base.addColorStop(1,'#b2cdd4');g.fillStyle=base;g.fillRect(0,0,c.width,c.height);
 let z=137;
 for(let i=0;i<15500;i++){
  z=(z*16807)%2147483647;const x=z%1440;z=(z*16807)%2147483647;const y=z%960;
  g.fillStyle=i%2?'#ffffff5b':'#2d657329';g.fillRect(x,y,1+(i%5)*.2,1);
 }
 g.font='500 11px monospace';g.textAlign='center';g.textBaseline='middle';
 for(let x=B.minX;x<=B.maxX;x+=2){const X=(x-B.minX)*sx;
  g.strokeStyle=x%4===0?'#3d7d865e':'#779da14c';g.beginPath();g.moveTo(X,0);g.lineTo(X,c.height);g.stroke();
  if(x%4===0&&x>B.minX&&x<B.maxX){g.fillStyle='#335964db';g.fillText(x,X,c.height-12)}
 }
 for(let y=B.minY;y<=B.maxY;y+=2){const Y=(B.maxY-y)*sy;
  g.strokeStyle=y%4===0?'#3d7d8669':'#7b9caa60';g.beginPath();g.moveTo(0,Y);g.lineTo(c.width,Y);g.stroke();
  if(y%4===0&&y>B.minY&&y<B.maxY){g.fillStyle='#355f62dc';g.fillText(y,c.width-14,Y);}
 }
 for(let x=B.minX+1;x<B.maxX;x+=2)for(let y=B.minY+1;y<B.maxY;y+=2){
  const xx=(x-B.minX)*sx,yy=(B.maxY-y)*sy;
  g.beginPath();g.fillStyle='#d6e8eeaf';g.arc(xx,yy,2.0,0,Math.PI*2);g.fill();g.beginPath();g.fillStyle='#5b859ea0';g.arc(xx-.6,yy-.6,1.42,0,Math.PI*2);g.fill();
 }
 g.strokeStyle='#487584a0';g.lineWidth=1.8;g.strokeRect(6,6,c.width-12,c.height-12);
 g.fillStyle='#315d62e5';g.textAlign='left';g.font='650 12px monospace';g.fillText('OPTICS GRID / cm',14,15);
 return c;
}
function material(c,rough=.52,metal=.22){
 return new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
}
function labelTexture(top,bottom){
 const c=makeCanvas();c.width=476;c.height=50;const g=c.getContext('2d');
 g.fillStyle='#34616e';g.fillRect(0,0,476,50);
 g.strokeStyle='#d5c6a4';g.lineWidth=2;g.strokeRect(4,2,468,46);
 g.fillStyle='#ffe5a5';g.font='600 21px monospace';g.fillText(top,15,31);
 g.fillStyle='#d0eced';g.font='500 15px monospace';g.fillText(bottom,194,31);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);return tex;
}
function box(g,w,h,d,m,x=0,y=0,z=0,shadow=false){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);g.add(o);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=shadow;return o;
}
function cylinder(g,r1,r2,l,m,x=0,y=0,z=0,spin=0){
 const o=new T.Mesh(new T.CylinderGeometry(r1,r2,l,22,1),m);g.add(o);o.position.set(x,y,z);o.rotation.z=spin;o.castShadow=true;return o;
}
function slab(g,xy,h,y,m,bevel=.09,bevelY=bevel){
 const s=new T.Shape();s.moveTo(...xy[0]);for(const p of xy.slice(1))s.lineTo(...p);s.closePath();
 const geom=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:bevel>0,bevelThickness:bevelY,bevelSize:bevel,bevelSegments:2,steps:1,curveSegments:9});
 geom.rotateX(-Math.PI/2);
 const o=new T.Mesh(geom,m);g.add(o);o.position.y=y;return o;
}
function tableFoot(g,pts,h,y,m,bevel){
 // Preset magnification affects the instrument, not the metal tabletop.
 // Seat the bevel in the actual deck while keeping the foot's upper joint
 // and all beam-height parts at precisely their existing height.
 const deckTop=tableDeck.center+tableDeck.thickness*.5;
 const bottom=(deckTop-.001)/rigHeight(),start=bottom+bevel;
 if(h+y>=start)return slab(g,pts,h+y-start,start,m,bevel);
 // A shallow mounting foot has less height than two stock bevels. A
 // negative extrusion folds its chamfer faces back across one another.
 // Retain the actual deck contact, upper shoulder and plan outline;
 // reduce only the vertical roundover to fit a positive solid web.
 const top=h+y+bevel,vertical=Math.min(bevel,(top-bottom)*.30),
   lower=bottom+vertical;
 return slab(g,pts,top-vertical-lower,lower,m,bevel,vertical);
}
function capsule(g,w,d,h,y,m){
 const r=Math.min(.48,w*.19,d*.19),x=w/2,z=d/2;
 return tableFoot(g,[[-x+r,-z],[x-r,-z],[x,-z+r],[x,z-r],[x-r,z],[-x+r,z],[-x,z-r],[-x,-z+r]],h,y,m,.08);
}
function dispose(g){
 const geoms=new Set(),mats=new Set(),ownedPrints=new Set();
 g.traverse(n=>{if(n.geometry)geoms.add(n.geometry);if(n.material)(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>mats.add(m));
   if(n.receiverRulerTexture)ownedPrints.add(n.receiverRulerTexture);});
 geoms.forEach(q=>q.dispose());mats.forEach(q=>q.dispose());ownedPrints.forEach(q=>q.dispose());
}
function clear(layer){
 if(!layer)return; for(const c of [...layer.children]){layer.remove(c);dispose(c)}
}
function isGlass(o){return o.type==='prism'||o.type==='glass'}
function localOutline(o){return E.outline({...o,x:0,y:0,angle:0})}
function lensMesh(g,o){
 const h=E.lensHousing(o),r=h.radius,zoomY=rigHeight(),visibleRadius=Math.min(r/zoomY,rayY-.28);
 const flatten=visibleRadius/r,half=h.half,profile=[],radii=Array.from({length:21},(_,i)=>i/20);
 // Retain the original ±6 cm specimens and their mechanically seated outer
 // annulus. At fixed aperture and material, thin-lens power is proportional
 // to vertex curvature: the two signs are normalized to their own reference
 // surfaces, not presented as dimensional optical prescriptions.
 const negative=o.f<0,sign=negative?-1:1,centre=negative?Math.min(.105,half*.62):half,
   sag=negative?half-centre:.79*half,stock=t=>negative?centre+sag*t*t:half*(1-.79*t*t),
   power=6/Math.abs(o.f);
 let depth=stock;
 if(power!==1){
   // A monotone slope g(u)=p*u/(1+(p-1)*u) has g(0)=0, g'(0)=p
   // and g(1)=1: the ground face is C1 with the untouched retaining land.
   const k=power-1,integral=u=>{
     const z=k*u;
     if(Math.abs(z)<.01)return power*u*u*(.5-z*(1/3-z*(.25-z*(.2-z*(1/6-z/7)))));
     return power*(z-Math.log1p(z))/(k*k);
   };
   const I=integral(1),land=Math.min(.95,Math.floor(20*((h.shoulder-h.wall)*Math.cos(Math.PI/h.aroundSegments)/r-.012))/20),
     candidate=sag*land*land*(2*I-1),room=negative?.65*centre:Math.min(.55*sag,.22*r),
     inner=land/Math.sqrt(1+Math.max(0,candidate)/room),edge=stock(inner);
   depth=t=>t>=inner?stock(t):edge+sign*2*sag*inner*inner*(I-integral(t/inner));
   // Sample the physical curvature at the optical axis as well as the join;
   // the ordinary 0.05-r increments alone undersample the strongest lenses.
   for(const u of [.003,.008,.018,.035,.065,.115,.175,.25,.36,.48,.67,.84,1]){
     const t=inner*u;if(radii.every(p=>Math.abs(p-t)>1e-8))radii.push(t);
   }
   radii.sort((a,b)=>a-b);
 }
 for(const t of radii)profile.push(new T.Vector2(r*t,-depth(t)));
 for(let j=radii.length-1;j>=0;j--){const t=radii[j];profile.push(new T.Vector2(r*t,depth(t)));}
 const optic=new T.LatheGeometry(profile,72);optic.rotateZ(-Math.PI/2);
 const mat=new T.MeshPhysicalMaterial({color:'#bdeee9',roughness:.12,metalness:0,transmission:.57,opacity:.91,transparent:true,ior:1.46,thickness:.53,envMapIntensity:1.75,clearcoat:.85,clearcoatRoughness:.13});
 const body=new T.Mesh(optic,mat);
 body.position.y=rayY;body.scale.y=flatten;body.renderOrder=2;g.add(body);
 const caseMetal=material('#474d47',.40,.67), bezel=material('#9d8053',.40,.62), matte=material('#1e3035',.53,.34);
 for(const dir of [-1,1]){
   const geo=new T.TorusGeometry(h.shoulder,h.wall,h.tubeSegments,h.aroundSegments);geo.rotateY(Math.PI/2);
   const rim=new T.Mesh(geo,dir===-1?bezel:caseMetal);
   rim.position.set(dir*h.axial,rayY,0);rim.scale.y=flatten;rim.castShadow=true;g.add(rim);
   const ring=new T.Mesh(new T.RingGeometry(h.inner,h.outer,h.aroundSegments),new T.MeshStandardMaterial({color:dir===-1?'#ad8e57':'#555c52',roughness:.48,metalness:.64,side:T.DoubleSide}));
   ring.geometry.rotateY(Math.PI/2);ring.position.copy(rim.position);ring.scale.y=flatten;g.add(ring);
 }
 // Carry both rims, not the glass. The seat follows the real vertical
 // rim ellipse, including the flattened focus-preset view at small diameters.
 const seatTop=rayY-visibleRadius-.12*h.wall*flatten,seatDepth=.09,
   footJoint=.15,postTop=seatTop-seatDepth+.025,lift=postTop-footJoint;
 const foot=capsule(g,1.63,Math.min(3.9,1.45+r*.48),.08,.01,matte);foot.castShadow=true;
 cylinder(g,.22,.34,lift,caseMetal,0,(footJoint+postTop)/2,0);
 cylinder(g,.30,.28,Math.min(.09,lift),bezel,0,footJoint+lift*.42,0);
 box(g,2*(h.axial+.46*h.wall),seatDepth,Math.min(1.18,.22+r*.21),caseMetal,
   0,seatTop-seatDepth/2,0,true).name='optical-lens-lower-cradle';
 return foot;
}
// Engraving on the receiving-panel stock itself. Local +z is the
// negative of the physical tangent coordinate used by trace(). On opposing
// faces the texture U runs in opposite directions, but the same signed
// number always belongs to the same physical line through the screen.
function scaleHeight(){return 1.040/rigHeight();}
function rearScaleBottom(screenHeight){return screenHeight*.62+.046;}
function receiverRuler(g,o,side,hi,screenHeight){
 // The focus preset magnifies the entire device vertically. Keep physical
 // glyph proportions independent of that illustrative device scale.
 const size=o.size,width=size,height=scaleHeight(),W=Math.max(128,Math.min(4096,Math.ceil(size*175))),H=188,
   c=makeCanvas();c.width=W;c.height=H;
 const ctx=c.getContext('2d');if(!ctx)return;
 const px=W/size,centre=W/2,half=size/2,
   pitch=size<=1?.25:size<=2?(side>0?.25:.5):size<=8?1:size<=14?2:5,
   minor=pitch>=5?1:pitch>=1?.5:pitch/2,
   ink=side<0?'#254d48':'#f2f0d6',zero=side<0?'#9f4526':'#ffd18d';
 // The pre-existing frame occupies the last .225 cm on both ends.
 // The relieved back ribs now pass under the same continuous scale.
 const edge=Math.max(0,half-.230),safe=v=>edge-Math.abs(v);
 const xpos=v=>centre+side*v*px,ticks=[];
 function drawBase(a,b){
   if(b<=a)return;ctx.beginPath();ctx.moveTo(xpos(a),H-7);ctx.lineTo(xpos(b),H-7);ctx.stroke();
 }
 ctx.strokeStyle=ink;ctx.lineWidth=5.4;
 drawBase(-edge,edge);
 const each=Math.floor((edge+1e-10)/minor);
 for(let j=-each;j<=each;j++){
   const v=Number((j*minor).toFixed(6)),major=Math.abs(v/pitch-Math.round(v/pitch))<1e-9,
     clear=safe(v),x=xpos(v);
   if(clear<=.001&&v!==0)continue;
   if(clear<=0)continue;
   const line=v===0?zero:ink;
   // A fine stroke on the dark back can fall between pixel columns
   // in the oblique reading pose. Widen the centimetre graduations
   // symmetrically, retaining the amber zero and the original pitch.
   const broad=side>0&&major&&pitch>=1;
   ctx.strokeStyle=line;ctx.lineWidth=broad?8.4:v===0?7.2:major?5:4.2;
   ctx.beginPath();ctx.moveTo(x,H-7);ctx.lineTo(x,H-(major?55:32));ctx.stroke();
   let label=null,fs=0;
   if(major){
     const magnitude=String(Math.abs(v)),shown=side>0&&size<=2?magnitude.replace(/^0\./,'.'):magnitude;
     const number=v===0?'0 cm':(v>0?'+':'−')+shown;
     const usable=Math.min(clear*2*px*.90,pitch*px*.84);
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=line;
     for(let chosen=85;chosen>=16;chosen-=2){
       ctx.font='700 '+chosen+'px Arial,"Noto Sans CJK SC",sans-serif';
       if(ctx.measureText(number).width<=usable){fs=chosen;label=number;break;}
     }
     // A near-zero-width screen still has a centred datum. The original
     // signed numerical chart supplies any precision that cannot fit here.
     if(v===0&&!label&&clear>.001){
       for(let chosen=30;chosen>=8;chosen--){
         ctx.font='700 '+chosen+'px Arial,sans-serif';
         if(ctx.measureText('0').width<=usable){fs=chosen;label='0';break;}
       }
     }
     if(label){ctx.fillText(label,x,62);if(v===0&&label==='0'){
       const unitFont=Math.max(6,Math.round(fs*.67));ctx.font='700 '+unitFont+'px Arial,sans-serif';
       if(ctx.measureText('cm').width<=usable)ctx.fillText('cm',x,99);
     }}
   }
   ticks.push({offsetCm:v,pixelX:x,major,label,fontPixels:fs});
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 tex.anisotropy=anisotropy;
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.03,depthWrite:false,toneMapped:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const print=new T.Mesh(new T.PlaneGeometry(width,height),mat);
 print.name=side<0?'optical-signed-ruler-front':'optical-signed-ruler-rear';
 // The forward plane is printed on the white upper slab, the rear plane on
 // the actual inset ABOVE its horizontal reinforcement. They are markings,
 // not added opaque rulers; no new light stop, no new picking surface.
 const y=side<0?hi+.012+height/2:rearScaleBottom(screenHeight)+height/2;
 print.position.set(side<0?-.0665:.124,y,0);print.rotation.y=side*Math.PI/2;
 print.raycast=()=>{};print.receiverRulerTexture=tex;print.userData={screen:o.id,side,unit:'cm',
   majorStepCm:pitch,minorStepCm:minor,screenSizeCm:size,ticks};g.add(print);
}
// Grind only the unused upper end of the triangular blank. The two bevel
// facets are real faces of the glass, not a second shell around its sides.
// Keep the polished optical section, bottom seat and overall height intact.
function finishPrism(geometry,size,depth,bevel){
 const radius=size*Math.sqrt(3)/6,cut=Math.min(.155,.39*radius),
   shoulder=depth+bevel-cut,stock=bevel*Math.SQRT1_2,
   pos=geometry.getAttribute('position'),colors=new Float32Array(pos.count*3).fill(1);
 // Three's unindexed extrusion gives each triangle its own colour corners.
 // Only the ground shoulder gets an edge tint. Keep the top window clear.
 for(let i=0;i<pos.count;i+=3){
   const ys=[pos.getY(i),pos.getY(i+1),pos.getY(i+2)],
     ground=Math.min(...ys)>depth-1e-6&&Math.max(...ys)-Math.min(...ys)>1e-6;
   for(let j=i;j<i+3;j++){
     const y=pos.getY(j);if(y<depth-1e-6)continue;
     const t=clamp((y-depth)/bevel,0,1),f=1-Math.sqrt(Math.max(0,1-t*t)),
       k=(radius-cut*f)/(radius-stock*f);
     pos.setXYZ(j,pos.getX(j)*k,shoulder+cut*t,pos.getZ(j)*k);
     if(ground)colors.set([.038,.145,.17],3*j);
   }
 }
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));
 geometry.computeVertexNormals();
}
function mount(o){
 const g=new T.Group(), turnTargets=[], det=o.type==='screen', thick=Math.max(.5,Math.min(3.65,o.size*.28));
 let slabMaterial=null,fitSlit=null,supportFoot=null;const slitGrips=new Map(),supportFeet=[];
 const dark=material('#1b3138',.51,.58),side=material('#687377',.30,.73),rimMat=material('#9d7f53',.40,.56);
 if(isGlass(o)){
   const pts=localOutline(o),rect=o.type==='glass',bevel=.075,origin=.36;
   const metal=new T.MeshStandardMaterial({color:'#29383b',roughness:.32,metalness:.45});
   if(rect){
     // Support the actual bottom face, not the start of the extrusion.
     // Keep the outer envelope of the old 0.14 cm corner posts.
     const seat=origin-bevel,lip=.025,reach=.14-lip;
     const plate=pts.map(([x,y])=>[x+Math.sign(x)*reach,y+Math.sign(y)*reach]);
     const base=tableFoot(g,plate,seat-lip,0,metal,lip);
     base.name='optical-glass-seat';base.castShadow=true;supportFoot=base;
     // Four small L-shaped stops surround the block instead of cylindrical
     // pins buried inside it. Leave 0.004 cm play after the rounded edges.
     const brass=material('#aba181',.37,.48),r=.01,arm=Math.min(.52,.36*Math.min(o.size,o.thickness));
     const shoe=[[-arm,.014],[-arm,.1],[.1,.1],[.1,-arm],[.014,-arm],[.014,.014]];
     for(const [x,y] of pts){
       const corner=shoe.map(([u,v])=>[x+Math.sign(x)*u,y+Math.sign(y)*v]);
       const stop=slab(g,corner,.16-2*r,seat+r,brass,r);
       stop.name='optical-glass-stop';stop.castShadow=true;
     }
   }else{
     const seat=origin-bevel,lip=.07,studTop=seat-.04;
     const base=tableFoot(g,pts,seat-lip,0,metal,lip);
     base.name='optical-prism-seat';base.castShadow=true;supportFoot=base;
     // The triangular prism sits on its actual beveled bottom, not inside
     // the plate or the brass posts. Feet start on the real workbench even
     // when the existing focus preset magnifies the instruments vertically.
     const deck=(tableDeck.center+tableDeck.thickness*.5)/rigHeight(),
       brass=material('#aba181',.37,.48);
     for(const [x,y] of pts){
       // Recess the locating studs below the bearing face. Their end
       // caps previously shared its plane and flashed through the glass.
       const stud=cylinder(g,.115,.14,studTop-deck,brass,x,(studTop+deck)*.5,-y);
       stud.name='optical-prism-seat-stud';
     }
   }
   // Uncoated dielectrics use the classroom index at 589 nm for the
   // RGB environment. The solver still disperses each wavelength separately.
   const depth=2.26,glassMat=new T.MeshPhysicalMaterial({
     color:rect?'#88c9c9':'#85ccce',roughness:.115,metalness:0,transmission:.72,
     transparent:true,opacity:rect?.74:.63,ior:o.index,thickness:.75,
     envMapIntensity:2.15,vertexColors:!rect});
   slabMaterial=glassMat;
   // ExtrudeGeometry expands the vertical wall as well as rounding its top.
   // Inset both blanks so the beam-height faces match E.outline. Three
   // limits the 60° miter to √2, so the prism face grows by bevel/√2.
   const prismInset=1-bevel*Math.SQRT1_2/(o.size*Math.sqrt(3)/6),
     blank=rect
       ?pts.map(([x,y])=>[x-Math.sign(x)*bevel,y-Math.sign(y)*bevel])
       :pts.map(([x,y])=>[x*prismInset,y*prismInset]);
   const body=slab(g,blank,depth,origin,glassMat,bevel);body.renderOrder=2;
   if(rect)body.name='optical-parallel-glass-body';
   else finishPrism(body.geometry,o.size,depth,bevel);
   const edge=new T.LineSegments(new T.EdgesGeometry(body.geometry,22),new T.LineBasicMaterial({color:rect?'#d4fdf1':'#396f78',transparent:true,opacity:rect?.56:.26}));
   // Keep the edge visible; only the solid glass picks. A line hit radius
   // would steal clicks on the screen visible above this mount.
   edge.raycast=()=>{};
   edge.position.copy(body.position);edge.renderOrder=4;g.add(edge);
 }else if(o.type==='source'){
   sourceAssembly.build(T,g,o,{beamY:rayY,baseY:tableDeck.sheetY/rigHeight(),launches:E.sourceLaunches(o),color:wcolor});
 }else{
   const height=det?3.16:2.29,splitScreen=det&&o.size>=6,
     platen=o.type==='lens'||splitScreen?null:capsule(g,thick+.46,o.size+.65,.20,.17,dark);
   if(platen)platen.castShadow=true;
   if(platen)supportFoot=platen;
   const ends=[-o.size/2+.14,o.size/2-.14];
   // The paired legs taper to at most .192 radius above the .45-high
   // platen. A very narrow detector would visibly fuse the exposed pair.
   // Seat one real column there, keeping the existing plate and scale.
   const narrowScreen=det&&o.size-.28<.384;
   // A narrow slit keeps two supports under its sides, not the
   // screen's single column. Offset the pair inside the same platen.
   const narrowSlit=o.type==='slit'&&o.size-.28<.384;
   const supportEnds=narrowScreen?[0]:narrowSlit?[-.23,.23]:ends;
   // Keep both clip centres, continuity at the real platen top, and
   // the original exposed stock profile from 0.70 cm upward.
   const postTop=.17,postBottom=.22,postHeight=.42,postY=.42,stockMirror=.70;
   let mirrorFootScale=1,mirrorRootSide=Infinity;
   if(o.type==='mirror'){
    platen.geometry.computeBoundingBox();
    const lap=(platen.position.y+platen.geometry.boundingBox.max.y-(postY-postHeight/2))/postHeight,
      radius=postBottom+(postTop-postBottom)*Math.max(0,Math.min(1,lap)),apart=ends[1]-ends[0],
      stockApart=stockMirror-.28,stockGap=stockApart-2*radius;
    if(o.size<stockMirror)mirrorFootScale=Math.min(1,(apart-stockGap)/(2*radius));
    mirrorRootSide=(apart-.006)/(2*mirrorFootScale);
   }
   if(o.type!=='lens')for (const z of supportEnds){
    // Two separate long-screen shoes retain the original axial width, height
    // and column seats, leaving the centre of the table free. No distance-dependent resizing.
    if(splitScreen){const shoe=capsule(g,thick+.46,.90,.20,.17,dark);shoe.position.z=z;shoe.castShadow=true;shoe.name='optical-receiver-column-shoe';supportFeet.push(shoe);}
    const post=cylinder(g,postTop,postBottom,postHeight,side,0,postY,z);
    // Receiver-only saddle sits on the .63 head of the original column.
    // The lower crossbar and screen stock seat above it rather than
    // occupying the post and its .45-high platen.
    const pad=box(g,.9,det ? .045 : .09,.30,rimMat,0,det ? .6525 : .35,z);
    if(det)pad.name='optical-receiver-frame-saddle';
    if(mirrorFootScale!==1){post.scale.z=mirrorFootScale;pad.scale.z=mirrorFootScale;}
    if(mirrorRootSide<postBottom-1e-9){
     // Machine just the inward face of the buried tenon. The middle
     // ring is below the platen, so the visible stock contour and
     // normal, both seats and every clip keep their original geometry.
     const pocketed=new T.CylinderGeometry(postTop,postBottom,postHeight,22,2),
       points=pocketed.attributes.position,sign=Math.sign(z);
     for(let i=0;i<points.count;i++)if(points.getY(i)<0&&sign*points.getZ(i)<-mirrorRootSide)
       points.setZ(i,-sign*mirrorRootSide);
     post.geometry.dispose();post.geometry=pocketed;
    }
   }
   if(o.type==='lens'){
      supportFoot=lensMesh(g,o);
   }else if(det){
      const white=material('#f3eedb',.70,.035),rear=material('#3b5353',.66,.36);
      // The ideal detector solves a finite plane at x=0 in this mount.
      // A thick backing across the beam channel made a glancing ray hit
      // the panel up to a centimetre away from its drawn spot and ruler.
      // Seat a bilateral thin receiving film on that same plane, and keep
      // the real display body and frame above and below the measuring band.
      const band=.23,lo=rayY-band,hi=rayY+band,ceiling=height+.38,
        seatBase=.675,lowerCrossbar=.09,lowerPanel=seatBase+lowerCrossbar;
      function offBeam(depth,lower,upper,span,paint,x,z){
        for(const [bottom,top] of [[lower,Math.min(lo,upper)],[Math.max(hi,lower),upper]])
          if(top>bottom)box(g,depth,top-bottom,span,paint,x,(bottom+top)*.5,z,true);
      }
      offBeam(.13,lowerPanel,ceiling,o.size,white,0,0);
      offBeam(.065,lowerPanel,ceiling-.10,Math.max(.04,o.size-.24),rear,.090,0);
      const film=new T.PlaneGeometry(o.size,2*band);
      for(const [dir,paint] of [[-1,white],[1,rear]]){
        const face=new T.Mesh(film,paint);
        face.name=dir<0?'optical-receiving-film-front':'optical-receiving-film-back';
        face.position.y=rayY;face.rotation.y=dir*Math.PI/2;face.castShadow=true;g.add(face);
      }
      // Mill a continuous scale bed through the raised parts of both
      // back ribs. Keep the original .11 wide web embedded in the inset
      // (back face x=.1225) and the full-depth screw seats at either end.
      // Only the upper pieces change; the film channel remains empty.
      const railTop=height*.62+.085/2,reliefTop=rearScaleBottom(height)+scaleHeight()+.030,
        ribProfile=new T.Shape([[.037,hi],[.287,hi],[.287,railTop-.055],
          [.254,railTop],[.107,railTop],[.107,reliefTop],[.216,reliefTop],
          [.287,reliefTop+.06],[.287,ceiling-.23],[.037,ceiling-.23]]
          .map(([x,y])=>new T.Vector2(x,y))),
        ribStock=new T.ExtrudeGeometry(ribProfile,{depth:.11,bevelEnabled:false});
      ribStock.translate(0,0,-.055);
      for(const z of [-o.size*.28,o.size*.28]){
        offBeam(.25,lowerPanel,lo,.11,side,.162,z);
        const rib=new T.Mesh(ribStock,side);rib.name='optical-receiver-rib-recess';
        rib.position.z=z;rib.castShadow=rib.receiveShadow=true;g.add(rib);
        for(const y of [.88,height+.10])cylinder(g,.057,.057,.035,rimMat,.30,y,z,Math.PI/2);
      }
      box(g,.19,.085,o.size-.5,side,.17,height*.62,0,true);
      for(const z of ends)offBeam(.3,lowerPanel,ceiling+.095,.17,side,0,z);
      box(g,.27,.09,o.size+.14,side,0,height+.40,0,true);
      box(g,.25,lowerCrossbar,o.size+.14,side,0,seatBase+lowerCrossbar/2,0).name='optical-receiver-lower-crossbar';
      const ruled=new T.MeshBasicMaterial({color:'#7e8c78',transparent:true,opacity:.58});
      for(let i=Math.ceil(-o.size/2);i<=Math.floor(o.size/2);i++){
        const h=i%2===0?.205:.12;
        for(const face of [-.071,.071])box(g,.006,h,.025,ruled,face,lowerPanel+.015+h/2,i);
      }
      for(const face of [-.071,.071])box(g,.006,.015,o.size,ruled,face,rayY-.33,0);
      for(const side of [-1,1])receiverRuler(g,o,side,hi,height);
   }else if(o.type==='mirror'){
      // Both polished faces share the exact finite optical plane.
      const polish=new T.MeshPhysicalMaterial({color:'#b9d5dd',roughness:.11,metalness:.91,envMapIntensity:1.6,clearcoat:1,side:T.DoubleSide});
      const face=new T.Mesh(new T.PlaneGeometry(o.size,height),polish);
      face.name='ideal-mirror-surface';face.rotation.y=Math.PI/2;
      face.position.y=height/2+.41;face.castShadow=true;g.add(face);
      const top=height+.41;
      const upper=new T.BufferGeometry().setFromPoints([-o.size/2,o.size/2].map(z=>new T.Vector3(0,top,z)));
      const edge=new T.Line(upper,new T.LineBasicMaterial({color:'#687377',depthWrite:false}));
      // This top-view trace has no solid body. Three's default line hit
      // radius picked a full centimetre of air above it in side view.
      edge.raycast=()=>{};
      edge.name='mirror-upper-edge';g.add(edge);
      for(const z of ends)box(g,.29,.55,.11,side,0,.675,z);
      // Seat folded edge grips on the two clips. A full-width crown would
      // hide glancing rays in plan view. Taper both jaws into the sheet but
      // leave the optical section clear, including at grazing incidence.
      for(const [dir,seat] of [[-1,.95],[1,top]]){
        const shoulder=rayY+dir*.11,lip=rayY+dir*.012,bevel=seat-dir*.04;
        const profile=new T.Shape([[-.08,seat],[.08,seat],[.12,bevel],[.12,shoulder],
          [.02,lip],[-.02,lip],[-.12,shoulder],[-.12,bevel]].map(([x,y])=>new T.Vector2(x,y)));
        const geo=new T.ExtrudeGeometry(profile,{depth:.10,bevelEnabled:false});
        geo.translate(0,0,-.05);
        for(const z of ends){
          const jaw=new T.Mesh(geo,rimMat);jaw.name='mirror-edge-grip';
          jaw.position.z=z;jaw.castShadow=jaw.receiveShadow=true;g.add(jaw);
          if(dir===1&&z===ends[1])turnTargets.push(jaw);
        }
      }
      // A knurled brass thimble is screwed to one real upper edge clip.
      // Overhangs only above the sheet, nowhere near the beam-height section.
      // Small mirrors retain a usable turning arm without merging the two clips.
      const gripZ=Math.max(.99,ends[1]+.54),reach=gripZ-ends[1],shoulder=top+.045,
        arm=box(g,.125,.105,reach+.12,rimMat,0,shoulder,(ends[1]+gripZ)/2,true);
      arm.name='mirror-turn-arm';turnTargets.push(arm);
      const seated=cylinder(g,.145,.15,.175,side,0,top+.145,gripZ);
      seated.name='mirror-turn-spindle';turnTargets.push(seated);
      // Real flutes, not a decal or a floating hit region. Offset the cap
      // beyond the old clip so a hand can catch either the solid lip or top.
      const radius=.48, steps=48, rib=new T.CylinderGeometry(radius,radius,.18,steps,1);
      const pos=rib.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z);
        if(r<radius*.8)continue;
        const stripe=Math.round((Math.atan2(x,z)+2*Math.PI)*steps/(2*Math.PI))%2,
              factor=stripe?.90:1;
        pos.setXYZ(i,x*factor,pos.getY(i),z*factor);
      }
      rib.computeVertexNormals();const grip=new T.Mesh(rib,material('#b98a49',.39,.64));
      grip.name='mirror-turn-knurled-cap';grip.position.set(0,top+.312,gripZ);
      grip.castShadow=grip.receiveShadow=true;g.add(grip);turnTargets.push(grip);
      const head=cylinder(g,.26,.32,.055,material('#d1a865',.40,.56),0,top+.423,gripZ);
      head.name='mirror-turn-thumb-face';turnTargets.push(head);
   }else if(o.type==='slit'){
      // Opposed sliding jaws, with two staggered thumb carriages guided below
      // the working beam. The engine owns the exact brass and blade edges.
      const guide=new T.Group(),slides=new Map(),panels=new Map(),steel=material('#4a6264',.36,.68),
        copper=material('#bd8947',.37,.58),gripMetal=material('#97764b',.5,.64);
      guide.name='aperture-guided-carriages';g.add(guide);
      for(const sign of [-1,1]){
        const gx=sign*.31,rail=box(guide,.11,.20,o.size+.32,steel,gx,.545,0,true);
        rail.name='slit linear guide';
        const car=new T.Group();car.name=sign>0?'aperture carriage positive':'aperture carriage negative';guide.add(car);
        const plate=box(car,.29,.075,.30,side,gx,.680,0,true);plate.name='slit saddle shoe';
        for(const k of [-1,1])box(car,.065,.104,.26,side,gx+k*.089,.622,0,true).name='slit guide skirt';
        const link=box(car,.37,.062,.070,steel,sign*.159,.684,0,true);
        link.name='slit low jaw link';
        const arm=box(car,.43,.076,.16,copper,sign*.493,.715,0,true);
        arm.name='slit thumb lever';
        const cap=cylinder(car,.328,.35,.126,copper,sign*.68,.787,0);
        cap.name='slit aperture thumb';slitGrips.set(cap,sign);slitGrips.set(arm,sign);
        for(let k=-1;k<=1;k++){
          const rib=box(car,.34-.037*Math.abs(k),.019,.021,gripMetal,sign*.68,.853,.072*k);
          rib.name='slit thumb knurl';slitGrips.set(rib,sign);
        }
        slides.set(sign,{car,link});
      }
      let was=null;
      fitSlit=current=>{
        if(was===current.aperture)return;was=current.aperture;
        const used=new Set(),clear=current.aperture*.5,stop=current.size*.5;
        for(const part of E.slitPanels(current)){
          const rim=part.kind==='rim',sign=-Math.sign((part.lo+part.hi)*.5),
            key=part.kind+sign;let panel=panels.get(key);
          if(!panel){
            panel=box(g,1,1,1,rim?rimMat:dark,0,height/2+.40,0,true);
            panel.name=rim?'slit-brass-jamb':'slit-baffle-wall';panels.set(key,panel);
            if(rim)slitGrips.set(panel,sign);
          }
          panel.position.z=-(part.lo+part.hi)*.5;panel.scale.set(part.depth,height,part.hi-part.lo);used.add(key);
        }
        for(const [key,panel] of panels)if(!used.has(key)){
          // A fully withdrawn blade is outside the working cross-section;
          // do not leave a zero-width solid or stale pick target in the scene.
          slitGrips.delete(panel);g.remove(panel);panel.geometry.dispose();panels.delete(key);
        }
        for(const [sign,{car,link}] of slides){
          car.position.z=sign*clear;link.position.z=sign*Math.min(.035,(stop-clear)*.5);
        }
      };
      fitSlit(o);
   }
 }
 const circle=new T.Mesh(new T.RingGeometry(Math.min(2.4,Math.max(1.0,o.size*.22)),Math.min(2.4,Math.max(1.0,o.size*.22))+.061,62),new T.MeshBasicMaterial({color:'#ffcd70',side:T.DoubleSide,transparent:true,opacity:.96,depthWrite:false}));
 circle.rotation.x=-Math.PI/2;circle.position.y=.107;g.add(circle);
 return {g,ring:circle,slabMaterial,turnTargets,fitSlit,slitGrips,supportFoot,supportFeet};
}
function numerical(o){return [o.type,o.size,o.f,o.mode,o.nm,o.thickness,o.type==='slit'?'guided':o.aperture,o.spread].join(':')}
// Both views use actual opaque lamp surfaces. Cache geometry, never a hit.
const sourceModels=new Map();
function opaqueSourceContact(){
 const build=sourceAssembly?.build,
   mounted=T&&build?scene.objects.filter(o=>o.type==='source'):[],
   canReturn=o=>o.type==='mirror'||o.type==='lens'||isGlass(o),
   sources=mounted.length>1||scene.objects.some(canReturn)?mounted:[],
   ids=new Set(sources.map(o=>o.id));
 for(const [id,m] of sourceModels)if(!ids.has(id)){dispose(m.g);sourceModels.delete(id);}
 if(!sources.length)return undefined;
 const cast=new T.Raycaster(),y=beamHeight();let blockers;
 return (p,d,extent,skipId)=>{
   if(sources.length===1&&sources[0].id===skipId)return undefined;
   if(!blockers){
     blockers=[];
     for(const o of sources){
       const sig=numerical(o)+':'+rigHeight();let m=sourceModels.get(o.id);
       if(!m||m.sig!==sig){
         if(m)dispose(m.g);
         const g=new T.Group(),meshes=[];
         build(T,g,o,{beamY:rayY,baseY:tableDeck.sheetY/rigHeight(),launches:E.sourceLaunches(o),color:wcolor});
         g.traverse(n=>{if(n.isMesh&&!n.material.transparent)meshes.push(n);});
         m={g,meshes,sig,box:new T.Box3()};sourceModels.set(o.id,m);
       }
       m.g.position.set(o.x,0,-o.y);m.g.rotation.y=o.angle*rad;m.g.scale.y=rigHeight();
       m.g.updateMatrixWorld(true);m.box.setFromObject(m.g);blockers.push({id:o.id,...m});
     }
   }
   cast.ray.origin.set(p[0],y,-p[1]);cast.ray.direction.set(d[0],0,-d[1]);cast.near=1e-7;cast.far=extent;
   let nearest;
   for(const {id,meshes,box} of blockers){
     if(id===skipId)continue;
     if(!cast.ray.intersectsBox(box))continue;
     const hit=cast.intersectObjects(meshes,false)[0];
     if(hit&&(!nearest||hit.distance<nearest.t)){nearest={id,t:hit.distance};cast.far=hit.distance;}
   }
   return nearest;
 };
}
// A lamp's X/Y control names its emitting face, not its centre of mass.
// At the perimeter its real rear feet can be completely outside the deck.
// Fit flush pull-out seats only where the *actual* lamp soles overhang;
// the marked measurement grid and every legal optical origin stay put.
function seatOutboardLamps(roots){
 if(!edgeSeatGroup)return;
 const lip=tableDeck.overhang, x0=B.minX-lip,x1=B.maxX+lip,z0=-B.maxY-lip,z1=-B.minY+lip,
   pad=.09,anchor=.24,eps=1e-8,height=tableDeck.sheetY,t=tableDeck.thickness,bands=[[],[],[],[]];
 const p=new T.Vector3();
 for(const g of roots){
  const lamp=g.getObjectByName('optical-source-assembly');if(!lamp)continue;
  g.updateWorldMatrix(true,true);
  for(const foot of lamp.children){
   if(foot.name!=='source-isolating-foot')continue;
   const q=foot.geometry.parameters,points=[Infinity,-Infinity,Infinity,-Infinity];
   for(const sx of [-1,1])for(const sz of [-1,1]){
    p.set(sx*q.width*.5,0,sz*q.depth*.5).applyMatrix4(foot.matrixWorld);
    points[0]=Math.min(points[0],p.x);points[1]=Math.max(points[1],p.x);
    points[2]=Math.min(points[2],p.z);points[3]=Math.max(points[3],p.z);
   }
   const [a,b,c,d]=points;
   // X leaves take the corner outside the X edge. Z leaves stop at that
   // seam, so wide/rotated feet never require two superposed deck panels.
   const side=[Math.min(c-pad,z1-anchor),Math.max(d+pad,z0+anchor)];
   if(a<x0-eps)bands[0].push([side[0],side[1],x0-a+pad]);
   if(b>x1+eps)bands[1].push([side[0],side[1],b-x1+pad]);
   if(a<x1-eps&&b>x0+eps){
    const lo=Math.max(x0,Math.min(a-pad,x1-anchor)),hi=Math.min(x1,Math.max(b+pad,x0+anchor));
    if(c<z0-eps)bands[2].push([lo,hi,z0-c+pad]);
    if(d>z1+eps)bands[3].push([lo,hi,d-z1+pad]);
   }
  }
 }
 let n=0;
 const part=(name,mat,x,y,z,w,h,depth)=>{
  let m=edgeSeatGroup.children[n++];
  if(!m){m=new T.Mesh(edgeSeatBox,mat);m.castShadow=m.receiveShadow=true;edgeSeatGroup.add(m);}
  m.name=name;m.material=mat;m.position.set(x,y,z);m.scale.set(w,h,depth);m.visible=true;
 };
 for(let i=0;i<4;i++){
  const segments=bands[i].sort((a,b)=>a[0]-b[0]),merged=[];
  for(const v of segments){
   const last=merged.at(-1);
   if(last&&v[0]<=last[1]+eps){last[1]=Math.max(last[1],v[1]);last[2]=Math.max(last[2],v[2]);}
   else merged.push(v.slice());
  }
  for(const [a,b,depth] of merged){
   const alongX=i>=2,positive=i%2===1,sign=positive?1:-1,
     edge=alongX?(positive?z1:z0):(positive?x1:x0),
     a0=alongX?x0:z0,a1=alongX?x1:z1,inside=Math.max(a,a0)+.015,outside=Math.min(b,a1)-.015;
   const axis=(s,w,lo,hi,mat,name,y,h)=>{
    const x=alongX?(lo+hi)*.5:s,z=alongX?s:(lo+hi)*.5;
    part(name,mat,x,y,z,alongX?hi-lo:w,h,alongX?w:hi-lo);
   };
   axis(edge+sign*depth*.5,depth,a,b,edgeSeatAlloy,'optical-lamp-seated-leaf',height-t*.5,t);
   // Real support bridges the underside of the shelf to the thicker fixed
   // chassis, below the grid and away from the optical channel.
   const outer=Math.min(depth,.59),inner=.31,ribH=.102;
   axis(edge+sign*(outer-inner)*.5,outer+inner,inside,outside,edgeSeatRib,
     'optical-lamp-leaf-underbrace',height-t-ribH*.5,ribH);
  }
 }
 for(;n<edgeSeatGroup.children.length;n++)edgeSeatGroup.children[n].visible=false;
}
// Long non-lamp mounts also can leave the fixed grid even while their
// optical reference position is legal. Support their actual flat soles,
// not the larger axis-aligned bounding rectangles. Disjoint convex pieces
// continue the existing table-leaf/underbrace visual language; neither
// the old lamp shelves nor the model's optical origin gets moved.
function seatOutboardStock(feet){
 if(!stockSeatGroup)return;
 const eps=1e-8,pad=.22,t=tableDeck.thickness,top=tableDeck.sheetY,lip=tableDeck.overhang,
   x0=B.minX-lip,x1=B.maxX+lip,z0=-B.maxY-lip,z1=-B.minY+lip;
 const area=p=>p.reduce((n,a,i)=>{const b=p[(i+1)%p.length];return n+a[0]*b[1]-a[1]*b[0];},0)*.5,
   cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),
   same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<eps,
   rect=(x0,x1,z0,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
 function clean(p){
  const out=[];
  for(const x of p)if(!out.length||!same(x,out.at(-1)))out.push(x);
  if(out.length>1&&same(out[0],out.at(-1)))out.pop();
  if(out.length<3||Math.abs(area(out))<eps)return [];
  return area(out)<0?out.reverse():out;
 }
 function hull(points){
  const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),p=[],lower=[],upper=[];
  // Treat near-identical abscissae as one sweep column, without moving
  // any actual sole vertex. The exact raw x sort can order collinear
  // edge points by round-off instead of their coordinate along the edge.
  for(let i=0;i<sorted.length;){
   let j=i+1;while(j<sorted.length&&sorted[j][0]-sorted[i][0]<=eps)j++;
   const column=sorted.slice(i,j).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
   for(const q of column)if(!p.length||!same(q,p.at(-1)))p.push(q);
   i=j;
  }
  for(const x of p){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),x)<=eps)lower.pop();lower.push(x);}
  for(let i=p.length-1;i>=0;i--){const x=p[i];while(upper.length>1&&cross(upper.at(-2),upper.at(-1),x)<=eps)upper.pop();upper.push(x);}
  return clean(lower.slice(0,-1).concat(upper.slice(0,-1)));
 }
 function half(poly,a,b,inside){
  const out=[],sgn=inside?1:-1;
  for(let i=0;i<poly.length;i++){
   const x=poly[i],y=poly[(i+1)%poly.length],
     rx=cross(a,b,x)*sgn,ry=cross(a,b,y)*sgn,
     dx=Math.abs(rx)<eps?0:rx,dy=Math.abs(ry)<eps?0:ry;
   if(dx>=0)out.push(x);
   if((dx<0)!==(dy<0)){
    const f=dx/(dx-dy);out.push([x[0]+f*(y[0]-x[0]),x[1]+f*(y[1]-x[1])]);
   }
  }
  return clean(out);
 }
 function overlap(poly,against){
  let p=poly;
  for(let i=0;i<against.length&&p.length;i++)p=half(p,against[i],against[(i+1)%against.length],true);
  return p;
 }
 function minus(poly,against){
  // Every returned convex part is outside a different first failing
  // edge; parts therefore share seams but no positive plan area.
  if(!overlap(poly,against).length)return [poly];
  let p=poly,result=[];
  for(let i=0;i<against.length&&p.length;i++){
   const a=against[i],b=against[(i+1)%against.length],q=half(p,a,b,false);
   if(q.length)result.push(q);
   p=half(p,a,b,true);
  }
  return result;
 }
 const cut=(parts,against)=>against.reduce((p,a)=>p.flatMap(q=>minus(q,a)),parts),
   fromBox=m=>rect(m.position.x-m.scale.x*.5,m.position.x+m.scale.x*.5,m.position.z-m.scale.z*.5,m.position.z+m.scale.z*.5),
   lampLeaves=edgeSeatGroup.children.filter(m=>m.visible&&m.name==='optical-lamp-seated-leaf').map(fromBox),
   lampRibs=edgeSeatGroup.children.filter(m=>m.visible&&m.name==='optical-lamp-leaf-underbrace').map(fromBox),
   deck=rect(x0,x1,z0,z1),supports=[],v=new T.Vector3();
 for(const foot of feet){
  const g=foot.geometry;if(!g.boundingBox)g.computeBoundingBox();foot.updateWorldMatrix(true,false);
  const p=g.getAttribute('position'),bottom=g.boundingBox.min.y,points=[];
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-bottom)<1e-7){
   v.fromBufferAttribute(p,i).applyMatrix4(foot.matrixWorld);
   points.push([v.x,v.z]);
  }
  if(!points.some(([x,z])=>x<x0-eps||x>x1+eps||z<z0-eps||z>z1+eps))continue;
  let polygon=hull(points.flatMap(([x,z])=>[[-pad,-pad],[-pad,pad],[pad,-pad],[pad,pad]].map(([a,b])=>[x+a,z+b])));
  // A detached column shoe can be wholly beyond the table: join its
  // actual sole platform to a finite inward deck land, not a floating leaf.
  if(foot.name==='optical-receiver-column-shoe'&&polygon.length){
   const land=polygon.flatMap(([x,z])=>{const u=clamp(x,x0+.42,x1-.42),v=clamp(z,z0+.42,z1-.42);return [[u-.21,v-.21],[u-.21,v+.21],[u+.21,v-.21],[u+.21,v+.21]];});
   polygon=hull([...polygon,...land]);
  }
  if(polygon.length)supports.push(polygon);
 }
 const signature=supports.length?JSON.stringify([supports,lampLeaves,lampRibs]):'';
 if(signature===stockSeatKey)return;stockSeatKey=signature;
 for(const m of [...stockSeatGroup.children]){stockSeatGroup.remove(m);m.geometry.dispose();}
 const leaves=[],ribs=[],bridgeWidth=.59,inner=.31,ribH=.102,
   bridges=[rect(x0-bridgeWidth,x0+inner,z0,z1),rect(x1-inner,x1+bridgeWidth,z0,z1),
            rect(x0,x1,z0-bridgeWidth,z0+inner),rect(x0,x1,z1-inner,z1+bridgeWidth)];
 function plate(poly,mat,name,bottom,thickness){
  const m=slab(stockSeatGroup,poly.map(([x,z])=>[x,-z]),thickness,bottom,mat,0);
  m.name=name;m.castShadow=m.receiveShadow=true;
 }
 for(const p of supports){
  const parts=cut([p],[deck,...lampLeaves,...leaves]);
  for(const q of parts){leaves.push(q);plate(q,edgeSeatAlloy,'optical-stock-seated-leaf',top-t,t);}
  for(const b of bridges){
   const q=overlap(p,b);
   // A bridge has to have genuine contact on both sides of a tabletop
   // edge. Interior-only parts require no additional support.
   if(!q.length||!overlap(q,deck).length||!minus(q,deck).length)continue;
   for(const r of cut([q],[...lampRibs,...ribs])){
    ribs.push(r);plate(r,edgeSeatRib,'optical-stock-leaf-underbrace',top-t-ribH,ribH);
   }
  }
 }
}
function updateShapes(){
 const ids=new Set(scene.objects.map(o=>o.id)),lamps=[],stockFeet=[];
 for(const [id,m] of shapes){if(!ids.has(id)){glScene.remove(m.g);dispose(m.g);shapes.delete(id)}}
 for(const o of scene.objects){
   let n=shapes.get(o.id),sig=numerical(o)+':'+rigHeight();
   if(!n||n.sig!==sig){
     if(n){glScene.remove(n.g);dispose(n.g)}
     n=mount(o);n.sig=sig;shapes.set(o.id,n);glScene.add(n.g);
   }
   n.g.position.set(o.x,0,-o.y);n.g.rotation.y=o.angle*rad;n.g.scale.y=rigHeight();n.ring.position.y=.107/rigHeight();n.ring.visible=o.id===selected;
   // The index control moves no physical faces. Keep the existing mesh
   // and update its shader uniform rather than rebuilding the mount.
   if(n.slabMaterial)n.slabMaterial.ior=o.index;
   if(n.fitSlit)n.fitSlit(o);
   if(o.type==='source')lamps.push(n.g);
   if(n.supportFoot)stockFeet.push(n.supportFoot);
   if(n.supportFeet.length)stockFeet.push(...n.supportFeet);
 }
 seatOutboardLamps(lamps);seatOutboardStock(stockFeet);
}
const samePt=(a,b)=>a.map(x=>Math.round(x*100000)).join(',')+':'+b.map(x=>Math.round(x*100000)).join(',');
function rayInk(nm,white=false){
 const color=new T.Color(white?'#fff9d9':wcolor(nm));
 return color.lerp(new T.Color(white?'#775a32':'#134f5d'),white ? .53 : .37);
}
const precisePath=ray=>ray.segments.some(s=>s.event==='slit-pass'||s.event==='slit-block'||s.event==='lens-rim-block'||
  (s.event==='source-block'&&s.id!==ray.source));
// Keep a detector mark on its finite sheet. The point and the ray still
// meet the ideal optical plane; only the painted footprint is trimmed.
function detectorMarkGeometry(radius,depth,lo,hi){
 const count=20;
 if(lo<=-radius&&hi>=radius)return new T.CircleGeometry(radius,count).translate(0,0,depth);
 let ring=Array.from({length:count},(_,i)=>[
   radius*Math.cos(i*2*Math.PI/count),radius*Math.sin(i*2*Math.PI/count)]);
 for(const [edge,sign] of [[lo,1],[hi,-1]]){
   const side=[];
   for(let i=0;i<ring.length;i++){
     const a=ring[i],b=ring[(i+1)%ring.length],aa=(a[0]-edge)*sign>=0,bb=(b[0]-edge)*sign>=0;
     if(aa)side.push(a);
     if(aa!==bb)side.push([edge,a[1]+(b[1]-a[1])*(edge-a[0])/(b[0]-a[0])]);
   }
   ring=side;
 }
 const p=[clamp(0,lo,hi),0,depth],tri=[];
 ring.forEach(([x,y],i)=>{p.push(x,y,depth);tri.push(0,i+1,(i+1)%ring.length+1);});
 return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)).setIndex(tri);
}
// Cap the decorative bloom of an air path that misses this parallel
// plate. The solved ray, its core and all actual interface events are unchanged.
function clearHaloRadius(s,p,limit){
 const local=([x,y])=>{x-=p.x;y-=p.y;return [x*p.u[0]+y*p.u[1],x*p.v[0]+y*p.v[1]];};
 const a=local(s.a),b=local(s.b);
 if(Math.min(a[0],b[0])>=p.hx+limit||Math.max(a[0],b[0])<=-p.hx-limit||
    Math.min(a[1],b[1])>=p.hy+limit||Math.max(a[1],b[1])<=-p.hy-limit)return limit;
 const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy;
 if(l2<1e-12)return limit;
 const axialReach=Math.abs(dx)*p.hx+Math.abs(dy)*p.hy;
 const axisMid=(a[0]+b[0])*dx*.5+(a[1]+b[1])*dy*.5;
 if(Math.abs(axisMid)>=axialReach+l2*.5)return limit; // neither tube cap can reach the glass
 let lo=0,hi=1;
 for(const [x,d,h] of [[a[0],dx,p.hx],[a[1],dy,p.hy]]){
   if(Math.abs(d)<1e-12){if(Math.abs(x)>h){lo=1;hi=0;break;}continue;}
   const x0=(-h-x)/d,x1=(h-x)/d;lo=Math.max(lo,Math.min(x0,x1));hi=Math.min(hi,Math.max(x0,x1));
 }
 if(lo<=hi)return limit; // a true crossing or tangent; do not alter its bloom
 const dist=([x,y])=>Math.hypot(Math.max(0,Math.abs(x)-p.hx),Math.max(0,Math.abs(y)-p.hy));
 let clearance=Math.min(limit,dist(a),dist(b));
 for(const x of [-p.hx,p.hx])for(const y of [-p.hy,p.hy]){
   const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/l2,0,1);
   clearance=Math.min(clearance,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));
 }
 return clearance>1e-6&&clearance<limit?clearance-1e-6:limit;
}
// A missed prism can still be close enough for the display cylinder to
// overlap a whole face. Work in the finite segment's axial / lateral frame:
// clip each edge to the two end caps, then find the nearest signed extent.
// A true crossing, tangent or segment entirely in glass keeps its rendering.
function prismAirRadius(s,outline,limit){
 const [ax,ay]=s.a,dx=s.b[0]-ax,dy=s.b[1]-ay,L=Math.hypot(dx,dy);
 if(L<1e-7)return limit;
 const u=dx/L,v=dy/L;
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length],
     x=(a[0]-ax)*u+(a[1]-ay)*v,y=(a[1]-ay)*u-(a[0]-ax)*v,
     step=(b[0]-a[0])*u+(b[1]-a[1])*v,rise=(b[1]-a[1])*u-(b[0]-a[0])*v;
   if(x>=0&&x<=L){lo=Math.min(lo,y);hi=Math.max(hi,y);}
   if(Math.abs(step)>1e-12)for(const t of [-x/step,(L-x)/step]){
     if(t>0&&t<1){const at=y+t*rise;lo=Math.min(lo,at);hi=Math.max(hi,at);}
   }
 }
 const gap=Math.max(lo,-hi);
 return gap>0&&gap<limit?Math.max(0,gap-1e-6):limit;
}
function tirPlateSeat(p,plate){
 const x=p[0]-plate.x,y=p[1]-plate.y;
 const s=x*plate.u[0]+y*plate.u[1],t=x*plate.v[0]+y*plate.v[1];
 const du=Math.abs(Math.abs(s)-plate.hx),dv=Math.abs(Math.abs(t)-plate.hy);
 if(Math.min(du,dv)>=1e-6)return null;
 const xFace=du<dv,axis=xFace?plate.u:plate.v,edge=xFace?plate.v:plate.u,
   sign=Math.sign(xFace?s:t),centre=edge[0]*plate.x+edge[1]*plate.y;
 return {normal:[sign*axis[0],-sign*axis[1]],edge:[edge[0],-edge[1]],centre,span:xFace?plate.hy:plate.hx};
}
// Only a seated TIR ring that genuinely spills past a neighbouring edge
// triggers a trim. Ordinary tubes, legal exits, and full clear rings keep
// their existing triangles. Clip the actual finite mesh, not the ray.
function tirCornerCuts(s,src,positions,base){
 const cuts=[],start=base*3;
 for(const [seat,first] of [[s.start,true],[s.end,false]]){
  if(!seat)continue;
  for(const sign of [-1,1]){
   const x=seat.edge[0]*sign,z=seat.edge[1]*sign,d=seat.span+seat.centre*sign;
   for(let i=0;i<src.count;i++){
    const j=start+3*i;
    if((src.getY(i)<0)===first&&positions[j]*x+positions[j+2]*z>d+1e-8){
     if(!cuts.some(k=>k[0]===x&&k[1]===z&&k[2]===d))cuts.push([x,z,d]);
     break;
    }
   }
  }
 }
 return cuts;
}
function clipTirCorners(cuts,idx,base,positions,tint,clipped,ink){
 const triangle=i=>{
  const j=(base+idx.getX(i))*3;
  return positions.slice(j,j+3);
 };
 for(let i=0;i<idx.count;i+=3){
  let poly=[triangle(i),triangle(i+1),triangle(i+2)];
  for(const [x,z,d] of cuts){
   if(!poly.length)break;
   const next=[],side=p=>p[0]*x+p[2]*z-d;
   let a=poly.at(-1),da=side(a);
   for(const b of poly){
    const db=side(b);
    if((da<0&&db>0)||(da>0&&db<0)){
     const t=da/(da-db);
     next.push(a.map((v,j)=>v+(b[j]-v)*t));
    }
    if(db<=0)next.push(b);
    a=b;da=db;
   }
   poly=next;
  }
  for(let j=1;j+1<poly.length;j++){
   clipped.push(...poly[0],...poly[j],...poly[j+1]);
   for(let k=0;k<3;k++)ink.push(tint.r,tint.g,tint.b);
  }
 }
}
function seatTirTubes(segments,stock,mat,radius){
 const src=stock.attributes.position,idx=stock.index,positions=[],colors=[],indices=[];
 const Y=beamHeight(),up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),
   axis=new T.Vector3(),point=new T.Vector3(),orient=new T.Quaternion(),trimmed=[],trimmedInk=[];
 let regularCount=0,trimmedCount=0;
 const capacity=(n,k,l)=>n&&Math.abs(k)>1e-12?l*Math.sqrt(Math.max(0,1-k*k))/Math.abs(k):0;
 for(const s of segments){
  a.set(s.a[0],Y,-s.a[1]);b.set(s.b[0],Y,-s.b[1]);axis.subVectors(b,a);
  const length=axis.length();axis.normalize();orient.setFromUnitVectors(up,axis);
  const start=s.start?.normal,end=s.end?.normal,dot=n=>n?axis.x*n[0]+axis.z*n[1]:0,
    A=dot(start),B=dot(end),glow=radius===.045?1:Math.min(1,s.halo/radius);
  // An arbitrarily short near-corner return has no room for full-width,
  // obliquely mated rings. Keep both centres and narrow only that tube.
  const reach=capacity(s.start,A,radius*glow)+capacity(s.end,B,radius*glow),
    radial=reach>0?glow*Math.min(1,length*.88/reach):glow;
  const tint=radius===.045?rayInk(s.nm,s.white):new T.Color(s.white?'#fff8d0':wcolor(s.nm));
  const base=positions.length/3;
  for(let i=0;i<src.count;i++){
   point.fromBufferAttribute(src,i);
   const first=point.y<0,cap=first?start:end,nDot=first?A:B,origin=first?a:b;
   point.set(point.x*radial,0,point.z*radial).applyQuaternion(orient);
   // Shift only the ring's axial ordinate to the actual event face.
   // Both ideal endpoint positions and the finite beam diameter are unchanged
   // except the physical clearance cap for very short corner segments.
   if(cap&&Math.abs(nDot)>1e-12)
    point.addScaledVector(axis,-(point.x*cap[0]+point.z*cap[1])/nDot);
   point.add(origin);positions.push(point.x,point.y,point.z);colors.push(tint.r,tint.g,tint.b);
  }
  const cuts=tirCornerCuts(s,src,positions,base);
  if(cuts.length){
   clipTirCorners(cuts,idx,base,positions,tint,trimmed,trimmedInk);
   positions.length=colors.length=base*3;trimmedCount++;continue;
  }
  for(let i=0;i<idx.count;i++)indices.push(base+idx.getX(i));
  regularCount++;
 }
 function add(name,pos,col,data,index){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(index)g.setIndex(index);
  const m=mat.clone();m.vertexColors=true;
  const mesh=new T.Mesh(g,m);mesh.renderOrder=radius===.045?5:4;mesh.name=name;
  mesh.userData={radius,...data};rayLayer.add(mesh);
 }
 if(regularCount)add('tir-seated-beam',positions,colors,{segmentCount:regularCount,verticesPerSegment:src.count},indices);
 if(trimmed.length)add('tir-corner-trimmed-beam',trimmed,trimmedInk,{segmentCount:trimmedCount});
}
// An absorbing finite screen must not display the terminal ray cylinder
// on its far face. Mount the last ring on the optical plane, limiting its
// footprint to the true panel. A short local shoulder contains any thinning.
function screenEndTubes(segments,mat,radius){
 const stock=new T.CylinderGeometry(radius,radius,1,7,2),
   src=stock.attributes.position,idx=stock.index,positions=[],colors=[],indices=[];
 const Y=beamHeight(),up=new T.Vector3(0,1,0);
 const normalDot=(axis,normal)=>normal?axis.x*normal[0]+axis.z*normal[1]:0;
 for(const s of segments){
  const a=new T.Vector3(s.a[0],Y,-s.a[1]),b=new T.Vector3(s.b[0],Y,-s.b[1]),
    axis=b.clone().sub(a),L=axis.length(),dir=axis.clone().normalize(),
    swing=new T.Quaternion().setFromUnitVectors(up,dir),p=new T.Vector3();
  const nd=normalDot(dir,s.receiver.normal),c=Math.abs(nd),sin=Math.sqrt(Math.max(0,1-c*c));
  const start=s.start?.normal,near=Math.abs(normalDot(dir,start)),isMated=near>1e-12,
    sinStart=Math.sqrt(Math.max(0,1-near*near));
  // All rings, not just the face ring, must stay on the incident side.
  // At near-grazing the local sleeve can be wider than its axial clearance.
  const glow=radius===.045?1:Math.min(1,s.halo/radius),
    fitSide=distance=>sin>1e-12?distance*c/(radius*sin):Infinity,
    startFit=isMated&&sinStart>1e-12?.38*L*near/(radius*sinStart):Infinity,
    startScale=Math.min(glow,startFit,fitSide((isMated?.61:.99)*L)),
    endScale=Math.min(glow,s.receiver.edge*c/radius,fitSide(.38*L));
  const reach=c>1e-12?radius*endScale*sin/c:0,
    shoulder=Math.max(.44*L,L-Math.max(1.14*reach,2*radius)),
    shoulderScale=Math.min(glow,fitSide(.99*(L-shoulder)));
  const tint=radius===.045?rayInk(s.nm,s.white):new T.Color(s.white?'#fff8d0':wcolor(s.nm)),
    base=positions.length/3;
  for(let i=0;i<src.count;i++){
   p.fromBufferAttribute(src,i);
   const head=p.y>.25,tail=p.y<-.25,scale=head?endScale:tail?startScale:shoulderScale,
     cut=head?s.receiver.normal:tail?start:null,k=normalDot(dir,cut);
   p.set(p.x*scale,0,p.z*scale).applyQuaternion(swing);
   const x=head?L:tail?0:shoulder;
   p.addScaledVector(dir,x-(cut&&Math.abs(k)>1e-12?(p.x*cut[0]+p.z*cut[1])/k:0));
   p.add(a);positions.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);
  }
  // The actual opaque film is the terminal face. Keep the sleeve/rim
  // touching it, but do not draw a second coplanar disk over its unlit side.
  for(const group of stock.groups)if(group.materialIndex!==1)
   for(let i=group.start;i<group.start+group.count;i++)indices.push(base+idx.getX(i));
 }
 stock.dispose();
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
 const m=mat.clone();m.vertexColors=true;
 const mesh=new T.Mesh(g,m);mesh.renderOrder=radius===.045?5:4;mesh.name='screen-seated-beam';
 mesh.userData={radius,segmentCount:segments.length,verticesPerSegment:src.count};
 rayLayer.add(mesh);
}
// Ordinary refractions across separated flat glass faces need real, oblique
// mitres too. The optical centreline is still the solver's exact ray.
// A cap cut may shorten its horizontal display cross-section near a corner
// or grazing face; the vertical depth remains the original 3D stock.
// The triangular block uses the very same beam-height outline as the
// actual seated prism mesh and the existing solver. Orient all finite
// side planes outward, and retain the real finite edge length.
// Only drawing cross-sections are adjusted, never an optical direction.
function prismInterface(o){
 const outline=E.outline(o),points=outline.map(p=>[p[0],-p[1]]),faces=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  const edgeDirection=[dx/L,dz/L],normal=[-edgeDirection[1],edgeDirection[0]],mid=[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
  if((o.x-mid[0])*normal[0]+(-o.y-mid[1])*normal[1]>0){normal[0]*=-1;normal[1]*=-1;}
  faces.push({normal,edgeDirection,mid,centre:mid[0]*edgeDirection[0]+mid[1]*edgeDirection[1],span:L*.5});
 }
 return {id:o.id,outline,faces};
}
function prismFaceSeat(at,prism){
 let face=null,min=Infinity;
 for(const f of prism.faces){
  const d=Math.abs((at[0]-f.mid[0])*f.normal[0]+(-at[1]-f.mid[1])*f.normal[1]);
  if(d<min){min=d;face=f;}
 }
 return min<1e-6?{id:prism.id,normal:face.normal,edgeDirection:face.edgeDirection,centre:face.centre,span:face.span}:null;
}
// All three display strokes share the exact same real end planes, finite
// horizontal clearances, and orthogonal vertical ordinate. Prepare those
// invariant constraints once per actual submitted frame, never across edits.
function prepareRefractionTubes(segments,media){
 const Y=beamHeight(),up=new T.Vector3(0,1,0);
 return segments.map(s=>{
  const a=new T.Vector3(s.a[0],Y,-s.a[1]),b=new T.Vector3(s.b[0],Y,-s.b[1]),
    axis=b.clone().sub(a),L=axis.length(),dir=axis.clone().normalize(),
    lateral=new T.Vector3(-dir.z,0,dir.x),orient=new T.Quaternion().setFromUnitVectors(up,dir),
    dot=(v,n)=>v.x*n[0]+v.z*n[1],constraints=[];
  const cap=(centre,other,seat)=>{
   if(!seat)return {centre,basis:lateral.clone(),limit:Infinity};
   const n=seat.normal,c=dot(dir,n),q=dot(lateral,n),
     basis=Math.abs(c)>1e-12?lateral.clone().addScaledVector(dir,-q/c):lateral.clone();
   const toward=dot(other.clone().sub(centre),n);
   constraints.push({centre,n,sign:Math.sign(toward)||1});
   let limit=Math.abs(c)>1e-12?(Math.abs(q)>1e-12?.43*L*Math.abs(c/q):Infinity):0;
   if(seat.edge!=null)limit=Math.min(limit,seat.edge*Math.abs(c));
   else {
    const room=seat.span-Math.abs(dot(centre,seat.edgeDirection)-seat.centre);
    limit=Math.min(limit,Math.max(0,room)*Math.abs(c));
   }
   return {centre,basis,limit};
  };
  const headSeat=s.receiver?{normal:s.receiver.normal,edge:s.receiver.edge}:s.interfaceEnd;
  const ends=[cap(a,b,s.interfaceStart),cap(b,a,headSeat)];
  // Inside a rectangular element the real stock may be close to another
  // edge, including a source launched inside the plate. Its convex section
  // contains the whole sleeve if both end rims are contained.
  const mid=a.clone().lerp(b,.5);
  for(const p of media){
   if(p.faces){
    // Convex triangular section. Constrain the two actual rings against
    // every side for a chord whose midpoint is inside the real prism.
    if(p.faces.every(f=>(mid.x-f.mid[0])*f.normal[0]+(mid.z-f.mid[1])*f.normal[1]<-1e-8))
     for(const f of p.faces)constraints.push({centre:new T.Vector3(f.mid[0],Y,f.mid[1]),n:f.normal,sign:-1});
    continue;
   }
   const centre=new T.Vector3(p.x,Y,-p.y),rel=mid.clone().sub(centre),u=[p.u[0],-p.u[1]],v=[p.v[0],-p.v[1]];
   if(Math.abs(dot(rel,u))<p.hx-1e-8&&Math.abs(dot(rel,v))<p.hy-1e-8)
    for(const [n,h] of [[u,p.hx],[v,p.hy]])for(const k of [-1,1]){
     const out=[n[0]*k,n[1]*k];
     constraints.push({centre:centre.clone().add(new T.Vector3(out[0]*h,0,out[1]*h)),n:out,sign:-1});
    }
  }
  for(const e of ends)for(const plane of constraints){
   const span=Math.abs(dot(e.basis,plane.n));
   if(span>1e-10)e.limit=Math.min(e.limit,Math.max(0,plane.sign*dot(e.centre.clone().sub(plane.centre),plane.n))/span);
  }
  return {s,lateral,orient,ends};
 });
}
function seatRefractionTubes(prepared,stock,mat,radius,media){
 const src=stock.attributes.position,idx=stock.index,total=prepared.length*src.count*3,
  positions=new Float32Array(total),colors=new Float32Array(total),indices=[],point=new T.Vector3();
 let cursor=0;
 for(const {s,lateral,orient,ends} of prepared){
  const glow=radius===.045?1:Math.min(1,s.halo/radius);
  // This constraint remains radius-specific: an equal clearance is a
  // non-penetrating exact contact, not an arbitrary extra thinning.
  const missed=media.reduce((r,p)=>p.id===s.interfaceStart?.id||p.id===s.interfaceEnd?.id?r:prismAirRadius(s,p.outline??E.outline(p),r),radius*glow);
  const widths=ends.map(e=>Math.min(radius*glow,e.limit,missed)),
   tint=radius===.045?rayInk(s.nm,s.white):new T.Color(s.white?'#fff8d0':wcolor(s.nm)),base=cursor/3;
  for(let i=0;i<src.count;i++){
   point.fromBufferAttribute(src,i);const k=point.y<0?0:1,e=ends[k];
   point.y=0;point.applyQuaternion(orient);
   const across=point.dot(lateral)*(widths[k]/radius),vertical=point.y*glow;
   point.copy(e.centre).addScaledVector(e.basis,across);point.y+=vertical;
   positions[cursor]=point.x;colors[cursor++]=tint.r;
   positions[cursor]=point.y;colors[cursor++]=tint.g;
   positions[cursor]=point.z;colors[cursor++]=tint.b;
  }
  // An oblique receiving film is the final optical face, not a second paint
  // disk floating on the unilluminated side. Preserve its absorbing cap.
  for(const group of stock.groups)if(!s.receiver||group.materialIndex!==1)
   for(let i=group.start;i<group.start+group.count;i++)indices.push(base+idx.getX(i));
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));
 g.setAttribute('color',new T.BufferAttribute(colors,3));g.setIndex(indices);
 const m=mat.clone();m.vertexColors=true;
 const mesh=new T.Mesh(g,m);mesh.name='optical-glass-interface-beam';mesh.renderOrder=radius===.045?5:4;
 mesh.userData={radius,segmentCount:prepared.length,verticesPerSegment:src.count};rayLayer.add(mesh);
}
function drawBeams(d){
 clear(rayLayer);clear(flareLayer);
 const seen=new Map(),mirror=scene.objects.some(o=>o.type==='mirror'),lensStop=d.rays?.some(r=>r.status==='lens-rim-block'),
  lampStop=d.rays?.some(r=>r.status==='source-block');
 const plates=mirror?[]:scene.objects.filter(o=>o.type==='glass').map(o=>({...o,...directions(o),hx:o.thickness*.5,hy:o.size*.5,outline:E.outline(o)}));
 const plateById=new Map(plates.map(o=>[o.id,o]));
 const screens=new Map(scene.objects.filter(o=>o.type==='screen').map(o=>[o.id,{...o,...directions(o)}]));
 const prisms=mirror?[]:scene.objects.filter(o=>o.type==='prism').map(prismInterface);
 const prismById=new Map(prisms.map(p=>[p.id,p])),media=plates.concat(prisms);
 for(const ray of d.rays||[]){
  const precise=mirror||precisePath(ray);
  const air=precise?[]:prisms.filter(o=>!ray.segments.some(s=>s.id===o.id));
  const missed=precise?[]:plates.filter(o=>!ray.segments.some(s=>s.id===o.id));
  let start=null,interfaceStart=null;
  const ordinaryGlass=!ray.segments.some(s=>s.event==='tir');
  for(const s of ray.segments){
   const seg=samePt(s.a,s.b),def=seen.get(seg);
   const clearance=air.reduce((r,p)=>prismAirRadius(s,p.outline,r),.20);
   const halo=missed.reduce((r,p)=>clearHaloRadius(s,p,r),clearance);
   // If even the opaque 0.045 cm core would cut into glass, draw only
   // its exact centreline, as for the other close-clearance stops.
   // A finite terminal cap may overshoot opaque source hardware from
   // oblique incidence. Only that segment needs an exact centreline.
   const screen=s.event==='screen'?screens.get(s.id):null;
   let faceCos=1,edge=Infinity;
   if(screen){
    const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],length=Math.hypot(dx,dy);
    if(length)faceCos=Math.abs((dx*screen.u[0]+dy*screen.u[1])/length);
    edge=Math.max(0,screen.size*.5-Math.abs(s.offset));
   }
   const thin=precise||clearance<.045||s.event==='source-block'||(screen&&(faceCos<1e-12||edge<1e-7));
   const receiver=screen&&(faceCos<1-1e-12||edge<.20)?{normal:[screen.u[0],-screen.u[1]],edge}:null,
     plate=s.event==='tir'?plateById.get(s.id):null,end=plate?tirPlateSeat(s.b,plate):null;
   const refPlate=ordinaryGlass&&s.event==='refraction'?plateById.get(s.id):null,
     refSeat=refPlate?tirPlateSeat(s.b,refPlate):null,
     refPrism=ordinaryGlass&&s.event==='refraction'?prismById.get(s.id):null,
     interfaceEnd=refSeat?{id:refPlate.id,normal:refSeat.normal,edgeDirection:refSeat.edge,centre:refSeat.centre,span:refSeat.span}:refPrism?prismFaceSeat(s.b,refPrism):null;
   if(def){
    def.count++;if(def.nm!==ray.nm)def.white=true;def.precise||=thin;def.halo=Math.max(def.halo,halo);
    def.start??=start;def.end??=end;def.receiver??=receiver;
    def.interfaceStart??=interfaceStart;def.interfaceEnd??=interfaceEnd;
   }
   else seen.set(seg,{nm:ray.nm,a:s.a,b:s.b,count:1,precise:thin,halo,start,end,receiver,interfaceStart,interfaceEnd});
   start=end;interfaceStart=interfaceEnd;
  }
 }
 // A wide glow can paint through a real metal lip or a thin mirror.
 // Use the solved centreline at actual stops; free bundles keep their tubes.
 const list=[...seen.values()],fine=list.filter(p=>p.precise),tubes=list.filter(p=>!p.precise);
 if(fine.length){
  const positions=[],colors=[];
  for(const s of fine){
    positions.push(s.a[0],beamHeight(),-s.a[1],s.b[0],beamHeight(),-s.b[1]);
    const c=rayInk(s.nm,s.white);colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const lines=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,toneMapped:false,depthWrite:false}));
   lines.name=mirror?'mirror-ray-centrelines':lensStop?'lens-rim-ray-centrelines':lampStop?'lamp-ray-centrelines':scene.objects.some(o=>o.type==='slit')?'slit-ray-centrelines':'prism-air-centrelines';lines.renderOrder=5;rayLayer.add(lines);
 }
 if(tubes.length){
  const isRefraction=p=>!p.start&&!p.end&&(p.interfaceStart||p.interfaceEnd),
    refraction=tubes.filter(isRefraction),other=tubes.filter(p=>!isRefraction(p)),
    terminal=other.filter(p=>p.receiver),seated=other.filter(p=>!p.receiver&&(p.start||p.end)),
    ordinary=other.filter(p=>!p.receiver&&!p.start&&!p.end);
  const coreMaterial=new T.MeshBasicMaterial({vertexColors:false,toneMapped:false});
  const bloomMaterial=new T.MeshBasicMaterial({vertexColors:false,transparent:true,opacity:.075,depthWrite:false,toneMapped:false});
  const fogMaterial=new T.MeshBasicMaterial({vertexColors:false,transparent:true,opacity:.025,depthWrite:false,toneMapped:false});
  const jobs=[[.045,coreMaterial],[.095,bloomMaterial],[.20,fogMaterial]],prepared=refraction.length?prepareRefractionTubes(refraction,media):null;
  for(const [radius,mat] of jobs){
    const stock=new T.CylinderGeometry(radius,radius,1,7,1);
    if(seated.length)seatTirTubes(seated,stock,mat,radius);
    if(prepared)seatRefractionTubes(prepared,stock,mat,radius,media);
    if(terminal.length)screenEndTubes(terminal,mat,radius);
    if(!ordinary.length){stock.dispose();mat.dispose();continue;}
    const mesh=new T.InstancedMesh(stock,mat,ordinary.length);
    const yAxis=new T.Vector3(0,1,0), dummy=new T.Object3D();
    ordinary.forEach((s,i)=>{
     const a=new T.Vector3(s.a[0],beamHeight(),-s.a[1]),b=new T.Vector3(s.b[0],beamHeight(),-s.b[1]),diff=b.clone().sub(a);
     const glow=radius===.045?1:Math.min(1,s.halo/radius);
    dummy.position.copy(a).lerp(b,.5);dummy.scale.set(glow,diff.length(),glow);
     dummy.quaternion.setFromUnitVectors(yAxis,diff.normalize());dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
     mesh.setColorAt(i,radius===.045?rayInk(s.nm,s.white):new T.Color(s.white?'#fff8d0':wcolor(s.nm)));
    });
    mesh.renderOrder=radius===.045?5:4;rayLayer.add(mesh);
  }
 }
 // The engine records a thin screen. In 3D, attach the illustration
 // to its real incident face instead of letting a glow sphere poke through
 // the backing and show another source's colour on the unlit side.
 const receivers=new Map(),faceRay=new T.Raycaster(),markNormal=new T.Vector3(0,0,1);
 for(const {r,h,facing,white,waves,mixed} of receiverSurfaceMarks(d)){
   if(!receivers.has(h.id)){
     const screen=scene.objects.find(o=>o.id===h.id&&o.type==='screen'),mesh=shapes.get(h.id)?.g;
     if(!screen||!mesh)continue;
     mesh.updateWorldMatrix(true,true);
     receivers.set(h.id,{screen,...directions(screen),solids:mesh.children.filter(o=>o.isMesh&&!o.material.transparent)});
   }
   const {screen,u,v,solids}=receivers.get(h.id);
   const side=facing,face=new T.Vector3(u[0],0,-u[1]).multiplyScalar(side);
   const anchor=new T.Vector3(h.b[0],beamHeight(),-h.b[1]),edge=screen.size/2-.00001,
     offset=clamp(h.offset,-edge,edge);
   const sample=new T.Vector3(screen.x+v[0]*offset,beamHeight(),-screen.y-v[1]*offset);
   faceRay.set(sample.addScaledVector(face,.5),face.clone().negate());faceRay.far=.51;
   const contact=faceRay.intersectObjects(solids,false)[0];
   if(!contact)continue;
   const depth=.5-contact.distance+.002,c=mixed?new T.Color(mixed.stageColor):white?new T.Color(whiteSpot):rayInk(r.nm),
     origin=mixed?{screen:h.id,source:null,nm:null,mixed}:{screen:h.id,source:r.source,nm:white?null:r.nm,...(white?{wavelengths:waves}:{})};
   const x=side*h.offset,lo=-screen.size/2-x,hi=screen.size/2-x;
   const spot=(name,radius,order,material,bias=0)=>{
     const disk=new T.Mesh(detectorMarkGeometry(radius,depth+bias,lo,hi),material);
     disk.name=name;disk.userData=origin;disk.position.copy(anchor);disk.quaternion.setFromUnitVectors(markNormal,face);
     disk.renderOrder=order;flareLayer.add(disk);
   };
   if(white)spot('optical-white-spot-rim',.117,4,new T.MeshBasicMaterial({color:whiteEdge,toneMapped:false}));
   spot('optical-screen-spot',.092,5,new T.MeshBasicMaterial({color:c,toneMapped:false}),white ? .001 : 0);
   spot('optical-screen-halo',.181,6,new T.MeshBasicMaterial({color:c,transparent:true,opacity:white ? .14 : .3,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
 }
 const reading=slabGauge(d);
 if(reading?.shift>1e-12){
   const at=p=>new T.Vector3(p[0],beamHeight(),-p[1]), ref=(name,points,ink,dashed)=>{
     const material=dashed?new T.LineDashedMaterial({color:ink,dashSize:.32,gapSize:.20,depthWrite:false}):
       new T.LineBasicMaterial({color:ink,depthWrite:false});
     const line=new T.Line(new T.BufferGeometry().setFromPoints(points.map(at)),material);
     if(dashed)line.computeLineDistances();
     line.name=name;line.userData={isOpticalRay:false,modelCentimetres:reading.shift};
     line.renderOrder=3;flareLayer.add(line);
   };
   ref('slab-no-glass-reference',[reading.entry,reading.referenceEnd],'#2c5368',true);
   ref('slab-transverse-displacement',[reading.referenceEnd,reading.actualPoint],'#164e5d',false);
 }
 const o=opticsRef();
 if(o&&o.type!=='source'&&!isGlass(o)){
   const {u}=directions(o),l=3.1;
   if(o.type==='mirror'){
     // One normal at the actual displayed bounce nearest the selected mirror's centre.
     let hit;
     for(const ray of d.rays||[])for(const s of ray.segments){
       if(s.id===o.id&&s.event==='reflection'&&(!hit||Math.abs(s.offset)<Math.abs(hit.offset)))hit=s;
     }
     if(!hit)return;
     // Rounded amber dashes have real width from front and rear; WebGL line widths
     // are otherwise one pixel. The band stays on the existing optical plane.
     const dash=new T.CapsuleGeometry(.18,.28,3,14),v=dash.getAttribute('position'),ink=[];
     const ochre=new T.Color('#995e0f'),edge=new T.Color('#674819'),mix=new T.Color();
     for(let i=0;i<v.count;i++){
       mix.copy(ochre).lerp(edge,clamp((Math.abs(v.getY(i))-.16)/.115,0,1));
       ink.push(mix.r,mix.g,mix.b);
     }
     dash.setAttribute('color',new T.Float32BufferAttribute(ink,3));
     const mat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,depthWrite:false}),
       guide=new T.InstancedMesh(dash,mat,5),step=new T.Matrix4();
     for(let k=0;k<5;k++)guide.setMatrixAt(k,step.makeTranslation(0,(k-2)*1.38,0));
     guide.name='mirror-impact-normal';guide.position.set(hit.b[0],beamHeight(),-hit.b[1]);
     guide.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(u[0],0,-u[1]));
     // The guide uses the ordinary depth test; solid hardware hides it.
     // Render before the red centerline so an overlapping beam stays in front.
     guide.renderOrder=3;flareLayer.add(guide);
     return;
   }
   const g=new T.BufferGeometry().setFromPoints([
     new T.Vector3(o.x-u[0]*l,.105,-o.y+u[1]*l),new T.Vector3(o.x+u[0]*l,.105,-o.y-u[1]*l)
   ]);
   const guide=new T.Line(g,new T.LineDashedMaterial({color:'#ffe5a3',dashSize:.24,gapSize:.18,transparent:true,opacity:.81}));
   guide.computeLineDistances();flareLayer.add(guide);
 }
}
function attach(host,{direct=false,maxAnisotropy=1,beforeLayers}={}){
 if(retired||glScene||!T?.Group||!host?.isObject3D||!sourceAssembly?.build||(direct===true&&!host.isScene))throw new Error('A single native optical model mount is required.');
 parent=host;isDirect=direct===true;anisotropy=Math.min(8,maxAnisotropy);
 if(!Number.isFinite(anisotropy)||anisotropy<1)anisotropy=1;
 glScene=isDirect?host:new T.Group();
 if(!isDirect){glScene.name='Native optical workbench model';host.add(glScene);}
 try{
   board=new T.Group();glScene.add(board);
   const dx=B.maxX-B.minX,dy=B.maxY-B.minY,cx=(B.maxX+B.minX)/2,cy=(B.maxY+B.minY)/2;
   board.position.set(cx,0,-cy);
   box(board,dx+1.25,1.12,dy+1.08,material('#50788d',.58,.41),0,-.59,0,true);
   box(board,dx+.85,.28,dy+.77,material('#7094a1',.37,.41),0,-.13,0,true);
   box(board,dx+2*tableDeck.overhang,tableDeck.thickness,dy+2*tableDeck.overhang,material('#93acaa',.39,.55),0,tableDeck.center,0);
   edgeSeatGroup=new T.Group();edgeSeatGroup.name='optical-outboard-source-seats';glScene.add(edgeSeatGroup);
   stockSeatGroup=new T.Group();stockSeatGroup.name='optical-outboard-stock-seats';glScene.add(stockSeatGroup);
   edgeSeatBox=new T.BoxGeometry(1,1,1);edgeSeatAlloy=material('#93acaa',.39,.55);edgeSeatRib=material('#7094a1',.37,.41);
   const gridmap=new T.CanvasTexture(gridTexture());gridmap.colorSpace=T.SRGBColorSpace;gridmap.anisotropy=anisotropy;textures.push(gridmap);
   const gridTex=new T.Mesh(new T.PlaneGeometry(dx,dy),new T.MeshStandardMaterial({map:gridmap,roughness:.91,metalness:.10}));
   gridTex.rotation.x=-Math.PI/2;gridTex.position.y=tableDeck.sheetY;gridTex.receiveShadow=true;board.add(gridTex);
   const feet=material('#16242b',.62,.22),fast=material('#849595',.31,.72);
   for(const xx of [-dx/2+.36,dx/2-.36])for(const zz of [-dy/2+.36,dy/2-.36]){
      cylinder(board,.18,.12,.07,fast,xx,.13,zz);box(board,2.25,.35,1.7,feet,xx-.9*Math.sign(xx),-1.25,zz-.9*Math.sign(zz));
   }
   if(typeof beforeLayers==='function')beforeLayers();
   const tag=labelTexture('OPTICS LAB','光学台   ·   cm');
   const plaque=new T.Mesh(new T.PlaneGeometry(8,.64),new T.MeshBasicMaterial({map:tag,transparent:true}));
   plaque.position.set(-dx/2+6.2,-.52,dy/2+.551);board.add(plaque);
   rayLayer=new T.Group();flareLayer=new T.Group();glScene.add(rayLayer,flareLayer);

  visible=true;revision++;
  return board;
 }catch(e){detach();throw e;}
}
function setInputs(next,key,id){
 if(retired||!next||!Array.isArray(next.objects))throw new TypeError('Original optical scene required.');
 scene=next;preset=key;selected=id;
}
function nativeFrame(run){
 if(!glScene||working)throw Error('Optical geometry mount not ready.');
 if(isDirect)return run();
 // Existing source-space calculations use world matrices for its native
 // bench plane. Temporarily evaluate the *owned local model root* at
 // identity, then atomically put that very same root back on the host.
 // The original independent scene is never reparented or drawn here.
 const owner=glScene.parent,index=owner?.children.indexOf(glScene)??-1;
 if(owner!==parent)throw Error('Optical mount owner changed.');
 working=true;
 try{
  owner.remove(glScene);glScene.updateMatrixWorld(true);
  return run();
 }finally{
  owner.add(glScene);
  if(index>=0&&index<owner.children.length-1){
   const j=owner.children.indexOf(glScene);owner.children.splice(j,1);owner.children.splice(index,0,glScene);
  }
  owner.updateWorldMatrix(true,true);working=false;
 }
}
function renderGeometry(result,changed=true){
 return nativeFrame(()=>{updateShapes();if(changed)drawBeams(result);revision++;return true;});
}
function apply(next,key,id){
 setInputs(E.normalize(next),key,id);
 const result=E.trace(scene,{sourceContact:opaqueSourceContact(),mountedLensRims:true});
 renderGeometry(result,true);return result;
}
function setVisible(show){
 visible=show===true;revision++;
 if(!glScene)return false;
 if(!isDirect)glScene.visible=visible;
 else for(const n of ownedRoots())n.visible=visible;
 return true;
}
function ownedRoots(){return [board,edgeSeatGroup,stockSeatGroup,rayLayer,flareLayer,...[...shapes.values()].map(m=>m.g)].filter(Boolean);}
function detach(){
 if(!glScene)return;
 // Dispose each actually owned resource once, without touching any
 // caller-owned room, worktop, adjacent experiment or renderer.
 const geometrySet=new Set(),materialSet=new Set(),printSet=new Set(textures);
 for(const n of ownedRoots())n.traverse(o=>{
   if(o.geometry)geometrySet.add(o.geometry);
   if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))materialSet.add(m);
   if(o.receiverRulerTexture)printSet.add(o.receiverRulerTexture);
 });
 if(edgeSeatBox)geometrySet.add(edgeSeatBox);
 if(edgeSeatAlloy)materialSet.add(edgeSeatAlloy);
 if(edgeSeatRib)materialSet.add(edgeSeatRib);
 geometrySet.forEach(o=>o.dispose());materialSet.forEach(o=>o.dispose());printSet.forEach(o=>o.dispose());
 for(const o of ownedRoots())o.removeFromParent();
 if(!isDirect)glScene.removeFromParent();
 shapes.clear();textures.length=0;
 stockSeatKey='';glScene=parent=board=rayLayer=flareLayer=edgeSeatGroup=stockSeatGroup=edgeSeatBox=edgeSeatAlloy=edgeSeatRib=null;
 visible=false;revision++;
}
function disposeModel(){
 detach();retired=true;
 for(const m of sourceModels.values())dispose(m.g);
 sourceModels.clear();revision++;
}
function shown(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;}
function below(o,root){for(let n=o;n;n=n.parent)if(n===root)return true;return false;}
function realMaterial(hit){
 const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
 return m&&m.visible!==false&&m.colorWrite!==false&&m.opacity!==0;
}
function physicalSceneSolids(opaqueRoots){
 const set=new Set();
 for(const root of [glScene,...opaqueRoots]){
  if(!root||!shown(root))continue;root.traverseVisible(o=>{
   if(!o.isMesh||below(o,rayLayer)||below(o,flareLayer))return;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   if(ms.some(m=>m&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&!m.transparent&&m.opacity!==0))set.add(o);
  });
 }
 return [...set];
}
function pick(ray,{opaqueRoots=[]}={}){
 if(!glScene||working||!visible||!shown(glScene)||!ray?.ray||!Array.isArray(opaqueRoots))return null;
 const owners=new Map(),solids=new Set();
 for(const [id,v] of shapes) v.g.traverseVisible(o=>{if(o.isMesh&&o!==v.ring){owners.set(o,id);solids.add(o);}});
 for(const root of [board,edgeSeatGroup,stockSeatGroup,...opaqueRoots]){
  if(!root)continue;root.traverseVisible(o=>{
   if(!o.isMesh||owners.has(o)||below(o,rayLayer)||below(o,flareLayer))return;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   if(ms.some(m=>m&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false&&!m.transparent))solids.add(o);
  });
 }
 const hits=ray.intersectObjects([...solids].filter(shown),false);
 const hit=hits.find(v=>v.object?.isMesh&&realMaterial(v));
 const id=hit&&owners.get(hit.object);
 return id===undefined?null:Object.freeze({id,object:hit.object,point:hit.point.clone(),distance:hit.distance,revision});
}
function currentPick(hit){return !!hit&&visible&&!working&&!!glScene&&hit.revision===revision&&shown(hit.object)&&shapes.has(hit.id)&&below(hit.object,shapes.get(hit.id).g);}
function receiver(id){
 if(!glScene||working||!visible)return null;
 const g=shapes.get(id)?.g;if(!g||!shown(g))return null;
 const faces=g.children.filter(o=>o.isMesh&&o.name.startsWith('optical-receiving-film-'));
 if(!faces.length)return null;
 const spots=flareLayer.children.filter(x=>x.name==='optical-screen-spot'&&x.userData.screen===id);
 return {faces,spots};
}
// Actual rendered surface normals. Edge-clipped circular marks keep
// their original position/index attributes and may have no vertex normals.
// A nondegenerate existing triangle supplies the same physical direction;
// never create fill, normal attributes or a new painted mark to make it fit.
function receiverSurfaceNormal(o){
 const g=o?.geometry,p=g?.attributes?.position,a=g?.attributes?.normal;
 if(!p)return null;
 let n=null;
 if(a?.count)n=new T.Vector3().fromBufferAttribute(a,0);
 else{
  const ix=g.index,count=ix?.count??p.count,v=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3();
  for(let i=0;i+2<count;i+=3){
   const at=(q,j)=>q.fromBufferAttribute(p,ix?ix.getX(i+j):i+j);
   at(v,0);at(u,1).sub(v);at(w,2).sub(v);u.cross(w);
   if(u.lengthSq()>1e-20){n=u.clone();break;}
  }
 }
 return n&&n.lengthSq()>1e-20?n.applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrixWorld)).normalize():null;
}
function receiverObserverFace(camera,{id}={}){
 const r=receiver(id);if(!r||!camera?.isCamera)return null;
 glScene.updateWorldMatrix(true,true);
 const V=()=>new T.Vector3(),center=o=>{o.geometry.computeBoundingBox();return o.localToWorld(o.geometry.boundingBox.getCenter(V()));};
 const groups=[];
 for(const face of r.faces){
  const n=receiverSurfaceNormal(face),c=center(face);if(!n)continue;
  const marks=r.spots.filter(m=>receiverSurfaceNormal(m)?.dot(n)>.90&&center(m).sub(c).dot(n)>-1e-5);
  if(marks.length)groups.push({face,n,marks});
 }
 // One receiving side retains the long-standing single-face close view.
 if(groups.length<2)return {multiple:false,faceName:null,revision};
 const solid=physicalSceneSolids([]),ray=new T.Raycaster(),forward=camera.getWorldDirection(V());
 const opaque=hit=>{
  const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
  return realMaterial(hit)&&m&&!m.transparent&&m.depthWrite!==false;
 };
 const sees=(q,mark,n)=>{
  const ndc=q.clone().project(camera);
  if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>=1)return false;
  ray.setFromCamera(new T.Vector2(ndc.x,ndc.y),camera);
  const f=ray.ray.direction.dot(forward);
  if(!(f>0)||ray.ray.direction.dot(n)>=-1e-6)return false;
  ray.near=camera.near/f;ray.far=camera.far/f;
  const hit=ray.intersectObject(mark,false)[0];
  if(!hit||hit.point.distanceTo(q)>1e-5)return false;
  ray.far=hit.distance-1e-6;
  return !ray.intersectObjects(solid,false).some(opaque);
 };
 for(const g of groups)for(const mark of g.marks){
  if(sees(center(mark),mark,g.n))return {multiple:true,faceName:g.face.name,revision};
  // A visible portion of a genuinely clipped or partly occluded mark is
  // sufficient to identify its face. Test only actual triangle interiors.
  const p=mark.geometry.attributes.position,ix=mark.geometry.index,count=ix?.count??p.count;
  for(let i=0;i+2<count;i+=3){
   const at=j=>V().fromBufferAttribute(p,ix?ix.getX(i+j):i+j);
   const a=at(0),u=at(1),v=at(2);
   if(u.clone().sub(a).cross(v.clone().sub(a)).lengthSq()<=1e-20)continue;
   if(sees(mark.localToWorld(a.add(u).add(v).multiplyScalar(1/3)),mark,g.n))
    return {multiple:true,faceName:g.face.name,revision};
  }
 }
 return {multiple:true,faceName:null,revision};
}
// Evaluate physical receiving surfaces with candidate pose mathematics;
// the returned pose can be applied to the host's existing perspective
// camera. Never create a rendering surface, mutate the walker or submit
// a frame on the caller's behalf.
function nearReceiver(camera,{id,width,height,opaqueRoots=[],inside=()=>true,faceName=null,onSurfaces=null}={}){
 const view=receiver(id);
 if(!view||!view.spots.length||!camera?.isPerspectiveCamera||!Number.isFinite(width)||!Number.isFinite(height)||width<320||height<300||!Array.isArray(opaqueRoots))return null;
 glScene.updateWorldMatrix(true,true);
 const solids=physicalSceneSolids(opaqueRoots).map(o=>{
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();let parts=null;
  // The campus renderer consolidates widely separated opaque original
  // objects into one mesh. A single enclosing AABB is not a solid wall.
  // Preserve the original per-object conservative clearance test, but
  // raycast EVERY original merged triangle below, without filtering any
  // real building, prop or opaque occluder from the rendered scene.
  const m=o.userData.opticalOriginalParts;
  if(o.name==='static courtyard material batch'&&m&&!o.isInstancedMesh&&g.index&&
     m.vertices===g.attributes.position.count&&m.indices===g.index.count&&m.positionVersion===g.attributes.position.version&&m.indexVersion===g.index.version&&Array.isArray(m.parts)){
   let v=0,f=0,valid=true;const boxes=[];
   for(const p of m.parts){
    if(p.begin!==v||p.firstFace!==f||!Number.isInteger(p.end)||p.end<=v||!Number.isInteger(p.lastFace)||p.lastFace<=f||!Array.isArray(p.lo)||!Array.isArray(p.hi)||p.lo.length!==3||p.hi.length!==3||![...p.lo,...p.hi].every(Number.isFinite)||p.lo.some((x,i)=>x>p.hi[i])){valid=false;break;}
    boxes.push(new T.Box3(new T.Vector3(...p.lo),new T.Vector3(...p.hi)).applyMatrix4(o.matrixWorld).expandByScalar(.000002));v=p.end;f=p.lastFace;
   }
   if(valid&&v===m.vertices&&f*3===m.indices)parts=boxes;
  }
  return {o,box:g.boundingBox.clone().applyMatrix4(o.matrixWorld),parts};
 });
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),temp=camera.clone(),ray=new T.Raycaster(),aspect=width/height;
 // Only immutable merged campus meshes with validated original source
 // spans may skip a full mesh raycast. A real triangle hit between the
 // raycaster's near/far planes must lie within its original source's
 // expanded conservative AABB. Ordinary/dynamic meshes keep the old
 // candidate rule; when any source may intersect, raycast the entire
 // original mesh with the original Three.js intersection/material code.
 const finiteRay=new T.Ray(),endTest=V();
 function blockingMeshes(except){
  const start=Math.max(0,ray.near),range=ray.far-start,
    bounded=Number.isFinite(start)&&Number.isFinite(range)&&range>=0;
  if(bounded){ray.ray.at(start,finiteRay.origin);finiteRay.direction.copy(ray.ray.direction);}
  const limit=(range+.00001)**2;
  const within=box=>box.containsPoint(finiteRay.origin)||
    !!finiteRay.intersectBox(box,endTest)&&endTest.distanceToSquared(finiteRay.origin)<=limit;
  return solids.filter(({o,box,parts})=>o!==except&&ray.ray.intersectsBox(box)&&
    (!bounded||!parts||parts.some(within))).map(v=>v.o);
 }
 const worldCenter=o=>{o.geometry.computeBoundingBox();return o.localToWorld(o.geometry.boundingBox.getCenter(V()));};
 const worldNormal=receiverSurfaceNormal;
 // Try every original 55° physical view first. A portrait window
 // narrower than the validated 345:430 view can otherwise place
 // the eye inside the actual mirror just to fit its receiving scale.
 // Retain the former horizontal field by expanding only the vertical
 // framing, bounded at 72°. All original real occlusion, pixel and
 // solid-clearance tests still gate every candidate.
 const fovs=[55,...(aspect<345/430?[Math.min(72,2*Math.atan(Math.tan(55*Math.PI/360)*(345/430)/aspect)*180/Math.PI)]:[])];
 // A short rear receiver in the furnished hall may have a level sightline
 // to both its restored signed ink and the original optical film. Keep all
 // existing raised viewpoints and fields first; only then try level eyes.
 const passes=fovs.map(fov=>({fov,rise:.10}));
 if(opaqueRoots.length&&view.faces[0]?.geometry?.parameters?.width<=4)
  for(const fov of fovs)passes.push({fov,rise:0});
 for(const {fov,rise} of passes)for(const face of view.faces){
  if(rise===0&&face.name!=='optical-receiving-film-back')continue;
  if(faceName!==null&&face.name!==faceName)continue; // requested real film, never turn the beam or hide a blocker
  const normal=worldNormal(face),centre=worldCenter(face),p=face.geometry.attributes.position;if(!normal)continue;
  const points=[];for(let i=0;i<p.count;i++)points.push(face.localToWorld(V().fromBufferAttribute(p,i)));
  const matching=view.spots.filter(mark=>worldNormal(mark)?.dot(normal)>.90&&worldCenter(mark).clone().sub(centre).dot(normal)>-1e-5);
  if(!matching.length)continue;
  const up=V(0,1,0).transformDirection(face.matrixWorld),across=normal.clone().cross(up).normalize();
  const bounds=points.reduce((a,p)=>{const d=p.clone().sub(centre),x=d.dot(across),y=d.dot(up);return [Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],y),Math.max(a[3],y)];},[Infinity,-Infinity,Infinity,-Infinity]);
  const spanX=bounds[1]-bounds[0],spanY=bounds[3]-bounds[2];
  if(!(spanX>0&&spanY>0))continue;
  const tan=Math.tan(fov*Math.PI/360),markPoints=matching.map(worldCenter);
  // Include the ORIGINAL printed, signed measurement labels nearest the
  // actual hits. Camera framing only on the optical film could leave a
  // perfectly visible spot but cut off its value/units on a broad view.
  const ruler=shapes.get(id).g.children.find(o=>o.receiverRulerTexture&&worldNormal(o)?.dot(normal)>.90);
  const calibration=[];
  if(ruler){
   const image=ruler.receiverRulerTexture.image,ctx=image?.getContext('2d'),iw=image?.width,ih=image?.height;
   const labels=ruler.userData.ticks.filter(t=>t.label),gw=ruler.geometry.parameters.width,gh=ruler.geometry.parameters.height;
   if(ctx&&labels.length&&iw>0&&ih>0){
    const pixels=ctx.getImageData(0,0,iw,ih).data;
    const toWorld=(x,y)=>ruler.localToWorld(V((x/iw-.5)*gw,(.5-y/ih)*gh,0));
    const needed=new Set(markPoints.map(p=>{
      const x=(ruler.worldToLocal(p.clone()).x/gw+.5)*iw;
      return labels.reduce((a,t)=>Math.abs(t.pixelX-x)<Math.abs(a.pixelX-x)?t:a,labels[0]);
    }));
    const half=.49*ruler.userData.majorStepCm/ruler.userData.screenSizeCm*iw;
    for(const tick of needed){
     // Read actual nontransparent native glyph extent; the top portion
     // ends above the original tick marks. Include its signed tick too.
     let l=iw,r=-1,t=ih,b=-1;
     for(let x=Math.max(0,Math.floor(tick.pixelX-half));x<=Math.min(iw-1,Math.ceil(tick.pixelX+half));x++)for(let y=0;y<Math.floor(ih*.70);y++){
      if(pixels[(y*iw+x)*4+3]<32)continue;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
     }
     if(r<l||b<t)continue;
     const corners=[toWorld(l,t),toWorld(r+1,t),toWorld(l,b+1),toWorld(r+1,b+1)];
     const stem=[toWorld(tick.pixelX,ih*(133/188)),toWorld(tick.pixelX,ih*(181/188))];
     calibration.push({label:tick.label,offsetCm:tick.offsetCm,corners,stem});
    }
   }
  }
  // If no true printed major label exists on an exceptionally narrow
  // screen do not invent one. Otherwise require its real glyph and tick.
  if(ruler?.userData.ticks.some(t=>t.label)&&!calibration.length)continue;
  const measurement=calibration.flatMap(c=>[...c.corners,...c.stem]);
  const marksAlong=markPoints.map(p=>p.clone().sub(centre).dot(across)),padding=spanX*.12;
  const local=[Math.max(bounds[0],Math.min(...marksAlong)-padding),Math.min(bounds[1],Math.max(...marksAlong)+padding),bounds[2],bounds[3]];
  // A reflection mirror can physically block a distant full-screen view.
  // Try the whole original measuring band first; only then choose a
  // bounded close-up of the true visible receiving area around real hits.
  // A host is told which framing was possible, never a fake clear screen.
  for(const [framing,filmFit] of [['receiver',bounds],['landed-spot',local]]){
   // Frustum contains both the real receiving film and the relevant ink;
   // no model, print, optical data or blocker is moved or hidden.
   const fit=measurement.reduce((a,p)=>{const d=p.clone().sub(centre),x=d.dot(across),y=d.dot(up);return [Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],y),Math.max(a[3],y)];},filmFit.slice());
   const span=[fit[1]-fit[0],fit[3]-fit[2]];
   if(!(span[0]>0&&span[1]>0))continue;
   const target=centre.clone().addScaledVector(across,(fit[0]+fit[1])*.5).addScaledVector(up,(fit[2]+fit[3])*.5);
   const base=Math.max(span[0]/(2*tan*aspect*.78),span[1]/(2*tan*.78),.065);
   const inner=[];for(const x of [filmFit[0],filmFit[1]])for(const y of [filmFit[2],filmFit[3]])inner.push(centre.clone().addScaledVector(across,(x-(filmFit[0]+filmFit[1])*.5)*.88+(filmFit[0]+filmFit[1])*.5).addScaledVector(up,(y-(filmFit[2]+filmFit[3])*.5)*.88+(filmFit[2]+filmFit[3])*.5));
   // A wide frame alone does not prove a physically possible closer
   // viewpoint. Also try the exact distance that fits the smallest
   // supported view: the narrow physical pose remains valid at wide
   // aspect, without changing camera clipping to look through a solid.
   const narrowFit=Math.max(span[0]/(2*tan*Math.min(aspect,345/430)*.78),span[1]/(2*tan*.78),.065);
   const distances=[...new Set([base,narrowFit].flatMap(d=>[1,1.18,1.38].map(gain=>d*gain)))];
   for(const distance of distances)for(const offset of [0,-.12,.12,-.32,.32]){
   const eye=target.clone().addScaledVector(normal,distance).addScaledVector(across,distance*offset).addScaledVector(up,distance*rise);
   if(!inside(eye)||solids.some(({box,parts})=>box.distanceToPoint(eye)<.006&&(!parts||parts.some(b=>b.distanceToPoint(eye)<.006))))continue;
   temp.position.copy(eye);temp.up.copy(up);temp.fov=fov;temp.aspect=aspect;temp.near=.018;temp.far=Math.max(8,camera.far);temp.clearViewOffset();temp.lookAt(target);temp.updateMatrixWorld(true);temp.updateProjectionMatrix();
   const forward=temp.getWorldDirection(V());
   function sees(q,object){
    const n=q.clone().project(temp);
    if(Math.abs(n.x)>.9||Math.abs(n.y)>.9||Math.abs(n.z)>=1)return false;
    ray.setFromCamera(new T.Vector2(n.x,n.y),temp);
    const f=ray.ray.direction.dot(forward);
    if(!(f>0))return false;
    ray.near=temp.near/f;ray.far=temp.far/f;
    const hit=ray.intersectObject(object,false)[0];if(!hit||hit.point.distanceTo(q)>1e-5)return false;
    ray.far=hit.distance-1e-6;
    return !ray.intersectObjects(blockingMeshes(object),false).some(realMaterial);
   }
   if(!inner.every(q=>sees(q,face))||!matching.every((o,i)=>sees(markPoints[i],o)))continue;
   function seesInk(q){
    const n=q.clone().project(temp);if(Math.abs(n.x)>.9||Math.abs(n.y)>.9||Math.abs(n.z)>=1)return false;
    ray.setFromCamera(new T.Vector2(n.x,n.y),temp);const f=ray.ray.direction.dot(forward);if(!(f>0))return false;
    ray.near=temp.near/f;ray.far=q.clone().sub(eye).dot(ray.ray.direction)-1e-6;
    // The signed print is deliberately non-pickable. Check the actual
    // native ink position against real opaque triangles instead.
    return !ray.intersectObjects(blockingMeshes(),false).some(realMaterial);
   }
   if(!measurement.every(seesInk))continue;
   const labelPixels=calibration.map(c=>{const a=c.corners.map(p=>p.clone().project(temp)),xs=a.map(v=>v.x),ys=a.map(v=>v.y);return {label:c.label,offsetCm:c.offsetCm,pixels:[(Math.max(...xs)-Math.min(...xs))*width*.5,(Math.max(...ys)-Math.min(...ys))*height*.5]};});
   if(labelPixels.some(p=>p.pixels[0]<6||p.pixels[1]<6))continue;
   const pixels=matching.map(o=>{
    const pos=o.geometry.attributes.position,span=[Infinity,-Infinity,Infinity,-Infinity];
    for(let i=0;i<pos.count;i++){const v=o.localToWorld(V().fromBufferAttribute(pos,i)).project(temp);span[0]=Math.min(span[0],v.x);span[1]=Math.max(span[1],v.x);span[2]=Math.min(span[2],v.y);span[3]=Math.max(span[3],v.y);}
    return [(span[1]-span[0])*width*.5,(span[3]-span[2])*height*.5];
   });
   if(pixels.some(p=>p[0]<5||p[1]<5))continue;
   // Standalone presentation can verify the precise surfaces this plan
   // measured. Other hosts and the returned geometric plan stay unchanged.
   if(typeof onSurfaces==='function')onSurfaces({id,face,ruler,spots:matching.slice()});
   return Object.freeze({id,framing,surfaceSpan:span,position:eye.toArray(),target:target.toArray(),up:up.toArray(),fov,near:temp.near,far:temp.far,spotPixels:pixels,labelPixels,revision});
   }
  }
 }
 return null;
}
return Object.freeze({attach,setInputs,renderGeometry,apply,setVisible,detach,dispose:disposeModel,pick,currentPick,receiver,receiverSurfaceNormal,receiverObserverFace,nearReceiver,
  opaqueSourceContact,receiverSurfaceMarks,slabGauge,wcolor,directions,isGlass,samePt,rayInk,precisePath,gridTexture,whiteSpot,whiteEdge,shapes,
  root:()=>glScene,board:()=>board,beamHeight,revision:()=>revision});
}
const api=Object.freeze({create});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root)root.OpticalWorkbenchStage=api;
})(typeof globalThis==='object'?globalThis:this);

(function(){
'use strict';
if(typeof window!=='object'||!window.document?.getElementById('optical-bench'))return;
const $ = id => document.getElementById(id);
const E = window.OpticalEngine;
if (!E) {
 if($('bench-inspector'))$('bench-inspector').hidden=false;
 $('view-hint').textContent='光学求解文件未加载。请解压完整实验室目录。';
 $('display-mode').textContent='无法求解';$('settings').textContent='未找到离线 engine.js。';
 return;
}
const B=E.bounds||{minX:-24,maxX:24,minY:-16,maxY:16};
const rad=Math.PI/180,deg=1/rad, clamp=(v,l,h)=>Math.min(h,Math.max(l,v)), snap=(v,m)=>Math.round(v/m)*m;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=window.THREE, sgn=v=>v>1e-6?'+':'', fixed=(v,n=1)=>Number.isFinite(v)?(Math.abs(v)<(0.5*10**-n)?0:v).toFixed(n):'—';
const rayY=1.32, tableDeck={thickness:.12,center:.015,overhang:.18,sheetY:.084}, Orbit=window.OpticalBenchOrbit, Guard=window.OpticalInteractionGuard;
const query=new URLSearchParams(location.search), queryPreset=query.get('preset');
const showcase=query.get('mode')==='showcase';
document.body.classList.toggle('is-showcase',showcase);
const freeBuild=$('free-build'),caseChooser=$('optical-cases'),caseTitle=$('optical-cases-title');
const freeWorkshop=!showcase&&!document.documentElement.classList.contains('lesson-embedded');
if(freeBuild&&caseChooser&&caseTitle){freeBuild.hidden=caseTitle.hidden=!freeWorkshop;caseChooser.open=!freeWorkshop;}
const buildToggle=$('toggle-build'),benchInspector=$('bench-inspector'),mirrorQuick=$('mirror-quick');
function setBuildOpen(open){
 endMirrorGrip();
 const surface=renderer&&!receiverRead?$('viewport'):null;
 const before=surface?.getBoundingClientRect();
 benchInspector.hidden=!open;
 document.body.classList.toggle('optics-editing',open);
 const after=surface?.getBoundingClientRect();
 // The responsive editor can change the live canvas size. Retire the
 // outgoing pose before any field can act on the newly sized surface.
 const resized=!!before&&!!after&&(Math.floor(before.width)!==Math.floor(after.width)||Math.floor(before.height)!==Math.floor(after.height));
 if(resized){renderedPose=null;renderedScene=null;viewReceipt=null;}
 buildToggle.setAttribute('aria-expanded',String(open));syncReplacementUI();
 if(!open&&editInOrbit){pointerEnd();editInOrbit=false;syncViewUI();queue(false);}
 if(resized)queue(false);
}
if(buildToggle&&benchInspector)buildToggle.onclick=()=>setBuildOpen(benchInspector.hidden);
const initialPreset=Object.prototype.hasOwnProperty.call(E.presets,queryPreset)?queryPreset:'dispersion';
const zoomStep=1.18;
let orbitRig={...(Orbit?.DEFAULT||{azimuth:336,elevation:31,zoom:1})}, editInOrbit=false, cameraDrag=null;
const cameraPointers=new Map();
let cameraPageActive=true;
const rigHeight=()=>preset==='focus'?4.4:1;
const beamHeight=()=>rayY*rigHeight();
const CATALOG={
 source:{name:'光源',suffix:'LIGHT',size:4,shape:'M2 11h11m-8-5h8v10H5zm9 5h9m-7-5 6-3m-6 13 6 3',paint:'#f1ac55'},
 lens:{name:'透镜',suffix:'LENS',size:9,shape:'M13 1C7 7 7 16 13 21c6-5 6-14 0-20zM1 11h6m12 0h6',paint:'#b7efef'},
 prism:{name:'棱镜',suffix:'PRISM',size:8,shape:'M2 19h22L13 2 2 19zm10-9 6 4',paint:'#b9dcd4'},
 glass:{name:'玻璃',suffix:'GLASS',size:8,shape:'M4 20V3h16v17zm2-5 10-9m-7 12 9-8',paint:'#88cfce'},
 mirror:{name:'平面镜',suffix:'MIRROR',size:10,shape:'M11 2v18m1-2 5-4m-5 0 5-4m-5 0 5-4m-5 0 5-4M2 5l8 6-8 6',paint:'#c1d9db'},
 screen:{name:'光屏',suffix:'SCREEN',size:12,shape:'M3 3h20v14H3zm10 14v4m-5 0h10M7 7h1m3 3h1m3 3h1',paint:'#f4deb4'},
 slit:{name:'狭缝',suffix:'SLIT',size:10,shape:'M10 2h6v7h-6zm0 12h6v7h-6zM1 11h21',paint:'#94a5ac'}
};
const MODE={white:'白光 · 多波长',red:'红光 · 700 nm',violet:'紫光 · 400 nm',fan:'单色光束'};
const LESSON={
 dispersion:{title:'白光落在一个点吗？',goal:'先在桌面上找棱镜和光屏。预测红、紫哪束离零点更远，再只转棱镜。',steps:['记下红光、紫光的落点和两者间距。','把棱镜从 0° 转到 −5°，光屏留在原位。','如果一色没打上屏，先看整段光路，再拉长光屏验证。'],answer:'这一预设中，同一屏上的红紫间距约从 2.08 缩到 1.39 cm。玻璃对不同波长的光有不同的折射率；落点也跟屏的位置和棱镜角度有关。'},
 focus:{title:'把屏沿光轴扫一遍',goal:'先猜焦点离透镜多少，再找光斑最窄的位置。',steps:['保留平行光束和同一片透镜。','保持 y = 0，把光屏从 x = 7 移到 4 cm，比两组光斑宽度。','把焦距调长，预测最窄处往哪边移动。'],answer:'五条平行光的落点宽度由 2.50 cm 缩到理想模型里的 0。透镜在 x = −2 cm，光屏在 x = 4 cm，所以相距一个焦距 6 cm。真实焦点不会是零直径。'},
 slab:{title:'出射光还是朝原方向吗？',goal:'保持同一入射角，只改玻璃厚度，比较出射方向与横向错开。',steps:['点俯视。实线是真实追踪光路，虚线是假设没有玻璃时的直行参照。','保持入射 30°，将玻璃厚度从 6 cm 改为 10 cm。比较两次横向错开。','回到厚度 6 cm，选光源，把朝向设为 0°。比较原来与正入射。'],answer:'光从空气进入玻璃时向法线偏折，出玻璃时再偏回。两面平行、外侧都是空气，因此出射与原入射方向平行；斜入射会发生横向位移，正入射没有位移。'},
 reflection:{title:'转一下镜面',goal:'先在俯视图找法线方向，画出入射与反射两边的角。',steps:['光源不动，先记一次入射角和反射角。','捏住镜端铜柄从 45° 转到 40°，或输入角度；比较入射角和反射角。','台面金色虚线是镜面法线。别把光线和镜面本身的夹角当作入射角。'],answer:'入射角等于反射角，角度以法线为准。入射方向不变、镜面转 5°且光线仍照在镜上时，反射方向会转 10°。'},
 tir:{title:'什么时候光出不来？',goal:'让光从高折射率玻璃射向空气。先猜，再缓慢转动玻璃里的光源。',steps:['找读数表里的「全反射」或「折射」。','固定玻璃与光屏，把内部光源朝向从 54° 改为 38°，比较它打到右侧面的第一条事件。','对照所用界面的入射角，不要把光源朝向直接当作临界角。'],answer:'从玻璃射向空气时，入射角大于临界角就发生全反射。临界角由两侧折射率决定，不是放之四海而皆准的一个度数。'}
};
const EVENT={
 reflect:'反射','mirror':'反射','reflection':'反射','mirror-grazing':'沿镜面掠过','refract':'折射','refraction':'折射','bend':'折射',
 transmit:'透射',transmission:'透射',pass:'通过',exit:'出界',boundary:'出界',end:'出界',
 screen:'落屏',hit:'落屏','source-block':'被光源挡住',tir:'全反射','slit-pass':'通过狭缝','slit-block':'被光阑遮挡','lens-rim-block':'被镜框遮挡',coincident:'同时碰到元件',corner:'命中棱角','undefined-medium':'擦着介质边界','immersed-lens':'浸在介质的透镜','total-internal-reflection':'全反射',
 lens:'透镜折转',slit:'通过狭缝',aperture:'通过狭缝',blocked:'遮挡',absorbed:'遮挡',absorb:'遮挡',escaped:'出界',limit:'追踪上限'
};
let history=[], viewMode='orbit', preset=initialPreset, activeScreen, screenPinned=false, drag=null, changing=null, lastResult, dirty=true, framePending=false;
let notifyTimer=0, renderedW=0, renderedH=0, activeControls='', renderer=null, glScene, camera, board, roomFloor, map2D, viewBox;
let renderedPose=null,renderedScene=null,receiverRead=null,receiverCamera=null,viewReceipt=null;
let scene=E.normalize(E.presets[preset]());
let selected=scene.objects.find(o=>o.type===({dispersion:'prism',focus:'screen',slab:'glass',reflection:'mirror',tir:'source'}[preset]))?.id??scene.objects[0]?.id??null;
let textures=[];
const model=window.OpticalWorkbenchStage.create({T,E,sourceAssembly:window.OpticalSourceAssembly,
 observation:window.OpticalObservation,makeCanvas:()=>document.createElement('canvas')});
const {shapes,wcolor,directions,isGlass,samePt,rayInk,precisePath,gridTexture,whiteSpot,whiteEdge}=model;
const syncModel=()=>model.setInputs(scene,preset,selected);
const receiverSurfaceMarks=d=>{syncModel();return model.receiverSurfaceMarks(d);};
const opaqueSourceContact=()=>{syncModel();return model.opaqueSourceContact();};
const opticsRef = ()=>scene.objects.find(o=>o.id===selected);
function endpoints(o){
 let p=E.outline(o);
 if(!p||!Array.isArray(p)||p.length<2){
   const {v}=directions(o), l=(o.size||4)/2;
   p=[[o.x-l*v[0],o.y-l*v[1]],[o.x+l*v[0],o.y+l*v[1]]];
 }
 return p.map(q=>Array.isArray(q)?q:[q.x,q.y]);
}
const idName=o=>CATALOG[o.type]?.name||o.type;
const partName=(o,all=scene.objects)=>{
 const same=all.filter(q=>q.type===o.type);
 return idName(o)+(same.length>1?' '+(same.findIndex(q=>q.id===o.id)+1):'');
};
function icon(type){return '<svg viewBox="0 0 26 22" aria-hidden="true"><path d="'+CATALOG[type].shape+'"/></svg>'}
function toast(s){
 const el=$('toast');el.textContent=s;el.hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>{el.hidden=true},1800);
}
function snapshot(){
 return {scene:JSON.parse(JSON.stringify(scene)),selected,preset,activeScreen,screenPinned};
}
function saveHistory(old){
 if(!old||JSON.stringify(old.scene)===JSON.stringify(scene))return;
 history.push(old);if(history.length>50)history.shift();
 $('undo').disabled=false;
}
function restore(s){
 if(orbitRig.focusAnchor&&(s.preset!==preset||!s.scene.objects.some(o=>o.id===orbitRig.focusAnchor.id))){
  const f=s.replacementView;
  // Undo an in-place swap at its unchanged, already observed comparison
  // pose. An independently chosen focus or any changed camera goes back
  // to the established overview behavior.
  const rect=$('viewport').getBoundingClientRect();
  if(f&&s.preset===preset&&viewMode==='orbit'&&cameraPageActive&&!document.hidden&&orbitRig.focusAnchor===f.after&&
      orbitRig.azimuth===f.azimuth&&orbitRig.elevation===f.elevation&&orbitRig.zoom===f.zoom&&
      Math.floor(rect.width)===f.width&&Math.floor(rect.height)===f.height){
    orbitRig={...orbitRig,focusAnchor:f.before};
  }else clearOrbitFocus();
 }
 scene=E.normalize(s.scene);selected=s.selected;activeScreen=s.activeScreen;screenPinned=s.screenPinned;preset=s.preset;
 activeControls='';syncPanel();syncLesson();queue(true);
}
function undo(){
 if(drag?.turn){pointerEnd();return;}
 endMirrorGrip();
 finish();const past=history.pop();if(!past)return;
 restore(past);$('undo').disabled=history.length===0;toast('已撤销');
}
function start(key){
 if(drag)pointerEnd();
 if(changing?.key===key)return;
 finish();changing={key,state:snapshot()};
}
function finish(){
 if(!changing)return;
 saveHistory(changing.state);changing=null;syncReplacementUI();
}
function modify(id,key,value){
 if(!editingAccess().canEditFields){refreshControls();return}
 if(!Number.isFinite(value)&&typeof value!=='string')return;
 const q=scene.objects.find(o=>o.id===id);if(!q)return;
 if(inactiveBeamWidth(q,key)){refreshControls();return}
 if(key==='f'&&Math.abs(value)<1)value=value<0?-1:1;
 if(key==='angle')value=clamp(value,-180,180);
 scene=E.normalize({version:1,objects:scene.objects.map(o=>o.id===id?{...o,[key]:value}:o)});
 refreshControls();queue(true);
}
function select(id){
 if(drag&&drag.id!==id)endMirrorGrip();
 if(!editingAccess().canSelect)return;
 const target=scene.objects.find(o=>o.id===id);
 if(!target)return;
 // An explicit click on the highlighted receiver still selects it for
 // reading if the independent screen menu has been pinned somewhere else.
 const follow=target.type==='screen'&&(activeScreen!==id||!screenPinned);
 if(id===selected&&!follow)return;
 finish();selected=id;
 if(target.type==='screen'){activeScreen=id;screenPinned=true;}
 syncPanel();queue(true);
}
function pickFree(){
 const p=[[0,0],[.15,.12],[-.25,-.22],[.25,-.30],[-.39,.34],[.36,.38],[0,-.39],[-.35,0],[.35,0]];
 const midx=(B.minX+B.maxX)/2,midy=(B.minY+B.maxY)/2;
 for(const q of p){
   const x=snap(midx+q[0]*(B.maxX-B.minX),.5),y=snap(midy+q[1]*(B.maxY-B.minY),.5);
   if(scene.objects.every(o=>Math.hypot(o.x-x,o.y-y)>4.4))return [x,y];
 }
 return [midx,midy];
}
function add(type){
 endMirrorGrip();
 if(!editingAccess().canEditFields){toast('台底只观察 · 回到台上再摆放');return}
 finish();if(scene.objects.length>=18){toast('最多摆 18 个元件，请先移除一个。');return}
 const old=snapshot(), [x,y]=pickFree(), id=Math.max(0,...scene.objects.map(o=>o.id))+1;
 let o={...(E.parts[type].defaults||{}),id,type,x,y};
 // Ordinary shelf insertion starts an instrument in a real, accessible
 // empty seat. Do not change explicit manual placement: a teacher may
 // still deliberately move a source inside a dielectric, for example.
 // Existing embedded/showcase flows and the no-Three plan fallback retain
 // their original authoring semantics.
 if(freeWorkshop&&T?.Group){
   if(receiverRead){toast('请先返回整台光具座，再添加器材');return;}
   const ready=()=>document.hasFocus?.()!==false&&replacementAccess()&&copySurfaceReady()&&
     (!renderer||(receiptCurrent('normal')&&!!physicalReceipt()));
   if(!ready()){toast('请结束当前操作，等待台面显示后再添加');return;}
   const template=E.normalize({version:1,objects:[o]}).objects[0];
   if(!template||!Number.isSafeInteger(id))return;
   const next=copyPosition(template,id,true);
   if(!next){toast('当前视角内没有可见的台内空位，请移开器材或缩小视角');return;}
   if(!ready()||JSON.stringify(old.scene)!==JSON.stringify(scene))return;
   o=next;
 }
 const candidate=E.normalize({version:1,objects:[...scene.objects,o]});
 if(freeWorkshop&&T?.Group&&(!exactCopyOf(candidate.objects.find(q=>q.id===id),o,id,o.x,o.y)||
   candidate.objects.length!==scene.objects.length+1||
   !scene.objects.every(q=>JSON.stringify(q)===JSON.stringify(candidate.objects.find(p=>p.id===q.id)))))return;
 scene=candidate;selected=id;
 if(type==='screen'){activeScreen=id;screenPinned=true;}
 saveHistory(old);syncPanel();queue(true);toast('已添加'+CATALOG[type].name+'，可拖到需要的位置');
}

const fitEps=1e-7,clearance=.015,finite=Number.isFinite;
function footprint(group,base,ignore){
 base.updateWorldMatrix(true,true);
 const inverse=base.matrixWorld.clone().invert(),out=[];
 group.traverse(o=>{
  // Hidden or temporarily unpainted physical surfaces still reserve room.
  // Only the original non-physical selection ring is deliberately omitted.
  if(o===ignore||!o.isMesh||!o.geometry?.attributes.position)return;
  const a=o.geometry.attributes.position,mat=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld),v=new T.Vector3(),points=[];
  let minY=Infinity,maxY=-Infinity;
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(mat);
   if(![v.x,v.y,v.z].every(finite))throw Error('invalid part geometry');
   minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);points.push([v.x,v.z]);
  }
  if(!points.length)return;
  const box={minX:Math.min(...points.map(p=>p[0])),maxX:Math.max(...points.map(p=>p[0])),minZ:Math.min(...points.map(p=>p[1])),maxZ:Math.max(...points.map(p=>p[1])),minY,maxY};
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),chain=seq=>{
   const h=[];
   for(const p of seq){
    if(h.length&&Math.hypot(p[0]-h.at(-1)[0],p[1]-h.at(-1)[1])<=fitEps)continue;
    while(h.length>1&&turn(h.at(-2),h.at(-1),p)<=fitEps)h.pop();
    h.push(p);
   }
   return h;
  };
  const lo=chain(points),hi=chain(points.slice().reverse()),hull=lo.length===1?lo:[...lo.slice(0,-1),...hi.slice(0,-1)];
  out.push({box,hull});
 });
 return out;
}
function occupied(a,b){
 const x=a.box,y=b.box;
 if(x.maxX+clearance<=y.minX||y.maxX+clearance<=x.minX||x.maxZ+clearance<=y.minZ||y.maxZ+clearance<=x.minZ||
    x.maxY+clearance<=y.minY||y.maxY+clearance<=x.minY)return false;
 // Separating axes from the real projected mesh envelopes. Include
 // line-shaped film edges as well as solid base footprints.
 for(const p of [a.hull,b.hull])for(let i=0;i<p.length;i++){
  const q=p[(i+1)%p.length],r=p[i],dx=q[0]-r[0],dz=q[1]-r[1],l=Math.hypot(dx,dz);
  if(l<=fitEps)continue;
  const ax=-dz/l,az=dx/l,va=a.hull.map(c=>ax*c[0]+az*c[1]),vb=b.hull.map(c=>ax*c[0]+az*c[1]);
  if(Math.max(...va)+clearance<=Math.min(...vb)||Math.max(...vb)+clearance<=Math.min(...va))return false;
 }
 return true;
}
// An explicit replacement uses the same real manufactured parts as the
// ordinary bench. Conservatively reject a new overlap or outboard envelope;
// the established free-placement controls and extensions are unchanged.
function replacementFit(next,old,comparison=null){
 let preview=null;
 try{
  const pending=E.normalize({version:1,objects:renderer?[next]:scene.objects.map(o=>o.id===old.id?next:o)});
  preview=window.OpticalWorkbenchStage.create({T,E,sourceAssembly:window.OpticalSourceAssembly,
   observation:window.OpticalObservation,makeCanvas:()=>document.createElement('canvas')});
  preview.attach(new T.Group());
  preview.apply(pending,preset,next.id);
  const base=preview.root(),part=preview.shapes.get(next.id);
  if(!part?.g||part.g.parent!==base)return '器材未能装配，原位不变';
  const proposed=footprint(part.g,base,part.ring);
  if(!proposed.length)return '器材未能装配，原位不变';
  const dx=B.maxX-B.minX,dy=B.maxY-B.minY;
  const deck=preview.board()?.children.find(m=>m.isMesh&&m.geometry?.type==='BoxGeometry'&&
    m.geometry.parameters.width===dx+2*tableDeck.overhang&&m.geometry.parameters.height===tableDeck.thickness&&
    m.geometry.parameters.depth===dy+2*tableDeck.overhang);
  if(!deck)return '器材未能装配，原位不变';
  const seat=new T.Box3().setFromObject(deck,true);
  if(proposed.some(({box:b})=>b.minX<seat.min.x-fitEps||b.maxX>seat.max.x+fitEps||
    b.minZ<seat.min.z-fitEps||b.maxZ>seat.max.z+fitEps))return '原位超出台内换件范围，请先移动器材';
  const otherStage=renderer?model:preview,actualRoot=otherStage.root();
  for(const o of scene.objects){
   if(o.id===old.id)continue;
   const mounted=otherStage.shapes.get(o.id);
   if(!mounted?.g||mounted.g.parent!==actualRoot)return '请等待当前器材显示';
   const neighbors=footprint(mounted.g,actualRoot,mounted.ring);
   if(!neighbors.length)return '请等待当前器材显示';
   if(proposed.some(a=>neighbors.some(b=>occupied(a,b))))return '原位空间不足，邻近'+partName(o)+'；请先移开器材';
  }
  // Retaining the camera is optional. The original fit and submitted
  // surface checks govern the swap, irrespective of this visual check.
  // Reuse the manufactured preview, not a synthetic new picking target.
  if(comparison)try{
   actualRoot.updateWorldMatrix(true,false);base.updateWorldMatrix(true,true);
   if(actualRoot.matrixWorld.elements.every((v,i)=>Math.abs(v-base.matrixWorld.elements[i])<=fitEps)){
    const blockers=[];
    for(const [id,m] of model.shapes)if(id!==old.id)
     m.g.traverseVisible(o=>{if(o.isMesh&&o!==m.ring)blockers.push(o);});
    model.board()?.traverseVisible(o=>{if(o.isMesh)blockers.push(o);});
    if(roomFloor?.visible)blockers.push(roomFloor);
    comparison.visible=copyVisible(part,proposed,blockers);
   }
  }catch(_){comparison.visible=false;}
  return '';
 }catch(_){return '器材未能装配，原位不变';}
 finally{preview?.dispose();}
}
function replacementAccess(){
 if(!(T?.Group&&cameraPageActive&&!document.hidden&&!receiverRead&&!drag&&!cameraDrag&&!cameraPointers.size&&!changing&&
  !dirty&&!framePending&&renderedScene===scene&&editingAccess().canEditFields&&(renderer?!$('world').hidden:!!viewBox&&!$('fallback').hidden)))return false;
 const r=$('viewport').getBoundingClientRect();
 return Math.floor(r.width)===renderedW&&Math.floor(r.height)===renderedH&&r.width>40&&r.height>40;
}
function syncReplacementUI(){
 if(!benchInspector||benchInspector.hidden)return;
 const e=$('part-replace'),b=$('part-copy'),ready=replacementAccess();if(e)e.disabled=!ready;
 if(b){b.disabled=!ready||scene.objects.length>=18||(!renderer&&copyPlanPaint?.scene!==scene);if(b.disabled)retireCopyPress();}
}
function replacePart(type,owner){
 const old=opticsRef();
 if(!old||old.id!==owner||!Object.hasOwn(CATALOG,type)||old.type===type)return;
 if(!benchInspector||benchInspector.hidden||!replacementAccess()||
    (renderer&&!drawnPhysicalPart(old.id))){toast('请结束当前操作，回到实际台面再换件');return;}
 const id=Math.max(0,...scene.objects.map(o=>o.id))+1;
 if(!Number.isSafeInteger(id))return;
 const next=E.normalize({objects:[{type,id,x:old.x,y:old.y,angle:old.angle}]}).objects[0];
 if(!next)return;
 const anchor=orbitRig.focusAnchor;
 const comparison=freeWorkshop&&renderer&&viewMode==='orbit'&&anchor?.id===old.id&&
   orbitRig.zoom>anchor.startZoom&&useMirrorStrip(old)===useMirrorStrip(next)&&
   copySurfaceReady()&&receiptCurrent('normal')?{visible:false}:null;
 const bad=replacementFit(next,old,comparison);
 if(bad){toast(bad);return;}
 if(!replacementAccess()||opticsRef()!==old||(renderer&&!drawnPhysicalPart(old.id)))return;
 const previous=snapshot();
 if(anchor?.id===old.id){
  if(comparison?.visible&&orbitRig.focusAnchor===anchor){
   // This is the SAME fixed world observation point, previously acquired
   // from a real presented face. Only its lifetime owner changes. It is
   // not a new hit, draw receipt or authorization to touch the new part.
   const after={...anchor,id:next.id};
   previous.replacementView={before:anchor,after,azimuth:orbitRig.azimuth,elevation:orbitRig.elevation,
    zoom:orbitRig.zoom,width:renderedW,height:renderedH};
   orbitRig={...orbitRig,focusAnchor:after};
  }else clearOrbitFocus();
 }
 scene=E.normalize({version:1,objects:scene.objects.map(o=>o.id===old.id?next:o)});
 selected=id;
 if(type==='screen'){activeScreen=id;screenPinned=true;}
 else if(activeScreen===old.id){activeScreen=null;screenPinned=false;}
 saveHistory(previous);syncPanel();queue(true);toast('已在原位换成'+CATALOG[type].name+' · 可以撤销');
}
// Copy and ordinary automatic shelf insertion use genuine authored
// geometry and clearance; explicit field/drag placement remains free.
function shiftedFootprint(parts,dx,dz){
 return parts.map(p=>({box:{...p.box,minX:p.box.minX+dx,maxX:p.box.maxX+dx,minZ:p.box.minZ+dz,maxZ:p.box.maxZ+dz},
  hull:p.hull.map(v=>[v[0]+dx,v[1]+dz])}));
}
function boundsOf(parts){
 const b=new T.Box3();for(const {box:p} of parts){
  b.expandByPoint(new T.Vector3(p.minX,p.minY,p.minZ));b.expandByPoint(new T.Vector3(p.maxX,p.maxY,p.maxZ));
 }return b;
}
function exactCopyOf(next,old,id,x,y){
 return next?.id===id&&next.x===x&&next.y===y&&Object.keys(old).filter(k=>!['id','x','y'].includes(k)).every(k=>next[k]===old[k])&&
  Object.keys(next).length===Object.keys(old).length;
}
function copyVisible(part,parts,blockers){
 const box=boundsOf(parts);
 if(box.isEmpty())return false;
 if(!renderer){
  const p=pt2(box.min.x,-box.min.z),q=pt2(box.max.x,-box.max.z);
  return [p,q].every(a=>a.every(finite)&&a[0]>=3&&a[0]<=renderedW-3&&a[1]>=3&&a[1]<=renderedH-3)&&
   Math.abs(q[0]-p[0])>=4&&Math.abs(q[1]-p[1])>=4;
 }
 // The actual visible camera must still accommodate the entire translated
 // envelope. Opaque existing equipment can hide an otherwise legal seat.
 const V=(x,y,z)=>new T.Vector3(x,y,z),clip=new T.Vector3();
 let L=1,R=-1,B0=1,U=-1;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  clip.copy(V(x,y,z)).project(camera);
  if(![clip.x,clip.y,clip.z].every(finite)||Math.abs(clip.x)>.98||Math.abs(clip.y)>.98||Math.abs(clip.z)>=1)return false;
  L=Math.min(L,clip.x);R=Math.max(R,clip.x);B0=Math.min(B0,clip.y);U=Math.max(U,clip.y);
 }
 if((R-L)*renderedW/2<5||(U-B0)*renderedH/2<5)return false;
 const own=[];part.g.traverseVisible(m=>{
  if(m!==part.ring&&m.isMesh&&(Array.isArray(m.material)?m.material:[m.material]).some(p=>p?.visible!==false&&p?.colorWrite!==false&&p?.opacity>0))own.push(m);
 });
 if(!own.length)return false;
 const ray=new T.Raycaster(),ndc=new T.Vector2(),hits=[];
 ray.near=camera.near;ray.far=camera.far;
 const shown=(x,y)=>{
  ray.setFromCamera(ndc.set(x,y),camera);
  const target=ray.intersectObjects(own,false).find(h=>{
   const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;
   return m?.visible!==false&&m?.colorWrite!==false&&m?.opacity>0;
  });
  if(!target)return;
  const blocked=ray.intersectObjects(blockers,false).find(h=>{
   const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material;
   return m?.visible!==false&&m?.colorWrite!==false&&m?.opacity>0&&m.transparent!==true;
  });
  if(!blocked||blocked.distance>=target.distance-fitEps)hits.push([x,y]);
 };
 for(const dx of [-.32,0,.32])for(const dy of [-.32,0,.32])shown((L+R)/2+dx*(R-L),(B0+U)/2+dy*(U-B0));
 // Thin lenses/mirrors need not fill a rectangular sampling lattice. Try
 // actual mesh centres too, never a synthetic selection ring or light ray.
 if(hits.length<3)for(const m of own.slice(0,18)){
  const g=m.geometry;if(!g?.attributes?.position)continue;
  if(!g.boundingBox)g.computeBoundingBox();
  const c=g.boundingBox.getCenter(V(0,0,0)).applyMatrix4(m.matrixWorld).project(camera);
  if([c.x,c.y,c.z].every(finite)&&Math.abs(c.z)<1)shown(c.x,c.y);
  if(hits.length>=3)break;
 }
 return hits.length>=3&&hits.some(p=>hits.some(q=>Math.hypot((p[0]-q[0])*renderedW/2,(p[1]-q[1])*renderedH/2)>=3));
}
function copyPosition(old,id,shelf=false){
 let preview=null;
 try{
  const make=(x,y)=>E.normalize({version:1,objects:[{...old,id,x,y}]}).objects[0];
  const clone=make(old.x,old.y);if(!exactCopyOf(clone,old,id,old.x,old.y))return null;
  const contents=o=>({version:1,objects:renderer?[o]:[...scene.objects,o]});
  preview=window.OpticalWorkbenchStage.create({T,E,sourceAssembly:window.OpticalSourceAssembly,observation:window.OpticalObservation,
   makeCanvas:()=>document.createElement('canvas')});
  preview.attach(new T.Group());preview.apply(contents(clone),preset,id);
  const base=preview.root(),part=preview.shapes.get(id);
  if(!part?.g||part.g.parent!==base)return null;
  const initial=footprint(part.g,base,part.ring);if(!initial.length)return null;
  const deck=preview.board()?.children.find(m=>m.isMesh&&m.geometry?.type==='BoxGeometry'&&
    m.geometry.parameters.width===B.maxX-B.minX+2*tableDeck.overhang&&m.geometry.parameters.height===tableDeck.thickness&&
    m.geometry.parameters.depth===B.maxY-B.minY+2*tableDeck.overhang);
  if(!deck)return null;
  const seat=new T.Box3().setFromObject(deck,true),otherStage=renderer?model:preview,actualRoot=otherStage.root(),all=[],blocks=[],groups=[];
  const inSeat=parts=>parts.length&&parts.every(({box:b})=>b.minX>=seat.min.x-fitEps&&b.maxX<=seat.max.x+fitEps&&b.minZ>=seat.min.z-fitEps&&b.maxZ<=seat.max.z+fitEps);
  const disjoint=(a,b)=>a.max.x+clearance<=b.min.x||b.max.x+clearance<=a.min.x||
    a.max.z+clearance<=b.min.z||b.max.z+clearance<=a.min.z||a.max.y+clearance<=b.min.y||b.max.y+clearance<=a.min.y;
  // The actual per-mesh test is unchanged. Ordinary shelf search can
  // discard a whole distant instrument before visiting its mesh hulls.
  const clashes=parts=>{
    if(!shelf)return parts.some(a=>all.some(b=>occupied(a,b)));
    const box=boundsOf(parts);
    return groups.some(g=>!disjoint(box,g.box)&&parts.some(a=>g.parts.some(b=>occupied(a,b))));
  };
  for(const o of scene.objects){
   const m=otherStage.shapes.get(o.id);
   if(!m?.g||m.g.parent!==actualRoot)return null;
   const parts=footprint(m.g,actualRoot,m.ring);if(!parts.length)return null;
   all.push(...parts);
   if(shelf)groups.push({parts,box:boundsOf(parts)});
   if(renderer)m.g.traverseVisible(p=>{if(p!==m.ring&&p.isMesh)blocks.push(p)});
  }
  if(renderer){
   // No world transform mismatch is accepted for the detached seat.
   actualRoot.updateWorldMatrix(true,false);base.updateWorldMatrix(true,false);
   if(actualRoot.matrixWorld.elements.some((v,i)=>Math.abs(v-base.matrixWorld.elements[i])>fitEps))return null;
   model.board()?.traverseVisible(p=>{if(p.isMesh)blocks.push(p)});
   if(!shelf){
     const src=otherStage.shapes.get(old.id),others=blocks.filter(o=>{for(let p=o;p;p=p.parent)if(p===src.g)return false;return true;});
     if(!copyVisible(src,footprint(src.g,actualRoot,src.ring),others))return null;
   }
  }
  const places=[],seen=new Set();
  function offer(x,y){
   if(![x,y].every(finite)||x<B.minX||x>B.maxX||y<B.minY||y>B.maxY||(!shelf&&x===old.x&&y===old.y))return;
   const k=x+','+y;if(!seen.has(k)){seen.add(k);places.push([x,y]);}
  }
  offer(...pickFree()); // preserves the established ordinary empty-shelf placement if it truly fits.
  // Bounded half-centimetre neighbourhood search, no hidden/outboard fallback.
  for(let r=.5;r<=18;r+=.5)for(let k=0;k<16;k++){
   const a=k*Math.PI/8;offer(snap(old.x+r*Math.cos(a),.5),snap(old.y+r*Math.sin(a),.5));
  }
  if(shelf){
   // The eight legacy centre candidates can all be taken while much of
   // the desk is still free. Complete the bounded search across the deck,
   // preferring the established near-centre placement over distant stock.
   const grid=[];
   for(let y=Math.ceil(B.minY);y<=B.maxY;y++)for(let x=Math.ceil(B.minX);x<=B.maxX;x++)
     grid.push([x,y]);
   grid.sort((a,b)=>(a[0]-old.x)**2+(a[1]-old.y)**2-((b[0]-old.x)**2+(b[1]-old.y)**2));
   for(const [x,y] of grid)offer(x,y);
  }
  const originalBox=shelf?boundsOf(initial):null;
  for(const [x,y] of places){
   if(shelf){
    const dx=x-old.x,dz=old.y-y;
    if(originalBox.min.x+dx<seat.min.x-fitEps||originalBox.max.x+dx>seat.max.x+fitEps||
      originalBox.min.z+dz<seat.min.z-fitEps||originalBox.max.z+dz>seat.max.z+fitEps)continue;
   }
   const prospective=make(x,y);if(!exactCopyOf(prospective,old,id,x,y))continue;
   const moved=shiftedFootprint(initial,x-old.x,old.y-y);
   if(!inSeat(moved)||clashes(moved))continue;
   part.g.position.set(x,0,-y);part.g.updateWorldMatrix(true,true);
   if(!copyVisible(part,moved,blocks))continue;
   // At its original candidate position the exact author has already
   // assembled this shelf instrument; do not repeat that work per click.
   if(shelf&&x===old.x&&y===old.y)return prospective;
   // Reassemble at the proposed actual location with the genuine author,
   // not just a numerical translation or a projected proxy.
   preview.apply(contents(prospective),preset,id);
   const final=preview.shapes.get(id);
   if(!final?.g||final.g.parent!==base)return null;
   const real=footprint(final.g,base,final.ring);
   if(inSeat(real)&&!clashes(real)&&copyVisible(final,real,blocks))return prospective;
   return null;
  }
  return null;
 }catch(_){return null;}
 finally{preview?.dispose();}
}
function copySurfaceReady(){
 const c=renderer?$('world'):$('fallback'),r=c?.getBoundingClientRect?.();
 if(!r||r.width<2||r.height<2)return false;
 for(let p=c;p&&p!==document;p=p.parentElement){
  const s=window.getComputedStyle?.(p);
  if(!s||p.hidden||s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||s.opacity==='0')return false;
 }
 if(renderer)return true;
 const old=copyPlanPaint,g=c.getContext('2d');
 return !!old&&!!g&&g.isContextLost?.()!==true&&old.canvas===c&&old.context===g&&old.scene===scene&&old.result===lastResult&&
  old.box===viewBox&&old.w===renderedW&&old.h===renderedH&&old.buffer[0]===c.width&&old.buffer[1]===c.height;
}
function copyAccess(){
 return !showcase&&!document.documentElement.classList.contains('lesson-embedded')&&!!opticsRef()&&scene.objects.length<18&&replacementAccess()&&copySurfaceReady();
}
function copyPart(owner){
 const old=opticsRef();
 if(!old||old.id!==owner||!benchInspector||benchInspector.hidden||!copyAccess()||(renderer&&!drawnPhysicalPart(old.id)))return;
 const id=Math.max(0,...scene.objects.map(o=>o.id))+1;
 if(!Number.isSafeInteger(id))return;
 const next=copyPosition(old,id);
 if(!next){toast('当前视角内未找到可见且无碰撞的台内空位，请移开器材或回到整台俯视');return;}
 if(!copyAccess()||opticsRef()!==old||(renderer&&!drawnPhysicalPart(old.id)))return;
 const before=snapshot(),candidate=E.normalize({version:1,objects:[...scene.objects,next]});
 const added=candidate.objects.find(o=>o.id===id);
 if(!exactCopyOf(added,old,id,next.x,next.y)||candidate.objects.length!==scene.objects.length+1||
  !scene.objects.every(o=>JSON.stringify(o)===JSON.stringify(candidate.objects.find(p=>p.id===o.id))))return;
 scene=candidate;selected=id;if(next.type==='screen'){activeScreen=id;screenPinned=true;}
 saveHistory(before);syncPanel();queue(true);toast('已精确复制'+CATALOG[old.type].name+'到台内空位 · 可以拖动或撤销');
}
let copyPress=null,copyFocused=true,copyPlanPaint=null;
function retireCopyPress(){copyPress=null;}
function copyButtonValid(b){
 return copyFocused&&document.hasFocus?.()!==false&&b&&b===$('part-copy')&&b.isConnected&&!b.disabled&&copyAccess()&&Number(b.dataset.copyId)===selected;
}
function copyPacket(e,p,final=false){
 const one=(s,end)=>s&&s.pointerId===p.id&&s.pointerType===p.kind&&s.isPrimary===true&&
  [s.clientX,s.clientY,s.timeStamp].every(finite)&&s.timeStamp>=p.stamp&&!s.ctrlKey&&!s.altKey&&!s.metaKey&&!s.shiftKey&&
  s.buttons===(end?0:1)&&(end?s.button===0:s.button===-1||s.button===0)&&
  s.clientX>=p.rect[0]&&s.clientX<=p.rect[0]+p.rect[2]&&s.clientY>=p.rect[1]&&s.clientY<=p.rect[1]+p.rect[3]&&
  Math.hypot(s.clientX-p.x,s.clientY-p.y)<(p.kind==='touch'?5:4);
 if(!one(e,final))return false;
 let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}
 if(!Array.isArray(samples))return false;
 let at=p.stamp;for(const s of samples){const ended=final&&s?.timeStamp===e.timeStamp&&s?.clientX===e.clientX&&s?.clientY===e.clientY&&s?.button===0&&s?.buttons===0;
  if(!one(s,ended)||s.timeStamp<at||s.timeStamp>e.timeStamp)return false;at=s.timeStamp;
 }
 p.stamp=e.timeStamp;return true;
}
function copySame(p,b){
 const r=b?.getBoundingClientRect?.();return !!r&&p?.button===b&&copyButtonValid(b)&&p.scene===scene&&p.selected===selected&&p.pose===renderedPose&&
  p.receipt===viewReceipt&&p.plan===copyPlanPaint&&p.w===renderedW&&p.h===renderedH&&[r.left,r.top,r.width,r.height].every((v,i)=>Math.abs(v-p.rect[i])<.1);
}
function bindCopy(){
 const box=$('settings');
 box.addEventListener('pointerdown',e=>{
  retireCopyPress();const b=e.target.closest?.('#part-copy');
  if(!copyButtonValid(b)||!['mouse','pen','touch'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||e.button!==0)return;
  const rect=b.getBoundingClientRect?.();if(!rect||!finite(rect.left)||!finite(rect.top)||rect.width<1||rect.height<1)return;
  const p={button:b,id:e.pointerId,kind:e.pointerType,stamp:e.timeStamp,x:e.clientX,y:e.clientY,scene,selected,
   pose:renderedPose,receipt:viewReceipt,plan:copyPlanPaint,w:renderedW,h:renderedH,rect:[rect.left,rect.top,rect.width,rect.height],ended:false};
  if(copyPacket(e,p))copyPress=p;
 });
 box.addEventListener('pointermove',e=>{if(copyPress&&(!copySame(copyPress,copyPress.button)||!copyPacket(e,copyPress)))retireCopyPress();});
 box.addEventListener('pointerup',e=>{
  const p=copyPress;if(!p)return;
  if(!copySame(p,e.target.closest?.('#part-copy'))||!copyPacket(e,p,true)){retireCopyPress();return;}
  p.ended=true;
 });
 box.addEventListener('pointercancel',retireCopyPress);
 for(const k of ['lostpointercapture','pointerleave'])box.addEventListener(k,()=>{if(copyPress&&!copyPress.ended)retireCopyPress();});
 document.addEventListener('pointerdown',e=>{if(copyPress&&(copyPress.id!==e.pointerId||!copyPress.button.contains(e.target)))retireCopyPress();},true);
 document.addEventListener('visibilitychange',retireCopyPress);window.addEventListener('blur',()=>{copyFocused=false;retireCopyPress();});
 window.addEventListener('focus',()=>{copyFocused=true;});window.addEventListener('pagehide',()=>{copyFocused=false;retireCopyPress();});
 window.addEventListener('pageshow',()=>{copyFocused=document.hasFocus?.()!==false;});window.addEventListener('resize',retireCopyPress);window.addEventListener('scroll',retireCopyPress,true);
 box.addEventListener('click',e=>{
  const b=e.target.closest?.('#part-copy'),p=copyPress;retireCopyPress();
  if(!copyButtonValid(b)||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  const pointer=e.detail===1&&p?.ended&&copySame(p,b),keyboard=e.detail===0&&document.activeElement===b&&!e.pointerType;
  if(pointer||keyboard)copyPart(Number(b.dataset.copyId));
 });
}
function replacementHTML(o){
 if(!o||showcase||document.documentElement.classList.contains('lesson-embedded')||!T?.Group)return '';
 return '<div class="param" style="grid-column:1/-1"><div class="param-head" style="flex-wrap:wrap"><div style="display:flex;align-items:center;gap:5px"><label for="part-replace">原位换件</label><select id="part-replace" style="min-height:44px" aria-label="原位换成器材" data-replace-id="'+o.id+'"><option value="">请选择器材</option>'+
   Object.keys(CATALOG).filter(k=>k!==o.type).map(k=>'<option value="'+k+'">'+CATALOG[k].name+'</option>').join('')+'</select></div><button type="button" id="part-copy" data-copy-id="'+o.id+'" style="min-height:44px;padding:4px 7px" aria-label="将选中器材的精确参数复制到台内空位" disabled>复制到空位</button></div></div>';
}
function remove(){
 endMirrorGrip();
 if(!editingAccess().canEditFields){toast('台底只观察 · 回到台上再移除');return}
 finish();const o=opticsRef();if(!o)return;
 const old=snapshot();if(orbitRig.focusAnchor?.id===o.id)clearOrbitFocus();scene=E.normalize({version:1,objects:scene.objects.filter(v=>v.id!==o.id)});
 selected=scene.objects[0]?.id??null;if(activeScreen===o.id){activeScreen=null;screenPinned=false;}saveHistory(old);
 syncPanel();queue(true);toast('已移除'+idName(o)+' · 可以撤销');
}
function openFreeWorkbench(ev){
 const reading=receiverRead,presented=viewReceipt;
 // A shown receiver has its own submitted frame instead of a bench pose.
 const currentView=()=>receiverRead===reading&&(reading?
   reading.shown&&viewReceipt===presented&&receiptCurrent('receiver'):
   !renderer||(receiptCurrent('normal')&&poseFresh()));
 if(!freeWorkshop||!freeBuild||freeBuild.hidden||document.hidden||!cameraPageActive||
    document.hasFocus?.()===false||ev.ctrlKey||ev.altKey||ev.metaKey||ev.shiftKey||
    drag||cameraDrag||cameraPointers.size||changing||dirty||framePending||
    renderedScene!==scene||!copySurfaceReady()||!currentView())return;
 const owner=scene,before=snapshot(),pristine=typeof E.presets[preset]==='function'&&
   JSON.stringify(scene.objects)===JSON.stringify(E.normalize(E.presets[preset]()).objects);
 if(scene.objects.length&&!pristine){
   if(typeof window.confirm!=='function'||!window.confirm('清空当前光路并重新搭建？可使用撤销返回原布置。'))return;
   if(scene!==owner||scene!==renderedScene||drag||cameraDrag||cameraPointers.size||changing||dirty||framePending||
      document.hidden||!cameraPageActive||!copySurfaceReady()||!currentView())return;
 }
 leaveReceiverRead();clearOrbitFocus();endMirrorGrip();
 scene=E.normalize({version:1,objects:[]});preset='free';selected=null;activeScreen=null;screenPinned=false;
 activeControls='';saveHistory(before);syncLesson();syncPanel();
 if(benchInspector?.hidden&&buildToggle)setBuildOpen(true);
 if(caseChooser?.open)caseChooser.open=false;
 queue(true);
}
function setPreset(id){
 if(typeof E.presets[id]!=='function')return;
 leaveReceiverRead();clearOrbitFocus();
 endMirrorGrip();
 finish();const old=snapshot(), next=E.normalize(E.presets[id]());scene=next;preset=id;activeScreen=null;screenPinned=false;
 const intended={dispersion:'prism',focus:'screen',slab:'glass',reflection:'mirror',tir:'source'}[id];
 selected=(next.objects.find(o=>o.type===intended)||next.objects[0])?.id??null;
 activeControls='';saveHistory(old);syncLesson();syncPanel();queue(true);
}
const CTRL={
 angle:['朝向','°',-180,180,1,0],
 x:['X','cm',B.minX,B.maxX,.1,1],
 y:['Y','cm',B.minY,B.maxY,.1,1],
 size:['尺寸','cm',.5,22,.1,1],
 f:['焦距','cm',-24,24,1,0],
 nm:['波长','nm',400,700,1,0],
 spread:['光束张角','°',0,110,1,0],
 index:['折射率 n₅₈₉','','1.01','2.15',.01,2],
 dispersion:['色散系数 B','μm²',0,.025,.001,3],
 thickness:['玻璃厚度','cm',.5,18,.1,1],
 aperture:['缝宽','cm',0,22,.1,1]
};
function controlKeys(o){
 if(!o)return [];
 if(o.type==='source')return o.mode==='fan'?['mode','angle','nm','size','spread']:['mode','angle'];
 if(o.type==='lens')return ['angle','size','f'];
 if(o.type==='prism')return ['angle','size','index','dispersion'];
 if(o.type==='glass')return ['angle','size','thickness','index','dispersion'];
 if(o.type==='slit')return ['angle','size','aperture'];
 return ['angle','size'];
}
function inactiveBeamWidth(o,key){
 if(key!=='size'||o?.type!=='source'||o.mode!=='fan')return false;
 // The engine models either a single diverging opening or several
 // parallel openings. Do not edit a latent width for a one-port emitter.
 const [first,...others]=E.sourceLaunches(o);
 return !!first&&!others.some(v=>v.p[0]!==first.p[0]||v.p[1]!==first.p[1]);
}
const beamWidthOnly='张角为 0° 的平行束才可调宽度';
function ctlLabel(o,key){
 if(key==='size')return ({source:'平行束宽度',prism:'棱边长度',glass:'玻璃长度',screen:'光屏宽度',lens:'镜片直径',mirror:'镜面宽度',slit:'挡板宽度'})[o.type]||CTRL[key][0];
 return CTRL[key][0];
}
function ctlValue(o,key){
 if(Number.isFinite(o[key]))return o[key];
 return ({size:CATALOG[o.type].size,f:8,index:1.52,thickness:3,aperture:2,nm:550,spread:0,angle:0,x:0,y:0})[key]||0;
}
const preciseSlabHeading=(o,k)=>preset==='slab'&&k==='angle'&&(o?.type==='source'||o?.type==='glass');
const preciseWrappedHeading=(o,k)=>k==='angle'&&(o?.type==='lens'||o?.type==='prism'||o?.type==='slit'||
 (o?.type==='glass'&&preciseSlabHeading(o,k)));
const preciseOpticalAngle=(o,k)=>k==='angle'&&(o?.type==='mirror'||preciseWrappedHeading(o,k)||preciseSlabHeading(o,k)||
 (preset==='reflection'&&(o?.type==='source'||o?.type==='screen'))||
 (preset==='focus'&&o?.type==='screen'));
const preciseMaterialParam=(o,k)=>(k==='index'||k==='dispersion')&&isGlass(o??{});
const preciseSlitWidth=(o,k)=>o?.type==='slit'&&(k==='size'||k==='aperture');
const preciseFocalLength=(o,k)=>o?.type==='lens'&&k==='f';
const preciseSourceSpread=(o,k)=>o?.type==='source'&&o.mode==='fan'&&k==='spread';
const preciseSourceWavelength=(o,k)=>o?.type==='source'&&o.mode==='fan'&&k==='nm';
const preciseRailPosition=(o,k)=>(o?.type==='screen'||o?.type==='lens')&&(k==='x'||k==='y');
const preciseSlabThickness=(o,k)=>preset==='slab'&&o?.type==='glass'&&k==='thickness';
// On a finite plate even a sub-grid change in the tangential length can
// switch the ray from the far face to total reflection at the short edge.
const preciseGlassLength=(o,k)=>o?.type==='glass'&&k==='size';
const preciseLensDiameter=(o,k)=>o?.type==='lens'&&k==='size';
const preciseScreenSize=(o,k)=>o?.type==='screen'&&k==='size';
const preserveTypedValue=(o,k)=>preciseMaterialParam(o,k)||preciseSlitWidth(o,k)||preciseFocalLength(o,k)||
 preciseRailPosition(o,k)||preciseSlabThickness(o,k)||preciseSourceSpread(o,k)||preciseSourceWavelength(o,k)||preciseScreenSize(o,k)||preciseLensDiameter(o,k)||preciseGlassLength(o,k);
function compactWrappedHeading(v){
 // The solver wraps prism, slit and plate headings and can store 1.6° as 1.6000000000000227.
 // Show the shortest decimal that applies that exact same stored heading.
 for(let digits=0;digits<=15;digits++){
   const shown=Number(v.toFixed(digits));
   if(((shown%360+540)%360)-180===v)return String(shown);
 }
 return String(v);
}
function ctlText(o,k){
 const v=ctlValue(o,k), shown=fixed(v,CTRL[k][5]);
 if(preciseWrappedHeading(o,k))return compactWrappedHeading(v);
 // A snap is still one decimal even when tick * .1 stores the neighboring
 // floating-point representation. Keep genuine off-grid receiver or lens positions.
 if(preciseRailPosition(o,k)&&v===Math.round(v*10)*.1)return shown;
 // Keep the ordinary display where it describes the model. A typed
 // focal length, material setting, plate thickness or slit aperture must also round trip.
 return preciseOpticalAngle(o,k)||preserveTypedValue(o,k)&&Number(shown)!==v?String(v):shown;
}
function inputHTML(o,key,omitSlider=false,prefix='',quickLabel=''){
 if(key==='mode'){
  return '<div class="param"><div class="param-head"><label for="mode-input">光源类型</label><select id="mode-input" data-attr="mode">'+Object.entries(MODE).map(([v,n])=>'<option value="'+v+'"'+(o.mode===v?' selected':'')+'>'+n+'</option>').join('')+'</select></div></div>';
 }
 const [,unit,min,max,step]=CTRL[key], val=ctlValue(o,key), label=quickLabel||ctlLabel(o,key);
 return '<div class="param"><div class="param-head"><label for="'+prefix+'p-'+key+'">'+label+'</label><div><input type="number" id="'+prefix+'p-'+key+'" data-kind="number" data-attr="'+key+'" aria-label="'+label+'数值" min="'+min+'" max="'+max+'" step="'+(preciseOpticalAngle(o,key)||preserveTypedValue(o,key)?'any':step)+'" value="'+ctlText(o,key)+'"><span class="unit">'+unit+'</span></div></div>'+
 (omitSlider?'':'<input type="range" id="'+prefix+'r-'+key+'" data-kind="range" data-attr="'+key+'" aria-label="'+label+'滑块" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">')+'</div>';
}
const useMirrorStrip=o=>!!mirrorQuick && preset==='reflection' && o?.type==='mirror' && !showcase && !document.documentElement.classList.contains('lesson-embedded');
function syncPanel(){
 const o=opticsRef(), keys=controlKeys(o), quick=useMirrorStrip(o), hold=drag?.holdQuick;
 const stamp=o?o.id+'|'+o.type+'|'+keys.join(',')+'|'+(hold?'held':quick):'empty';
 // The strip changes both the origin and the scale of the canvas. A grip
 // must keep the same frame until release, including a tap with slight jitter.
 if(mirrorQuick){
   mirrorQuick.inert=!!hold;
   if(!hold)mirrorQuick.hidden=!quick;
 }
 if(!hold)document.body.classList.toggle('has-mirror-quick',quick);
 $('part-name').textContent=o?partName(o):'还没有元件';
 $('part-indicator').textContent=o?CATALOG[o.type]?.suffix||'OPTIC':'OFF';
 $('remove').disabled=!o;$('object-count').textContent=scene.objects.length+' 个元件';
 $('objects').innerHTML=scene.objects.map(p=>'<button type="button" data-object="'+p.id+'" aria-pressed="'+(p.id===selected)+'">'+esc(partName(p))+'</button>').join('');
 if(activeControls!==stamp){
   if(mirrorQuick&&!hold)mirrorQuick.innerHTML=quick?inputHTML(o,'angle',true,'quick-','镜面朝向')+inputHTML(o,'y',true,'quick-','镜面 Y'):'';
   $('settings').innerHTML=o
    ?keys.map(k=>inputHTML(o,k)).join('')+'<div class="position">'+inputHTML(o,'x',true)+inputHTML(o,'y',true)+'</div>'+replacementHTML(o)+'<p class="hint">'+
      (o.type==='lens'?'正焦距会聚，负焦距发散。数值以 cm 为单位。':o.type==='slit'?'拖铜钮调缝宽，两刃等距；俯视或在摆器材模式下拖底座移动。只演示几何遮挡，不模拟衍射。':isGlass(o)?'朝向从 +X 轴逆时针计。n₅₈₉ 对应 589 nm；B = 0 时本元件仍折射，但不分色。':o.type==='source'?'朝向从 +X 轴逆时针计。拖动位置不会改变朝向。':'朝向从 +X 轴逆时针计；平面件的朝向代表法线。')+'</p>'
    :'<p>点下方的元件，开始搭一套光路。</p>';
   activeControls=stamp;
 }
 refreshControls();syncReplacementUI();
 const vp=$('viewport'),slit=opticsRef()?.type==='slit';
 if(renderer&&(slit||vp.dataset.slitGuide==='yes')){vp.dataset.slitGuide=slit?'yes':'no';syncViewUI();}
}
function refreshControls(){
 const o=opticsRef();if(!o)return;
 for(const e of [...$('settings').querySelectorAll('[data-attr]'),...(!drag?.holdQuick&&mirrorQuick?.querySelectorAll('[data-attr]')||[])]){
  const k=e.dataset.attr;
  if(k==='mode'){e.value=o.mode||'white';continue;}
  const exactThickness=preciseSlabThickness(o,k);
  if((preciseWrappedHeading(o,k)||preciseSlabHeading(o,k)||exactThickness)&&e.dataset.kind==='range'){
   // The thumb keeps the existing quick-adjust grid. It must not announce
   // that coarse position as the value used by the actual ray and glass.
   const scale=exactThickness?10:1;
   e.value=Math.round(ctlValue(o,k)*scale)/scale;
   const applied=ctlText(o,k)+(exactThickness?' cm（当前玻璃厚度；滑杆每格 0.1 cm）':'°（当前朝向；滑杆每格 1°）');
   e.setAttribute('aria-valuetext',applied);e.title=applied;
   continue;
  }
  const glassLength=preciseGlassLength(o,k);
  if(glassLength&&e.dataset.kind==='number'){
   e.step=Math.round(o.size*10)/10===o.size?CTRL.size[4]:'any';
   e.style.width='84px';
   e.title=ctlText(o,k)+' cm';
  }
  if((preciseScreenSize(o,k)||preciseLensDiameter(o,k)||glassLength)&&e.dataset.kind==='range'){
   // Keep the coarse thumb separate from the actual finite boundary.
   e.value=Math.round(ctlValue(o,k)*10)/10;
   const applied=ctlText(o,k)+' cm（当前'+ctlLabel(o,k)+'；滑杆每格 0.1 cm）';
   e.setAttribute('aria-valuetext',applied);e.title=applied;
   continue;
  }
  const wavelength=preciseSourceWavelength(o,k);
  if((preciseSourceSpread(o,k)||wavelength)&&e.dataset.kind==='range'){
   // The integer quick thumb cannot express a subdegree divergent fan
   // or a fractional monochromatic wavelength used by actual ray tracing.
   const v=ctlValue(o,k),thumb=Math.round(v);
   e.value=thumb;
   if(thumb!==v){
    const applied=ctlText(o,k)+(wavelength?' nm（当前波长；滑杆每格 1 nm）':'°（当前张角；滑杆每格 1°）');
    e.setAttribute('aria-valuetext',applied);e.title=applied;
   }else{e.removeAttribute('aria-valuetext');e.removeAttribute('title');}
   continue;
  }
  if(preciseFocalLength(o,k)&&e.dataset.kind==='range'){
   // The thumb is on the existing coarse 1 cm grid, not a new applied value.
   e.value=Math.round(ctlValue(o,k));
   const applied=ctlText(o,k)+' cm（当前焦距；滑杆每格 1 cm）';
   e.setAttribute('aria-valuetext',applied);e.title=applied;
   continue;
  }
  const inactive=inactiveBeamWidth(o,k);
  if(o.type==='source'&&k==='size'){
   const label=ctlLabel(o,k)+(e.dataset.kind==='number'?'数值':'滑块');
   e.disabled=inactive;
   e.setAttribute('aria-label',inactive?label+'，'+beamWidthOnly:label);
   if(inactive)e.title=beamWidthOnly;else e.removeAttribute('title');
  }
  if(!inactive&&e.dataset.kind==='number'&&e===document.activeElement)continue;
  e.value=e.dataset.kind==='number'?ctlText(o,k):ctlValue(o,k);
 }
}
function syncLesson(){
 const l=LESSON[preset],free=preset==='free';
 document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.preset===preset));
 if(caseTitle){const example=document.querySelector('[data-preset="'+preset+'"]');caseTitle.textContent=example?'课堂案例 · '+example.textContent:'课堂案例';}
 if(freeBuild)freeBuild.textContent=free?'重新搭建':'自由搭建';
 if($('optical-lesson-title'))$('optical-lesson-title').textContent=free?'模型说明':'课堂探究与模型说明';
 for(const id of ['challenge-title','challenge-goal','challenge-steps','challenge-reveal'])$(id).hidden=free;
 $('challenge-title').textContent=l?.title||'';$('challenge-goal').textContent=l?.goal||'';
 $('challenge-steps').innerHTML=(l?.steps||[]).map(s=>'<li>'+esc(s)+'</li>').join('');
 $('challenge-answer').textContent=l?.answer||'';$('challenge-reveal').open=false;
}
function view(kind){
 leaveReceiverRead();pointerEnd();cancelCamera();
 viewMode=renderer&&Orbit?kind:'top';
 if(viewMode!=='orbit')editInOrbit=false;
 syncViewUI();queue(false);
}
function syncViewUI(){
 if(receiverRead){
   for(const id of ['oblique','top','side','move-mode'])$(id).setAttribute('aria-pressed','false');
   $('move-mode').hidden=$('optic-zoom').hidden=$('orbit-status').hidden=true;
   const vp=$('viewport');vp.dataset.gesture='read';vp.dataset.access='receiver';
   vp.setAttribute('aria-label','光屏近观。看实际光斑和刻尺；Esc 返回原机位。参数仍可调整。');
   $('view-hint').textContent=receiverRead.shown?'实际光屏 · Esc 返回':'核对实际光屏与视线';
   updateReceiverUI();return;
 }
 const orbit=viewMode==='orbit'&&!!renderer, top=viewMode==='top';
 const editing=top||editInOrbit;
 const underside=orbit&&$('viewport').dataset.access==='underside';
 for(const [id,on] of [['oblique',orbit],['top',top],['side',viewMode==='side'],['move-mode',editInOrbit]]){
   $(id).setAttribute('aria-pressed',String(on));
 }
 $('move-mode').hidden=!orbit;
 $('optic-zoom').hidden=!orbit;
 $('viewport').dataset.gesture=orbit?(editing?'arrange':'orbit'):top?'arrange':'read';
 $('viewport').setAttribute('aria-label',underside?'光具座。台底只观察，方向键可转回台上。':orbit&&!editing?'光具座。拖动或按方向键旋转；加减键缩放。':'光具座。选中元件后按方向键微调；俯视可拖动器材。');
 $('view-hint').textContent=orbit?(editing?'拖动器材改变实验':showcase?'拖动转视角':'拖动旋转 · 双指或按钮缩放'):top?'俯视测量 · 拖动器材 · 方向键微调':'对着光轴教学 · 切俯视拖动器材';
 if(renderer&&opticsRef()?.type==='slit'&&!underside&&viewMode!=='side'){
  $('view-hint').textContent=(top||editing)?'拖铜钮调缝宽 · 拖底座移光阑':'拖铜钮调缝宽 · 拖空处转视角';
  const vp=$('viewport');vp.setAttribute('aria-label',vp.getAttribute('aria-label')+' 拖任一铜钮或铜刃可对称调缝，也可用缝宽数值框。');
 }else if(renderer&&preset==='reflection'&&!underside&&viewMode!=='side'){
  $('view-hint').textContent=top?'拖铜柄转镜 · 拖底座平移':editing?'拖铜柄转镜 · 拖底座平移':'拖铜柄转镜 · 拖空处转视角';
  const vp=$('viewport');vp.setAttribute('aria-label',vp.getAttribute('aria-label')+' 捏住镜端铜柄旋转；也可用角度输入框。');
 }
 syncOrbitStatus();updateReceiverUI();
}
function syncOrbitStatus(){
 const status=$('orbit-status');status.hidden=viewMode!=='orbit';
 if(status.hidden)return;
 const bearing=Orbit.angles(orbitRig);
 status.textContent=Math.round(bearing.azimuth)%360+'°  ·  俯仰 '+Math.round(bearing.elevation)+'°';
 $('zoom-out').disabled=orbitRig.zoom<=.720001;$('zoom-in').disabled=orbitRig.zoom>=3.19999;
}
function orbitBy(dx,dy){if(receiverRead)return;if(drag)pointerEnd();orbitRig=Orbit.turn(orbitRig,dx,dy);syncOrbitStatus();queue(false);}
function zoomBy(factor){if(receiverRead)return;if(drag)pointerEnd();orbitRig=Orbit.magnify(orbitRig,factor);syncOrbitStatus();queue(false);}
function clearOrbitFocus(){
 const f=orbitRig.focusAnchor;if(!f)return;
 const {focusAnchor,...base}=orbitRig;orbitRig={...base,zoom:Math.min(base.zoom,f.startZoom)};
}
function resetOrbit(){
 orbitRig={...Orbit.DEFAULT};editInOrbit=false;view('orbit');
}
const eventAngle=(e,key)=>e.event==='reflection'&&e[key]<90&&fixed(e[key])==='90.0'?'＜90':fixed(e[key]);
const metric=(label,value,unit='')=>'<div class="metric"><small>'+esc(label)+'</small><strong>'+esc(value)+(unit?'<span>'+esc(unit)+'</span>':'')+'</strong></div>';
// Every wavelength remains an original solver sample/readout. A physically
// coincident *complete* set from one white source paints one neutral spot
// on its incident face, not the last wavelength on top. Its optical history
// may be straight, reflected, or refracted; the actual arriving set decides.
const mixCaption=m=>'同点叠光 · '+m.sources.map(l=>{
 const source=scene.objects.find(o=>o.id===l.id);
 return partName(source)+(l.white?'：白光':'：'+l.waves.join(' / ')+' nm');
}).join('；');
const slabGauge=d=>{syncModel();return model.slabGauge(d);};
function emptyScreenHint(d,screen){
 // An empty selected film need not mean an empty bench. Count traced samples,
 // not painted spots: seven white-light wavelengths can share one position.
 const elsewhere=new Map();
 for(const hit of d.hits||[]){
   if(hit.id!==screen.id && Number.isFinite(hit.offset))elsewhere.set(hit.id,(elsewhere.get(hit.id)||0)+1);
 }
 if(elsewhere.size){
   const objects=d.scene.objects,lit=objects.filter(o=>o.type==='screen'&&elsewhere.has(o.id));
   if(lit.length){
     const count=lit.reduce((n,o)=>n+elsewhere.get(o.id),0);
     const who=lit.length===1?esc(partName(lit[0],objects))+' 接到':'另有 '+lit.length+' 块光屏共接到';
     return '当前光屏无落点。'+who+' '+count+' 条取样光线，可切换光屏查看。';
   }
 }
 const first=d.rays?.[0]?.segments?.at(-1);
 // Report a cause only when every sample really terminates on the same
 // fully closed aperture. A zero-width aperture elsewhere does not block the bench.
 const closed=first?.event==='slit-block'&&!d.issues?.length&&
   d.scene?.objects?.some(o=>o.id===first.id&&o.type==='slit'&&o.aperture===0)&&
   d.rays.every(r=>{
     const stop=r.segments.at(-1);
     return r.status==='slit-block'&&stop?.event==='slit-block'&&stop.id===first.id;
   });
 return closed?'没有光束落屏。光阑已闭合，这组取样光线全被挡住。':
   '没有光束落屏。俯视检查光屏是否在光路上，再旋转或拉长光屏。';
}
function updateEvidence(d){
 const screens=scene.objects.filter(x=>x.type==='screen');
 if(!screens.some(o=>o.id===activeScreen)){activeScreen=screens[0]?.id??null;screenPinned=false;}
 if(!screenPinned&&!(d.hits||[]).some(h=>h.id===activeScreen))activeScreen=(d.hits||[])[0]?.id??activeScreen;
 const screen=screens.find(o=>o.id===activeScreen);
 const observation=$('workbench-observation');
 if(observation&&window.OpticalObservation?.render){
   window.OpticalObservation.render(observation,{result:d,preset,screenId:activeScreen,selectedId:selected});
   observation.hidden=false;
   document.body.classList.add('has-compact-optics');
 }
 $('screen-select-wrap').hidden=screens.length<2;
 const screenSig=screens.map(o=>o.id+':'+partName(o)).join('|');
 if($('screen-select').dataset.sign!==screenSig){
   $('screen-select').innerHTML=screens.map(o=>'<option value="'+o.id+'">'+esc(partName(o))+'</option>').join('');
   $('screen-select').dataset.sign=screenSig;
 }
 $('screen-select').value=activeScreen??'';
 const hits=(d.hits||[]).filter(h=>h.id===activeScreen&&Number.isFinite(h.offset));
 const painted=screen?receiverSurfaceMarks(d).filter(({h})=>h.id===screen.id):[],
   bothFaces=painted.some(m=>m.facing<0)&&painted.some(m=>m.facing>0),
   faceName=f=>f<0?'正面':f>0?'背面':'—',
   faceKey=f=>f<0?'front':f>0?'back':'unknown',
   hitFaces=new Map();
 // The solver appends one screen hit in the same order as its terminal rays.
 // Retain each raw sample (even identical fan samples), not a deduplicated colour.
 if(bothFaces){
   const u=directions(screen).u,arrivals=(d.rays||[]).flatMap(r=>{
     const h=r.segments?.at(-1);
     if(h?.event!=='screen'||h.id!==screen.id||!Number.isFinite(h.offset))return [];
     return [{r,h,facing:Math.sign((h.a[0]-h.b[0])*u[0]+(h.a[1]-h.b[1])*u[1])}];
   });
   hits.forEach((h,i)=>{
     const a=arrivals[i];
     if(a?.r.source===h.source&&a.r.nm===h.nm&&a.h.b[0]===h.x&&a.h.b[1]===h.y&&a.h.offset===h.offset)
       hitFaces.set(h,a.facing);
   });
 }
 const objEvents=(d.events||[]).filter(e=>e.id===selected||(opticsRef()?.type==='source'&&e.source===selected&&e.event!=='screen'));
 const sorted=hits.slice().sort((a,b)=>a.offset-b.offset), spread=sorted.length<2?null:sorted.at(-1).offset-sorted[0].offset;
 let mm=metric('落到当前光屏',hits.length,'束')+metric(bothFaces?'两面轴向投影跨度':'最远两点间距',spread==null?'—':spread>0&&fixed(spread,2)==='0.00'?'＜0.01':fixed(spread,2),'cm');
 const last=objEvents.find(e=>e.event==='tir')||objEvents.at(0);
 // Match the existing compact focus observation's lens identity:
 // a selected lens wins, a single lens is unambiguous, and otherwise
 // no particular optical centre has been selected.
 const focusLenses=preset==='focus'?scene.objects.filter(o=>o.type==='lens'):[];
 const focusLens=focusLenses.find(o=>o.id===selected)??(focusLenses.length===1?focusLenses[0]:null);
 if(focusLenses.length&&screen)mm+=metric('光心至屏中心',focusLens?fixed(Math.hypot(screen.x-focusLens.x,screen.y-focusLens.y),2):'—','cm');
 else if(last&&Number.isFinite(last.inc))mm+=metric(partName(scene.objects.find(o=>o.id===last.id)||opticsRef())+' · '+(EVENT[last.event]||last.event),eventAngle(last,'inc'),'° 入射');
 else mm+=metric('级联光线',(d.rays||[]).length,'束');
 $('hero-metrics').innerHTML=mm;
 if(!screen){
   $('screen-plot').innerHTML='<p>台面还没有光屏。取一块光屏，再把它放在光路上。</p>';
 }else{
   const half=Math.max(.25,screen.size/2),x=off=>clamp(50+(off/half)*44,6,94);
   const axisY=bothFaces?69:27;
   const axis=[-1,-.75,-.5,-.25,0,.25,.5,.75,1].map((n,i)=>{
      const xx=x(n*half), big=i%2===0;
      return '<line x1="'+xx+'%" x2="'+xx+'%" y1="'+axisY+'" y2="'+(axisY+(big?10:5))+'" stroke="'+(i===4?(bothFaces?'#386367':'#dce8db'):'#628286')+'"'+(bothFaces&&i===4?' stroke-width="2"':'')+'/>'+
        (big?'<text x="'+xx+'%" y="'+(axisY+26)+'" fill="#42646b" text-anchor="middle" font-size="10">'+fixed(n*half,half>=6?1:2)+'</text>':'');
   }).join('');
   const spots=painted
    .sort((a,b)=>a.h.offset-b.h.offset).map(({r,h,facing,white,waves,mixed},i)=>{
     const ink=mixed?mixed.color:white?whiteEdge:wcolor(r.nm), y=bothFaces?(facing<0?22:57):12, end=bothFaces?(facing<0?32:67):25;
     return '<line x1="'+x(h.offset)+'%" x2="'+x(h.offset)+'%" y1="'+y+'" y2="'+end+'" stroke="'+ink+'" stroke-opacity=".65" stroke-width="2"/><circle cx="'+x(h.offset)+'%" cy="'+y+'" r="'+(white?4:i%3+3)+'" fill="'+(white?whiteSpot:ink)+'" fill-opacity="'+(white?1:.78)+'"'+(bothFaces?' data-receiver-face="'+faceKey(facing)+'"':'')+(mixed?' data-coincident-emitters="'+mixed.sources.length+'"':white?' stroke="'+whiteEdge+'" stroke-width="1.4" data-white-sample-count="'+waves.length+'"':'')+'><title>'+
       (bothFaces?faceName(facing)+' · ':'')+(mixed?esc(mixCaption(mixed)):white?'白光同点 · '+waves.length+' 个波长采样':esc(r.nm)+' nm')+'，'+fixed(h.offset,2)+' cm</title></circle>';
    }).join('');
   // Only the printed grid is traced; the visible metal table has an apron.
   // A finite receiving panel can straddle that boundary even with a legal centre.
   const edgeOutside=E.outline(screen).some(([x,y])=>x<B.minX-1e-8||x>B.maxX+1e-8||y<B.minY-1e-8||y>B.maxY+1e-8);
   const plot=bothFaces?'<svg height="99" aria-label="同一光屏正面、背面轴向位置，单位厘米" role="img"><rect x="6%" y="1" width="88%" height="33" rx="6" fill="#e6f1f2" stroke="#95b8be"/><rect x="6%" y="36" width="88%" height="33" rx="6" fill="#e6f1f2" stroke="#95b8be"/><text x="8%" y="12" fill="#42646b" font-size="11">正面</text><text x="8%" y="47" fill="#42646b" font-size="11">背面</text>':
     '<svg height="57" aria-label="沿光屏中心读位置，单位厘米" role="img"><rect x="6%" y="1" width="88%" height="26" rx="6" fill="#e6f1f2" stroke="#95b8be"/>';
   $('screen-plot').innerHTML=plot+axis+spots+'</svg>'+
    (hits.length?'':'<p>'+emptyScreenHint(d,screen)+'</p>')+
    (painted.some(m=>m.mixed)?'<p>同一受光面、同一点的不同光源合为一个色标。按光源等权示意，不代表实测亮度或色度。</p>':'')+
    (edgeOutside?'<p>超出网格的屏面不计入落点。</p>':'');
 }
 const dot=nm=>'<span class="dot" style="background:'+wcolor(nm)+'"></span>'+esc(nm)+' nm';
 const row=(cells)=>'<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 let data='';
 if(sorted.length){
  const sourceNames=new Map(d.scene.objects.filter(o=>o.type==='source').map(o=>[o.id,partName(o,d.scene.objects)])),
    withSource=sourceNames.size>1,firstHeading=(bothFaces?'受光面 / ':'')+(withSource?'光源 / ':'')+'波长';
  const markCaption=painted.length!==sorted.length?'<caption>'+painted.length+' 处色标 · '+sorted.length+' 条模型取样线</caption>':'';
  data+='<table aria-label="光屏读数">'+markCaption+'<thead><tr><th scope="col">'+firstHeading+'</th><th scope="col">落点 / cm</th><th scope="col">距屏中心 / cm</th></tr></thead><tbody>'+
   sorted.map(h=>row([(bothFaces?'<span data-receiver-face="'+faceKey(hitFaces.get(h))+'">'+faceName(hitFaces.get(h))+' </span>':'')+
     (withSource?'<span data-optic-source="'+h.source+'">'+esc(sourceNames.get(h.source)??'未知光源')+'</span> · ':'')+
     dot(h.nm),'('+fixed(h.x,2)+', '+fixed(h.y,2)+')',sgn(h.offset)+fixed(h.offset,2)])).join('')+'</tbody></table>';
 }
 if(objEvents.length){
  // Ordinary white-light sets span more than 20 interface events. Keep
  // the existing scroll box, bound dense scenes, and disclose an actual cut.
  const limit=64, visibleEvents=objEvents.slice(0,limit);
  const count=objEvents.length>limit?'<caption>显示前 '+visibleEvents.length+' 条，共 '+objEvents.length+' 条</caption>':'';
  data+='<table aria-label="选中元件的事件">'+count+'<thead><tr><th scope="col">选中元件</th><th scope="col">波长</th><th scope="col">入射角</th><th scope="col">出射角</th></tr></thead><tbody>'+
   visibleEvents.map(e=>row([esc(EVENT[e.event]||e.event),dot(e.nm),Number.isFinite(e.inc)?eventAngle(e,'inc')+'°':'—',Number.isFinite(e.out)?eventAngle(e,'out')+'°':'—'])).join('')+'</tbody></table>';
 }
 $('readout-table').innerHTML=data;
}
function makeThree(){
 if(!T||!Orbit||!Guard||!window.OpticalSourceAssembly?.build||!E.sourceLaunches)return false;
 try{
   const candidate=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:true,powerPreference:'high-performance'});
   renderer=candidate;renderer.setClearColor(0xe8f0f3,0);renderer.outputColorSpace=T.SRGBColorSpace;
   renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
   glScene=new T.Scene();camera=new T.OrthographicCamera(-1,1,1,-1,.1,185);
   const ambient=new T.HemisphereLight(0xf3fbff,0x889996,2.25);
   const soft=new T.DirectionalLight(0xfff3de,2.55);soft.position.set(-16,37,20);soft.castShadow=true;
   soft.shadow.mapSize.set(1024,1024);soft.shadow.camera.left=-37;soft.shadow.camera.right=37;
   soft.shadow.camera.top=28;soft.shadow.camera.bottom=-28;soft.shadow.camera.near=.7;soft.shadow.camera.far=98;
   soft.shadow.bias=-.00011;soft.shadow.normalBias=.035;soft.shadow.radius=3.3;
   const rim=new T.DirectionalLight(0xcde7ff,1.15);rim.position.set(12,11,-26);
   glScene.add(ambient,soft,rim);
   const envcanvas=document.createElement('canvas');envcanvas.width=768;envcanvas.height=384;
   const g=envcanvas.getContext('2d'),light=g.createLinearGradient(0,0,0,384);
   light.addColorStop(0,'#8ca7b8');light.addColorStop(.40,'#c2dbe6');light.addColorStop(.55,'#809cad');light.addColorStop(1,'#687582');
   g.fillStyle=light;g.fillRect(0,0,768,384);
   [[45,34,130,33,'#fdefc0'],[410,48,105,242,'#d9f9fb'],[620,104,100,15,'#ffffff'],[670,68,50,197,'#82b0c6']].forEach(r=>{g.fillStyle=r[4];g.fillRect(...r.slice(0,4))});
   const env=new T.CanvasTexture(envcanvas);env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;
   glScene.environment=env;textures.push(env);
   board=model.attach(glScene,{direct:true,maxAnisotropy:renderer.capabilities.getMaxAnisotropy(),beforeLayers:()=>{
   const plane=new T.Mesh(new T.PlaneGeometry(200,140),new T.MeshStandardMaterial({color:'#d7e4ee',roughness:.82,metalness:.14}));
   plane.rotation.x=-Math.PI/2;plane.position.y=-1.46;plane.receiveShadow=true;roomFloor=plane;glScene.add(plane);
   }});
   $('world').addEventListener('webglcontextlost',ev=>{ev.preventDefault(); fallback();queue(true);},{once:true});
   return true;
 }catch(e){console.warn('Optics 3D mode unavailable',e);renderer=null;return false;}
}
function fallback(){
 leaveReceiverRead();clearOrbitFocus();viewReceipt=null;
 if(drag)pointerEnd();
 if(renderer){try{renderer.dispose()}catch(_){}}
 renderer=null;renderedPose=null;renderedScene=null;
 model.detach();
 $('viewport').dataset.access='plan';
 $('world').hidden=true;$('fallback').hidden=false;
 $('display-mode').textContent='2D 后备视图';
 $('oblique').disabled=$('side').disabled=true;view('top');
}
function fitCamera(w,h){
 const f=Orbit.fit(orbitRig,{view:viewMode,bounds:B,beamHeight:beamHeight(),width:w,height:h});
 camera.position.set(...f.position);camera.up.set(...f.up);
 camera.lookAt(...f.target);camera.updateMatrixWorld(true);
 const access=Guard.access(T,camera,{mode:viewMode}), viewport=$('viewport');
 if(viewport.dataset.access!==access.kind){
   viewport.dataset.access=access.kind;
   if(viewMode==='orbit')viewport.setAttribute('aria-label',access.kind==='underside'?
     '光具座。台底只观察，方向键可转回台上。':
     (editInOrbit?'光具座。选中元件后可拖动微调。':'光具座。拖动或按方向键旋转；加减键缩放。')+
     (preset==='reflection'&&access.canDrag?' 镜端铜柄可拖转，也可用角度输入框。':''));
 }
 if(opticsRef()?.type==='slit'&&viewport.dataset.slitAccess!==access.kind){
   viewport.dataset.slitAccess=access.kind;syncViewUI();
 }
 $('move-mode').disabled=!access.canDrag;
 if(roomFloor)roomFloor.visible=f.showRoomFloor;
 camera.left=f.left;camera.right=f.right;
 camera.top=f.top;camera.bottom=f.bottom;camera.updateProjectionMatrix();
}
function pt3(x,y,height=beamHeight()){
 const v=new T.Vector3(x,height,-y).project(camera);
 return [(v.x+1)*renderedW/2,(-v.y+1)*renderedH/2];
}
function pt2(x,y){
 return [(x-B.minX)*viewBox.s+viewBox.left,(B.maxY-y)*viewBox.s+viewBox.top];
}
function stagePt(x,y,height=beamHeight()){return renderer?pt3(x,y,height):pt2(x,y);}
function paint2D(d,w,h){
 copyPlanPaint=null;
 const c=$('fallback'),ratio=Math.min(2,devicePixelRatio||1);
 if(c.width!==Math.round(ratio*w)||c.height!==Math.round(ratio*h)){c.width=Math.round(ratio*w);c.height=Math.round(ratio*h);}
 const g=c.getContext('2d');if(!g)return;
 g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
 const dx=B.maxX-B.minX,dy=B.maxY-B.minY,s=Math.min((w-22)/dx,(h-27)/dy);
 viewBox={left:(w-dx*s)/2,top:(h-dy*s)/2,s};
 if(!map2D)map2D=gridTexture();
 const gradient=g.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#eef5f7');gradient.addColorStop(1,'#cfdfe7');g.fillStyle=gradient;g.fillRect(0,0,w,h);
 g.strokeStyle='#60858c';g.lineWidth=2;g.strokeRect(viewBox.left-3,viewBox.top-3,dx*s+6,dy*s+6);g.drawImage(map2D,viewBox.left,viewBox.top,dx*s,dy*s);
 for(const o of scene.objects){
   const p=endpoints(o).map(q=>pt2(...q)),color=CATALOG[o.type].paint,xy=pt2(o.x,o.y),{u}=directions(o);
   g.fillStyle=color+'49';g.strokeStyle=color;g.lineWidth=2;
   g.beginPath();if(o.type==='source'){
     const {v}=directions(o), sockets=new Map(), launches=E.sourceLaunches?.(o)??[];
     for(const {nm,p:origin,d:direction} of launches){
       const key=origin.join(','), socket=sockets.get(key)??{origin,waves:new Set(),heading:[0,0]};
       socket.waves.add(nm);socket.heading[0]+=direction[0];socket.heading[1]+=direction[1];
       sockets.set(key,socket);
     }
     const emitters=[...sockets.values()], planar=(a,b)=>pt2(o.x+a*u[0]+b*v[0],o.y+a*u[1]+b*v[1]);
     const section=window.OpticalSourceAssembly, plan=section?.beamFootprint?section.describe(o,launches):null;
     function traceBody(shape){
       g.beginPath();
       shape.forEach(([a,b],i)=>i?g.lineTo(...planar(a,b)):g.moveTo(...planar(a,b)));
       g.closePath();
     }
     g.save();
     for(const pod of plan?.clusters??[]){
       const mid=-pod.mid,half=pod.width*.5;
       const shell=g.createLinearGradient(...planar(-2.58,mid),...planar(0,mid));
       shell.addColorStop(0,'#404e55');shell.addColorStop(.55,'#6e7f87');
       shell.addColorStop(.92,'#a1adb0');shell.addColorStop(1,'#354752');
       traceBody(section.beamFootprint(pod).map(([x,z])=>[x,-z]));
       // The outlined shape is the body at light height, not the wider
       // footprint of the low chassis. Keep the accent inside even at zoom.
       g.fillStyle=shell;g.fill();g.save();g.clip();
       g.strokeStyle='#203039';g.lineWidth=1;g.stroke();
       for(let i=0;i<3;i++){
         const at=-2.14+i*.28;
         traceBody([[at,mid-half*.43],[at,mid+half*.43],[at+.10,mid+half*.43],[at+.10,mid-half*.43]]);
         g.fillStyle='#2c3d45';g.fill();
       }
       g.restore();
     }
     for(const port of emitters){
       const [px,py]=port.origin,[hx,hy]=port.heading,mag=Math.hypot(hx,hy)||1;
       const spacing=Math.min(Infinity,...emitters.filter(q=>q!==port).map(q=>Math.hypot(q.origin[0]-px,q.origin[1]-py)));
       const radius=Math.min(.22,spacing*.40);
       // A small bezel behind the opening, then the optical center exactly at the core's origin.
       g.beginPath();g.fillStyle='#19252a';g.arc(...pt2(px-hx/mag*radius*.46,py-hy/mag*radius*.46),radius*s,0,Math.PI*2);g.fill();
       g.beginPath();g.fillStyle=port.waves.size>1?'#fff3d0':wcolor(port.waves.values().next().value);
       g.arc(...pt2(px,py),radius*.62*s,0,Math.PI*2);g.fill();
     }
     g.restore();g.beginPath();
   }else if(o.type==='lens'){
     p.forEach((point,i)=>i?g.lineTo(...point):g.moveTo(...point));g.stroke();
     const {v}=directions(o),planar=([a,b])=>pt2(o.x+a*u[0]+b*v[0],o.y+a*u[1]+b*v[1]);
     for(const {side,points} of E.lensHousing(o).sections){
       g.beginPath();points.forEach((point,i)=>i?g.lineTo(...planar(point)):g.moveTo(...planar(point)));
       const metal=side===-1?'#9d8053':'#474d47';
       if(points.length>2){g.closePath();g.fillStyle=metal;g.fill();}
       else{g.strokeStyle=metal;g.lineWidth=1;g.stroke();}
     }
     g.beginPath();
   }else if(o.type==='slit'){
     const {v}=directions(o),planar=(a,b)=>pt2(o.x+a*u[0]+b*v[0],o.y+a*u[1]+b*v[1]);
     for(const {kind,depth,lo,hi} of E.slitPanels(o)){
       const a=depth*.5;
       g.beginPath();g.moveTo(...planar(-a,lo));g.lineTo(...planar(a,lo));
       g.lineTo(...planar(a,hi));g.lineTo(...planar(-a,hi));g.closePath();
       g.fillStyle=kind==='rim'?'#9d7f53':'#40535b';g.fill();
     }
     g.beginPath();
   }else{
     p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));if(p.length>2){g.closePath();g.fill()}
     if(o.type==='screen')g.lineWidth=4;
   }
   g.stroke();
   if(o.id===selected){g.beginPath();g.lineWidth=1;g.strokeStyle='#ffd084';g.arc(...xy,11,0,6.284);g.stroke()}
 }
 const compare=slabGauge(d);
 if(compare?.shift>1e-12){
   g.save();
   g.strokeStyle='#2c5368';g.lineWidth=1.1;g.setLineDash([4,3]);g.beginPath();
   g.moveTo(...pt2(...compare.entry));g.lineTo(...pt2(...compare.referenceEnd));g.stroke();
   g.setLineDash([]);g.strokeStyle='#164e5d';g.lineWidth=1.4;g.beginPath();
   g.moveTo(...pt2(...compare.referenceEnd));g.lineTo(...pt2(...compare.actualPoint));g.stroke();g.restore();
 }
 // Same existing mirror teaching guide as 3D: only the selected
 // mirror's real reflection nearest its centre. Draw before the real rays.
 const mirror=opticsRef();
 if(mirror?.type==='mirror'){
   let hit;
   for(const ray of d.rays||[])for(const event of ray.segments){
     if(event.id===mirror.id&&event.event==='reflection'&&(!hit||Math.abs(event.offset)<Math.abs(hit.offset)))hit=event;
   }
   if(hit){
     const {u}=directions(mirror),[x,y]=hit.b,span=2*1.38+.14;
     g.save();g.strokeStyle='#995e0f';g.lineWidth=Math.max(1.2,.36*s);
     g.lineCap='round';g.setLineDash([.28*s,1.10*s]);g.beginPath();
     g.moveTo(...pt2(x-u[0]*span,y-u[1]*span));
     g.lineTo(...pt2(x+u[0]*span,y+u[1]*span));
     g.stroke();g.restore();
   }
 }
 const segs=new Map();
 for(const ray of d.rays||[]){
  const precise=precisePath(ray);
  for(const s of ray.segments){
   const k=samePt(s.a,s.b),d=segs.get(k), tight=precise||s.event==='source-block';
   if(d){if(d.nm!==ray.nm)d.white=true;d.precise||=tight;}
   else segs.set(k,{...s,nm:ray.nm,precise:tight});
  }
 }
 for(const s of segs.values()){
   g.lineCap=s.precise?'butt':'round';
   g.strokeStyle=T?rayInk(s.nm,s.white).getStyle():s.white?'#7b6333':wcolor(s.nm);g.lineWidth=1.2;g.shadowBlur=s.precise?0:5;g.shadowColor=g.strokeStyle;g.beginPath();
   g.moveTo(...pt2(...s.a));g.lineTo(...pt2(...s.b));g.stroke();
 }
 g.shadowBlur=0;
 for(const {r,h,white,mixed} of receiverSurfaceMarks(d)){
   g.beginPath();g.fillStyle=mixed?(T?mixed.stageColor:mixed.color):white?whiteSpot:T?rayInk(r.nm).getStyle():wcolor(r.nm);
   g.arc(...pt2(...h.b),white?3.5:2.9,0,6.284);g.fill();
   if(white){g.strokeStyle=whiteEdge;g.lineWidth=1.15;g.stroke();}
 }
 // The explicit copy action needs the actual just-painted native plan,
 // never the retained viewBox after a failed 2D context acquisition.
 copyPlanPaint={canvas:c,context:g,scene,result:d,box:viewBox,w,h,buffer:[c.width,c.height]};
}
function paintLabels(w,h){
 const reserved=[],small=w<550, active=scene.objects.find(o=>o.id===selected);
 // A table-bottom observation must not turn the ordinary object labels into
 // x-ray tags. Only inspect the existing opaque table faces in this view;
 // the usual tabletop and plan label passes have no extra intersection work.
 const underneath=renderer&&$('viewport').dataset.access==='underside';
 const sight=underneath?new T.Raycaster():null,
   opaque=underneath?board.children.filter(n=>n.isMesh&&n.visible&&!n.material.transparent):null;
 const order=[...(active?[active]:[]),...scene.objects.filter(o=>o.id!==selected)];
 let nodes=[];
 for(const o of order){
   const target=stagePt(o.x,o.y,renderer ? .46 : rayY);
   let x=clamp(target[0],37,w-37),y=clamp(target[1]+(renderer?23:-18),18,h-29);
   if(target[0]<4||target[0]>w-4||target[1]<4||target[1]>h-4)continue;
   if(sight){
     const anchor=new T.Vector3(o.x,.46,-o.y);
     sight.setFromCamera(new T.Vector2(2*target[0]/w-1,1-2*target[1]/h),camera);
     sight.far=Math.max(0,sight.ray.origin.distanceTo(anchor)-1e-5);
     if(sight.intersectObjects(opaque,false).length)continue;
   }
   if(reserved.some(p=>Math.abs(p[0]-x)<62&&Math.abs(p[1]-y)<22)){
     y-=24;if(reserved.some(p=>Math.abs(p[0]-x)<59&&Math.abs(p[1]-y)<20))continue;
   }
   if(small&&nodes.length>=4)break;
   reserved.push([x,y]);nodes.push('<span class="object-label'+(o.id===selected?' sel':'')+'" style="left:'+Math.round(x)+'px;top:'+Math.round(y)+'px">'+esc(partName(o))+'</span>');
 }
 $('labels').innerHTML=nodes.join('');
}
function ordinaryGlassNote(d){
 // The solver remains a numerical Cauchy extrapolation. Warn for the
 // material and wavelength the ray actually meets, not an unused setting.
 let most=null;
 for(const event of d.events||[]){
   const n=event.side==='入玻璃'?event.n2:event.side==='出玻璃'?event.n1:null;
   if(!Number.isFinite(n)||n>=1-4*Number.EPSILON||!Number.isFinite(event.nm))continue;
   const pane=scene.objects.find(o=>o.id===event.id);
   if(pane&&isGlass(pane)&&(!most||n<most.n))most={pane,n,nm:event.nm};
 }
 return most?partName(most.pane)+' '+most.nm+' nm 的折射率低于模型空气，不作普通玻璃对照。':'';
}
function issueNotice(d){
 const all=(d.issues||[]).map(e=>e.message).filter(Boolean),glass=ordinaryGlassNote(d);
 if(glass)all.push(glass);
 $('issues').textContent=[...new Set(all)].slice(0,2).join(' ');
 $('issues').hidden=!all.length;
}
// The close observation has its own camera, never another renderer or
// substitute screen. Only the existing actual receiving surfaces and
// their native printed scale can authorize it.
// A whole-frame triangle counter is not evidence that the authored
// instrument under a pointer was submitted. Retain the actual main-pass
// callbacks for its own meshes, without replacing any geometry or controls.
const surfaceMaterialFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
function surfaceState(mesh){
 const g=mesh.geometry,m=mesh.material,materials=Array.isArray(m)?m:[m],ink=mesh.receiverRulerTexture;
 return {g,m,materials:materials.map(v=>({v,fields:surfaceMaterialFields.map(k=>v?.[k])})),
   ink:ink?{texture:ink,map:m.map,image:ink.image,version:ink.version,source:ink.source,sourceVersion:ink.source?.version}:null,
   matrix:mesh.matrixWorld.clone(),layers:mesh.layers.mask,position:g.attributes.position?.version,
   index:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,
   size:g.index?.count??g.attributes.position?.count??0,groups:g.groups.map(v=>[v.start,v.count,v.materialIndex])};
}
function sameSurface(a,mesh){
 if(!a||a.g!==mesh.geometry||a.m!==mesh.material||!a.matrix.equals(mesh.matrixWorld)||a.layers!==mesh.layers.mask)return false;
 const g=mesh.geometry,m=Array.isArray(mesh.material)?mesh.material:[mesh.material],ink=mesh.receiverRulerTexture;
 if(a.ink&&(a.ink.texture!==ink||a.ink.map!==mesh.material.map||a.ink.image!==ink.image||a.ink.version!==ink.version||
    a.ink.source!==ink.source||a.ink.sourceVersion!==ink.source?.version))return false;
 if(a.position!==g.attributes.position?.version||a.index!==g.index?.version||a.start!==g.drawRange.start||
    a.count!==g.drawRange.count||a.size!==(g.index?.count??g.attributes.position?.count??0)||
    a.groups.length!==g.groups.length||a.materials.length!==m.length)return false;
 return a.groups.every((v,i)=>v[0]===g.groups[i].start&&v[1]===g.groups[i].count&&v[2]===g.groups[i].materialIndex)&&
   a.materials.every((v,i)=>v.v===m[i]&&surfaceMaterialFields.every((k,j)=>Object.is(v.fields[j],m[i]?.[k])));
}
function submittedCamera(cam){return {world:cam.matrixWorld.clone(),projection:cam.projectionMatrix.clone(),layers:cam.layers.mask};}
function sameSubmittedCamera(a,cam){return a.world.equals(cam.matrixWorld)&&a.projection.equals(cam.projectionMatrix)&&a.layers===cam.layers.mask;}
// The optional detail camera is read-only, but still needs the actual
// ordinary main-pass primitive of the exact authored mesh. A callback can
// surround a skipped, replaced, color-masked or incomplete direct draw.
// Collect this additional receipt only for normal free-orbit views; never
// replace or broaden the existing placement/shutter/receiver authorities.
function observeFocusDraws(cam,record,isMain){
 const gl=renderer?.getContext?.(),borrowed=[];let valid=true,packet=null;
 let mask,viewport,scissor,scissorOn,framebuffer;
 try{
  mask=Array.from(gl.getParameter(gl.COLOR_WRITEMASK));viewport=Array.from(gl.getParameter(gl.VIEWPORT));
  scissor=Array.from(gl.getParameter(gl.SCISSOR_BOX));scissorOn=gl.isEnabled(gl.SCISSOR_TEST);
  framebuffer=gl.getParameter(gl.FRAMEBUFFER_BINDING);
  if(mask.length!==4||viewport.length!==4||scissor.length!==4)throw Error('focus GL state');
 }catch(_){return ()=>false;}
 function borrow(owner,name,around){
  const d=Object.getOwnPropertyDescriptor(owner,name),original=owner[name];
  if(typeof original!=='function'||d&&!('value' in d))throw Error('focus observer unavailable');
  const watch=function(...args){return around.call(this,original,args);};
  const installed=d?{...d,value:watch}:{value:watch,configurable:true,writable:true,enumerable:false};
  if(!Reflect.defineProperty(owner,name,installed))throw Error('focus observer unavailable');
  borrowed.push({owner,name,d,watch,original});
  if(owner[name]!==watch)throw Error('focus observer changed');
 }
 function close(){
  for(const {owner,name,d,watch,original} of borrowed.slice().reverse()){
   try{
    if(owner[name]!==watch||!(d?Reflect.defineProperty(owner,name,d):Reflect.deleteProperty(owner,name))||owner[name]!==original)valid=false;
   }catch(_){valid=false;}
  }
  return valid&&!packet;
 }
 const stats=()=>{const a=renderer.info?.render;return a&&Number.isSafeInteger(a.frame)&&Number.isSafeInteger(a.calls)&&Number.isFinite(a.triangles)?[a.frame,a.calls,a.triangles]:null;};
 function safeSurface(){
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  return gl===renderer.getContext?.()&&gl.isContextLost?.()===false&&framebuffer===null&&
   mask.length===4&&mask.every(v=>v===true)&&viewport.length===4&&viewport[0]===0&&viewport[1]===0&&viewport[2]===w&&viewport[3]===h&&
   (!scissorOn||scissor.length===4&&scissor[0]<=0&&scissor[1]<=0&&scissor[0]+scissor[2]>=w&&scissor[1]+scissor[3]>=h);
 }
 function range(g,m,mesh,group,r){
  if(!r||mesh.isInstancedMesh||g!==r.state.g||m?.visible!==true||m.colorWrite!==true||!(m.opacity>0)||m.wireframe||
     g.drawRange.start!==0||g.drawRange.count<r.state.size)return null;
  let lo=0,hi=r.state.size;
  if(Array.isArray(r.state.m)){
   if(!group||!g.groups.includes(group)||r.state.m[group.materialIndex]!==m)return null;
   lo=Math.max(lo,group.start);hi=Math.min(hi,group.start+group.count);
  }else if(group!==null||m!==r.state.m)return null;
  return Number.isInteger(lo)&&Number.isInteger(hi)&&lo%3===0&&hi%3===0&&hi-lo>=3?[lo,hi]:null;
 }
 try{
  // Track actual state setters once for the frame, not synchronous GL
  // queries in every direct draw. No readPixels or second render pass.
  for(const [name,track] of [
   ['colorMask',a=>mask=a.slice(0,4)],['viewport',a=>viewport=a.slice(0,4)],['scissor',a=>scissor=a.slice(0,4)],
   ['enable',a=>{if(a[0]===gl.SCISSOR_TEST)scissorOn=true;}],['disable',a=>{if(a[0]===gl.SCISSOR_TEST)scissorOn=false;}],
   ['bindFramebuffer',a=>{if(a[0]===gl.FRAMEBUFFER||a[0]===gl.DRAW_FRAMEBUFFER)framebuffer=a[1];}]
  ])borrow(gl,name,function(original,args){const result=Reflect.apply(original,this,args);if(this===gl)track(args);else valid=false;return result;});
  for(const name of ['drawArrays','drawElements'])borrow(gl,name,function(original,args){
   const a=packet;if(a){
    a.calls++;
    const g=a.g,r=a.range;
    if(this!==gl||!safeSurface()||!isMain()||args[0]!==gl.TRIANGLES||
       (!g.index?name!=='drawArrays'||args.length!==3||args[1]!==r[0]||args[2]!==r[1]-r[0]:
        name!=='drawElements'||args.length!==4||args[1]!==r[1]-r[0]||
        args[2]!==({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[g.index.array.BYTES_PER_ELEMENT])||
        args[3]!==r[0]*g.index.array.BYTES_PER_ELEMENT))a.bad=true;
   }
   const result=Reflect.apply(original,this,args);if(a)a.completed++;return result;
  });
  borrow(renderer,'renderBufferDirect',function(original,args){
   const [c,s,g,m,mesh,group]=args,r=record.get(mesh);
   if(this!==renderer||s!==glScene||c!==cam||!isMain()||!r)return Reflect.apply(original,this,args);
   const span=range(g,m,mesh,group,r),entry=stats();
   if(!span||!entry||packet){r.focusBad=true;return Reflect.apply(original,this,args);}
   const a={g,range:span,calls:0,completed:0,bad:false};packet=a;
   try{return Reflect.apply(original,this,args);}finally{
    packet=null;const exit=stats();
    if(!a.bad&&a.calls===1&&a.completed===1&&exit&&entry[0]===exit[0]&&
       exit[1]-entry[1]===1&&exit[2]-entry[2]===(span[1]-span[0])/3&&isMain())r.focusRanges.push(span);
    else r.focusBad=true;
   }
  });
 }catch(_){valid=false;close();return ()=>false;}
 return close;
}
function drawPhysicalSurfaces(cam,measurement=null){
 glScene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
 const state=submittedCamera(cam),owners=new Map(),record=new Map(),saved=new Map();
 for(const [id,n] of shapes)n.g.traverse(mesh=>{
   if(!mesh.isMesh||mesh===n.ring)return;
   owners.set(mesh,id);record.set(mesh,{state:surfaceState(mesh),ranges:[],focusRanges:[],focusBad:false});
 });
 // Original ray spots live in the flare layer, not under the screen.
 // Only the exact same-face marks chosen by the native near plan matter.
 for(const mesh of measurement?.spots??[])if(!record.has(mesh)){
   owners.set(mesh,measurement.id);record.set(mesh,{state:surfaceState(mesh),ranges:[]});
 }
 const before=glScene.onBeforeRender,after=glScene.onAfterRender;let open=false,done=false,invalid=false;
 const mainPass=()=>!renderer.getRenderTarget||renderer.getRenderTarget()===null;
 const detailMain=()=>open&&!invalid&&mainPass()&&sameSubmittedCamera(state,cam);
 glScene.onBeforeRender=function(owner,s,c,target){
   before?.apply(this,arguments);
   if(open||done||owner!==renderer||s!==glScene||c!==cam||target!==null||!mainPass()||!sameSubmittedCamera(state,cam))invalid=true;
   open=true;
 };
 glScene.onAfterRender=function(owner,s,c){
   done=open&&!invalid&&owner===renderer&&s===glScene&&c===cam&&mainPass()&&sameSubmittedCamera(state,cam);open=false;
   after?.apply(this,arguments);
 };
 for(const [mesh,r] of record){
   const prior=mesh.onAfterRender;saved.set(mesh,prior);
   mesh.onAfterRender=function(owner,s,c,g,m,group){
     prior?.apply(this,arguments);
     if(this!==mesh||!open||invalid||owner!==renderer||s!==glScene||c!==cam||!mainPass()||
        !sameSubmittedCamera(state,cam)||!sameSurface(r.state,mesh)||g!==r.state.g||!m?.visible||!m.colorWrite||!(m.opacity>0))return;
     const whole=r.state.size;
     // An incidentally submitted subset is not a complete physical mesh.
     if(g.drawRange.start!==0||!(g.drawRange.count>=whole)||!Number.isInteger(whole)||whole<3)return;
     if(Array.isArray(mesh.material)){
       if(!group||!g.groups.includes(group)||mesh.material[group.materialIndex]!==m)return;
       const lo=Math.max(0,group.start),hi=Math.min(whole,group.start+group.count);
       if(hi-lo>=3)r.ranges.push([lo,hi]);
     }else if(group===null&&m===mesh.material)r.ranges.push([0,whole]);
   };
 }
 const endFocus=!measurement&&cam===camera&&viewMode==='orbit'?observeFocusDraws(cam,record,detailMain):()=>false;
 let focusVerified=false;
 try{renderer.render(glScene,cam);}finally{
   focusVerified=endFocus();
   glScene.onBeforeRender=before;glScene.onAfterRender=after;
   for(const [mesh,fn] of saved)mesh.onAfterRender=fn;
 }
 return done&&!invalid&&sameSubmittedCamera(state,cam)?{scene:glScene,cam,state,owners,record,focusVerified}:null;
}
function completeSurface(r,mesh){
 if(!sameSurface(r?.state,mesh))return false;
 for(let n=mesh;n;n=n.parent)if(!n.visible)return false;
 let end=0;for(const [lo,hi] of [...r.ranges].sort((a,b)=>a[0]-b[0])){
   if(lo>end)break;end=Math.max(end,hi);
 }
 return end===r.state.size&&end>=3;
}
function physicalReceipt(held=false){
 const r=viewReceipt,rect=$('viewport').getBoundingClientRect(),gl=renderer?.getContext?.(),f=r?.physical;
 if(!f||r.kind!=='normal'||(!held&&(r.scene!==scene||r.result!==lastResult))||r.renderer!==renderer||r.gl!==gl||
    f.scene!==glScene||f.cam!==camera||!sameSubmittedCamera(f.state,camera)||
    r.frame!==renderer.info?.render?.frame||gl?.isContextLost?.()!==false||r.buffer[0]!==gl.drawingBufferWidth||r.buffer[1]!==gl.drawingBufferHeight||
    !cameraPageActive||document.hidden||$('world').hidden||r.w!==Math.floor(rect.width)||r.h!==Math.floor(rect.height))return null;
 return f;
}
function drawnPhysicalHit(hit,held=false){
 const f=physicalReceipt(held),r=f?.record.get(hit.object),face=hit.faceIndex*3;
 return !!(r&&completeSurface(r,hit.object)&&Number.isInteger(hit.faceIndex)&&face>=0&&face+3<=r.state.size);
}
function drawnPhysicalPart(id,held=false){
 const f=physicalReceipt(held);if(!f)return false;
 for(const [mesh,owner] of f.owners)if(owner===id&&!mesh.receiverRulerTexture&&completeSurface(f.record.get(mesh),mesh))return true;
 return false;
}
function receiverPresentation(r){
 const f=r?.physical,m=r?.measurement,gl=renderer?.getContext?.();
 if(!f||!m||m.id!==activeScreen||f.scene!==glScene||f.cam!==receiverCamera||
    !sameSubmittedCamera(f.state,receiverCamera)||r.renderer!==renderer||r.gl!==gl||
    r.frame!==renderer.info?.render?.frame||gl?.isContextLost?.()!==false||
    r.buffer[0]!==gl.drawingBufferWidth||r.buffer[1]!==gl.drawingBufferHeight||
    !m.face?.name.startsWith('optical-receiving-film-')||!m.ruler?.receiverRulerTexture||
    m.ruler.material.map!==m.ruler.receiverRulerTexture||!m.spots.length)return false;
 const belongs=mesh=>{for(let p=mesh;p;p=p.parent)if(p===glScene)return true;return false;};
 const shownMesh=mesh=>belongs(mesh)&&completeSurface(f.record.get(mesh),mesh);
 return shownMesh(m.face)&&shownMesh(m.ruler)&&m.spots.every(mesh=>
   mesh.name==='optical-screen-spot'&&mesh.userData.screen===m.id&&shownMesh(mesh));
}
function renderReceipt(cam,w,h,kind,measurement=null){
 const gl=renderer?.getContext?.(),before=renderer?.info?.render?.frame;
 const physical=drawPhysicalSurfaces(cam,measurement);
 const report=renderer.info?.render,rect=$('viewport').getBoundingClientRect();
 return gl&&gl===renderer.getContext?.()&&gl.canvas===$('world')&&gl.isContextLost?.()===false&&
   gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&Number.isFinite(before)&&Number.isFinite(report?.frame)&&report.frame>before&&report.triangles>0&&
   Math.floor(rect.width)===w&&Math.floor(rect.height)===h?
   {kind,scene,result:lastResult,renderer,gl,w,h,physical,measurement,frame:report.frame,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}:null;
}
function receiptCurrent(kind){
 const r=viewReceipt,rect=$('viewport').getBoundingClientRect(),gl=renderer?.getContext?.();
 return !!r&&r.kind===kind&&r.scene===scene&&r.result===lastResult&&r.renderer===renderer&&r.gl===gl&&
   gl?.isContextLost?.()===false&&gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&cameraPageActive&&!document.hidden&&
   !$('world').hidden&&r.w===Math.floor(rect.width)&&r.h===Math.floor(rect.height)&&(kind!=='receiver'||receiverPresentation(r));
}
function receiverAvailable(){
 return Number.isFinite(activeScreen)&&!!model.receiver(activeScreen)?.spots.length;
}
function updateReceiverUI(){
 syncReplacementUI();
 const button=$('screen-near');if(!button)return;
 button.hidden=!renderer;button.disabled=!renderer||(!receiverRead&&(!receiptCurrent('normal')||!receiverAvailable()));
 button.setAttribute('aria-pressed',String(!!receiverRead?.shown));
 button.textContent=receiverRead?(receiverRead.shown?'返回光具座':'取消近观'):'读光屏';
 const narrowRead=freeWorkshop&&!document.fullscreenElement&&$('viewport').getBoundingClientRect().width<320;
 button.title=receiverRead?'返回原光具座机位':receiverAvailable()?(narrowRead?'查看当前模型光屏落点与数值':'看真实落点和同面刻尺'):'先使光束有效落到光屏';
}
function leaveReceiverRead(message='',redraw=false){
 if(!receiverRead)return false;
 receiverRead=null;viewReceipt=null;
 delete $('viewport').dataset.receiverRead;
 syncViewUI();if(message)toast(message);if(redraw)queue(false);return true;
}
function toggleReceiverRead(){
 if(leaveReceiverRead('',true))return;
 if(!receiptCurrent('normal')||!receiverAvailable()||!poseFresh()||dirty||framePending)return;
 const rect=$('viewport').getBoundingClientRect();
 if(rect.width<320){
   const card=$('screen-title')?.closest('details');
   if(freeWorkshop&&!document.fullscreenElement&&card){
     // Use the already-rendered model data, not a purported camera reading.
     card.open=true;$('screen-title').focus({preventScroll:true});
     card.scrollIntoView({block:'nearest',inline:'nearest'});return;
   }
   toast('视口太窄，可横屏或全屏后读光屏。');return;
 }
 const side=model.receiverObserverFace(camera,{id:activeScreen});
 if(side?.multiple&&(!side.faceName||side.revision!==model.revision())){
  toast('两面都有落点 · 先转到能看见光斑的一侧。');return;
 }
 pointerEnd();cancelCamera();finish();receiverRead={shown:false,faceName:side?.multiple?side.faceName:null};viewReceipt=null;
 $('viewport').dataset.receiverRead='pending';syncViewUI();queue(false);
}
function prepareReceiverRead(w,h){
 if(!receiverRead||!cameraPageActive||document.hidden||!receiverAvailable())return false;
 if(!receiverCamera)receiverCamera=new T.PerspectiveCamera(55,w/h,.018,185);
 let measurement=null;
 const plan=model.nearReceiver(receiverCamera,{id:activeScreen,width:w,height:h,faceName:receiverRead.faceName??null,
   onSurfaces:surfaces=>{measurement=surfaces;}});
 if(!plan||plan.revision!==model.revision()||!measurement?.face||!measurement.ruler||!measurement.spots.length)return false;
 receiverCamera.position.set(...plan.position);receiverCamera.up.set(...plan.up);
 receiverCamera.aspect=w/h;receiverCamera.fov=plan.fov;receiverCamera.near=plan.near;receiverCamera.far=plan.far;
 receiverCamera.clearViewOffset();receiverCamera.lookAt(...plan.target);receiverCamera.updateMatrixWorld(true);receiverCamera.updateProjectionMatrix();
 viewReceipt=renderReceipt(receiverCamera,w,h,'receiver',measurement);
 // A feasible camera and a successful scene counter are not a presented
 // reading. The selected film, original signed ink and every actual mark
 // of this same face must all have their own complete submissions.
 if(!receiverPresentation(viewReceipt))return false;
 receiverRead.shown=true;$('viewport').dataset.receiverRead='shown';renderedPose=null;renderedScene=scene;
 renderedW=w;renderedH=h;$('labels').innerHTML='';syncViewUI();return true;
}
function queue(retrace=false){
 dirty=dirty||retrace;if(framePending)return;
 framePending=true;
 requestAnimationFrame(()=>{
  framePending=false;
  const r=$('viewport').getBoundingClientRect();let w=Math.floor(r.width),h=Math.floor(r.height);
  if(w<40||h<40){leaveReceiverRead();viewReceipt=null;return;}
  let changed=dirty||!lastResult;
  if(changed){
    lastResult=E.trace(scene,{sourceContact:opaqueSourceContact(),mountedLensRims:true});dirty=false;updateEvidence(lastResult);issueNotice(lastResult);
  }
  if(renderer){
   try{
    let prepared=false,forceSize=false;
    if(receiverRead){
      if(renderedW!==w||renderedH!==h){
        renderer.setPixelRatio(Math.min(w>650?1.45:1.7,devicePixelRatio||1));renderer.setSize(w,h,false);
      }
      if(roomFloor)roomFloor.visible=true;
      syncModel();model.renderGeometry(lastResult,changed);prepared=true;
      let accepted=false;try{accepted=prepareReceiverRead(w,h)}catch(_){}
      if(accepted)return;
      leaveReceiverRead('当前没有可清楚近观的真实落点，已返回原机位。');
      // Releasing the observation height may immediately change the actual
      // surface. Re-read it before restoring the original camera.
      const a=$('viewport').getBoundingClientRect();w=Math.floor(a.width);h=Math.floor(a.height);forceSize=true;
      if(w<40||h<40){viewReceipt=null;return;}
    }
    if(forceSize||renderedW!==w||renderedH!==h){
      renderer.setPixelRatio(Math.min(w>650?1.45:1.7,devicePixelRatio||1));renderer.setSize(w,h,false);
    }
    fitCamera(w,h);if(!prepared){syncModel();model.renderGeometry(lastResult,changed);}
    viewReceipt=renderReceipt(camera,w,h,'normal');
    if(forceSize&&!viewReceipt){fallback();paint2D(lastResult,w,h);renderedW=w;renderedH=h;renderedScene=scene;paintLabels(w,h);updateReceiverUI();return;}
    if(!viewReceipt){
      // Geometry and camera updates alone are not a presented pose. A
      // failed frame must not authorize a fresh physical hit or label an
      // instrument that has never reached this drawing surface.
      renderedPose=null;renderedScene=null;$('labels').innerHTML='';updateReceiverUI();return;
    }
    renderedPose={mode:viewMode,orbit:orbitRig,preset};
   }catch(e){console.warn('Optics render restored as plan view',e);fallback();paint2D(lastResult,w,h);}
  }else paint2D(lastResult,w,h);
  renderedW=w;renderedH=h;renderedScene=scene;paintLabels(w,h);updateReceiverUI();
 });
}
function pixel(ev){const r=$('viewport').getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top]}
const deniedTable=Object.freeze({kind:'pending',canSelect:false,canDrag:false,canEditFields:false});
const planTable=Object.freeze({kind:'plan',canSelect:true,canDrag:true,canEditFields:true});
const receiverFields=Object.freeze({kind:'receiver',canSelect:true,canDrag:false,canEditFields:true});
function poseFresh(){
 return renderedPose?.mode===viewMode&&renderedPose.preset===preset&&(viewMode!=='orbit'||renderedPose.orbit===orbitRig);
}
function liveCanvasSizeCurrent(){
 const rect=$('viewport').getBoundingClientRect();
 return Math.floor(rect.width)===renderedW&&Math.floor(rect.height)===renderedH;
}
function editingAccess(){
 if(receiverRead)return receiverRead.shown&&receiptCurrent('receiver')?receiverFields:deniedTable;
 if(!renderer)return planTable;
 return poseFresh()&&liveCanvasSizeCurrent()?Guard.access(T,camera,{mode:viewMode}):deniedTable;
}
function inspection(p){
 if(!renderer||!poseFresh()||!liveCanvasSizeCurrent())return null;
 return Guard.inspect(T,camera,p,{width:renderedW,height:renderedH,board,mode:viewMode});
}
function worldAt(p,ctx=inspection(p)){
 if(renderer){
   return Guard.worldAt(ctx,beamHeight());
 }
 if(!viewBox)return null;
 return [B.minX+(p[0]-viewBox.left)/viewBox.s,B.maxY-(p[1]-viewBox.top)/viewBox.s];
}
function segDiff(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],r=dx*dx+dy*dy;
 const k=r?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/r,0,1):0;
 return Math.hypot(p[0]-a[0]-k*dx,p[1]-a[1]-k*dy);
}
function pick(p){
 const values=scene.objects.map(o=>{
   let q=endpoints(o).map(a=>stagePt(...a));
   if(o.type==='source'){
    const {u}=directions(o);
    q=[stagePt(o.x-u[0]*2.7,o.y-u[1]*2.7),stagePt(o.x,o.y)];
   }
   let dist=Math.min(...q.slice(1).map((b,i)=>segDiff(p,q[i],b)),Math.hypot(...stagePt(o.x,o.y).map((d,i)=>d-p[i])));
   if(q.length>2)dist=Math.min(dist,segDiff(p,q.at(-1),q[0]));
   if(o.id===selected)dist-=.75;
   return {o,dist};
 }).sort((a,b)=>a.dist-b.dist);
 return values[0]?.dist<20?values[0].o:null;
}
function frontPart(p,ctx=inspection(p),surface=null){
 if(!renderer)return viewBox?pick(p):null;
 if(!ctx?.access.canSelect)return null;
 const objects=new Map([...shapes].map(([id,v])=>[v.g,scene.objects.find(o=>o.id===id)]));
 const resolve=hit=>{
   let n=hit.object;while(n&&n.parent!==glScene)n=n.parent;
   const part=objects.get(n);return part?{part,hit}:null;
 };
 const found=Guard.frontPart(ctx,{parts:[...objects.keys()],resolve,
   fallback:()=>{const part=pick(p);return part?{part,hit:null}:null;},beamY:beamHeight()});
 if(!found)return null;
 const {part,hit}=found,body=hit&&hit.object!==shapes.get(part.id)?.ring?hit:null;
 // An unsubmitted first authored face is not a route to the back of the
 // apparatus. The original near-distance selection remains available
 // only when that apparatus itself really presented a physical mesh.
 if(body?!drawnPhysicalHit(body):!drawnPhysicalPart(part.id))return null;
 if(surface)surface.hit=body;
 return part;
}
// A deliberate tap of a visible apparatus can reveal the existing
// editor. Browsing empty space, a proximity fallback, mirror quick
// controls, showcase/embedded/fullscreen and actual drags keep their
// original compact behavior. This is not an edit authorization.
function mayRevealPart(o){
 return !!o&&renderer&&freeWorkshop&&!document.fullscreenElement&&!receiverRead&&benchInspector?.hidden&&
   !useMirrorStrip(o)&&cameraPageActive&&!document.hidden&&editingAccess().canEditFields;
}
function revealTappedPart(id){
 const o=opticsRef();
 if(o?.id!==id||!mayRevealPart(o)||drag||cameraDrag||cameraPointers.size)return;
 // A desktop grid or narrow toolbar may reflow the real canvas.
 // Do not let the outgoing paint authorize an edit in that new layout.
 renderedPose=null;renderedScene=null;viewReceipt=null;
 setBuildOpen(true);queue(false);
}
function revealTapSample(ev,start,tolerance){
 // Only the optional editor reveal is stricter than legacy selection.
 // Do not turn a modifier or an undisplayed coalesced excursion into
 // an apparently stationary tap of a physical control.
 const plain=e=>e&&e.isPrimary!==false&&(e.buttons===0||e.buttons===1)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&
   Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
   Math.hypot(...pixel(e).map((x,i)=>x-start[i]))<tolerance;
 if(!plain(ev))return false;
 if(typeof ev.getCoalescedEvents==='function')try{
   for(const e of ev.getCoalescedEvents())if(e.pointerId!==ev.pointerId||e.pointerType!==ev.pointerType||!plain(e))return false;
 }catch(_){return false;}
 return true;
}
function selectFromOrbitTap(p,start,end,plain){
 const hit={},o=frontPart(p,inspection(p),hit);
 if(!o)return;
 let reveal=false;
 if(plain&&hit.hit&&mayRevealPart(o)){
   const a={},b={},first=frontPart(start,inspection(start),a),last=frontPart(end,inspection(end),b);
   reveal=!!(a.hit&&b.hit&&first?.id===o.id&&last?.id===o.id);
 }
 // Keep the original selection (including its established fallback).
 select(o.id);
 if(reveal)revealTappedPart(o.id);
}
function drawnFocusHit(hit){
 const f=physicalReceipt(),r=f?.record.get(hit.object);
 if(!f?.focusVerified||!r||r.focusBad||!completeSurface(r,hit.object))return false;
 let end=0;for(const [lo,hi] of [...r.focusRanges].sort((a,b)=>a[0]-b[0])){if(lo>end)break;end=Math.max(end,hi);}
 return end===r.state.size&&end>=3;
}
function acquireOrbitFocus(p){
 if(!renderer||receiverRead||viewMode!=='orbit'||editInOrbit||drag||cameraDrag||cameraPointers.size||
    dirty||framePending||!cameraPageActive||document.hidden||!poseFresh()||renderedScene!==scene||orbitRig.zoom>=Orbit.ZOOM.max)return null;
 const ctx=inspection(p),surface={};if(!ctx?.access.canSelect||!ctx.raycaster)return null;
 const part=frontPart(p,ctx,surface);if(!part||!surface.hit||!drawnFocusHit(surface.hit))return null;
 // No proximity fallback, selection ring, table, or hidden part may steer
 // a detail view. Both the original presented face and the model's real
 // foremost solid agree on the same actual object/position.
 const real=model.pick(ctx.raycaster,{opaqueRoots:roomFloor?[roomFloor]:[]});
 if(!real||!model.currentPick(real)||real.id!==part.id||real.object!==surface.hit.object||
    real.point.distanceTo(surface.hit.point)>1e-6)return null;
 return {id:part.id,point:real.point.toArray(),startZoom:orbitRig.zoom};
}
function capture(p){
 const el=$('viewport');el.focus({preventScroll:true});
 try{el.setPointerCapture(p)}catch(_){}
 syncReplacementUI();
}
function cancelCamera(){
 const el=$('viewport'),ids=[...cameraPointers.keys()];
 cameraPointers.clear();cameraDrag=null;el.classList.remove('orbit-drag');
 for(const id of ids)if(el.hasPointerCapture?.(id))try{el.releasePointerCapture(id)}catch(_){}
 syncReplacementUI();
}
// The camera-only gesture owns its visible frame and its actual pointer(s).
// A camera move may advance orbitRig itself, but another view, model edit,
// wheel/key orbit or changed viewport invalidates the old owner.
function cameraFrame(d){
 const r=$('viewport').getBoundingClientRect(),q=d?.frame;
 return !!d&&cameraPageActive&&!document.hidden&&!$('world').hidden&&
   viewMode==='orbit'&&!editInOrbit&&renderer===d.renderer&&preset===d.preset&&
   scene===d.scene&&selected===d.selected&&orbitRig===d.rig&&d.dpr===(devicePixelRatio||1)&&
   !!q&&r.width>0&&r.height>0&&q[0]===r.left&&q[1]===r.top&&q[2]===r.width&&q[3]===r.height;
}
function cameraIdentity(owner,ev){
 return !!owner&&owner.device===ev.pointerType&&owner.primary===(ev.isPrimary!==false)&&
   Number.isFinite(ev.timeStamp)&&ev.timeStamp>=owner.time;
}
function cameraEvent(owner,ev,release=false){
 if(!cameraIdentity(owner,ev))return null;
 return cameraFrame(cameraDrag)&&$('viewport').hasPointerCapture?.(ev.pointerId)&&
   Number.isFinite(ev.clientX)&&Number.isFinite(ev.clientY)&&
   (release?ev.button===0&&ev.buttons===0:
    owner.device==='mouse'?ev.buttons===1:Number.isFinite(ev.buttons)&&!!(ev.buttons&1));
}
function advanceCameraPointer(owner,p,ev,terminal=false){
 if(cameraDrag.revealTap&&!revealTapSample(ev,cameraDrag.start,2))cameraDrag.revealTap=false;
 const prev=owner.point,second=[...cameraPointers].find(([id])=>id!==ev.pointerId)?.[1]?.point;
 if(second){
  if(!terminal){
   const length=q=>Math.hypot(q[0]-second[0],q[1]-second[1]);
   if(length(prev)>1)zoomBy(length(p)/length(prev));
  }
 }else if((!terminal||!cameraDrag.hadPinch)&&
    (cameraDrag.moved||Math.hypot(p[0]-cameraDrag.start[0],p[1]-cameraDrag.start[1])>=2)){
   cameraDrag.moved=true;
   if(!terminal||p[0]!==prev[0]||p[1]!==prev[1])orbitBy((p[0]-prev[0])*.5,(prev[1]-p[1])*.4);
 }
 owner.point=p;owner.time=ev.timeStamp;cameraDrag.rig=orbitRig;
}
// The pointer must actually see and hit the copper grip. Neither a
// screen-space halo, a hidden knob, nor the ordinary selection fallback
// can take the camera. Use the plane of the touched surface, not beamY.
function startSlitTravel(ev,p){
 if(!renderer||cameraPointers.size)return false;
 const ctx=inspection(p);if(!ctx?.access.canDrag||!ctx.raycaster)return false;
 const targets=[],owner=new Map();
 for(const [id,n] of shapes)if(n.fitSlit)for(const [grip,side] of n.slitGrips){targets.push(grip);owner.set(grip,{id,side});}
 if(!targets.length||!ctx.raycaster.intersectObjects(targets,false).length)return false;
 const bodies=[];for(const n of shapes.values())n.g.traverseVisible(m=>{if(m.isMesh)bodies.push(m);});
 const hit=Guard.frontPart(ctx,{parts:bodies,resolve:h=>h.object.isMesh?h:null}),item=hit&&owner.get(hit.object);
 if(!item)return false;
 // A real aperture grip must not turn an unheld hand into a camera or
 // object gesture. Its ownership is established only by actual capture.
 if(!cameraPageActive||document.hidden||$('world').hidden||ev.isPrimary===false||
    !['mouse','touch','pen'].includes(ev.pointerType)||!Number.isFinite(ev.pointerId)||!Number.isFinite(ev.timeStamp)||
    !mirrorPrimarySample(ev)||!drawnPhysicalHit(hit)){ev.preventDefault();return true;}
 const active=document.activeElement;if(active?.dataset?.kind==='number'&&active.blur)active.blur();
 if(dirty){ev.preventDefault();return true;}
 const o=scene.objects.find(x=>x.id===item.id);if(!o||o.type!=='slit')return false;
 const rect=$('viewport').getBoundingClientRect(),holdQuick=useMirrorStrip(o)!==useMirrorStrip(opticsRef());
 drag={turn:true,aperture:true,id:item.id,holdQuick,side:item.side,pointer:ev.pointerId,start:null,x0:p[0],y0:p[1],moved:false,
       surface:{object:hit.object,face:hit.faceIndex},
       level:hit.point.y,origin:[hit.point.x,-hit.point.z],sine:Math.sin(o.angle*rad),cosine:Math.cos(o.angle*rad),
       width:o.aperture,limit:o.size,frame:[rect.left,rect.top,rect.width,rect.height],camera:orbitRig,view:viewMode,
       device:ev.pointerType,time:ev.timeStamp};
 select(item.id);finish();drag.start=snapshot();
 capture(ev.pointerId);if(!$('viewport').hasPointerCapture?.(ev.pointerId)){pointerEnd();ev.preventDefault();return true;}
 $('viewport').classList.add('dragging');ev.preventDefault();return true;
}
function heldSlitSurface(turn){
 const frame=physicalReceipt(true),part=shapes.get(turn.id),surface=turn.surface;
 if(!frame||!part||!surface)return false;
 const mesh=surface.object;
 // Confirm the actual held member in the latest completed normal frame.
 // Rapid samples before the next RAF still own their last presented mesh.
 if(part.slitGrips.get(mesh)===turn.side&&frame.owners.get(mesh)===turn.id){
   const rec=frame.record.get(mesh);
   return completeSurface(rec,mesh)&&(surface.face===null||
     Number.isInteger(surface.face)&&surface.face>=0&&surface.face*3+3<=rec.state.size);
 }
 // At the mechanical full-open stop the authored brass blade is removed,
 // not simply absent from a render. Only the same jaw's actually submitted
 // persistent copper thumb can carry that already captured gesture.
 const drawn=viewReceipt?.scene?.objects.find(o=>o.id===turn.id);
 if(mesh.name!=='slit-brass-jamb'||mesh.parent||part.slitGrips.has(mesh)||
    drawn?.type!=='slit'||drawn.size!==turn.limit||drawn.aperture!==drawn.size)return false;
 for(const [thumb,side] of part.slitGrips){
   if(side!==turn.side||thumb.name!=='slit aperture thumb'||frame.owners.get(thumb)!==turn.id||
      !completeSurface(frame.record.get(thumb),thumb))continue;
   turn.surface={object:thumb,face:null};return true;
 }
 return false;
}
function slitGripEvent(turn,ev,release=false){
 if(!turn?.aperture||ev.pointerId!==turn.pointer)return false;
 // A secondary button can arrive as pointermove while the primary is
 // still held. Cancel both jaws at that sample, before retracing the rays.
 const sample=heldGripSample(turn,ev,release);
 return sample===true?heldSlitSurface(turn):sample;
}
function slideHeldSlit(ev,p){
 if(!sameMirrorFrame(drag)){pointerEnd();return;}
 if(!drag.moved&&Math.hypot(p[0]-drag.x0,p[1]-drag.y0)<1.35)return;
 const q=Guard.worldAt(inspection(p),drag.level);if(!q)return;
 // Measure travel along local +Z only; +Z maps to minus the table's
 // second axis. Both opposed edges move, so the change in clear width is 2d.
 const along=(q[0]-drag.origin[0])*drag.sine-(q[1]-drag.origin[1])*drag.cosine,
       tenths=Math.round(20*along*drag.side),next=tenths===0?drag.width:clamp(Number((drag.width+tenths/10).toFixed(12)),0,drag.limit);
 if(next===opticsRef()?.aperture)return;
 drag.moved=true;const start=drag.start.scene;
 scene=E.normalize(next===drag.width?start:{version:1,objects:start.objects.map(o=>o.id===drag.id?{...o,aperture:next}:o)});
 refreshControls();queue(true);ev.preventDefault();
}
function startMirrorTurn(ev,p){
 if(!renderer||cameraPointers.size)return false;
 const ctx=inspection(p);if(!ctx?.access.canDrag||!ctx.raycaster)return false;
 const grips=[],owner=new Map();
 for(const [id,n] of shapes)for(const m of n.turnTargets){grips.push(m);owner.set(m,id);}
 if(!grips.length)return false;
 const hit=ctx.raycaster.intersectObjects(grips,false)[0];
 if(!hit)return false;
 const parts=[];
 for(const n of shapes.values())n.g.traverseVisible(m=>{if(m.isMesh)parts.push(m);});
 const first=Guard.frontPart(ctx,{parts,resolve:h=>h.object.isMesh?h:null});
 if(!first||owner.get(first.object)!==owner.get(hit.object))return false;
 const id=owner.get(first.object),o=scene.objects.find(q=>q.id===id);
 if(!o||Math.hypot(first.point.x-o.x,-first.point.z-o.y)<.20)return false;
 // Once the actual brass owns the hit, never reinterpret an invalid
 // secondary/stale grip as a camera pan or ordinary equipment move.
 if(!cameraPageActive||document.hidden||$('world').hidden||ev.isPrimary===false||
    !['mouse','touch','pen'].includes(ev.pointerType)||!Number.isFinite(ev.pointerId)||!Number.isFinite(ev.timeStamp)||
    !p.every(Number.isFinite)||!mirrorPrimarySample(ev)||!drawnPhysicalHit(first)){ev.preventDefault();return true;}
 const field=document.activeElement;
 if(field?.dataset?.kind==='number'&&field?.blur)field.blur();
 // An input commit (including that blur) can precede its first rendered
 // frame. A hit on the outgoing visible clip is not a grip on the new one.
 if(dirty){ev.preventDefault();return true;}
 // Selecting a mirror can open the quick strip and move the canvas
 // underneath a stationary hand. Defer that layout until pointerEnd,
 // keeping both the original projection and the actual contacted face.
 const a=Math.atan2(-first.point.z-o.y,first.point.x-o.x),rect=$('viewport').getBoundingClientRect(),
       holdQuick=useMirrorStrip(o)!==useMirrorStrip(opticsRef());
 drag={turn:true,id,holdQuick,contact:first,pointer:ev.pointerId,start:null,x0:p[0],y0:p[1],moved:false,
       level:first.point.y,a,oldAngle:o.angle,x:o.x,y:o.y,
       frame:[rect.left,rect.top,rect.width,rect.height],camera:orbitRig,view:viewMode,
       device:ev.pointerType,time:ev.timeStamp};
 select(id);finish();drag.start=snapshot();
 capture(ev.pointerId);
 if(!$('viewport').hasPointerCapture?.(ev.pointerId)){pointerEnd();ev.preventDefault();return true;}
 $('viewport').classList.add('dragging');ev.preventDefault();return true;
}
function mirrorPrimarySample(ev){return ev.buttons===1&&(ev.button===-1||ev.button===0);}
function mirrorGripIdentity(turn,ev){
 return !!turn&&ev.pointerId===turn.pointer&&ev.pointerType===turn.device&&ev.isPrimary!==false&&
   Number.isFinite(ev.timeStamp)&&ev.timeStamp>=turn.time;
}
function mirrorGripEvent(turn,ev,release=false){
 if(!turn||turn.aperture||!turn.turn||ev.pointerId!==turn.pointer)return false;
 return heldGripSample(turn,ev,release);
}
function heldGripSample(turn,ev,release){
 // A late or different hand cannot steer or retire a newer grip. A real
 // captured primary chord, however, ends the trial; it cannot resume
 // merely because its secondary button was released before pointerup.
 if(!mirrorGripIdentity(turn,ev))return null;
 if(!cameraPageActive||document.hidden||$('world').hidden||!sameMirrorFrame(turn)||!$('viewport').hasPointerCapture?.(turn.pointer)||
    !Number.isFinite(ev.clientX)||!Number.isFinite(ev.clientY))return false;
 if(release)return ev.button===0&&ev.buttons===0;
 if(!mirrorPrimarySample(ev))return false;
 if(typeof ev.getCoalescedEvents==='function'){
  try{if(ev.getCoalescedEvents().some(q=>mirrorGripIdentity(turn,q)&&!mirrorPrimarySample(q)))return false;}
  catch(_){return false;}
 }
 return true;
}
function sameMirrorFrame(turn){
 const rect=$('viewport').getBoundingClientRect(),q=turn.frame;
 return renderer&&turn.view===viewMode&&(viewMode!=='orbit'||turn.camera===orbitRig)&&
   (!turn.contact||drawnPhysicalHit(turn.contact,true))&&
   q[0]===rect.left&&q[1]===rect.top&&q[2]===rect.width&&q[3]===rect.height;
}
function rotateHeldMirror(ev,p){
 if(!sameMirrorFrame(drag)){pointerEnd();return;}
 if(!drag.moved&&Math.hypot(p[0]-drag.x0,p[1]-drag.y0)<1.35)return;
 const q=Guard.worldAt(inspection(p),drag.level);
 if(!q||Math.hypot(q[0]-drag.x,q[1]-drag.y)<.20)return;
 const a=Math.atan2(q[1]-drag.y,q[0]-drag.x)-drag.a,
   delta=Math.round(Math.atan2(Math.sin(a),Math.cos(a))*deg*2)/2;
 let next=drag.oldAngle+delta;
 if(next>=180)next-=360;else if(next< -180)next+=360;
 if(next===opticsRef()?.angle)return;
 drag.moved=true;const start=drag.start.scene;
 scene=E.normalize(next===drag.oldAngle?start:{version:1,
   objects:start.objects.map(o=>o.id===drag.id?{...o,angle:next}:o)});
 refreshControls();queue(true);ev.preventDefault();
}
// Whole-equipment placement has a separate lease from turning the copper
// mirror handle or slit adjuster. CSS scroll, resize or a new optical
// setup must not turn old pointer coordinates into new model positions.
function samePlacementFrame(d){
 const r=$('viewport').getBoundingClientRect(),q=d.frame;
 return cameraPageActive&&!document.hidden&&d.renderer===renderer&&d.view===viewMode&&d.preset===preset&&
   d.edit===editInOrbit&&(viewMode!=='orbit'||d.camera===orbitRig)&&d.dpr===(devicePixelRatio||1)&&
   q[0]===r.left&&q[1]===r.top&&q[2]===r.width&&q[3]===r.height&&
   r.width>0&&r.height>0&&Math.floor(r.width)===renderedW&&Math.floor(r.height)===renderedH&&
   !(renderer?$('world'):$('fallback')).hidden;
}
function placementEvent(d,ev,release=false){
 if(Number.isFinite(d.time)&&Number.isFinite(ev.timeStamp)&&ev.timeStamp<d.time)return null;
 return samePlacementFrame(d)&&$('viewport').hasPointerCapture?.(d.pointer)&&
   (!renderer||(d.surface?.hit?drawnPhysicalHit(d.surface.hit,true):drawnPhysicalPart(d.id,true)))&&
   ev.isPrimary!==false&&ev.pointerType===d.device&&
   (release?ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0):
     !Number.isFinite(ev.buttons)||!!(ev.buttons&1));
}
function pointerStart(ev){
 if(!cameraPageActive||receiverRead||ev.button!==0||drag)return;
 // Recover a missed frame without reusing the press as a new grip. A
 // later press can acquire the actually presented geometry. An existing
 // camera gesture retains its separate pointer/viewport contract.
 if(renderer&&!cameraPointers.size&&!poseFresh()){queue(false);return;}
 const p=pixel(ev);
 if(startSlitTravel(ev,p)||startMirrorTurn(ev,p))return;
 if(viewMode==='orbit'&&!editInOrbit&&renderer&&!ev.shiftKey){
  const device=ev.pointerType,primary=ev.isPrimary!==false,rect=$('viewport').getBoundingClientRect();
  if(!cameraPageActive||document.hidden||$('world').hidden||!Number.isFinite(ev.pointerId)||!Number.isFinite(ev.timeStamp)||
     !p.every(Number.isFinite)||!['mouse','touch','pen'].includes(device)||cameraPointers.has(ev.pointerId)||
     (device==='mouse'?ev.buttons!==1:!Number.isFinite(ev.buttons)||!(ev.buttons&1))||cameraPointers.size>=2)return;
  if(!cameraPointers.size){
   if(!primary||!poseFresh()||renderedScene!==scene||Math.floor(rect.width)!==renderedW||Math.floor(rect.height)!==renderedH)return;
   cameraDrag={start:p,revealTap:revealTapSample(ev,p,2),moved:false,hadPinch:false,renderer,preset,scene,selected,rig:orbitRig,
     frame:[rect.left,rect.top,rect.width,rect.height],dpr:devicePixelRatio||1};
  }else{
   if(!cameraFrame(cameraDrag)){cancelCamera();return;}
   if(device!=='touch'||primary||[...cameraPointers.values()].some(owner=>owner.device!=='touch'))return;
   cameraDrag.moved=cameraDrag.hadPinch=true;
  }
  cameraPointers.set(ev.pointerId,{point:p,device,primary,time:ev.timeStamp});
  capture(ev.pointerId);
  if(!cameraFrame(cameraDrag)||!$('viewport').hasPointerCapture?.(ev.pointerId)){cancelCamera();ev.preventDefault();return;}
  $('viewport').classList.add('orbit-drag');ev.preventDefault();return;
 }
 if(cameraPointers.size)return;
 const ctx=inspection(p),surface={},o=frontPart(p,ctx,surface);
 if(renderer&&!ctx?.access.canDrag){
   if(!o)return;
   // Side picks replace the editor before native focus transfer. Commit
   // to its current owner first, without ever starting a side drag.
   const field=document.activeElement;
   if(viewMode==='side'&&o.id!==selected&&field?.dataset?.kind==='number'&&
       (mirrorQuick?.contains(field)||$('settings').contains(field)))field.blur();
   select(o.id);return;
 }
 const q=worldAt(p,ctx);
 if(!o||!q)return;
 const holdQuick=useMirrorStrip(o)!==useMirrorStrip(opticsRef()),field=document.activeElement;
 // Commit a pending number before a visible body transfers its owner.
 // If that edit changed the scene, the outgoing rendered object is not
 // a valid contact with the newer setup.
 if(field?.dataset?.kind==='number'&&field.blur)field.blur();
 else if(holdQuick&&field?.closest?.('#mirror-quick'))field.blur();
 const rect=$('viewport').getBoundingClientRect();
 if(document.hidden||ev.isPrimary===false||(Number.isFinite(ev.buttons)&&!(ev.buttons&1))||
    renderedScene!==scene||Math.floor(rect.width)!==renderedW||Math.floor(rect.height)!==renderedH){
   ev.preventDefault();return;
 }
 drag={id:o.id,pointer:ev.pointerId,holdQuick,surface,dx:o.x-q[0],dy:o.y-q[1],x0:p[0],y0:p[1],moved:false,revealTap:revealTapSample(ev,p,3),
   renderer,view:viewMode,preset,edit:editInOrbit,camera:orbitRig,dpr:devicePixelRatio||1,
   frame:[rect.left,rect.top,rect.width,rect.height],device:ev.pointerType,time:ev.timeStamp};
 select(o.id);finish();drag.start=snapshot();
 capture(ev.pointerId);
 if(!$('viewport').hasPointerCapture?.(ev.pointerId)){pointerEnd();ev.preventDefault();return;}
 $('viewport').classList.add('dragging');ev.preventDefault();
}
function pointerMove(ev){
 const p=pixel(ev), owner=cameraPointers.get(ev.pointerId);
 if(owner&&cameraDrag){
   const valid=cameraEvent(owner,ev);
   if(valid===null)return;
   if(!valid){cancelCamera();return;}
   advanceCameraPointer(owner,p,ev);ev.preventDefault();return;
 }
 if(drag?.pointer!==ev.pointerId)return;
 if(drag.aperture){
   const valid=slitGripEvent(drag,ev);
   if(valid===null)return;
   if(!valid){pointerEnd();return;}
   if(!p.every(Number.isFinite))return;
   if(Number.isFinite(ev.timeStamp))drag.time=ev.timeStamp;
   slideHeldSlit(ev,p);return;
 }
 if(drag.turn){
   const valid=mirrorGripEvent(drag,ev);
   if(valid===null)return;
   if(!valid){pointerEnd();return;}
   if(Number.isFinite(ev.timeStamp))drag.time=ev.timeStamp;
   rotateHeldMirror(ev,p);return;
 }
 const valid=placementEvent(drag,ev);
 if(valid===null)return;
 if(!valid){pointerEnd();return;}
 if(Number.isFinite(ev.timeStamp))drag.time=ev.timeStamp;
 if(drag.revealTap&&!revealTapSample(ev,[drag.x0,drag.y0],3))drag.revealTap=false;
 translateHeldPart(ev,p);
}
function translateHeldPart(ev,p){
 if(!drag.moved&&Math.hypot(p[0]-drag.x0,p[1]-drag.y0)<3)return;
 const q=worldAt(p);if(!q)return;
 drag.moved=true;
 // A typed tenth and tick * .1 can differ in binary. Keep the entered
 // coordinate at its own tick without rounding away a real move.
 const start=drag.start.scene, origin=start.objects.find(o=>o.id===drag.id);
 if(!origin)return;
 // A transverse slide must not pull a precisely positioned screen
 // or lens off its focal plane. Oblique unprojection includes float
 // pointer noise. Keep the ordinary grid even one small diagonal away.
 const rail=preciseRailPosition(origin,'x'),noise=renderer&&viewMode==='orbit'?1e-5:1e-10;
 const place=(v,from)=>{
   if(rail&&Math.abs(v-from)<=noise)return from;
   const tick=Math.round(v/.1);return tick/10===from?from:tick*.1;
 };
 const x=place(q[0]+drag.dx,origin.x),y=place(q[1]+drag.dy,origin.y);
 // An untouched preset has a title and description in its undo snapshot.
 const base=x===origin.x&&y===origin.y?start:{version:1};
 scene=E.normalize({...base,objects:scene.objects.map(o=>o.id===drag.id?{...o,x,y}:o)});
 refreshControls();queue(true);ev.preventDefault();
}
function endMirrorGrip(){if(drag)pointerEnd();}
function pointerEnd(ev){
 if(ev&&cameraPointers.has(ev.pointerId)){
   const owner=cameraPointers.get(ev.pointerId),el=$('viewport');
   if(ev.type==='lostpointercapture'){
    // The actual capture is the authority for loss, not optional device /
    // timing fields in the notification. A late loss while the new owner
    // really holds capture cannot retire that owner.
    if(!el.hasPointerCapture?.(ev.pointerId))cancelCamera();
    return;
   }
   if(!cameraIdentity(owner,ev))return;
   if(ev.type!=='pointerup'){cancelCamera();return;}
   if(!cameraEvent(owner,ev,true)){cancelCamera();return;}
   // A legal lone pointer can deliver its final motion only on release.
   // Use precisely the ordinary camera delta / threshold, never reinterpret
   // a long drag as a tap. A pinch ending is not a new single-finger drag.
   const p=owner.point;
   if(cameraPointers.size===1&&!cameraDrag.hadPinch)advanceCameraPointer(owner,pixel(ev),ev,true);
   const asClick=!cameraDrag.moved&&!cameraDrag.hadPinch,tapStart=cameraDrag.start,tapEnd=pixel(ev),plain=cameraDrag.revealTap;
   cameraPointers.delete(ev.pointerId);
   if(el.hasPointerCapture?.(ev.pointerId))try{el.releasePointerCapture(ev.pointerId)}catch(_){}
   if(!cameraPointers.size){cancelCamera();if(asClick)selectFromOrbitTap(p,tapStart,tapEnd,plain);}
   return;
 }
 if(!ev)cancelCamera();
 if(!drag||(ev&&drag.pointer!==ev.pointerId))return;
 if(drag.aperture&&ev&&ev.type!=='pointerup'){
   if(ev.type==='lostpointercapture'){
     if($('viewport').hasPointerCapture?.(drag.pointer))return;
   }else if(slitGripEvent(drag,ev)===null)return;
 }
 if(drag.turn&&!drag.aperture&&ev&&ev.type!=='pointerup'){
   // Loss retires the actually lost capture; stale notifications while a
   // new hand holds it (including missing device fields) are harmless.
   if(ev.type==='lostpointercapture'){
     if($('viewport').hasPointerCapture?.(drag.pointer))return;
   }else if(!mirrorGripIdentity(drag,ev))return;
 }
 let revealId=null;
 if(!drag.turn&&ev){
   const valid=placementEvent(drag,ev,ev.type==='pointerup');
   if(valid===null)return;
   // An actual pointerup may be the only delivered terminal sample. The
   // final normal placement is valid only in the same visible frame.
   // On a lost lease, keep the last legitimate translated position.
   if(valid&&ev.type==='pointerup'){
     const p=pixel(ev);translateHeldPart(ev,p);
     if(drag.revealTap&&revealTapSample(ev,[drag.x0,drag.y0],3)&&!drag.moved&&drag.surface?.hit&&mayRevealPart(opticsRef())){
       const surface={},last=frontPart(p,inspection(p),surface);
       if(surface.hit&&last?.id===drag.id)revealId=drag.id;
     }
   }
 }
 let slitRelease=true,mirrorRelease=true;
 if(drag.turn&&!drag.aperture&&ev?.type==='pointerup'){
   const valid=mirrorGripEvent(drag,ev,true);
   if(valid===null)return;
   const where=pixel(ev);
   mirrorRelease=!!valid&&!!inspection(where)?.access.canDrag;
   // Use the release sample, even if no move event arrived. Cancel if the
   // actual viewport lease ended, just as with the adjacent slit grip.
   if(mirrorRelease)rotateHeldMirror(ev,where);
 }
 if(drag.aperture&&ev?.type==='pointerup'){
   // Some devices deliver the final position only on pointerup. Use that
   // actual location in the same view; a release off the bench cancels.
   const valid=slitGripEvent(drag,ev,true);
   if(valid===null)return;
   const where=pixel(ev);slitRelease=!!valid&&!!inspection(where)?.access.canDrag;
   if(slitRelease)slideHeldSlit(ev,where);
 }
 const {start,holdQuick,turn,pointer}=drag,finalTurn=slitRelease&&mirrorRelease&&turn&&ev?.type==='pointerup'&&sameMirrorFrame(drag)&&
  (!drag.aperture||(ev.button===0&&(!Number.isFinite(ev.buttons)||ev.buttons===0)));drag=null;const el=$('viewport');
 if(turn&&!finalTurn){
   scene=E.normalize(start.scene);refreshControls();queue(true);
 }else saveHistory(start);
 el.classList.remove('dragging');
 if(el.hasPointerCapture?.(pointer)){try{el.releasePointerCapture(pointer)}catch(_){}}

 if(holdQuick){syncPanel();queue(false);}
 syncReplacementUI();
 // Selection/reveal happens after releasing the actual placement hand.
 if(revealId!==null)revealTappedPart(revealId);
}
// The position field accepts off-grid lens and film coordinates. A
// keyboard nudge is relative to that exact setup, not a new slider
// snap. Keep the existing grid for every ordinary coordinate. Decimal
// arithmetic applies the same .2 / 1 cm step without binary-sum tails.
function nudgeCoordinate(o,key,delta){
 const value=o[key],tick=Math.round(value*10);
 if(!preciseRailPosition(o,key)||value===tick*.1||value===tick/10)return snap(value+delta,.1);
 const [mantissa,power='0']=String(value).split('e'),[whole,fraction='']=mantissa.split('.'),
   exponent=Number(power),places=Math.max(1,fraction.length-exponent);
 const total=BigInt(whole+fraction)*10n**BigInt(places+exponent-fraction.length)+
   BigInt(Math.round(delta*10))*10n**BigInt(places-1);
 const digits=(total<0n?-total:total).toString().padStart(places+1,'0');
 return Number((total<0n?'-':'')+digits.slice(0,-places)+'.'+digits.slice(-places));
}
function stageKeys(e){
 if(receiverRead){if(e.key==='Escape'){e.preventDefault();leaveReceiverRead('',true);}return;}
 if(drag){pointerEnd();if(e.key==='Escape'){e.preventDefault();return;}}
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const arrows={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
 if(viewMode==='orbit'&&!editInOrbit){
   if(!e.shiftKey&&Object.hasOwn(arrows,e.key)){e.preventDefault();orbitBy(...arrows[e.key]);return;}
   if(['+','=','-','_'].includes(e.key)){e.preventDefault();zoomBy((e.key==='+'||e.key==='=')?zoomStep:1/zoomStep);return;}
   if(e.key==='Home'){e.preventDefault();resetOrbit();return;}
 }
 if(!editingAccess().canEditFields)return;
 const o=opticsRef();if(!o)return;
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();return;}
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','[',']'].includes(e.key))return;
 e.preventDefault();const old=snapshot(),pad=e.shiftKey?1:.2;
 if(e.key==='['||e.key===']')modify(o.id,'angle',clamp(o.angle+(e.key===']'?1:-1)*(e.shiftKey?5:1),-180,180));
 else{
  const [key,f]=({ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',1],ArrowDown:['y',-1]})[e.key];
  modify(o.id,key,nudgeCoordinate(o,key,f*pad));
 }
 saveHistory(old);
}
function validNumber(e){
 const n=e.valueAsNumber;
 if(!Number.isFinite(n))return null;
 return clamp(n,Number(e.min),Number(e.max));
}
$('parts').innerHTML=Object.keys(CATALOG).map(k=>'<button class="part" type="button" data-part="'+k+'" aria-label="添加'+CATALOG[k].name+'">'+icon(k)+'<span>'+CATALOG[k].name+'</span></button>').join('');
$('parts').addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b)add(b.dataset.part)});
$('objects').addEventListener('click',e=>{const b=e.target.closest('[data-object]');if(b)select(Number(b.dataset.object))});
document.querySelector('.presets').addEventListener('click',e=>{
 const b=e.target.closest('[data-preset]');if(!b)return;
 setPreset(b.dataset.preset);
 if(freeWorkshop&&caseChooser?.open){caseChooser.open=false;caseTitle?.focus({preventScroll:true});}
});
freeBuild?.addEventListener('click',openFreeWorkbench);
// An off-grid length must be valid, but a native number input with
// step=any spins in whole centimetres. Let the browser use its original
// grid for an actual spin. A plain click must leave the typed value valid.
function glassSpinStep(ev){
 const b=ev.target,o=opticsRef();
 if(b.step!=='any'||b.dataset.kind!=='number'||!preciseGlassLength(o,b.dataset.attr))return;
 if(ev.type==='keydown'&&ev.key!=='ArrowUp'&&ev.key!=='ArrowDown')return;
 b.step=CTRL.size[4];
 requestAnimationFrame(()=>{if(b.isConnected&&o===opticsRef())b.step='any';});
}
bindCopy();$('settings').addEventListener('keydown',glassSpinStep);
$('settings').addEventListener('mousedown',glassSpinStep);
for(const controls of [$('settings'),mirrorQuick].filter(Boolean)){
controls.addEventListener('input',e=>{
 const b=e.target,k=b.dataset.attr;if(b.disabled||b.dataset.kind!=='range'||!k||selected==null)return;
 const n=validNumber(b);if(n===null)return;start(k);modify(selected,k,n)
});
controls.addEventListener('change',e=>{
 if(controls===mirrorQuick&&drag?.holdQuick)return;
 const b=e.target,k=b.dataset.attr;
 if(controls===$('settings')&&b.id==='part-replace'){
  if(b!==$('part-replace')||!b.isConnected||b.disabled)return;
  const type=b.value,owner=Number(b.dataset.replaceId);b.value='';replacePart(type,owner);return;
 }if(b.disabled||!k||selected==null)return;
 if(b.dataset.kind==='range'){finish();return;}
 const n=k==='mode'?b.value:validNumber(b);
 if(n===null){b.value=ctlText(opticsRef(),k);return;}
 start(k);modify(selected,k,n);finish();
 if(k==='mode')syncPanel();
 else b.value=ctlText(opticsRef(),k);
});
controls.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.kind==='number'){e.preventDefault();e.target.blur()}});
}
$('undo').addEventListener('click',undo);$('remove').addEventListener('click',remove);
$('screen-near').addEventListener('click',toggleReceiverRead);
$('screen-near').addEventListener('keydown',e=>{if(receiverRead&&e.key==='Escape'){e.preventDefault();leaveReceiverRead('',true);}});
$('oblique').addEventListener('click',()=>{editInOrbit=false;view('orbit')});$('top').addEventListener('click',()=>view('top'));
$('side').addEventListener('click',()=>view('side'));
$('move-mode').addEventListener('click',()=>{if(!editingAccess().canDrag)return;pointerEnd();editInOrbit=!editInOrbit;syncViewUI()});
$('zoom-in').addEventListener('click',()=>zoomBy(zoomStep));$('zoom-out').addEventListener('click',()=>zoomBy(1/zoomStep));$('camera-home').addEventListener('click',resetOrbit);
$('viewport').addEventListener('wheel',ev=>{
 if(receiverRead||viewMode!=='orbit'||editInOrbit||document.activeElement!==$('viewport')||ev.ctrlKey)return;
 ev.preventDefault();const factor=Math.exp(-clamp(ev.deltaY,-220,220)*.002);
 if(factor>1&&!orbitRig.focusAnchor){const anchor=acquireOrbitFocus(pixel(ev));if(anchor)orbitRig={...orbitRig,focusAnchor:anchor};}
 zoomBy(factor);
},{passive:false});
$('screen-select').addEventListener('change',e=>{activeScreen=Number(e.target.value);screenPinned=true;queue(true)});
$('full').addEventListener('click',async()=>{
 try {
   if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.bench').requestFullscreen();
 }catch(_){toast('浏览器未允许全屏，可用浏览器自身的全屏功能。')}
});
document.addEventListener('fullscreenchange',()=>queue(false));
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){
   e.preventDefault();undo();
 }
});
$('viewport').addEventListener('pointerdown',pointerStart);
$('viewport').addEventListener('pointermove',pointerMove);
for(const kind of ['pointerup','pointercancel','lostpointercapture'])$('viewport').addEventListener(kind,pointerEnd);
$('viewport').addEventListener('keydown',stageKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden){leaveReceiverRead();viewReceipt=null;if(drag)pointerEnd();else cancelCamera();}else queue(false);});
window.addEventListener('pagehide',()=>{cameraPageActive=false;leaveReceiverRead();viewReceipt=null;if(drag)pointerEnd();else cancelCamera();});
window.addEventListener('pageshow',()=>{cancelCamera();cameraPageActive=true;queue(false);});
window.addEventListener('scroll',()=>{if(drag&&(drag.turn?!sameMirrorFrame(drag):!samePlacementFrame(drag)))pointerEnd();if(cameraDrag&&!cameraFrame(cameraDrag))cancelCamera();},true);
window.addEventListener('blur',()=>{pointerEnd();finish()});
function resizeBench(){
 if(drag&&!drag.turn&&!samePlacementFrame(drag))pointerEnd();
 if(cameraDrag&&!cameraFrame(cameraDrag))cancelCamera();
 // An observed size transition retires the old ordinary view even when
 // portrait/landscape rapidly returns to the previous size before RAF.
 // Same-size page scrolling and continuous same-frame controls survive.
 if(renderer&&!receiverRead&&!liveCanvasSizeCurrent()){renderedPose=null;renderedScene=null;viewReceipt=null;}
 queue(false);
}
window.addEventListener('resize',resizeBench,{passive:true});
new ResizeObserver(resizeBench).observe($('viewport'));
// Presentation only: reserve the real sticky rack height during native
// focus scrolling. If its actual height would leave no reasonable editor
// space (including a mobile keyboard), keep it in ordinary page flow.
const liveRack=document.querySelector('.optic-live-rack');
if(liveRack){
 const syncRackSpace=()=>{
   const h=liveRack.getBoundingClientRect().height,layout=window.innerHeight;
   const visual=window.visualViewport?.height;
   const available=Number.isFinite(visual)&&visual>0?Math.min(layout,visual):layout;
   const active=getComputedStyle(liveRack).display==='block'&&h>0;
   const tooTall=active&&Number.isFinite(available)&&available-h<120;
   liveRack.toggleAttribute('data-optic-rack-overfull',tooTall);
   document.documentElement.style.setProperty('--optic-pinned-rack-height',active&&!tooTall?Math.ceil(h+4)+'px':'');
 };
 new ResizeObserver(syncRackSpace).observe(liveRack);
 window.addEventListener('resize',syncRackSpace,{passive:true});
 window.visualViewport?.addEventListener('resize',syncRackSpace,{passive:true});
}
syncPanel();syncLesson();if(!makeThree())fallback();else{$('display-mode').textContent='3D 实时';view('orbit');}
queue(true);
window.OpticalWorkbench=Object.freeze({scene:()=>JSON.parse(JSON.stringify(scene)),result:()=>JSON.parse(JSON.stringify(lastResult||null)),view:()=>receiverRead?.shown?'receiver':viewMode,camera:()=>({view:receiverRead?.shown?'receiver':viewMode,...orbitRig,position:(receiverRead?.shown?receiverCamera:camera)?.position.toArray()??null}),render:()=>renderer?'three':'plan',selected:()=>selected});
})();
