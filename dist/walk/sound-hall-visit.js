/* The original silent digital-wave classroom apparatus, seen in the physics
 * pavilion with its existing scene/renderer. The mathematical A/B curves
 * and manual sample/phase inspector are not audio output or microphone data. */
(function(g,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSoundHallVisit=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const shown=o=>!!o&&(()=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;})();
const same=(a,b)=>a?.length===b?.length&&a?.every((v,i)=>Object.is(v,b[i]));
const keys=['a','b'];const printable=x=>Number.isFinite(x)?String(Number(x.toPrecision(8))):'—';
function install({T,scene,mount,renderer,canvas,root,controlsHost,Core,Diagram,nearFactory,scope,requestRoute,returnFocus}={}){
 const d=root?.ownerDocument,hall=mount?.hall,peers=mount?.peers,model=mount?.model;
 if(!T?.Raycaster||!d||!controlsHost||!root.parentElement||!mount?.healthy()||!hall||!within(hall,scene)||!model?.snapshot().solution?.ok||renderer?.domElement!==canvas||
    !Core?.solve||!Diagram?.render||!nearFactory?.create||typeof scope!=='function'||typeof requestRoute!=='function'||typeof returnFocus!=='function'||!Array.isArray(peers))return null;
 const V=(...x)=>new T.Vector3(...x),world=()=>mount.anchor.getWorldPosition(V()),stage=F({root:mount.table.root,anchor:mount.anchor,getWorldAnchor:world});
 const station={name:peers[0].name,stationId:'physics-silent-wave',labName:'声波比较',stage,anchor:mount.anchor,stationObject:mount.table.root,get door(){return mount.door;},view:mount.seat,approach:[],benchReach:p=>point(p)&&dist(p,mount.seat)<.43,narrowFov:68,transactionalTransfer:true,get pitch(){const p=world();return Math.atan2(p.y-1.65,dist(p,mount.seat));}};
 const refs=new Map([station,...peers].map(r=>[r,{root:r.stage.root,parent:r.stage.root.parent,anchor:r.anchor,anchorParent:r.anchor.parent}]));
 const localPose=o=>[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()];
 const fixed=[mount.table.root,mount.carrier,mount.anchor,model.root,model.speaker,model.microphone].map(o=>({o,p:localPose(o)}));
 mount.table.root.updateWorldMatrix(true,false);const tableWorld=mount.table.root.matrixWorld.elements.slice();
 function placementCurrent(){mount.table.root.updateWorldMatrix(true,false);return same(tableWorld,mount.table.root.matrixWorld.elements)&&fixed.every(({o,p})=>same(p,localPose(o)));}
 let dead=false,active=false,parked=false,home=null,ticket=null,receipt=null,image=false,pending=null,press=null;
 const nearMount={table:mount.table,carrier:mount.carrier,model:{roots:[model.speaker,model.microphone]},healthy:()=>mount.healthy(),get door(){return mount.door;},footprint:mount.footprint};
 const near=nearFactory.create({T,mount:nearMount,region:root,camera:scope().camera,scene,document:d});if(!near)return null;
 const el=(tag,id,txt)=>{const n=d.createElement(tag);if(id)n.id=id;if(txt!=null)n.textContent=txt;return n;};
 const btn=(id,label,action)=>{const n=el('button',id,label);n.type='button';n.addEventListener('click',()=>{if(!n.hidden&&!n.disabled)action()});return n;};
 const opt=(value,label)=>{const n=el('option',null,label);n.value=String(value);return n;};
 const select=(id,values)=>{const n=el('select',id);for(const [v,l] of values)n.append(opt(v,l));return n;};
 const input=(id,type='text')=>{const n=el('input',id);n.type=type;return n};
 const label=(text,n)=>{const l=el('label',null,text);l.append(n);return l;};
 const panel=el('section','sound-hall-controls');panel.hidden=true;panel.setAttribute('aria-label','声波数字模型教学台');
 const head=el('div',null);head.className='sound-hall-head';head.append(el('strong',null,'声波比较'));
 const nearButton=btn('sound-hall-near','自由观察',()=>near.active?leaveNear():enterNear());
 const back=btn('sound-hall-return','返回上个实验台',()=>go(home));head.append(nearButton,back);panel.append(head);
 const views=el('div','sound-hall-views');views.hidden=true;const viewButtons={};
 for(const [id,txt,make] of [['front','正',()=>{cancelPress();cancelSubmitted();revoke();near.front();returnFocus();}],['top','顶',()=>orient({pitch:90})],['bottom','底',()=>orient({pitch:-90})],['left','左转',()=>orient({yaw:near.look.yaw-30})],['right','右转',()=>orient({yaw:near.look.yaw+30})],['minus','−',()=>orient({zoom:near.look.zoom-.12})],['plus','+',()=>orient({zoom:near.look.zoom+.12})]]){
   const n=btn('sound-hall-view-'+id,txt,make);viewButtons[id]=n;views.append(n);
 }panel.append(views);
 // A controlled-variable shortcut compares the teacher's current setup,
 // not a hidden reset to a stock pair. Unapplied fields still belong
 // to the existing Apply action and must not be overwritten here.
 function comparisonCase(variable){
   if(committed.timbre)return false;
   if(draft){message='请先应用当前输入，再做单变量对照。';sync();return false;}
   const original=committed.ordinary,other=variable==='frequency'?'amplitude':'frequency',
     same=variable==='frequency'?'sameFrequency':'sameAmplitude',match=variable==='frequency'?'sameAmplitude':'sameFrequency',
     raw={a:{...original.a},b:{...original.b,[other]:original.a[other]},windowMs:original.windowMs};
   let next=Core.solve(raw);
   if(next.ok&&next.comparison[same]){
     // The independent classroom examples supply two lawful alternatives.
     // Pick a genuinely discernible displayed target only when B's target
     // was originally the same; an intentionally tiny difference stays.
     for(const value of (variable==='frequency'?[440,220]:[.60,.35])){
       raw.b[variable]=String(value);next=Core.solve(raw);
       if(next.ok&&!next.comparison[same]&&printable(next.tracks.a[variable])!==printable(next.tracks.b[variable]))break;
     }
   }
   if(!next.ok||next.comparison[same]||!next.comparison[match])return false;
   return request({kind:'params',raw});
 }
 const modes=el('div',null);modes.className='sound-hall-actions';
 const frequency=btn('sound-hall-frequency-case','同振幅',()=>comparisonCase('frequency'));
 const amplitude=btn('sound-hall-amplitude-case','同频率',()=>comparisonCase('amplitude'));
 const timbreBtn=btn('sound-hall-timbre','数字频谱',()=>request({kind:committed.timbre?'leave':'enter'}));modes.append(frequency,amplitude,timbreBtn);panel.append(modes);
 const settings=el('form','sound-hall-settings');settings.className='sound-hall-settings';
 const ordinary=el('div','sound-hall-ordinary'),timbre=el('div','sound-hall-timbre-settings');timbre.hidden=true;
 const fields={};for(const k of keys){const a=input('sound-hall-'+k+'-frequency'),b=input('sound-hall-'+k+'-amplitude');
   a.inputMode=b.inputMode='decimal';a.setAttribute('aria-label',k.toUpperCase()+' 轨频率 Hz');b.setAttribute('aria-label',k.toUpperCase()+' 轨相对振幅');a.autocomplete=b.autocomplete='off';
   const row=el('div',null);row.className='sound-hall-pair';row.append(el('b',null,k.toUpperCase()),label('Hz',a),label('相对振幅',b));ordinary.append(row);fields[k]={frequency:a,amplitude:b};}
 const ratio=select('sound-hall-ratio',[['sine','基波'],['harmonic25','基波+三次 25%'],['third','基波+三次 50%'],['harmonic75','基波+三次 75%'],['harmonic100','三次比例 100%']]);
 const thirdPhase=select('sound-hall-third-phase',[[0,'同相 0°'],[180,'反相 180°']]);timbre.append(label('B 轨频谱',ratio),label('三次分量相位',thirdPhase));
 const windowMs=select('sound-hall-window',[[5,'5 ms'],[10,'10 ms'],[20,'20 ms']]);windowMs.setAttribute('aria-label','共享观察窗');
 const submit=el('button','sound-hall-apply','应用');submit.type='submit';
 const row=el('div',null);row.className='sound-hall-actions';row.append(label('观察窗',windowMs),submit);
 settings.append(ordinary,timbre,row);settings.addEventListener('submit',e=>{e.preventDefault();if(submit.disabled)return;
   const w=windowMs.value;if(committed.timbre){request({kind:'timbre',window:Number(w),ratio:ratio.value,thirdPhase:Number(thirdPhase.value)});return;}
   request({kind:'params',raw:{a:{frequency:fields.a.frequency.value,amplitude:fields.a.amplitude.value},b:{frequency:fields.b.frequency.value,amplitude:fields.b.amplitude.value},windowMs:w}});
 });panel.append(settings);
 const compare=el('div','sound-hall-metrics'),trackReads={};for(const k of keys){const cell=el('div',null);cell.append(el('b',null,k.toUpperCase()));const reading=el('output','sound-hall-'+k+'-reading'),period=el('small','sound-hall-'+k+'-period');trackReads[k]={reading,period};cell.append(reading,period);compare.append(cell)}panel.append(compare);
 const observe=el('div','sound-hall-observe'),track=select('sound-hall-track',[['a','A 轨'],['b','B 轨']]);track.setAttribute('aria-label','观察哪一轨');
 const phase=input('sound-hall-phase','range');phase.min='0';phase.max='360';phase.step='1';phase.setAttribute('aria-label','手动相位角');
 const sample=input('sound-hall-sample','range');sample.min='0';sample.max='512';sample.step='1';sample.setAttribute('aria-label','共享观察窗采样点');
 const phaseRead=el('output','sound-hall-phase-reading');observe.append(track,label('相位',phase),label('取样',sample),phaseRead);panel.append(observe);
 const graphToggle=btn('sound-hall-graph-toggle','查看波形',()=>{graphOpen=!graphOpen;graph.hidden=!graphOpen;graphToggle.setAttribute('aria-expanded',String(graphOpen));put(graphToggle,graphOpen?'收起波形':'查看波形');cancelPress();cancelSubmitted();revoke();sync();});
 const graph=el('div','sound-hall-graph');graph.hidden=true;const svg=d.createElementNS?d.createElementNS('http://www.w3.org/2000/svg','svg'):el('svg');
 svg.id='sound-hall-waveform';graph.append(svg);panel.append(graphToggle,graph);
 const status=el('small','sound-hall-status','等待实际画面');status.setAttribute('role','status');panel.append(status);controlsHost.append(panel);
 const editFields=[fields.a.frequency,fields.a.amplitude,fields.b.frequency,fields.b.amplitude,windowMs,ratio,thirdPhase];let graphOpen=false,graphStamp=null,draft=false,scrubDraft=null,graphPress=null,message='';
 const dirtyEdit=()=>{graphPress=null;if(!pending){draft=true;message='';sync();}};for(const n of editFields){n.addEventListener('input',dirtyEdit);n.addEventListener('change',dirtyEdit);}
 track.addEventListener('change',()=>request({kind:'track',track:track.value}));
 for(const [n,kind] of [[phase,'phase'],[sample,'sample']]){
   n.addEventListener('input',()=>{if(current('phase')&&!pending&&!draft)scrubDraft=n;});
   n.addEventListener('change',()=>{const value=Number(n.value);scrubDraft=null;request(kind==='phase'?{kind,track:track.value,degrees:value}:{kind,track:track.value,index:value});});
   n.addEventListener('pointercancel',()=>{scrubDraft=null;sync();});
   n.addEventListener('blur',()=>{if(scrubDraft===n){scrubDraft=null;sync();}});
 }

 const put=(node,value)=>{const x=String(value);if(node.textContent!==x)node.textContent=x;};
 let committed=model.snapshot(),ordinaryPhase=committed.phase;
 function readInputs(){for(const k of keys)for(const n of ['frequency','amplitude'])fields[k][n].value=String(committed.ordinary[k][n]);windowMs.value=String(committed.solution.params.windowMs);
   if(committed.timbre){ratio.value=committed.timbre.ratio;thirdPhase.value=String(committed.timbre.thirdPhase);}
 }
 function visibleStation(r){const z=refs.get(r);return !dead&&!!z&&r.stage?.root===z.root&&r.anchor===z.anchor&&z.root.parent===z.parent&&z.anchor.parent===z.anchorParent&&shown(z.root)&&shown(z.anchor)&&within(z.root,hall)&&within(z.anchor,hall);}
 const connected=(a,b)=>a===station&&peers.includes(b)||b===station&&peers.includes(a);
 function healthy(a=null,b=null){return !dead&&mount.healthy()&&placementCurrent()&&visibleStation(station)&&peers.every(r=>r.door===mount.door)&&(!a&&!b||connected(a,b)&&visibleStation(a)&&visibleStation(b)&&a.door===b.door);}
 function context(){const gl=renderer.getContext?.(),seq=renderer.info?.render?.frame;if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||renderer.getRenderTarget?.()!=null||renderer.getScissorTest?.()===true||
   ![canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>0))return null;return {gl,seq};}
 function scopeOK(s,allowMenu=false){return healthy()&&!parked&&!!context()&&s?.inRoom&&!s.hidden&&(!s.busy||allowMenu&&s.menu===true)&&!s.traveling&&!s.inspection&&!s.optical&&!s.drag&&!s.screenDrag&&!s.moving&&s.focused!==false&&s.renderer===renderer&&s.scene===scene&&visibleStation(s.room);}
 function canRoute(menu=false){const s=scope();return !near.active&&!image&&!press&&!pending&&scopeOK(s,menu);}
 function validSeat(){const s=scope();return active&&!panel.hidden&&scopeOK(s)&&s.room===station&&s.atBench&&station.benchReach(s.position);}
 const rectangle=n=>{const r=n?.getBoundingClientRect?.();return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0?{left:r.left,top:r.top,right:r.left+r.width,bottom:r.top+r.height,width:r.width,height:r.height}:null;};
 function area(){if(!validSeat()||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false||panel.isConnected===false)return null;
   const s=scope(),c=context(),r=rectangle(root),cr=rectangle(canvas),p=rectangle(panel),bar=rectangle(root.parentElement.querySelector('.topbar'));if(!c||!s.camera?.isCamera||!r||!cr||!p||!bar||r.left!==cr.left||r.top!==cr.top||r.width!==cr.width||r.height!==cr.height||r.width<280||r.height<260)return null;
   const win=d.defaultView,vv=win?.visualViewport;if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const cs=win?.getComputedStyle?.(n);if(cs&&(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0))return null;}
   const px=c.gl.drawingBufferWidth/r.width,py=c.gl.drawingBufferHeight/r.height;if(![px,py].every(Number.isFinite)||Math.min(px,py)<.5||Math.abs(px/py-1)>.035)return null;
   return {...c,r,p,bar,camera:s.camera,key:[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,canvas.width,canvas.height,c.gl.drawingBufferWidth,c.gl.drawingBufferHeight].join('|')};
 }
 const ray=new T.Raycaster(),pose=c=>[...c.matrixWorld.elements,...c.projectionMatrix.elements];
 const categories={speaker:['sound-wave-fixed-rim','sound-wave-speaker-base','sound-wave-brushed-front-edge','sound-wave-paper-cone-rear'],microphone:['sound-wave-mic-handle','sound-wave-mic-dark-acoustic-capsule','sound-wave-mic-stand','sound-wave-mic-front-cap-pin'],membrane:['sound-wave-paper-cone','sound-wave-paper-cone-rear','sound-wave-clamped-surround']};
 const targets={},watched=[];for(const [kind,names] of Object.entries(categories)){targets[kind]=names.map(n=>model.root.getObjectByName(n)).filter(o=>o?.isMesh);if(!targets[kind].length)return null;for(const o of targets[kind])if(!watched.includes(o))watched.push(o);}
 const cached=new Map();
 const hooks=watched.map(o=>{const old=o.onAfterRender,hook=function(draw,origin,cam,...args){old?.call(this,draw,origin,cam,...args);if(ticket&&draw===renderer&&origin===scene&&cam===ticket.camera&&shown(o)&&within(o,mount.carrier))ticket.drawn.add(o);};o.onAfterRender=hook;return {o,old,hook};});
 const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&shown(o)&&!o.userData.decoration&&m?.visible!==false&&!m?.transparent&&m?.depthWrite!==false&&m?.colorWrite!==false&&(m?.opacity??1)>.999;};
 function hit(o,tri,cam,s){if(!shown(o)||!within(o,mount.carrier))return null;const g=o.geometry,a=g.attributes.position,i=g.index,n=i?.count??a.count;if(tri<0||tri+2>=n)return null;
   const p=V();for(let k=0;k<3;k++)p.add(V().fromBufferAttribute(a,i?i.getX(tri+k):tri+k));p.multiplyScalar(1/3).applyMatrix4(o.matrixWorld);
   const z=p.clone().project(cam);if(Math.max(Math.abs(z.x),Math.abs(z.y),Math.abs(z.z))>=1)return null;const x=s.r.left+(1+z.x)*s.r.width/2,y=s.r.top+(1-z.y)*s.r.height/2;
   if([s.p,s.bar].some(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))return null;if(typeof d.elementFromPoint==='function'){const n=d.elementFromPoint(x,y);if(n!==root&&n!==canvas)return null;}
   ray.setFromCamera({x:z.x,y:z.y},cam);ray.near=cam.near;ray.far=Math.min(cam.far,p.clone().sub(ray.ray.origin).dot(ray.ray.direction)+.007);
   const h=ray.intersectObject(hall,true).find(solid);if(h?.object!==o||h.point.distanceTo(p)>1e-5)return null;
   return F({o,tri,screen:F([x,y]),point:F(h.point.toArray())});
 }
 // Strict negative proof for the lower pole. The original stock tabletop
 // has a continuous opaque lower cap. Verify the actual current triangles'
 // oriented interior/boundary topology, then prove the projected bounds of
 // *all* possible source target vertices lie inside that convex cap. This
 // avoids hundreds of doomed raycasts through the actual desk. Degenerate,
 // opened, nonconvex, changed/transparent/hidden caps conservatively fall
 // through to the original complete real first-hit search.
 function belowOpaqueDeck(cam){
   const o=mount.table.deck,mat=o?.material,g=o?.geometry,a=g?.attributes?.position,I=g?.index;if(!o?.isMesh||!shown(o)||!a||g.drawRange?.start!==0||
    (Number.isFinite(g.drawRange?.count)&&g.drawRange.count<(I?.count??a.count))||Array.isArray(mat)||mat?.visible===false||mat?.transparent||mat?.opacity!==1||mat?.depthWrite===false||mat?.colorWrite===false||mat?.side===T.BackSide||mat?.alphaTest>0||mat?.clippingPlanes?.length)return false;
   const inv=mount.table.root.matrixWorld.clone().invert(),localCam=cam.getWorldPosition(V()).applyMatrix4(inv),m=inv.clone().multiply(o.matrixWorld);
   let low=Infinity;const vertices=[];for(let j=0;j<a.count;j++){const v=V().fromBufferAttribute(a,j).applyMatrix4(m);if(![v.x,v.y,v.z].every(Number.isFinite))return false;vertices.push(v);low=Math.min(low,v.y);}
   if(!(localCam.y<low-1e-6))return false;
   const eps=1e-8,key=v=>Math.round(v.x/eps)+','+Math.round(v.z/eps),points=new Map(),edges=new Map(),directed=new Map();let total=0,n=I?.count??a.count;
   const cross=(u,v,w)=>(v.x-u.x)*(w.z-u.z)-(v.z-u.z)*(w.x-u.x);
   for(let j=0;j+2<n;j+=3){const vv=[0,1,2].map(k=>vertices[I?I.getX(j+k):j+k]);if(vv.some(v=>Math.abs(v.y-low)>eps))continue;
     const A=cross(...vv)/2;if(A< -1e-12)return false;if(!(A>1e-12))continue;total+=A;
     const ks=vv.map(v=>{const k=key(v);if(!points.has(k))points.set(k,v);return k;});if(new Set(ks).size!==3)return false;
     for(let k=0;k<3;k++){const from=ks[k],to=ks[(k+1)%3],id=[from,to].sort().join('|'),e=edges.get(id);
       if(e){if(e.count!==1||e.from!==to||e.to!==from)return false;e.count=2;}else edges.set(id,{from,to,count:1});}
   }
   if(!(total>1e-6))return false;let start=null;for(const {from,to,count} of edges.values())if(count===1){if(directed.has(from))return false;directed.set(from,to);start??=from;}
   if(!start||directed.size<3||new Set(directed.values()).size!==directed.size)return false;
   const polygon=[],seen=new Set();let k=start;do{if(!directed.has(k)||seen.has(k))return false;seen.add(k);polygon.push(points.get(k));k=directed.get(k);}while(k!==start);
   if(seen.size!==directed.size)return false;let area=0;for(let j=0;j<polygon.length;j++){const u=polygon[j],v=polygon[(j+1)%polygon.length],w=polygon[(j+2)%polygon.length];if(cross(u,v,w)<-1e-11)return false;area+=(u.x*v.z-u.z*v.x)/2;}
   if(!(area>0)||Math.abs(total-area)>1e-7)return false;
   const box=new T.Box3(),p=V();for(const t of watched){if(!shown(t))continue;const a=t.geometry?.attributes?.position;if(!a)return false;const M=inv.clone().multiply(t.matrixWorld);for(let j=0;j<a.count;j++)box.expandByPoint(p.fromBufferAttribute(a,j).applyMatrix4(M));}
   if(box.isEmpty()||box.min.y<low+1e-6)return false;
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
     const c=V(x,y,z),fraction=(low-localCam.y)/(y-localCam.y);if(!(fraction>0&&fraction<1))return false;
     const h=localCam.clone().lerp(c,fraction);for(let j=0;j<polygon.length;j++)if(cross(polygon[j],polygon[(j+1)%polygon.length],h)<1e-7)return false;
   }return true;
 }
 function visibility(s,prior=null){hall.updateWorldMatrix(true,true);s.camera.updateMatrixWorld(true);const ans={};if(!prior&&belowOpaqueDeck(s.camera))return F(ans);
   for(const [kind,objs] of Object.entries(targets)){
     const old=prior?.[kind]??cached.get(kind);let p=old?hit(old.o,old.tri,s.camera,s):null;
     if(!p&&!prior){for(const o of objs){const n=o.geometry.index?.count??o.geometry.attributes.position.count;for(let j=0;j<n;j+=Math.max(3,3*Math.floor(n/72))){p=hit(o,j,s.camera,s);if(p)break;}if(p)break;}}
     if(p){ans[kind]=p;cached.set(kind,p);}
   }return F(ans);
 }
 function matches(t,s=area()){return !!t&&!!s&&t.camera===s.camera&&t.gl===s.gl&&t.key===s.key&&t.seq===s.seq&&same(t.pose,pose(s.camera))&&t.nearVersion===(near.active?near.version:null)&&t.revision===model.snapshot().revision;}
 function current(kind='device',strict=false){const s=area();if(!matches(receipt,s))return false;const seen=strict?visibility(s,receipt.seen):receipt.seen;
   return kind==='phase'?!!seen.membrane&&!!seen.speaker:!!seen.speaker&&!!seen.microphone;}
 // The existing two traces are the sample instrument, not a second
 // signal or a decorative chart. A plot contact names the exact CURRENT
 // Core sample; the same native membrane receipt still owns acceptance.
 function graphRail(target){
   const group=target?.closest?.('[data-track]'),key=group?.getAttribute('data-track'),plot=group?.querySelector?.('[data-plot]');
   return group&&svg.contains(group)&&keys.includes(key)&&plot?.getAttribute('data-plot')===key?{key,plot}:null;
 }
 function graphCurrent(){
   return graphOpen&&!graph.hidden&&!panel.hidden&&!draft&&!pending&&!scrubDraft&&!press&&
    graphStamp?.[0]===committed.solution&&graphStamp[3]===true&&svg.getAttribute('role')==='group'&&current('phase',true);
 }
 function graphPoint(rail,x,y){
   const b=rectangle(rail?.plot),g=rectangle(graph),p=rectangle(panel);
   if(!b||!g||!p||!Number.isFinite(x)||!Number.isFinite(y))return null;
   const inside=r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
   const hit=graphRail(d.elementFromPoint?.(x,y));
   if(!inside(b)||!inside(g)||!inside(p)||hit?.plot!==rail.plot)return null;
   return {box:[b.left,b.top,b.width,b.height,g.left,g.top,g.width,g.height,p.left,p.top,p.width,p.height],
     index:Math.round(Math.max(0,Math.min(1,(x-b.left)/b.width))*(committed.solution.timesMs.length-1))};
 }
 const graphModified=e=>e.ctrlKey||e.altKey||e.metaKey||e.shiftKey;
 function graphContact(e,p,release=false){
   if(!p||e.pointerId!==p.id||e.pointerType!==p.type||e.isPrimary!==true||graphModified(e)||
      !Number.isFinite(e.timeStamp)||e.timeStamp<p.time||e.timeStamp-p.time>1200||
      (release?e.button!==0||e.buttons!==0:![-1,0].includes(e.button)||e.buttons!==1))return false;
   let last=p.time;
   const valid=(v,outer=false)=>Number.isFinite(v.clientX)&&Number.isFinite(v.clientY)&&
      Math.hypot(v.clientX-p.x,v.clientY-p.y)<=5&&!graphModified(v)&&v.isPrimary!==false&&
      (v.pointerId===undefined||v.pointerId===p.id)&&(v.pointerType===undefined||v.pointerType===p.type)&&
      (v.button===undefined||[-1,0].includes(v.button))&&
      (v.buttons===undefined||(!outer&&release?[0,1]:[release?0:1]).includes(v.buttons))&&
      (v.timeStamp===undefined||Number.isFinite(v.timeStamp)&&v.timeStamp>=last&&v.timeStamp<=e.timeStamp);
   for(const v of e.getCoalescedEvents?.()??[]){if(!valid(v))return false;last=v.timeStamp??last;}
   return valid(e,true);
 }
 const clearGraphPress=()=>{graphPress=null;};
 function graphDown(e){
   if(graphPress){clearGraphPress();return;}
   const rail=graphRail(e.target);
   if(!rail||!['mouse','touch','pen'].includes(e.pointerType)||e.isPrimary!==true||e.button!==0||e.buttons!==1||
      graphModified(e)||!Number.isFinite(e.pointerId)||!Number.isFinite(e.timeStamp)||!graphCurrent())return;
   const hit=graphPoint(rail,e.clientX,e.clientY);if(!hit)return;
   const p={id:e.pointerId,type:e.pointerType,time:e.timeStamp,x:e.clientX,y:e.clientY,rail,box:hit.box,stamp:graphStamp};
   if(graphContact(e,p))graphPress=p;
 }
 function graphUp(e){
   const p=graphPress;clearGraphPress();if(!p||!graphContact(e,p,true)||p.stamp!==graphStamp||!graphCurrent())return;
   const rail=graphRail(e.target),hit=graphPoint(p.rail,e.clientX,e.clientY);
   if(rail?.plot!==p.rail.plot||!hit||!same(hit.box,p.box))return;
   e.preventDefault();e.stopPropagation();rail.plot.focus?.({preventScroll:true});request({kind:'sample',track:rail.key,index:hit.index});
 }
 function graphKeyboardVisible(rail){
   if(d.activeElement!==rail.plot)return false;
   const b=rectangle(rail.plot),g=rectangle(graph),p=rectangle(panel);
   if(!b||!g||!p)return false;
   const left=Math.max(b.left,g.left,p.left),right=Math.min(b.right,g.right,p.right),
     top=Math.max(b.top,g.top,p.top),bottom=Math.min(b.bottom,g.bottom,p.bottom);
   if(right-left<2||bottom-top<2)return false;
   return [.5,.2,.8].some(x=>[.5,.2,.8].some(y=>graphPoint(rail,left+x*(right-left),top+y*(bottom-top))));
 }
 function graphKey(e){
   const rail=graphRail(e.target);if(!rail||e.target!==rail.plot)return;
   const i=Math.max(0,committed.phase.index??0),end=committed.solution.timesMs.length-1,step=e.shiftKey?16:1;
   const index={ArrowLeft:Math.max(0,i-step),ArrowRight:Math.min(end,i+step),Home:0,End:end,Enter:i,' ':i}[e.key];
   if(index===undefined)return;
   e.preventDefault();e.stopPropagation();if(graphPress){clearGraphPress();return;}if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||!graphCurrent()||!graphKeyboardVisible(rail))return;
   request({kind:'sample',track:rail.key,index});
 }
 const graphOtherDown=e=>{if(graphPress&&e.pointerId!==graphPress.id)clearGraphPress();};
 const graphMove=e=>{if(graphPress&&!graphContact(e,graphPress))clearGraphPress();};
 const graphElseUp=e=>{if(graphPress&&(e.pointerId!==graphPress.id||!svg.contains(e.target)))clearGraphPress();};
 svg.addEventListener('pointerdown',graphDown);svg.addEventListener('pointerup',graphUp);svg.addEventListener('keydown',graphKey);
 // Native panel scrolling is intentionally not captured or prevented.
 // Any competing contact, leaving the plot, or layout scroll retires a tap.
 d.addEventListener('pointerdown',graphOtherDown,true);d.addEventListener('pointermove',graphMove,true);
 d.addEventListener('pointerup',graphElseUp,true);d.addEventListener('pointercancel',clearGraphPress,true);d.addEventListener('scroll',clearGraphPress,true);
 function restorePhase(z){if(z.active)return z.index!==null?model.inspectSample(z.track,z.index):model.inspectPhase(z.track,z.degrees);
   if(!model.selectTrack(z.track))return false;return model.clearSelection();}
 function restore(){model.reset();model.setParams(committed.ordinary);const old=committed.timbre?ordinaryPhase:committed.phase;restorePhase(old);
   if(committed.timbre){model.enterTimbre();model.setTimbre(committed.timbre.windowMs,committed.timbre.ratio,committed.timbre.thirdPhase);restorePhase(committed.phase);}
   committed=model.snapshot();
 }
 function apply(cmd){
   switch(cmd.kind){case 'params':return model.setParams(cmd.raw);case 'timbre':return model.setTimbre(cmd.window,cmd.ratio,cmd.thirdPhase);case 'enter':return model.enterTimbre();case 'leave':return model.leaveTimbre();
     case 'phase':return model.inspectPhase(cmd.track,cmd.degrees);case 'sample':return model.inspectSample(cmd.track,cmd.index);case 'track':return model.selectTrack(cmd.track);default:return false;}
 }
 const kind=cmd=>['phase','sample','track'].includes(cmd?.kind)?'phase':'device';
 function cancel(resetDraft=!!pending){clearGraphPress();if(pending?.applied)restore();pending=null;ticket=null;scrubDraft=null;if(resetDraft){draft=false;readInputs();}}
 function cancelSubmitted(){cancel(!!pending);}
 function revoke(){receipt=null;ticket=null;}
 function request(cmd){clearGraphPress();if(pending||press||!current(kind(cmd),true)){message='等待真实可见画面';sync();return false;}
   if(cmd.kind==='params'){const q=Core.solve(cmd.raw);if(!q.ok){message=q.message||'参数无效';sync();return false;}}
   if(cmd.kind==='timbre'&&!Core.compareTimbre(cmd.window,cmd.ratio,cmd.thirdPhase).ok){message='频谱参数无效';sync();return false;}
   pending={cmd,prior:receipt,applied:false};message='';sync();return true;
 }
 function sync(){const r=current('device'),phaseOK=current('phase'),p=!!pending;nearButton.textContent=near.active?'返回漫游':'自由观察';nearButton.disabled=!validSeat()||(!near.active&&!r);views.hidden=!near.active;
   for(const [id,n] of Object.entries(viewButtons))n.disabled=!near.active||!validSeat()||!!press||p||id==='minus'&&near.look.zoom<=.72||id==='plus'&&near.look.zoom>=1.65;
   back.disabled=!home||!canRoute()||!active;ordinary.hidden=!!committed.timbre;timbre.hidden=!committed.timbre;
   for(const x of editFields)x.disabled=!r||p;submit.disabled=!r||p||!draft;frequency.disabled=amplitude.disabled=!r||p||!!committed.timbre;timbreBtn.disabled=!r||p;put(timbreBtn,committed.timbre?'返回频率/振幅':'数字频谱');
   track.disabled=phase.disabled=sample.disabled=!phaseOK||p||draft;graphToggle.disabled=!validSeat()||p;graphToggle.setAttribute('aria-expanded',String(graphOpen));
   track.value=committed.phase.track;if(!phaseOK||p)scrubDraft=null;if(scrubDraft!==phase)phase.value=String(Math.round(committed.phase.degrees));if(scrubDraft!==sample)sample.value=String(committed.phase.index??0);
   const sol=committed.solution;for(const k of keys){const q=sol.tracks[k],reading=q.status==='flat'?'设置 '+printable(q.frequency)+' Hz · 振幅0':printable(q.frequency)+' Hz · '+(sol.timbre?'整周期 RMS ':'')+printable(sol.timbre?q.signal.rms:q.amplitude);
     put(trackReads[k].reading,reading);put(trackReads[k].period,q.periodObservable?printable(q.periodMs)+' ms/周期':'零振幅，无法观察周期');}
   const ph=committed.phase,value=committed.visual.value??0;put(phaseRead,ph.active?(ph.index!==null?printable(sol.timesMs[ph.index])+' ms · ':'')+printable(ph.degrees)+'° · '+(value===0?'平衡位':(value>0?'向前 +':'向后 −')+printable(Math.abs(value))):'选择相位或采样点');
   if(graphOpen){
     const pickable=phaseOK&&!draft,stamp=[sol,ph.index,svg.clientWidth,pickable];
     if(!graphStamp||graphStamp.some((v,i)=>v!==stamp[i])){
       const focused=graphRail(d.activeElement),keep=focused&&focused.plot===d.activeElement?focused.key:null;
       clearGraphPress();
       Diagram.render(svg,{solution:sol,compact:svg.clientWidth<540,canPick:pickable,pin:ph.index??-1});graphStamp=stamp;
       if(keep&&pickable)svg.querySelector('[data-plot="'+keep+'"]')?.focus?.({preventScroll:true});
     }
     svg.setAttribute('aria-disabled',String(!pickable||p));
   }
   const C=sol.comparison,A=sol.tracks.a,B=sol.tracks.b,tiny=[];if(!sol.timbre){if(C.sameFrequency===false&&printable(A.frequency)===printable(B.frequency))tiny.push('频率');if(C.sameAmplitude===false&&printable(A.amplitude)===printable(B.amplitude))tiny.push('振幅');}
   put(status,message||(!r&&!phaseOK?'等待可见模型':r&&!phaseOK?'转到膜片一侧查看相位':tiny.length?'两轨'+tiny.join('、')+'的差小于显示精度 · 数字模型':'静音数字模型 · 非实测声压'));
 }
 function prepare(cam){const s0=area();if(!s0||cam!==s0.camera){cancel();revoke();sync();return null;}
   if(pending&&!current(kind(pending.cmd),true)){cancel();revoke();sync();return null;}
   revoke();if(pending){pending.applied=apply(pending.cmd);if(!pending.applied){cancel();sync();return null;}}
   if(near.active&&!near.apply(s0,model.snapshot().solution)){cancel();sync();return null;}
   const s=area();if(!s){cancel();sync();return null;}const seen=visibility(s);if(pending&&!(kind(pending.cmd)==='phase'?seen.membrane&&seen.speaker:seen.speaker&&seen.microphone)){cancel();sync();return null;}
   ticket={camera:cam,pose:pose(cam),gl:s.gl,key:s.key,seq:s.seq,nearVersion:near.active?near.version:null,revision:model.snapshot().revision,seen,drawn:new Set()};return ticket;
 }
 function present(t){const s=area();if(!t||t!==ticket||!matches({...t,seq:t.seq+1},s)||!(renderer.info?.render?.triangles>0)){cancel();revoke();sync();return false;}
   const after=visibility(s,t.seen),checked={};for(const [name,z] of Object.entries(after)){const prior=t.seen[name];if(prior&&t.drawn.has(z.o)&&prior.o===z.o&&prior.tri===z.tri&&prior.point.every((v,i)=>Math.abs(v-z.point[i])<1e-8))checked[name]=z;}
   if(pending){const phaseCommand=kind(pending.cmd)==='phase',ok=phaseCommand?checked.membrane&&checked.speaker:checked.speaker&&checked.microphone;
     if(!ok){cancel();revoke();sync();return false;}if(pending.cmd.kind==='enter')ordinaryPhase=committed.phase;committed=model.snapshot();pending=null;draft=false;readInputs();graphStamp=null;}
   ticket=null;receipt=F({...t,seq:s.seq,seen:F(checked)});if(near.active)image=true;sync();return true;
 }
 function setVisible(yes){if(!yes)suspend();active=!!yes;panel.hidden=!yes;revoke();sync();}
 station.controls=F({element:panel,setVisible});station.cancelBenchAction=()=>suspend();
 function activate(){const s=scope();if(!healthy()||s.room!==station||!s.atBench){setVisible(false);return false;}parked=false;setVisible(true);return true;}
 function go(to){if(!to||!canRoute()||!healthy(scope().room,to)||!requestRoute(to))return false;revoke();returnFocus();return true;}
 function onTransfer(a,b){if(b===station&&peers.includes(a))home=a;}
 function plan(a,b,p){if(!healthy(a,b))return null;const out=mount.plan(p,b.view);return out?out.slice():null;}
 function nearPeer(a,p){if(!point(p)||!visibleStation(a))return null;if(peers.includes(a)&&station.benchReach(p))return station;
   return a===station&&home&&healthy(a,home)&&dist(p,home.view)<.40?home:null;}
 function updateNav(){if(active&&!validSeat()){if(near.active||press||pending)suspend();else revoke();}sync();}
 function enterNear(){if(!current()||!near.begin())return false;revoke();root.classList.add('sound-hall-near');sync();returnFocus();return true;}
 function leaveNear(){if(!near.active)return false;cancelPress();cancelSubmitted();revoke();near.end();root.classList.remove('sound-hall-near');returnFocus();sync();return true;}
 function orient(next){if(!near.active||!validSeat())return false;cancelPress();cancelSubmitted();revoke();return near.view(next);}
 function cancelPress(){if(!press)return false;const p=press;press=null;if(root.hasPointerCapture?.(p.id))try{root.releasePointerCapture(p.id)}catch(_){}return true;}
 function pointerDown(e){if(!near.active)return false;if(press){if(e.pointerId!==press.id)cancelPress();return true;}const a=area();if(!a||e.target!==root&&e.target!==canvas||!e.isPrimary||e.button!==0||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!Number.isFinite(e.timeStamp)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return true;
   cancelSubmitted();revoke();press={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,time:e.timeStamp};try{root.setPointerCapture(press.id);}catch(_){press=null;}return true;
 }
 function pointerMove(e){if(!near.active)return false;if(!press)return true;if(e.pointerId!==press.id||e.pointerType!==press.type||!e.isPrimary||e.buttons!==1||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!Number.isFinite(e.timeStamp)||e.timeStamp<press.time||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||!root.hasPointerCapture?.(press.id)||!validSeat()){cancelPress();return true;}
   const p=press,dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;p.time=e.timeStamp;near.view({yaw:near.look.yaw-dx*.45,pitch:near.look.pitch+dy*.45});revoke();return true;
 }
 function pointerEnd(e,type){if(!near.active)return false;if(!press)return true;if(e.pointerId===press.id&&(type!=='lostpointercapture'||!root.hasPointerCapture?.(press.id)))cancelPress();return true;}
 function wheel(e){if(!near.active)return false;if(!press&&!pending&&validSeat()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&Number.isFinite(e.deltaY))orient({zoom:near.look.zoom-Math.sign(e.deltaY)*.12});e.preventDefault();return true;}
 function key(e,k){if(!near.active)return false;if(k==='escape'){e.preventDefault();leaveNear();return true;}if(e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return false;
   if(['arrowleft','arrowright','arrowup','arrowdown'].includes(k)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){e.preventDefault();const a={arrowleft:{yaw:near.look.yaw-15},arrowright:{yaw:near.look.yaw+15},arrowup:{pitch:near.look.pitch+15},arrowdown:{pitch:near.look.pitch-15}};orient(a[k]);return true;}return false;
 }
 function suspend(){cancelPress();cancel(true);revoke();if(near.active){near.end();root.classList.remove('sound-hall-near');}sync();}
 function park(){parked=true;suspend();}function resume(){parked=false;suspend();}
 function ordinaryDraw(gl,seq){const c=context();if(near.active||!image||!c||c.gl!==gl||c.seq!==seq+1||!(renderer.info?.render?.triangles>0))return false;image=false;sync();return true;}
 function dispose(){if(dead)return false;suspend();dead=true;
   d.removeEventListener('pointerdown',graphOtherDown,true);d.removeEventListener('pointermove',graphMove,true);
   d.removeEventListener('pointerup',graphElseUp,true);d.removeEventListener('pointercancel',clearGraphPress,true);d.removeEventListener('scroll',clearGraphPress,true);
   for(const {o,old,hook} of hooks)if(o.onAfterRender===hook)o.onAfterRender=old;panel.remove();return true;}
 readInputs();sync();
 return F({station,connected,healthy,mounted:visibleStation,get home(){return home;},canRoute,nearPeer,plan,onTransfer,activate,updateNav,suspend,park,resume,adjustLayout:suspend,prepare,present,ordinaryDraw,pointerDown,pointerMove,pointerEnd,wheel,key,get near(){return near.active;},get image(){return image;},blocksCanvas:()=>near.active||image||!!press,diagnostic:()=>F({committed,pending:pending?.cmd??null,receipt:receipt?Object.keys(receipt.seen):[],near:near.look}),dispose});
}
return F({install});
});
