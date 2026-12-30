(function(g){'use strict';
function build(T,p,{w=13,d=8}={}){
 const root=new T.Group();root.name='Science Hall | limestone natural-history gallery and low octagonal lantern';p.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.8,metalness=0)=>new S({color,roughness,metalness});
 const limestone=M(0xe0d5b8),course=[M(0xd6c7a5),M(0xdacdb0),M(0xe5dabe)],darkLime=M(0xb9ad91),slate=M(0x526965,.66,.20),roof=M(0x788b80,.63,.18),bronze=M(0x997d49,.52,.53),mortar=M(0xafaa9c);
 // The individually modelled limestone facing stones keep their original
 // tones, seams and relief. Add only a fine, diffuse fossil/mineral grain
 // (not painted masonry joints), on a small repeatable offline material tile.
 const gritN=128,grit=new Uint8Array(gritN*gritN*4);
 // Pre-baked exact bytes from the existing deterministic fine-grain field.
 // Five-bit grayscale samples +237; decode once at source build, with a
 // compact offline fallback (and native atob on standard browsers).
 const baked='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';
 const compressed=new Uint8Array(10240);
 if(typeof g.atob==='function'){
  const raw=g.atob(baked);for(let i=0;i<compressed.length;i++)compressed[i]=raw.charCodeAt(i);
 }else{
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',lookup=new Uint8Array(128);
  for(let i=0;i<64;i++)lookup[alphabet.charCodeAt(i)]=i;
  for(let i=0,j=0;i<baked.length&&j<compressed.length;i+=4){
   const bits=(lookup[baked.charCodeAt(i)]<<18)|(lookup[baked.charCodeAt(i+1)]<<12)|(lookup[baked.charCodeAt(i+2)]<<6)|lookup[baked.charCodeAt(i+3)];
   compressed[j++]=bits>>>16;if(j<compressed.length)compressed[j++]=bits>>>8;if(j<compressed.length)compressed[j++]=bits;
  }
 }
 let acc=0,count=0,k=0;
 for(let i=0;i<grit.length;i+=4){
  if(count<5){acc=(acc<<8)|compressed[k++];count+=8;}
  count-=5;const c=237+((acc>>>count)&31);
  grit[i]=grit[i+1]=grit[i+2]=c;grit[i+3]=255;
 }
 const limestoneGrain=new T.DataTexture(grit,gritN,gritN,T.RGBAFormat);
 limestoneGrain.colorSpace=T.SRGBColorSpace;limestoneGrain.wrapS=limestoneGrain.wrapT=T.RepeatWrapping;
 limestoneGrain.generateMipmaps=true;limestoneGrain.minFilter=T.LinearMipmapLinearFilter;
 limestoneGrain.magFilter=T.LinearFilter;limestoneGrain.needsUpdate=true;
 for(const stone of course)stone.map=limestoneGrain;
 const glass=new S({color:0xbcd4c8,roughness:.25,transparent:true,opacity:.35,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,t=.28, H=4.17, slab=.18, deck=H+slab, half=1.10,clear=2.55,lo=.74,hi=2.56,l=1.78,r=Math.min(X-.80,5.56);
 const sideL=-1.48,sideR=1.23;
 function put(geo,material,name,x=0,y=0,z=0){
  if(course.includes(material)){
   // Physical face coordinates, so the original large and small stones
   // have one matching grain scale rather than stretched wall-sized spots.
   const pos=geo.attributes.position,nor=geo.attributes.normal,uv=geo.attributes.uv,
    span=.36,phase=(Math.sin(x*37.7+y*58.2+z*13.1)*.5+.5)*7;
   for(let i=0;i<pos.count;i++){
    const u=(Math.abs(nor.getX(i))>.9?pos.getZ(i)+z:pos.getX(i)+x)/span+phase,
     v=(Math.abs(nor.getY(i))>.9?pos.getZ(i)+z:pos.getY(i)+y)/span+phase*.37;
    uv.setXY(i,u,v);
   }
  }
  const o=new T.Mesh(geo,material);o.name=name;o.position.set(x,y,z);o.castShadow=!material.transparent;o.receiveShadow=true;root.add(o);return o;
 }
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 function beam(p1,p2,w,d,m,n){
  const a=new T.Vector3(...p1),b=new T.Vector3(...p2),delta=b.clone().sub(a),c=a.clone().lerp(b,.5);
  const o=box(w,delta.length(),d,c.x,c.y,c.z,m,n);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
 }
 const front=(a,b,h0,h1,m,n)=>box(b-a,h1-h0,t,(a+b)/2,(h0+h1)/2,Z-t/2,m,n);
 const side=(s,a,b,h0,h1,m,n)=>box(t,h1-h0,b-a,s*(X-t/2),(h0+h1)/2,(a+b)/2,m,n);
 box(w,.11,d,0,-.064,0,darkLime,'buried interior slab below the plaza');
 box(w,H,t,0,H/2,-Z+t/2,limestone,'closed limestone rear wall');
 for(const s of [-1,1]){
  for(const [a,b,h0,h1] of [[-Z+t,sideL,0,H],[sideR,Z-t,0,H],[sideL,sideR,0,lo],[sideL,sideR,hi,H]])side(s,a,b,h0,h1,limestone,'side exhibition limestone return');
  const a=s===1?l:-r,b=s===1?r:-l;
  for(const [x0,x1,h0,h1] of [[s===1?half:-X,a,0,H],[b,s===1?X:-half,0,H],[a,b,0,lo],[a,b,hi,H]])front(x0,x1,h0,h1,limestone,'front exhibition limestone return');
  box(.165,clear,.31,s*(half+.084),clear/2,Z-.06,course[2],'true entrance jamb outside 2.2m clear portal');
  box(.25,.19,.35,s*(half+.130),.095,Z-.048,darkLime,'portal jamb with embedded stone toe');
 }
 front(-half,half,clear,H,limestone,'central solid limestone door backing');
 box(3.72,.22,.155,0,3.25,Z+.042,course[1],'supported solid broad limestone plaque band');
 box(3.30,.19,.34,0,clear+.094,Z-.042,course[2],'structural central door lintel');
 box(2.2,.025,.31,0,-.0045,Z-.047,darkLime,'near-flush gallery sill at old datum 8 mm');
 // Three courses of panel blocks terminate at the masonry underneath, not as flying relief.
 for(const [a,b] of [[-X+.04,-r-.05],[-l+.05,-half-.06],[half+.06,l-.05],[r+.05,X-.04]]){
  for(let i=0;i<5;i++){
   const y=.43+i*.65;
   box(b-a,.628,.048,(a+b)/2,y,Z+.002,course[i%3],'closed limestone facing course with narrow genuine dry seam');
  }
 }
 function exhibit(a,b,s=0){
  const z=Z-.101,x0=s*(X-.104),width=b-a,mid=(a+b)/2,midY=(lo+hi)/2;
  const jamb=(j,h,dep,x,y,m,label)=>s?box(dep,h,j,x0,y,x,m,label):box(j,h,dep,x,y,z,m,label);
  jamb(width+.11,.095,.32,mid,lo-.039,darkLime,'solid display stone window sill');
  jamb(width+.07,.097,.25,mid,hi+.031,course[2],'solid display lintel lip');
  for(const u of [a+.029,b-.029])jamb(.058,hi-lo,.16,u,midY,slate,'graphite display glazing jamb');
  for(const y of [lo+.019,hi-.019])jamb(width-.116,.038,.155,mid,y,slate,'graphite glazing rebates');
  // A real 10 mm pane in the existing graphite rebates. Its outward
  // surface keeps the original plane; the inner surface is visible from
  // the gallery. FrontSide on the closed stock admits one glazed layer
  // from either side, with the same original colour and opacity.
  const paneDepth=.010,paneGeometry=new T.BoxGeometry(width-.113,hi-lo-.070,paneDepth);
  const pane=s?put(paneGeometry,glass,'true outward side gallery pane',x0-s*(.017+paneDepth/2),midY,mid):put(paneGeometry,glass,'true outward front gallery pane',mid,midY,z-.017-paneDepth/2);
  if(s)pane.rotation.y=s*Math.PI/2;
 }
 exhibit(l,r);exhibit(-r,-l);exhibit(sideL,sideR,-1);exhibit(sideL,sideR,1);
 // Roof slab has an actual octagonal opening cut through its full thickness.
 const cenX=0,cenZ=-.56,hole=1.77,curb=2.06,spring=deck+.17,crown=5.28,inner=.93;
 const pts=(radius)=>Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4;return [Math.sin(a)*radius,Math.cos(a)*radius];});
 function polygon(shape,points,reverse=false){const list=reverse?[...points].reverse():points;list.forEach((q,i)=>i?shape.lineTo(...q):shape.moveTo(...q));shape.closePath();return shape;}
 const cut=pts(hole).map(([x,z])=>[x+cenX,-z-cenZ]);
 const plate=polygon(new T.Shape(),[[-X-.105,-Z-.11],[X+.105,-Z-.11],[X+.105,Z+.11],[-X-.105,Z+.11]]);
 plate.holes.push(polygon(new T.Path(),cut,true));
 put(new T.ExtrudeGeometry(plate,{depth:slab,bevelEnabled:false}),roof,'true octagonal roof-hole slab',0,H,0).rotation.x=-Math.PI/2;
 function collar(ro,ri,y,h,mat,n){
  const q=polygon(new T.Shape(),pts(ro).map(([x,z])=>[x,-z]));
  if(ri)q.holes.push(polygon(new T.Path(),pts(ri).map(([x,z])=>[x,-z]),true));
  put(new T.ExtrudeGeometry(q,{depth:h,bevelEnabled:false}),mat,n,cenX,y,cenZ).rotation.x=-Math.PI/2;
 }
 collar(curb,hole,deck,.17,slate,'continuous bearing ring over solid slab');
 collar(inner+.16,inner-.05,crown-.055,.109,bronze,'upper bronze collar supported by the eight ribs');
 const a=pts(curb-.075),b=pts(inner+.04);
 const P=(q,y)=>[q[0]+cenX,y,q[1]+cenZ];
 // The original name-bearing outer glazing face is kept exactly. Close
 // it inward as a thin visual solid, just as the existing display panes:
 // one true entering FrontSide surface from above or from inside the hall.
 // This model thickness isn't a building-product or structural specification.
 function enclosedPane(front,boundary){
  const pa=front.attributes.position,na=front.attributes.normal,ua=front.attributes.uv,
   count=pa.count,depth=.010,original=Array.from(front.index.array),
   pos=Array.from(pa.array),nor=Array.from(na.array),uv=ua?Array.from(ua.array):null,
   axis=new T.Vector3().fromBufferAttribute(na,0).normalize();
  const at=i=>new T.Vector3().fromBufferAttribute(pa,i),
    inside=i=>at(i).addScaledVector(axis,-depth);
  for(let i=0;i<count;i++){
   pos.push(...inside(i).toArray());
   nor.push(-na.getX(i),-na.getY(i),-na.getZ(i));
   if(uv)uv.push(ua.getX(i),ua.getY(i));
  }
  const index=original.slice();
  for(let i=0;i<original.length;i+=3)index.push(count+original[i],count+original[i+2],count+original[i+1]);
  for(let i=0;i<boundary.length;i++){
   const a=boundary[i],b=boundary[(i+1)%boundary.length],
    A=at(a),B=at(b),C=inside(b),D=inside(a),n=D.clone().sub(A).cross(B.clone().sub(A)).normalize(),start=pos.length/3;
   for(const p of [A,D,C,B]){pos.push(...p.toArray());nor.push(...n.toArray());}
   if(uv)uv.push(0,1,0,0,1,0,1,1);
   index.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeBoundingSphere();front.dispose();return g;
 }
 const pane=(v0,v1,v2,v3)=>{
  const f=new T.BufferGeometry();
  f.setAttribute('position',new T.Float32BufferAttribute([v0,v1,v2,v3].flat(),3));f.setIndex([0,1,2,0,2,3]);f.computeVertexNormals();
  put(enclosedPane(f,[0,1,2,3]),glass,'one outward glazed inclined skylight field');
 };
 for(let i=0;i<8;i++){
  const j=(i+1)%8,q=a[i],r0=b[i];
  beam(P(q,spring-.022),P(r0,crown-.038),.112,.108,bronze,'sloped bronze rib physically seats on lower ring and upper collar');
  const p0=P(a[i],spring+.048),p1=P(a[j],spring+.048),p2=P(b[j],crown-.025),p3=P(b[i],crown-.025);
  pane(p0,p1,p2,p3);
 }
 put(enclosedPane(new T.CircleGeometry(inner-.038,8,Math.PI/8),[1,2,3,4,5,6,7,8]),glass,'one horizontal skylight oculus glazing',cenX,crown+.008,cenZ).rotation.x=-Math.PI/2;
 return {root,footprint:{w,d},door:{x:0,z:Z,width:2.2,height:2.55},centerSight:{x:0,z:-.90},
 exhibit:{front:{minX:l,maxX:r,minY:lo,maxY:hi,z:Z-.118},side:{minZ:sideL,maxZ:sideR,minY:lo,maxY:hi,x:X-.121}},
 lantern:{holeRadius:hole,lowerRadius:curb,spring,crown,deck},signMount:{z:Z+.1195,minY:3.14,maxY:3.36,halfWidth:1.86}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHallStructure=api;
})(typeof window==='undefined'?globalThis:window);
