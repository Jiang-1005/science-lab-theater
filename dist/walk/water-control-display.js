/* Passive comparison for the existing water-level feedback lesson.
 * No flow animation, electrical diagram, telemetry or model response. */
(function(global){
'use strict';
function build(T,parent,{exteriorFrontWindow=false}={}){
 const root=new T.Group();root.name='technology static two water control tanks';parent.add(root);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const mat=(color,roughness=.57,metalness=.12)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const iron=mat('#394a4a',.55,.35), bench=mat('#aea897',.75,.06), pad=mat('#414b43',.88,.03);
 const steel=mat('#a0aaa2',.39,.43), brass=mat('#a88d61',.50,.40), timer=mat('#915d44',.58,.13),sense=mat('#417b75',.52,.17);
 const pearl=mat('#eee6d1',.73,0), cable=mat('#363d44',.82,0);
 const glazing=new T.MeshPhysicalMaterial({color:'#b3ccc9',roughness:.18,opacity:.24,transparent:true,depthWrite:false,side:T.FrontSide,clearcoat:.50});
 const lip=new T.MeshPhysicalMaterial({color:'#8eb3b3',roughness:.25,opacity:.54,transparent:true,depthWrite:false,side:T.FrontSide});
 const wetTop=new T.MeshPhysicalMaterial({color:'#83bcc4',roughness:.31,opacity:.48,transparent:true,depthWrite:false,side:T.FrontSide,clearcoat:.30});
 const wetWall=new T.MeshPhysicalMaterial({color:'#7ab1b6',roughness:.36,opacity:.35,transparent:true,depthWrite:false,side:T.FrontSide});
 function put(name,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;
  if(m.transparent)o.renderOrder=exteriorFrontWindow?-2:0;
  root.add(o);return o;
 }
 const box=(n,x,y,z,w,h,d,m)=>put(n,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(n,x,y,z,r,R,h,m,N=24)=>put(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
 const face=(n,x,y,z,r,h,m,N=24)=>{
  const o=cyl(n,x,y,z,r,r,h,m,N);o.rotation.x=Math.PI/2;return o;
 };
 const rod=(n,a,b,r,m,N=12)=>{
  const v=V(...a),q=V(...b),d=q.clone().sub(v),mid=v.clone().lerp(q,.5);
  const o=cyl(n,mid.x,mid.y,mid.z,r,r,d.length(),m,N);o.quaternion.setFromUnitVectors(V(0,1),d.normalize());return o;
 };
 function bent(n,points,r,m){
   const poly=new T.CatmullRomCurve3(points.map(a=>V(...a)),false,'centripetal');
   return put(n,new T.TubeGeometry(poly,24,r,8,false),m);
 }
 const top=.806,y0=.860,yTop=1.396,h=yTop-y0,innerW=.349,innerD=.315,wall=.010,
       outW=innerW+wall*2,outD=innerD+wall*2,zTank=.037,floorY=y0+.018;
 // The still display and untouched live lesson represent the same fill.
 // Use the live floor-to-brim calibration, taking the original 50 cm
 // startup height from the core when the full campus scripts are present.
 const initialCm=global.WaterFeedbackCore?.defaults.initial??50;
 const waterY=floorY+(yTop-floorY)*initialCm/80;
 // A continuous instrument bench, not four unfinished cuboids. The
 // original top plane, support centres and outer envelope are unchanged.
 // Closed, small radius steel/pad and laminated worktop profiles remain
 // actual geometry under the old tanks and controls, with no fake panel.
 const frameFinish=mat('#526866',.59,.16),footFinish=mat('#37443e',.89,.02),
  sealedEdge=mat('#52645f',.62,.10);
 bench.color.set('#b9baaf');bench.roughness=.72;bench.metalness=.02;
 function benchMember(w,h,d,r,bevel,layered=false){
  const X=w/2,Y=h/2,Z=d/2;
  const levels=layered?[[-Y,bevel],[-Y+bevel,0],[-Y+.012,0],[Y-bevel,0],[Y,bevel]]:
   [[-Y,bevel],[-Y+bevel,0],[Y-bevel,0],[Y,bevel]];
  const positions=[],indices=[],uvs=[],groups=[],steps=5;
  function ring(l){
   const [y,inset]=l,corner=r-inset,x=X-inset,z=Z-inset,ids=[];
   for(let k=0;k<4;k++){
    const cx=(k===0||k===3?1:-1)*(x-corner),cz=(k<2?1:-1)*(z-corner);
    for(let j=0;j<steps;j++){
     const t=(k+j/(steps-1))*Math.PI/2,px=cx+corner*Math.cos(t),pz=cz+corner*Math.sin(t);
     ids.push(positions.length/3);positions.push(px,y,pz);uvs.push(px/w+.5,pz/d+.5);
    }
   }
   return ids;
  }
  const cap=(l,top,m)=>{
   const a=ring(l),i0=indices.length,center=positions.length/3;positions.push(0,l[0],0);uvs.push(.5,.5);
   for(let i=0;i<a.length;i++){const j=(i+1)%a.length;indices.push(center,a[top?j:i],a[top?i:j]);}
   groups.push([i0,indices.length-i0,m]);
  };
  cap(levels[0],false,layered?1:0);
  for(let k=0;k<levels.length-1;k++){
   const a=ring(levels[k]),b=ring(levels[k+1]),i0=indices.length;
   for(let i=0;i<a.length;i++){const j=(i+1)%a.length;indices.push(a[i],b[i],a[j],a[j],b[i],b[j]);}
   groups.push([i0,indices.length-i0,layered&&k<2?1:0]);
  }
  cap(levels.at(-1),true,0);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  g.computeBoundingBox();g.computeBoundingSphere();
  if(layered)for(const [start,count,material]of groups){
   const last=g.groups.at(-1);if(last?.materialIndex===material&&last.start+last.count===start)last.count+=count;
   else g.addGroup(start,count,material);
  }
  return g;
 }
 for(const x of [-.596,.596])for(const z of [-.227,.227]){
  put('soft shoe resting on floor',benchMember(.140,.048,.122,.014,.004),footFinish,x,.024,z);
  put('square bench upright',benchMember(.094,.739,.092,.009,.0035),frameFinish,x,.412,z);
 }
 for(const z of [-.227,.227])put('load frame under bench',benchMember(1.276,.080,.078,.008,.0035),frameFinish,0,.753,z);
 // These matching perimeter rails terminate into the two actual existing
 // long load frames (6 mm seated into each), no extra protrusion into
 // the feet, aisle or tank supports.
 for(const x of [-.596,.596])put('side worktop load rail',benchMember(.076,.070,.388,.007,.003),frameFinish,x,.753,0);
 // A rear anti-racking crossbar seats eleven millimetres into the two
 // original rear uprights; no front access obstruction or extra foot.
 put('rear bench lower crossbar',benchMember(1.120,.046,.054,.006,.0025),frameFinish,0,.300,-.227);
 put('leveled lab worktop',benchMember(1.418,.038,.699,.016,.003,true),[bench,sealedEdge],0,.787,0);
 for(const key of ['timer','feedback']){
  const sensor=key==='feedback',x=sensor?.356:-.356,role=sensor?sense:timer;
  box(key+' underlying steel cradle',x,.834,zTank,.428,.056,.372,iron);
  // Five original named pieces jointly form one closed, wet-sided
  // glass vessel. Each keeps its original local bounds and transform
  // for the live stage's ruler, pick and empty-floor witnesses. Shared
  // edges meet directly; no buried coplanar transparent faces remain.
  const ys=[-h/2,-h/2+.018,h/2],xs=[-outW/2,-innerW/2,innerW/2,outW/2],
   zs=[-outD/2,-innerD/2,innerD/2,outD/2],cut=(a,i)=>[a[i],a[i+1]];
  function glassPart(name,cx,cy,cz){
   const coords=[];
   function panel(axis,f,u,v,sign){
    // The axis fixes a physical plane; u/v traverse its two other axes.
    const point=(a,b)=>axis===0?[f,a,b]:axis===1?[a,f,b]:[a,b,f];
    const p=[point(u[0],v[0]),point(u[1],v[0]),point(u[1],v[1]),point(u[0],v[1])],
     order=(axis===1?-sign:sign)>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
    for(const i of order)coords.push(...p[i]);
   }
   function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.computeVertexNormals();
    return put(name,geo,glazing,cx,cy,cz);
   }
   return {panel,finish};
  }
  const floor=glassPart(key+' thick glass floor',x,y0+.009,zTank);
  // Entire outside underside, partitioned at the existing wall corners.
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)floor.panel(1,-.009,cut(xs,i),cut(zs,j),-1);
  floor.panel(1,.009,cut(xs,1),cut(zs,1),1);
  floor.finish();
  for(const s of [-1,1]){
   const side=glassPart(key+' full-height side glass',x+s*(innerW+wall)/2,y0+h/2,zTank);
   for(let j=0;j<3;j++) {
    side.panel(0,s*wall/2,[ys[0],ys[2]],cut(zs,j),s);
    side.panel(1,ys[2],[-wall/2,wall/2],cut(zs,j),1);
   }
   side.panel(0,-s*wall/2,[ys[1],ys[2]],cut(zs,1),-s);
   for(const end of [-1,1])side.panel(2,end*outD/2,[-wall/2,wall/2],[ys[0],ys[2]],end);
   side.finish();
   const end=glassPart(key+' full-height front and back glass',x,y0+h/2,zTank+s*(innerD+wall)/2);
   end.panel(2,s*wall/2,cut(xs,1),[ys[0],ys[2]],s);
   end.panel(2,-s*wall/2,cut(xs,1),[ys[1],ys[2]],-s);
   end.panel(1,ys[2],cut(xs,1),[-wall/2,wall/2],1);
   end.finish();
   box(key+' real side lip',x+s*(innerW+wall)/2,yTop,zTank,.012,.009,outD+.002,lip);
   box(key+' real end lip',x,yTop,zTank+s*(innerD+wall)/2,innerW,.009,.012,lip);
  }
  // A single water height and identical dimensions on both sides. No
  // target line, texture ripple, dropped water or unexplained colors.
  const waterG=new T.BoxGeometry(innerW-.002,waterY-floorY,innerD-.002);
  const liquid=put(key+' equal static water body',waterG,[wetWall,wetWall,wetTop,wetWall,wetWall,wetWall],x,(floorY+waterY)/2,zTank);
  liquid.castShadow=false;liquid.receiveShadow=false;liquid.renderOrder=exteriorFrontWindow?-3:0;
  // Common visual actuator assemblies with real case, plinth and copper-free ports.
  if(sensor){
   // The independent round probe foot shares the worktop, not the pump
   // sole. Relieve the sole's inboard face toward the broad probe base
   // while still supporting the entire actuator enclosure at its top.
   const shoe=new T.Shape();
   shoe.moveTo(-.1015,0);shoe.lineTo(.119,0);
   shoe.lineTo(.119,.044);shoe.lineTo(-.107,.044);shoe.closePath();
   put(key+' pump feet',new T.ExtrudeGeometry(shoe,{depth:.142,bevelEnabled:false}),pad,x,top,-.315);
  }else box(key+' pump feet',x,.828,-.244,.238,.044,.142,pad);
  box(key+' unpowered mechanical actuator enclosure',x,.903,-.244,.213,.126,.137,role);
  face(key+' satin motor end cap',x-.040,.909,-.172,.044,.017,steel);
  cyl(key+' feed gland under real support pipe',x+.062,.981,-.244,.026,.032,.035,steel,20);
  // Stand the post on the worktop, 6 mm beyond the widest pump foot.
  const postR=.018,postX=x+.119+.006+postR;
  rod(key+' grounded back tube support',[postX,top,-.272],[postX,1.532,-.272],postR,iron,16);
  // Retain the pipe-side edge. Capture the full post with 4 mm of metal behind and outboard.
  const left=x+.038,right=postX+postR+.004;
  box(key+' guide clamp with solid tie to uprights',(left+right)/2,1.448,-.2515,right-left,.035,.085,iron);
  // Seat the whole slanted tube end inside the nozzle sleeve; keep the open mouth below it.
  bent(key+' visible disconnected-flow supply spout',[[x+.062,.993,-.244],[x+.062,1.451,-.244],
    [x+.062,1.552,-.218],[x+.062,1.565,-.059],[x+.062,1.520,-.041]],.020,steel);
  // The distal metal tube is an OPEN annulus suspended above the vessel.
  const d=.052,mouth=new T.LatheGeometry([[.015,0],[.024,0],[.025,.010],[.025,d],[.016,d],[.015,0]].map(([r,y])=>new T.Vector2(r,y)),36);
  put(key+' open outlet lip above tank',mouth,steel,x+.062,1.478,-.041);
  // Unmarked physical covers, not operational inputs or wiring diagrams.
  box(key+' grounded control enclosure shoe',x-.119,.821,.278,.143,.030,.106,pad);
  box(key+' closed non-operating control enclosure',x-.119,.903,.278,.137,.147,.104,role);
  if(!sensor){
   face('open-loop mechanical timer face, no display values',x-.119,.921,.335,.049,.011,pearl,32);
   face('timer face central spindle',x-.119,.921,.343,.010,.010,brass,16);
   const grip=box('timer selector paddle',x-.107,.934,.344,.035,.012,.009,iron);
   grip.rotation.z=.68;
  }else{
   // Insulated signal lead goes physically from the visible probe head into
   // a sealed case; no terminals, pinout, power or connectable circuit.
   cyl('feedback probe stand foot',x-.145,.827,-.257,.037,.040,.042,iron);
   rod('feedback probe upright',[x-.145,.843,-.257],[x-.145,1.541,-.257],.013,steel);
   rod('feedback overhead probe arm',[x-.145,1.525,-.257],[x-.145,1.525,.026],.011,steel);
   cyl('physical feedback probe collar',x-.145,1.512,.026,.024,.024,.047,sense,20);
   // The installed comparison has a fixed 50 cm start and one 10 cm
   // disturbance; its separate tank-empty lesson does not use this probe.
   // Keep the sensing head below the 40 cm mark without moving the mount.
   const nativeLowY=floorY+(yTop-floorY)*40/80;
   const tipTop=nativeLowY-.012,tipHeight=.026,shaftTop=1.5005,shaftBottom=tipTop-.0015;
   cyl('feedback-only sealed water probe shaft',x-.145,(shaftTop+shaftBottom)*.5,.026,.010,.010,shaftTop-shaftBottom,steel,16);
   cyl('feedback-only submerged sealed probe tip',x-.145,tipTop-tipHeight*.5,.026,.016,.014,tipHeight,sense,20);
   box('feedback strain relief on sealed enclosure',x-.119,.975,.275,.040,.029,.032,iron);
   bent('feedback-only sheathed signal lead without terminals',[[x-.145,1.541,.026],[x-.158,1.592,.101],
     [x-.184,1.561,.198],[x-.184,1.379,.270],[x-.166,1.019,.276],[x-.119,.984,.275]],.007,cable);
  }
 }
 return {root,waterY};
}
global.ScienceWaterControlDisplay=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
