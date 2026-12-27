(function(g){'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Technology Hall | exposed timber workshop';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.8,metalness=0)=>new S({color,roughness,metalness});
 const oak=M(0xad8057),beamWood=M(0x866342),wall=M(0xbbab91),panel=[M(0xba9168),M(0xc09970),M(0xa77b54)],stone=M(0xb4ab97),steel=M(0x4d655a,.58,.31),roofM=M(0x6e8273,.66,.29),underside=M(0xa5896b),bolt=M(0x3d5045,.51,.40);
 const clear=new S({color:0xa4c6b6,roughness:.28,opacity:.34,transparent:true,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,wallT=.25,eave=3.48,ridge=5.04,ridgeX=-.85,doorHalf=1.1,doorTop=2.55,L=1.73,R=Math.min(4.12,X-.36),lo=.73,hi=2.40;
 const put=(geo,mat,n,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,mat);o.name=n;o.position.set(x,y,z);o.castShadow=!mat.transparent;o.receiveShadow=true;root.add(o);return o;};
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 function bar(a,b,x,d0,m,n){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),mid=p.clone().lerp(q,.5),dir=q.clone().sub(p);
  const o=box(x,dir.length(),d0,mid.x,mid.y,mid.z,m,n);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o;
 }
 const roofY=x=>x<ridgeX?eave+(ridge-eave)*(x+X)/(ridgeX+X):ridge-(ridge-eave)*(x-ridgeX)/(X-ridgeX);
 const face=(a,b,lo0,hi0,m,n)=>box(b-a,hi0-lo0,wallT,(a+b)/2,(lo0+hi0)/2,Z-wallT/2,m,n);
 // The timber exterior is a real layered wall within the former 250mm
 // solid envelope. The old smooth interior face stays on its exact plane.
 // Recess the structural infill, seat a separate thin dark sheathing skin,
 // then mount boards with open vertical joints and real chamfered edges.
 const layer=.066,skin=.006,boardDepth=.061,joint=.018,edge=.006,edgeDepth=.008;
 const backing=M(0x785f48,.86,.02),mapDoc=g.document;
 // Slight vertical fibre variation accompanies the real joints; it is not
 // the joint itself or a fake relief. Three maps are shared by all boards.
 if(mapDoc?.createElement)for(const [i,m] of panel.entries()){
  const canvas=mapDoc.createElement('canvas');canvas.width=128;canvas.height=512;const c=canvas.getContext('2d');
  if(!c)continue;
  c.fillStyle='#fbf8f3';c.fillRect(0,0,128,512);
  let seed=192837+i*9059;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let j=0;j<88;j++){
   const u=random()*128,phase=random()*Math.PI*2,drift=.45+random()*1.6;
   c.strokeStyle='rgba(116,80,51,'+(.014+random()*.042)+')';c.lineWidth=.32+random()*.66;
   c.beginPath();for(let y=0;y<=512;y+=8){
    const x=u+drift*Math.sin(y*.018+phase)+.37*Math.sin(y*.038+phase*.7);
    if(y===0)c.moveTo(x,y);else c.lineTo(x,y);
   }c.stroke();
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;m.map=tex;m.needsUpdate=true;
 }
 const boardShapes=new Map();
 function boardGeometry(width,height){
  const key=width+'|'+height;if(boardShapes.has(key))return boardShapes.get(key).clone();
  const x=width*.5,e=Math.min(edge,width*.16),outline=new T.Shape([
   [-x,boardDepth],[x,boardDepth],[x,edgeDepth],[x-e,0],[-x+e,0],[-x,edgeDepth]
  ].map(([u,v])=>new T.Vector2(u,v)));
  const geom=new T.ExtrudeGeometry(outline,{depth:height,bevelEnabled:false,steps:1});
  geom.rotateX(-Math.PI/2);geom.translate(0,-height*.5,0);
  const p=geom.getAttribute('position'),n=geom.getAttribute('normal'),uv=geom.getAttribute('uv');
  for(let j=0;j<p.count;j++){
   const u=Math.abs(n.getX(j))>.97?(p.getZ(j)+boardDepth)/boardDepth:.5+p.getX(j)/width,
     v=Math.abs(n.getY(j))>.97?(p.getZ(j)+boardDepth)/boardDepth:.5+p.getY(j)/height;
   uv.setXY(j,u,v);
  }
  boardShapes.set(key,geom);return geom.clone();
 }
 function clad(a,b,low,high,yaw,outer,n,baseFinish){
  const width=b-a,h=high-low,mid=(a+b)*.5,cy=(low+high)*.5,c=Math.cos(yaw),s=Math.sin(yaw),
    point=(u,y,depth)=>[c*u+s*(outer-depth),y,-s*u+c*(outer-depth)],
    block=(u0,u1,y0,y1,deep,near,mat,label)=>{
     if(u1<=u0||y1<=y0)return;
     const p=point((u0+u1)*.5,(y0+y1)*.5,(deep+near)*.5);
     const o=box(u1-u0,y1-y0,deep-near,...p,mat,label);o.rotation.y=yaw;return o;
    };
  block(a,b,low,high,wallT,layer,wall,n);
  block(a,b,low,high,layer,layer-skin,backing,'timber exterior continuous seated sheathing');
  // The two existing stone side pads and eaves already close these joints.
  // On the end walls the matching visible sill and top fascia complete the
  // layer without altering any aperture or its original jamb/beam.
  const side=Math.abs(s)>.5,bottom=low===0?Math.min(high,.35):low,top=high===3.34?Math.max(bottom,3.24):high;
  if(baseFinish&&bottom>low)block(a,b,low,bottom,boardDepth,0,stone,'solid matching timber facade masonry plinth');
  if(!side&&top<high)block(a,b,top,high,boardDepth,0,beamWood,'solid timber facade upper closure rail');
  if(top<=bottom)return;
  const count=Math.max(1,Math.round(width/.245)),pitch=width/count,actualJoint=Math.min(joint,pitch*.18),each=pitch-actualJoint;
  for(let i=0;i<count;i++){
   const u=a+(i+.5)*pitch,p=point(u,(bottom+top)*.5,0),
     variation=((i*7+Math.round(outer*10)+Math.round(a*23))%3+3)%3,
     o=put(boardGeometry(each,top-bottom),panel[variation],
       'seated vertical timber weather board with chamfered arris',...p);
   o.rotation.y=yaw;
  }
 }
 box(w,.10,d,0,-.059,0,stone,'timber workshop buried floor datum');
 for(const s of [-1,1]){
  clad(-Z+wallT,Z-wallT,0,3.34,s*Math.PI/2,X,'infill side wall seated inside end frames',false);
  box(.27,.35,d-.06,s*(X-.114),.175,0,stone,'mechanical foundation side pad');
 }
 clad(-X,X,0,3.34,Math.PI,Z,'solid rear workshop wall',true);
 clad(-X,-doorHalf,0,3.34,0,Z,'left wood wall continuous substrate',true);
 clad(doorHalf,L,0,3.34,0,Z,'pier between door and controls window',true);
 face(L,R,0,lo,stone,'solid wall below demonstration window');
 clad(L,R,hi,3.34,0,Z,'solid wall above demonstration window',false);
 clad(R,X,0,3.34,0,Z,'front right wall return',true);
 face(-doorHalf,doorHalf,doorTop,3.34,beamWood,'real header above original portal');
 // The temporary unsubmitted profile templates are not owned by the scene.
 for(const geom of boardShapes.values())geom.dispose();boardShapes.clear();
 for(const s of [-1,1]){
  box(.151,doorTop,.31,s*(doorHalf+.082),doorTop/2,Z-.043,oak,'actual timber entrance jamb outside clearance');
  box(.19,.23,.31,s*(doorHalf+.112),.115,Z-.050,stone,'entrance jamb stone socket');
 }
 box(2.2,.024,.29,0,-.004,Z-.035,stone,'8mm near-flush threshold');
 const ww=R-L,hh=hi-lo,mx=(L+R)/2,my=(lo+hi)/2;
 box(ww+.10,.081,.28,mx,lo-.035,Z-.083,oak,'full timber window sill');
 box(ww+.10,.09,.29,mx,hi+.041,Z-.074,oak,'full timber window head');
 for(const x of [L+.037,R-.037])box(.074,hh,.172,x,my,Z-.076,steel,'solid steel reveal jamb');
 // Seat one ten millimetre glass slab in the original timber head, sill and jambs.
 put(new T.BoxGeometry(ww-.145,hh-.006,.010),clear,'single real tank display glazing',mx,my,Z-.104);
 // Single offset timber gable. Roof skins are two fully closed folded prisms
 // with opposite underside normals and a connected ridge.
 function roofPlate(a,b){
  const y0=roofY(a),y1=roofY(b),q=Z+.11,t=.125;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([a,y0,-q,b,y1,-q,b,y1,q,a,y0,q,a,y0-t,-q,b,y1-t,-q,b,y1-t,q,a,y0-t,q],3));
  geo.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);
  const sh=geo.toNonIndexed();geo.dispose();sh.computeVertexNormals();for(let i=0;i<6;i++)sh.addGroup(i*6,6,Math.min(i,2));
  return put(sh,[roofM,underside,steel],'solid offset single-gable roof skin');
 }
 roofPlate(-X-.09,ridgeX);roofPlate(ridgeX,X+.09);
 for(const x of [-X+.10,X-.10])box(.20,.24,d,x,3.36,0,oak,'continuous timber eaves beam');
 const footSpan=X-.34,topY=4.82,tie=3.17;
 const supports=[];
 for(const z of [-2.55,-.85,.85,2.55]){
  for(const s of [-1,1]){
   const x=s*footSpan;
   box(.32,.16,.29,x,.08,z,stone,'truss pier masonry socket');
   box(.19,tie-.16,.18,x,(tie+.16)/2,z,beamWood,'load-bearing workshop post');
   bar([x,tie,z],[ridgeX,topY,z],.152,.23,oak,'sloping glue-laminated truss chord');
   const knee=(x+ridgeX)/2,headY=(tie+topY)/2;
   bar([ridgeX,tie,z],[knee,headY,z],.105,.14,oak,'real visible diagonal truss web');
   bar([x,tie,z],[x*.95,3.45,z],.103,.137,beamWood,'diagonal knee brace to eaves');
   box(.265,.205,.008,x,tie,z+.122,steel,'eight millimetre steel truss splice plate');
   for(const off of [-.059,.059]){const a=put(new T.CylinderGeometry(.019,.019,.040,8),bolt,'spanning truss bolt head',x+off,tie+.014,z+.135);a.rotation.x=Math.PI/2;}
  }
  bar([-footSpan,tie,z],[footSpan,tie,z],.168,.22,oak,'continuous structural tie below roof');
  bar([ridgeX,tie,z],[ridgeX,topY,z],.132,.18,beamWood,'king post joining tie and ridge');
  box(.178,.18,.008,ridgeX,topY-.052,z+.125,steel,'ridge splice plate');
  supports.push(z);
 }
 // Sloping roof purlins span every truss and meet the real roof underside.
 for(const x of [-3.40,-2.10,ridgeX,.44,1.77,3.18]){
  const y=roofY(x)-.18;box(.092,.115,d-.09,x,y,0,beamWood,'longitudinal purlin along underside');
  const footX=x<ridgeX?-footSpan:footSpan;
  const slope=(topY-tie)/(ridgeX-footX);
  const chordTop=tie+slope*(x-footX)+.076*Math.hypot(1,slope);
  const underside=y-.0575;
  if(underside-chordTop>.007){
   const bottom=chordTop-.023,head=underside+.009;
   for(const z of supports)box(.106,head-bottom,.145,x,(head+bottom)/2,z,oak,'bearing block from actual chord to purlin');
  }
 }
 function highGable(a,b,dir){
  const z=dir*(Z-.06),base=3.34,top0=roofY(a)-.125,top1=roofY(b)-.125;
  const verts=dir>0?[a,base,z,b,base,z,b,top1,z,a,top0,z]:[a,base,z,a,top0,z,b,top1,z,b,base,z];
  // Keep the original outward plane, close its thin inward shell, and let
  // FrontSide submit only the entering interface from either observation side.
  const inside=verts.map((v,i)=>i%3===2?v-dir*.010:v),indices=[0,1,2,0,2,3,4,6,5,4,7,6];
  for(let i=0;i<4;i++){const j=(i+1)%4;indices.push(i,i+4,j+4,i,j+4,j);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([...verts,...inside],3));geo.setIndex(indices);
  const shell=geo.toNonIndexed();geo.dispose();shell.computeVertexNormals();put(shell,clear,'one outward transparent high end-light pane');
 }
 for(const z of [-Z+.05,Z-.05]){
   for(const x of [-3.7,-2.7,-1.75,-.85,.23,1.35,2.49,3.6]){
    const h=roofY(x)-.125-3.34; if(h>.035)box(.086,h,.14,x,3.34+h/2,z,beamWood,'high gable mullion firmly between top rail and roof');
   }
   for(const x of [-X+.095,X-.095]){
    const h=roofY(x)-.125-3.34;if(h>.035)box(.18,h,.16,x,3.34+h/2,z,oak,'solid high end-light outer frame');
   }
 }
 for(const dir of [-1,1]){
   highGable(-X,ridgeX,dir);highGable(ridgeX,X,dir);
   box(w,.091,.145,0,3.379,dir*(Z-.071),beamWood,'continuous high end-light base rail');
 }
 return {root,footprint:{w,d},door:{x:0,z:Z,width:2.20,height:2.55},
 aperture:{minX:L,maxX:R,minY:lo,maxY:hi,z:Z-.099},truss:{stations:supports,tie,ridge:topY,footSpan},centerSight:{x:0,z:-.65}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTechnologyStructure=api;
})(typeof window==='undefined'?globalThis:window);
