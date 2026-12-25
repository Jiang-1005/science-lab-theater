/* Native walk-scene adapter. Existing ideal sieve ledger is authoritative.
 * No metric concentration/density, real pore count, flow rate or potability inference. */
(function(g){ 'use strict';
// Use the actual folded-back LatheGeometry rim/floor, never the outer cup
// radius. A 1e-4 radial fit tolerance separates coincident glass/liquid
// triangles; all facet angles stay aligned with the real vessel.
function cavity(g){
 const p=g.geometry.parameters, a=p?.points, n=p?.segments, tail=a?.at(-2);
 if(!tail||!Number.isInteger(n)||n<8||n%4!==0||p.phiStart!==0||Math.abs(p.phiLength-2*Math.PI)>1e-10||
    a[0].x!==0||a.at(-1).x!==0||tail.x!==0||tail.y<=a.at(-1).y)return null;
 const Y=tail.y,fit=.9999,coef=n*Math.sin(2*Math.PI/n)/2,rows=[{h:0,r:0,v:0}];
 for(let i=a.length-3;i>=0;i--){
  const {y,x}=a[i],L=rows.at(-1),h=y-Y,r=x*fit;
  if(h<0||h<L.h||r<L.r||(h===L.h&&i!==a.length-3))break;
  if(h===L.h){L.r=r;continue;}
  const d=r-L.r,span=h-L.h;
  rows.push({h,r,v:L.v+coef*span*(L.r*L.r+L.r*d+d*d/3)});
 }
 if(rows.length<2||!(rows.at(-1).v>0))return null;
 function radius(h){
  for(let i=1;i<rows.length;i++){
   const L=rows[i-1],U=rows[i];
   if(h<=U.h)return L.r+(U.r-L.r)*Math.max(0,(h-L.h)/(U.h-L.h));
  }
  return rows.at(-1).r;
 }
 function level(volume){
  if(!Number.isFinite(volume)||volume<0||volume>rows.at(-1).v)return null;
  if(volume===0)return 0;
  const i=rows.findIndex((k,j)=>j>0&&volume<=k.v),L=rows[i-1],U=rows[i],
    dy=U.h-L.h,d=U.r-L.r,v=(volume-L.v)/(coef*dy);
  if(L.r===0)return L.h+dy*Math.cbrt(v/(d*d/3));
  let lo=v/(U.r*U.r),hi=Math.min(1,v/(L.r*L.r));
  for(let j=0;j<40;j++){
   const mid=(lo+hi)*.5,got=mid*(L.r*L.r+mid*(L.r*d+mid*d*d/3));
   if(got<v)lo=mid;else hi=mid;
  }
  return L.h+dy*((lo+hi)*.5);
 }
 return {Y,n,rows,radius,level};
}
function rejectDisplay(root){
 // The display builder owns a fresh mesh/material set for this mount.
 // Release it once before the caller reinstalls its passive fallback.
 const geometries=new Set(),materials=new Set();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(o.geometry)geometries.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)materials.add(m);
 });
 root.removeFromParent();
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
 return null;
}
function build(T,parent,{display,core}={}){
 if(!display?.build||!core?.solve)return null;
 const base=display.build(T,parent,{exteriorFrontWindow:true}),root=base.root;
 const fq=core.solve(core.defaults);
 const find=n=>root.getObjectByName(n);
 const funnel=find('clear funnel with open bore and separate inner wall'),receiver=find('receiving beaker open mouth and thick glass bottom'),idle=find('calm water only with still meniscus');
 if(!funnel||!receiver||!idle||!fq?.ok)return rejectDisplay(root);
 root.name='native ideal filtration apparatus';
 root.traverse(o=>{if(o.isMesh)o.userData.keepInstanceTransform=true;});
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const glass=receiver.material;
 const pos={feed:V(-.551,.945,.154),filtrate:receiver.position.clone()};
 function add(name,geo,mat,p,order=0){const m=new T.Mesh(geo,mat);m.name=name;m.position.copy(p);m.renderOrder=order;m.userData.keepInstanceTransform=true;root.add(m);return m;}
 const profile=(p)=>new T.LatheGeometry(p.map(([r,h])=>new T.Vector2(r,h)),56);
 const feedGlass=add('stock cup with actual wall and floor',profile([[0,0],[.089,0],[.103,.009],[.108,.155],[.109,.162],[.101,.163],[.097,.154],[.091,.017],[0,.012],[0,0]]),glass,pos.feed,-2);
 const feedShape=cavity(feedGlass),outShape=cavity(receiver);
 // Use the original teaching calibration but admit only vessels that
 // can stage every legal water-plus-salt value from the original core.
 const maxMass=core.limits?.water?.[1]+core.limits?.salt?.[1],scale=.085*.088**2/maxMass;
 const requiredVolume=Math.PI*maxMass*scale;
 if(!feedShape||!outShape||!(requiredVolume>0)||
    feedShape.level(requiredVolume)===null||outShape.level(requiredVolume)===null)return rejectDisplay(root);
 const water=new T.MeshPhysicalMaterial({color:'#80b8bf',transparent:true,opacity:.54,roughness:.24,depthWrite:false,clearcoat:.28});
 const rim=new T.MeshPhysicalMaterial({color:'#a4d5d9',transparent:true,opacity:.72,roughness:.20,depthWrite:false,clearcoat:.36});
 function liquid(name,p,R,shape){
   const {Y,n,rows}=shape, stride=n+1;
   const positions=new Float32Array(rows.length*stride*3),indices=[],ring=[];
   for(let j=0;j<=n;j++){const a=2*Math.PI*j/n;ring.push([Math.sin(a),Math.cos(a)]);}
   for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
    const a=(i-1)*stride+j,b=a+1,d=i*stride+j,c=d+1;indices.push(a,b,d,b,c,d);
   }
   const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
   attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);geo.setIndex(indices);geo.setDrawRange(0,0);
   const body=add(name+' mass-scaled liquid sides',geo,water,p,-3);
   body.position.y=p.y+Y;
   const top=add(name+' current liquid surface',new T.CircleGeometry(1,n),rim,p,-3);top.rotation.x=-Math.PI/2;
   return {body,top,R,Y,p,shape,ring,stride,last:null};
 }
 const stock=liquid('upstream stock',pos.feed,.088,feedShape),out=liquid('receiving cup',pos.filtrate,.126,outShape);
 const lens=new T.SphereGeometry(1,16,12);
 const drip=add('transfer illustration along actual open tube axis',lens,rim,V(funnel.position.x,0,funnel.position.z),-1);
 const mouth=funnel.position.y, dropletHeight=.006, flight=.835, cycles=.184;
 const paper=find('seated dry pleated-paper cone with physical thickness');
 const materials=['#be8146','#854a2e','#ae6640'].map(color=>new T.MeshStandardMaterial({color,roughness:.75}));
 const sampleGeo=new T.IcosahedronGeometry(.0055,1);
 const {segments:paperSides,points:paperProfile}=paper.geometry.parameters,
  lip=paperProfile[3],heel=paperProfile[4],step=2*Math.PI/paperSides,
  slope=(lip.y-heel.y)/(lip.x-heel.x),facets=Math.cos(step*.5),
  point=sampleGeo.getAttribute('position');
 function residueSeat(x,z){
  // Rest the whole marker against the inner paper faces, not just its centre
  // above the ideal cone. Each lathe face is flat across its angular sector.
  let y=-Infinity;
  for(let i=0;i<point.count;i++){
   const dx=x+point.getX(i),dz=z+point.getZ(i),a=Math.atan2(dx,dz);
   const faceRadius=Math.hypot(dx,dz)*Math.cos(a-(Math.floor(a/step)+.5)*step)/facets;
   y=Math.max(y,heel.y+(faceRadius-heel.x)*slope-point.getY(i));
  }
  return paper.position.y+y+.0002;
 }
 const samples={feed:[],filter:[],filtrate:[]};
 for(let k=0;k<3;k++){
   for(const site of ['feed','filtrate']){
    const c=site==='feed'?stock:out;
    samples[site].push(add(site+' batch '+k+' sample presence only',sampleGeo,materials[k],V(c.p.x,0,c.p.z)));
   }
   const r=.113+k*.013,a=.8+k*1.88+(k===0?.094:0),x=Math.cos(a)*r,z=Math.sin(a)*r;
   samples.filter.push(add('paper retained batch '+k+' sample presence only',sampleGeo,materials[k],V(paper.position.x+x,residueSeat(x,z),paper.position.z+z)));
 }
 const boot=core.solve({...core.defaults,progress:0});
 let active=false, origin=null,lastP=null,lastDropSolution=null;
 const anchor=new T.Object3D();anchor.name='true filtration near edge anchor';anchor.position.set(.03,1.25,.255);root.add(anchor);
 function paintLiquid(c,h,mass){
  const {body,top,p,Y,shape,ring,stride}=c,r=shape.radius(h);
  body.visible=top.visible=h>0&&r>0;
  top.position.y=p.y+Y+h;top.userData.liquidMassG=mass;
  if(h!==c.last){
   c.last=h;top.scale.set(r,r,1);
   const geo=body.geometry,a=geo.attributes.position,rows=shape.rows;
   let used=0;
   for(let i=0;i<rows.length;i++){
    const node=rows[i],below=node.h<h,height=below?node.h:h,radius=below?node.r:r;
    if(below||i===0||rows[i-1].h<h)used++;
    for(let j=0;j<stride;j++)a.setXYZ(i*stride+j,radius*ring[j][0],height,radius*ring[j][1]);
   }
   geo.setDrawRange(0,Math.max(0,used-1)*shape.n*6);
   a.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
   if(geo.boundingBox)geo.computeBoundingBox();
  }
  return {h,level:top.position.y};
 }
 function update(state){
  const q=state?.solution??state;
  if(q?.ok!==true||!q.feed||!q.filtrate||!Array.isArray(q.batches))return false;
  const fm=q.feed.water+q.feed.salt,om=q.filtrate.water+q.filtrate.salt;
  const fh=stock.shape.level(Math.PI*fm*scale),oh=out.shape.level(Math.PI*om*scale);
  if(fh===null||oh===null)return false;
  const f=paintLiquid(stock,fh,fm),o=paintLiquid(out,oh,om),p=q.params.progress;
  for(const site of ['feed','filter','filtrate'])for(let k=0;k<3;k++){
    const s=samples[site][k], depth=site==='feed'?f:site==='filtrate'?o:null;
    s.visible=state?.showParticles!==false&&q.batches[k][site]>0&&(!depth||depth.h>0);
    if(depth){
      const cup=site==='feed'?stock:out,sy=Math.min(1,depth.h*.84/(2*.0055));
      // The smallest crossed section, not the upper disk, must carry
      // every original batch-presence marker in the shallow bottom bowl.
      const available=cup.shape.radius(depth.h*.5-sy*.0055)*Math.cos(Math.PI/cup.shape.n);
      const a=.8+k*2.09,offset=available*.42,sr=Math.min(1,available*.54/.0055);
      s.position.set(cup.p.x+Math.cos(a)*offset,depth.level-depth.h*.5,cup.p.z+Math.sin(a)*offset);
      s.scale.set(sr,sy,sr);
    }
  }
  const run=state?.running===true&&p>0&&p<100&&om*scale/(out.R*out.R)>.00001;
  if(!run){
    // Pause hides the illustration without rewinding it. The session
    // keeps the same immutable solved sample for a real pause. A seek,
    // comparison, rewind, or return via deactivate retires that sample.
    if(q!==lastDropSolution){origin=lastP=lastDropSolution=null;}
    drip.visible=false;
  }
  else{
    if(origin===null||p<lastP)origin=p;
    lastP=p;lastDropSolution=q;
    const phase=((p-origin)*cycles)%1, t=Math.min(1,phase/flight);
    const s=1-Math.max(0,(phase-flight)/(1-flight));
    const h=dropletHeight*s;
    drip.position.y=(mouth-dropletHeight)*(1-t*t)+(o.level+h)*t*t;
    drip.scale.set(.005*s,h,.005*s);
    drip.visible=s>.02;
    drip.userData.phase=phase;
  }
  idle.visible=false;
  active=true;return true;
 }
 function deactivate(){
  update(boot);
  for(const o of [stock.body,stock.top,out.body,out.top,drip,...Object.values(samples).flat()])o.visible=false;
  idle.visible=true;active=false;
 }
 deactivate();
 return {root,anchor,pickables:[funnel,receiver,feedGlass],update,deactivate,
  getWorldAnchor(){return anchor.getWorldPosition(V());},view(){return {active,funnel,receiver,feedGlass,stock,out,drip,samples,idle,mouth};}};
}
g.ScienceLiveFilterStage=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
