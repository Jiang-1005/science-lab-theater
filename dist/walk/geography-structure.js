(function(g){'use strict';
function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Geography pavilion | solid local strata and tactile landforms';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.84,metalness=0)=>new S({color,roughness,metalness});
 // A small repeatable mineral grain in metre-space UVs. No external images.
 const grain=new Uint8Array(256*128*4);
 let seed=2419;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<128;j++){
  const seam=8*rand()+6*Math.cos(j*Math.PI/8);
  for(let i=0;i<256;i++){
   const k=4*(256*j+i),v=Math.min(255,197+seam+rand()*48+8*Math.sin(i*.049+j*.49)+(rand()<.023?-52:0));
   grain[k]=grain[k+1]=grain[k+2]=v;grain[k+3]=255;
  }
 }
 const texture=new T.DataTexture(grain,256,128);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(.48,.96);
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 const stone=color=>new S({color,roughness:.91,map:texture});
 const shale=stone(0x635444),clay=stone(0xb96744),ochre=stone(0xd49863),sand=stone(0xecd0a0),chalk=stone(0xffeaca);
 const lining=M(0xe6dbc1),slate=M(0x24464a,.63,.19),roofM=M(0x39706e,.72,.19);
 // The display walls remain a quiet warm mineral finish, not a geological
 // section. One seamless, metre-scale, low-contrast atlas is shared by
 // only the three inner faces; the outer cladding and reveals stay literal.
 const N=128,wallPixels=new Uint8Array(N*N*4);
 const wallHash=(x,y,k)=>{let a=Math.imul(x+13,2246822519)^Math.imul(y+27,3266489917)^Math.imul(k,668265263);a=Math.imul(a^(a>>>15),2246822519);return ((a^(a>>>13))>>>0)/4294967295;};
 function wallNoise(u,v,k){
  const x=u*k,y=v*k,i=Math.floor(x),j=Math.floor(y);
  const s=x-i,t=y-j,fx=s*s*(3-2*s),fy=t*t*(3-2*t),h=(a,b)=>wallHash((a+k)%k,(b+k)%k,k);
  const a=h(i,j),b=h(i+1,j),c=h(i,j+1),e=h(i+1,j+1);
  return (a+(b-a)*fx)*(1-fy)+(c+(e-c)*fx)*fy;
 }
 let wallSum=0;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=(x+.5)/N,v=(y+.5)/N,k=(y*N+x)*4;
  const tone=Math.round(Math.max(218,Math.min(253,238+20*(wallNoise(u,v,4)-.5)+12*(wallNoise(u,v,13)-.5)+7*(wallNoise(u,v,31)-.5)+4*(wallHash(x,y,N)-.5))));
  wallPixels[k]=wallPixels[k+1]=wallPixels[k+2]=tone;wallPixels[k+3]=255;wallSum+=tone;
 }
 const wallTex=new T.DataTexture(wallPixels,N,N);
 wallTex.name='Quiet mineral finish | seamless 2.65 metre tile';
 wallTex.wrapS=wallTex.wrapT=T.RepeatWrapping;wallTex.minFilter=T.LinearMipmapLinearFilter;wallTex.magFilter=T.LinearFilter;
 wallTex.generateMipmaps=true;wallTex.needsUpdate=true;
 const innerLining=lining.clone();innerLining.name='Geography | quiet indoor mineral facing';innerLining.map=wallTex;innerLining.color.multiplyScalar(255*N*N/wallSum);
 const lip=M(0x76a39a,.53,.23),copper=M(0xd89c5f,.57,.32),innerRoof=M(0x96704d);
 const glass=new S({color:0xbdd4c0,roughness:.27,transparent:true,opacity:.28,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,D=.25,wallH=3.90,doorHalf=1.10,doorTop=2.55,step=.70;
 const opening={minX:Math.max(-4.12,-X+.31),maxX:-1.64,minY:.72,maxY:2.48,planeZ:Z-.083};
 const portal={x:0,z:Z,width:2.20,height:2.55};
 function put(geometry,material,name,x=0,y=0,z=0){const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z);o.castShadow=!material.transparent;o.receiveShadow=true;root.add(o);return o;}
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 // Structural inner leaf gives both working benches a quiet background.
 // The outer courses follow a single folded bed around all four elevations.
 const skin=.065,core=D-skin,win=opening;
 box(w,.09,d,0,-.055,0,ochre,'buried geography foundation');
 function interiorBox(a,b,c,x,y,z,face,name){
  const faceMaterials=Array(6).fill(lining);faceMaterials[face]=innerLining;
  const o=box(a,b,c,x,y,z,faceMaterials,name),geo=o.geometry,uv=geo.attributes.uv,p=geo.attributes.position;
  const group=geo.groups[face],seen=new Set();
  for(let j=group.start;j<group.start+group.count;j++)seen.add(geo.index.getX(j));
  for(const j of seen){
   const across=face===4?p.getX(j)+x:face===0?p.getZ(j)+z:-p.getZ(j)-z;
   uv.setXY(j,across/2.65,(p.getY(j)+y)/2.65);
  }
  uv.needsUpdate=true;
  return o;
 }
 interiorBox(w-2*skin,wallH,core,0,wallH/2,-Z+skin+core/2,4,'rear stone lining');
 for(const side of [-1,1]){
  interiorBox(core,wallH,d-2*D,side*(X-skin-core/2),wallH/2,0,side===-1?0:1,'side stone lining');
 }
 function courses(a,b,bottom,top,x,z,angle){
  const n=Math.max(2,Math.ceil((b-a)*3.5)),rows=[];
  for(let i=0;i<=n;i++){
   const u=a+(b-a)*i/n;
   const xx=angle===0?u:angle===Math.PI?-u:Math.sign(angle)*X;
   const zz=angle===0?Z:angle===Math.PI?-Z:-Math.sign(angle)*u*Z/(Z-skin);
   const p=.88*xx+.84*zz,q=1.35*xx-.73*zz;
   const fold=.19*Math.sin(p)+.125*Math.cos(q)+.041*Math.sin(2.1*p+.62*q);
   const tide=.096*Math.sin(q+.7)-.044*Math.sin(p*1.85);
   rows.push({u,h:[0,.29,.34,.56+tide,.72,
    1.24+fold,1.31+fold,1.55+fold*.84,1.98+fold*.60+tide,2.48,2.55,
    2.99+tide+fold*.56,3.06+tide+fold*.56,3.40+fold*.38,wallH]});
  }
  const beds=[shale,slate,clay,ochre,sand,clay,ochre,sand,chalk,shale,sand,ochre,sand,chalk];
  for(let j=0;j<beds.length;j++){
   // Sills and headers coincide with fixed beds: no rescaling the profile
   // at a cut-out. End caps and returns remain solid even inside the reveal.
   if(rows[0].h[j]<bottom||rows[0].h[j+1]>top)continue;
   const contour=new T.Shape();
   rows.forEach(({u,h},i)=>i?contour.lineTo(u,h[j]):contour.moveTo(u,h[j]));
   for(let i=n;i>=0;i--)contour.lineTo(rows[i].u,rows[i].h[j+1]);
   contour.closePath();
   const depth=skin-((j===1||j===9)?.018:(j===5||j===11)?.009:0);
   const g=new T.ExtrudeGeometry(contour,{depth,bevelEnabled:false,curveSegments:1});
   put(g,beds[j],'closed bedding course '+j,x,0,z).rotation.y=angle;
  }
 }
 courses(-X,X,0,wallH,0,-Z+skin,Math.PI);
 for(const side of [-1,1]){
  courses(-Z+skin,Z-skin,0,wallH,side*(X-skin),0,side*Math.PI/2);
  for(const [a,b,y0,y1] of [
   [doorHalf,-win.maxX,0,wallH],[-win.minX,X,0,wallH],
   [-win.maxX,-win.minX,0,win.minY],[-win.maxX,-win.minX,win.maxY,wallH]
  ]){
   const edge=Math.min(b,X-skin);
   box(edge-a,y1-y0,core,side*(a+edge)/2,(y0+y1)/2,Z-D+core/2,lining,'solid stone pier or spandrel');
   courses(side<0?-b:a,side<0?-a:b,y0,y1,0,Z-skin,0);
  }
 }
 box(doorHalf*2,wallH-doorTop,core,0,(wallH+doorTop)/2,Z-D+core/2,lining,'solid stone over entry');
 courses(-doorHalf,doorHalf,doorTop,wallH,0,Z-skin,0);
 const winW=win.maxX-win.minX,winH=win.maxY-win.minY,winX=(win.minX+win.maxX)/2,winY=(win.minY+win.maxY)/2;
 box(winW+.12,.085,.31,winX,win.minY-.045,Z-.098,ochre,'physical relief window sill');
 for(const x of [win.minX+.006,win.maxX-.006])box(.012,winH,.19,x,winY,Z-.064,slate,'solid side jamb of geology display aperture');
 for(const y of [win.minY+.006,win.maxY-.006])box(winW-.024,.012,.19,winX,y,Z-.064,slate,'solid header and base of geology display aperture');
 const paneGeometry=new T.BoxGeometry(winW-.024,winH-.024,.010);
 paneGeometry.translate(0,0,-.005);
 put(paneGeometry,glass,'bounded outlook onto non-curricular relief display',winX,winY,win.planeZ);
 // Right-hand recess holds a solid contour model. Its levels describe a
 // schematic island with a saddle, not measured elevations or another bench.
 const sea=M(0x245765,.68),coast=M(0x87aa88,.77);
 const rx=-winX,bed=Z-.19;
 box(winW,winH,D-.19,rx,winY,Z-D+(D-.19)/2,lining,'interior wall behind relief');
 box(winW,winH,.022,rx,winY,bed+.011,sea,'deep blue relief backing');
 for(const side of [-1,1]){
  box(.049,winH,.148,rx+side*(winW/2-.0245),winY,bed+.096,slate,'relief recess jamb');
  box(winW-.098,.049,.148,rx,winY+side*(winH/2-.0245),bed+.096,slate,'relief recess rail');
  for(const cx of [rx,winX]){
   box(.041,winH,.022,cx+side*(winW/2-.021),winY,Z-.011,copper,'bronze vertical reveal');
   box(winW-.084,.041,.022,cx,winY+side*(winH/2-.021),Z-.011,copper,'bronze horizontal reveal');
  }
 }
 function terrace(vertices,level,material){
  const shape=new T.Shape(),n=vertices.length;
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  shape.moveTo(...mid(vertices[n-1],vertices[0]));
  vertices.forEach((v,i)=>shape.quadraticCurveTo(...v,...mid(v,vertices[(i+1)%n])));
  const g=new T.ExtrudeGeometry(shape,{depth:.026,curveSegments:3,bevelEnabled:false});
  put(g,material,'contour model | level '+level,rx,winY,bed+.022+.026*level);
 }
 const shore=[[-1.11,-.24],[-.9,.03],[-.92,.44],[-.64,.68],[-.24,.74],[-.12,.49],[.23,.54],[.61,.38],[.63,.18],[1.07,.02],[1.11,-.4],[.77,-.57],[.50,-.41],[.05,-.73],[-.31,-.72],[-.21,-.28],[-.85,-.50]];
 terrace(shore,0,sand);
 terrace(shore.map(([x,y])=>[x*.91,y*.90]),1,coast);
 terrace([[-.87,-.18],[-.72,.11],[-.74,.38],[-.29,.60],[-.15,.32],[.27,.39],[.55,.10],[.82,-.08],[.83,-.36],[.36,-.26],[-.15,-.57],[.05,-.10],[-.42,-.04]],2,ochre);
 terrace([[-.71,.02],[-.55,.46],[-.29,.44],[-.22,.22],[.17,.24],[.05,.02],[-.39,.09]],3,clay);
 terrace([[.15,.06],[.38,.17],[.52,-.08],[.71,-.18],[.36,-.16],[.10,-.34]],3,clay);
 terrace([[-.6,.15],[-.43,.42],[-.25,.19],[-.4,.21]],4,sand);
 terrace([[.23,.01],[.39,.08],[.47,-.12],[.25,-.15]],4,sand);
 terrace([[-.50,.24],[-.44,.35],[-.36,.25]],5,chalk);
 for(const s of [-1,1]){
  box(.21,2.55,.304,s*(doorHalf+.109),1.275,Z-.041,chalk,'geography entrance stone jamb');
  box(.177,2.22,.015,s*(doorHalf+.109),1.36,Z+.117,slate,'recessed portal reveal facing');
  box(.125,2.19,.016,s*(doorHalf+.109),1.36,Z+.119,chalk,'stepped stone pilaster');
  box(.21,.038,.017,s*(doorHalf+.109),2.485,Z+.1185,copper,'pilaster capital');
  box(.30,.23,.31,s*(doorHalf+.150),.115,Z-.031,ochre,'door jamb foot outside clearance');
 }
 box(3.20,.22,.35,0,doorTop+.11,Z-.027,chalk,'stone portal lintel supporting centered placard');
 box(3.16,.093,.28,0,2.93,Z-.048,slate,'recessed metal joint over portal');
 box(2.2,.023,.26,0,-.0035,Z-.03,ochre,'8mm near flush doorway sill');
 // Low stepped landform-inspired cap, no sawtooth or circular lantern.
 const roofData=[[-X-.12,step,4.13,4.38], [step,X+.12,4.56,4.72]],edge=Z+.125,thickness=.16;
 function closure(a,b,bottom,topAt,z,depth,material,label){
  const sh=new T.Shape();
  sh.moveTo(a,bottom);sh.lineTo(b,bottom);sh.lineTo(b,topAt(b));sh.lineTo(a,topAt(a));sh.closePath();
  put(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false}),material,label,0,0,z);
 }
 for(const [a,b,y0,y1] of roofData){
  const fold=edge-.004;
  const geo=new T.BufferGeometry(),points=[a,y0,-fold,b,y1,-fold,b,y1,fold,a,y0,fold,a,y0-thickness,-fold,b,y1-thickness,-fold,b,y1-thickness,fold,a,y0-thickness,fold];
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);
  const sharp=geo.toNonIndexed();geo.dispose();sharp.computeVertexNormals();
  for(let i=0;i<6;i++)sharp.addGroup(i*6,6,i===1?1:i===0?0:2);
  put(sharp,[roofM,innerRoof,slate],'closed asymmetrical stepped roof slab');
  // Standing seams follow the roof fall. The seam tops stay inside
  // the original eaves and the strips stop short of its high edge.
  const tilt=Math.atan2(y1-y0,b-a),span=b-a,run=span-.60;
  const ribY=(y0+y1)/2-.29*(y1-y0)/span;
  for(let i=-6;i<=6;i++){
   const z=i*edge/6.5;
   const rib=box(run/Math.cos(tilt),.024,.031,(a+b)/2-.29,ribY+.009,z,lip,'folded standing seam');
   rib.rotation.z=tilt;
  }
  for(const side of [-1,1]){
   const trim=box((span-.015)/Math.cos(tilt),.035,.024,(a+b)/2,(y0+y1)/2-.127,side*(edge-.012),copper,'bronze edge flashing');
   trim.rotation.z=tilt;
  }
  const hAt=x=>y0+(y1-y0)*(x-a)/(b-a)-thickness;
  const inside=-Z+D,clearSpan=d-2*D;
  for(const z of [-Z,Z-D]){
   closure(Math.max(a,-X),Math.min(b,X),wallH,hAt,z,D,chalk,'solid closure between roof and wall');
  }
  // Meet the pitched soffit along both edges, stopping at the end walls.
  if(a< -X)closure(-X,-X+D,wallH,hAt,inside,clearSpan,chalk,'left internal side closure under roof');
  if(b>X)closure(X-D,X,wallH,hAt,inside,clearSpan,chalk,'right internal side closure under roof');
  if(a===step)closure(step,step+.15,roofData[0][3]-thickness,hAt,inside,clearSpan,slate,'solid lengthwise ledge closing the asymmetric roof step');
 }
 return {root,footprint:{w,d},door:portal,aperture:opening,roof:{stepX:step,eaves:[4.13,4.72],thickness},entrySight:{x:0,z:-.65}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGeographyStructure=api;
})(typeof window==='undefined'?globalThis:window);
