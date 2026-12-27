(function(g){'use strict';
function build(T,p,{w=13,d=8}={}){
 const root=new T.Group();root.name='Science Hall | limestone natural-history gallery and low octagonal lantern';p.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.8,metalness=0)=>new S({color,roughness,metalness});
 const limestone=M(0xe0d5b8),course=[M(0xd6c7a5),M(0xdacdb0),M(0xe5dabe)],darkLime=M(0xb9ad91),slate=M(0x526965,.66,.20),roof=M(0x788b80,.63,.18),bronze=M(0x997d49,.52,.53),mortar=M(0xafaa9c);
 const glass=new S({color:0xbcd4c8,roughness:.25,transparent:true,opacity:.35,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,t=.28, H=4.17, slab=.18, deck=H+slab, half=1.10,clear=2.55,lo=.74,hi=2.56,l=1.78,r=Math.min(X-.80,5.56);
 const sideL=-1.48,sideR=1.23;
 function put(geo,material,name,x=0,y=0,z=0){const o=new T.Mesh(geo,material);o.name=name;o.position.set(x,y,z);o.castShadow=!material.transparent;o.receiveShadow=true;root.add(o);return o;}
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
 const pane=(v0,v1,v2,v3)=>{
  const f=new T.BufferGeometry();
  f.setAttribute('position',new T.Float32BufferAttribute([v0,v1,v2,v3].flat(),3));f.setIndex([0,1,2,0,2,3]);f.computeVertexNormals();
  put(f,glass,'one outward glazed inclined skylight field');
 };
 for(let i=0;i<8;i++){
  const j=(i+1)%8,q=a[i],r0=b[i];
  beam(P(q,spring-.022),P(r0,crown-.038),.112,.108,bronze,'sloped bronze rib physically seats on lower ring and upper collar');
  const p0=P(a[i],spring+.048),p1=P(a[j],spring+.048),p2=P(b[j],crown-.025),p3=P(b[i],crown-.025);
  pane(p0,p1,p2,p3);
 }
 put(new T.CircleGeometry(inner-.038,8,Math.PI/8),glass,'one horizontal skylight oculus glazing',cenX,crown+.008,cenZ).rotation.x=-Math.PI/2;
 return {root,footprint:{w,d},door:{x:0,z:Z,width:2.2,height:2.55},centerSight:{x:0,z:-.90},
 exhibit:{front:{minX:l,maxX:r,minY:lo,maxY:hi,z:Z-.118},side:{minZ:sideL,maxZ:sideR,minY:lo,maxY:hi,x:X-.121}},
 lantern:{holeRadius:hole,lowerRadius:curb,spring,crown,deck},signMount:{z:Z+.1195,minY:3.14,maxY:3.36,halfWidth:1.86}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHallStructure=api;
})(typeof window==='undefined'?globalThis:window);
