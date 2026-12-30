/* Static pair from CubeNetCore's valid default cross at 0° and 90°.
 * Separate finished objects, not a simulation of folding hardware thickness. */
(function(global){
'use strict';
const side=.29,grid=[
 ['A',0,0],['B',0,-1],['C',-1,0],['D',1,0],['E',0,1],['F',0,2]
];
const closed=[
 ['A',[0,0,0],[1,0,0],[0,1,0],[0,0,1]],
 ['B',[0,-.5,-.5],[1,0,0],[0,0,1],[0,-1,0]],
 ['C',[-.5,0,-.5],[0,0,1],[0,1,0],[-1,0,0]],
 ['D',[.5,0,-.5],[0,0,-1],[0,1,0],[1,0,0]],
 ['E',[0,.5,-.5],[1,0,0],[0,0,-1],[0,1,0]],
 ['F',[0,0,-1],[1,0,0],[0,-1,0],[0,0,-1]]
];
const joints=[['A','B'],['A','C'],['A','D'],['A','E'],['E','F']];
function build(T,parent){
 const root=new T.Group();root.name='mathematics valid cross net and same closed cube';parent.add(root);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const xyz=(v)=>[-v[0],-v[1],v[2]];
 const mat=(color,roughness=.51,metalness=.12)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const plate=['#e4d6b9','#79a896','#c58963','#78a5b2','#ad8da0','#a0a7c8'].map(color=>mat(color));
 const metal=mat('#435758',.54,.29),bronze=mat('#a58657',.49,.45),silicone=mat('#48514a',.79,.0),wood=mat('#a47e59',.72,.03),stone=mat('#c0b39c',.78,.05);
 const solid=(n,geometry,m,x=0,y=0,z=0,g=root)=>{
  const o=new T.Mesh(geometry,m);o.name=n;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;
 };
 const box=(n,x,y,z,w,h,d,m,g=root)=>solid(n,new T.BoxGeometry(w,h,d),m,x,y,z,g);
 const cyl=(n,x,y,z,r,R,h,m,N=20)=>solid(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
 function rod(n,a,b,r,m,N=12){
   const d=b.clone().sub(a),mid=a.clone().lerp(b,.5);
   const o=cyl(n,mid.x,mid.y,mid.z,r,r,d.length(),m,N);
   o.quaternion.setFromUnitVectors(V(0,1),d.normalize());return o;
 }
 // A low common plinth places the two same-scale models side by side.
 for(const x of [-.60,.60])for(const z of [-.218,.218]){
   box('floor-seated plinth pad',x,.024,z,.143,.048,.133,silicone);
   box('metal plinth upright',x,.349,z,.088,.604,.090,metal);
 }
 for(const z of [-.218,.218])box('front and rear apron under the stage',0,.627,z,1.367,.083,.084,metal);
 box('stone stage bottom apron',0,.685,0,1.46,.052,.545,stone);
 box('matte wood stage top',0,.727,0,1.487,.039,.563,wood);
 const stageY=.7465,netX=-.388,netA=1.475,netZ=-.045;
 const mapped=new Map(),referencePaint=new Map();
 for(const [id,x,y] of grid){
   const center=V(netX+x*side,netA-y*side,netZ);
   const mesh=box('individual rigid unfolded square '+id,center.x,center.y,center.z,side-.006,side-.006,.016,plate[id.charCodeAt(0)-65]);
   // The open physical reference must identify the same six faces as the
   // closed cube, not depend on a pupil distinguishing the two colours.
   // Both broad sides use the existing printed material. Keep the four
   // narrow edges unprinted with the same white sample as the miter.
   const printed=referenceInk(id,mesh.material);
   if(printed!==mesh.material){
     mesh.material=printed;
     const geo=mesh.geometry,uv=geo.attributes.uv;
     for(const group of geo.groups)if(group.materialIndex<4)
       for(let i=group.start;i<group.start+group.count;i++)uv.setXY(geo.index.getX(i),.014,.014);
     uv.needsUpdate=true;
   }
   mesh.userData.faceId=id;mapped.set(id,center);
 }
 // Back spine engages the A/E plates without taking up the gap in the cross outline.
 box('grounded rear upright for the demonstration net',netX,(stageY+1.49)/2,netZ-.057,.057,1.49-stageY,.054,metal);
 for(const id of ['A','E']){
  const p=mapped.get(id);box('net spine anchor '+id,p.x,p.y,netZ-.030,.090,.065,.050,metal);
 }
 for(const [a,b] of joints){
  const p=mapped.get(a),q=mapped.get(b),c=p.clone().lerp(q,.5),vertical=Math.abs(p.x-q.x)>0;
  const axis=vertical?V(0,1):V(1);
  c.z=netZ+.011;
  for(const t of [-.051,0,.051]){
   const x=c.clone().addScaledVector(axis,t-.022),y=c.clone().addScaledVector(axis,t+.022);
   rod('real barrel of shared edge '+a+b,x,y,.010,bronze,12);
  }
  if(vertical){
    for(const d of [-.023,.023])box('hinge leaf fastened to both squares',c.x+d,c.y,netZ+.008,.044,.075,.006,bronze);
  } else {
    for(const d of [-.023,.023])box('hinge leaf fastened to both squares',c.x,c.y+d,netZ+.008,.075,.044,.006,bronze);
  }
 }
 // Thin inward miter plates meet on the six mathematical face planes and
 // retain actual thickness without introducing corner volumes that overlap.
 function miter(){
  const g=new T.BufferGeometry(), a=side/2, inset=.014,inner=a-inset,p=[],indices=[];
  for(const [w,z] of [[a,0],[inner,-inset]])for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(x*w,y*w,z);
  indices.push(0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);
  const flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();
  // The outward print belongs to the two actual physical face triangles.
  // The inner and miter triangles sample unprinted white. This preserves
  // the six original plate colors and their physical thickness.
  const pos=flat.getAttribute('position'),uv=[];
  for(let i=0;i<pos.count;i++)uv.push(...(i<6?[.5+pos.getX(i)/side,.5+pos.getY(i)/side]:[.014,.014]));
  flat.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return flat;
 }
 function referenceInk(id,source){
  if(referencePaint.has(id))return referencePaint.get(id);
  const c=global.document?.createElement?.('canvas');
  if(!c)return source;c.width=c.height=196;
  const ctx=c.getContext?.('2d');if(!ctx)return source;
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,196,196);
  ctx.fillStyle='#273a37';ctx.font='700 132px system-ui,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(id,98,102);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  // A print on this existing face, not another plane or placard.
  const printed=source.clone();printed.map=map;referencePaint.set(id,printed);return printed;
 }
 const cube=new T.Group();cube.name='closed six-face comparison cube';root.add(cube);
 cube.position.set(.456,1.329,-.012);
 cube.rotation.set(.205,.52,0,'YXZ');cube.updateMatrix();
 const shell=miter();
 for(const [id,c0,u0,v0,n0] of closed){
   const [u,v,n]=[u0,v0,n0].map(x=>V(...xyz(x)));
   const c=V(...xyz([c0[0],c0[1],c0[2]+.5])).multiplyScalar(side);
   const panel=solid('individual closed square '+id,shell,referenceInk(id,plate[id.charCodeAt(0)-65]),...c.toArray(),cube);
   panel.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u,v,n));
   panel.userData.faceId=id;
 }
 // A small three-pin cradle supports the tilted cube by its real E bottom
 // face. Pins have soft flattened contact caps, not floating glass supports.
 cyl('mount attached to the bench',.456,stageY+.018,-.012,.155,.160,.036,metal,36);
 const up=V(0,1,0).applyQuaternion(cube.quaternion);
 for(const [x,z] of [[-.073,-.062],[.061,-.058],[.005,.073]]){
   const contact=V(x,-side/2,z).applyMatrix4(cube.matrix),lower=contact.clone().addScaledVector(up,-.016);
   rod('three-point cradle pin',V(lower.x,stageY+.030,lower.z),lower,.018,metal,16);
   const cap=cyl('soft cradle cartouche in contact with face E',...contact.clone().addScaledVector(up,-.009).toArray(),.025,.023,.018,silicone,20);
   cap.quaternion.setFromUnitVectors(V(0,1),up);
 }
 // The small four-face physical collar labels the immutable original
 // cross, not the freely rearranged net beside it. All sides carry the
 // same genuine 29 cm reference label; the original cradle remains.
 const plaque=new T.Group();plaque.name='fixed original cross reference inscription';plaque.position.set(.456,stageY,-.012);plaque.rotation.y=-Math.PI/4;root.add(plaque);
 const enamel=mat('#e6dcc1',.77,.04),frameMetal=mat('#74644a',.51,.38);
 const tag=(o,role)=>{o.userData.mathReferencePlaque=role;o.userData.keepInstanceTransform=true;return o;};
 const halfX=.224,halfZ=.135,h=.24,bottom=.055,depth=.009;
 // Slim real standoffs keep the lower original round pedestal visible.
 for(const x of [-halfX,halfX])for(const z of [-halfZ,halfZ])tag(box('plaque foot seated on original tabletop',x,bottom/2,z,.018,bottom,.018,frameMetal,plaque),'foot');
 let ink=null;
 if(global.document?.createElement){
   const cv=global.document.createElement('canvas');cv.width=512;cv.height=256;const ctx=cv.getContext?.('2d');
   if(ctx){
     ctx.fillStyle='#e6dcc1';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#8c795c';ctx.lineWidth=3;ctx.strokeRect(4,4,504,248);
     const scratch=global.document.createElement('canvas');scratch.width=960;scratch.height=256;const letter=scratch.getContext('2d');
     if(letter){letter.fillStyle='#243b3c';letter.font='700 128px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Noto Sans CJK JP",sans-serif';letter.textAlign='left';letter.textBaseline='alphabetic';
     function line(text,cy){
       // Mixed Chinese and Latin glyph metrics vary across platforms.
       // Center the actual printable ink, never a guessed glyph width.
       letter.clearRect(0,0,960,256);letter.fillText(text,32,172);
       const px=letter.getImageData(0,0,960,256).data;let x0=960,y0=256,x1=-1,y1=-1;
       for(let y=0;y<256;y++)for(let x=0;x<960;x++)if(px[(y*960+x)*4+3]>16){
         x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
       }
       const w=x1-x0+1,h0=y1-y0+1;if(!(w>0&&h0>0))return;
       const scale=Math.min(478/w,112/h0),dw=w*scale,dh=h0*scale;
       ctx.drawImage(scratch,x0,y0,w,h0,(512-dw)/2,cy-dh/2,dw,dh);
     }
     line('原十字',66);line('参考29㎝',190);}
     const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
     ink=new T.MeshBasicMaterial({map:tex});
   }
 }
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,front=new T.Vector3(Math.sin(a),0,Math.cos(a)),offset=i%2?halfX:halfZ,panelWidth=i%2?2*halfZ-depth:2*halfX+depth;
   const body=solid('four-sided reference plaque enamel '+i,new T.BoxGeometry(panelWidth,h,depth),enamel,front.x*offset,bottom+h/2,front.z*offset,plaque);
   body.rotation.y=a;tag(body,'body');
   if(ink){
     const face=solid('fixed reference inscription face '+i,new T.PlaneGeometry(panelWidth-.010,h-.010),ink,front.x*(offset+depth/2+.0002),bottom+h/2,front.z*(offset+depth/2+.0002),plaque);
     face.rotation.y=a;face.castShadow=false;face.receiveShadow=false;tag(face,'ink');
   }
 }
 return {root,referencePlaque:plaque,netFaces:grid.map(([id,x,y])=>({id,x,y})), nominalSide:side};
}
global.ScienceCubeNetSculpture=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
