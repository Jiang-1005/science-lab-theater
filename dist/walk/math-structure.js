(function(g){'use strict';
function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Mathematics pavilion | cast geometric arcade';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,r=.82,me=0)=>new S({color,roughness:r,metalness:me});
 const wall=M(0xc8c5b8),archtones=[M(0xd6d1c1),M(0xccc9bb),M(0xd2cbb9)],foot=M(0xaba89a),liner=M(0xaba799),roof=M(0x90968e,.69),soffit=M(0xb5b3a4),edge=M(0x717d76,.64,.18),bronze=M(0x8b7554,.52,.44),glass=new S({color:0xb8ccc3,transparent:true,opacity:.30,roughness:.25,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,D=.25,wallH=3.96,doorHalf=1.1,doorHeight=2.55;
 const L=2.735,R=Math.min(4.10,X-.32),Sill=.75,Head=2.44;
 const put=(g,m,n,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o;};
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 const facade=(a,b,y0,y1,m,n)=>box(b-a,y1-y0,D,(a+b)/2,(y1+y0)/2,Z-D/2,m,n);
 box(w,.11,d,0,-.064,0,foot,'buried foundation below the plaza slab');
 box(w,wallH,D,0,wallH/2,-Z+D/2,wall,'solid gallery rear return');
 for(const d0 of [-1,1])box(D,wallH,d-2*D,d0*(X-D/2),wallH/2,0,wall,'closed gallery side return');
 facade(-X,-doorHalf,0,wallH,wall,'closed facade to left of pedestrian portal');
 facade(doorHalf,L,0,wallH,wall,'closed facade between portal and study alcove');
 facade(L,R,0,Sill,foot,'solid low wall below study window');
 facade(L,R,Head,wallH,wall,'solid load path above study window');
 facade(R,X,0,wallH,wall,'wall return beyond study window');
 facade(-doorHalf,doorHalf,doorHeight,wallH,wall,'solid lintel back over exact rectangular portal');
 for(const k of [-1,1]){
  // The original 48 mm bronze strip was entirely inside the stone
  // reveal. Make the actual rectangular seat in its original solid
  // front instead. Copper and stone meet flush on the same exterior
  // plane; neither the old door width nor any collision limit changes.
  const inner=doorHalf+.004,sl=doorHalf+.010,sr=doorHalf+.058,outer=doorHalf+.178,
   rearZ=Z-.205,seatZ=Z+.081,faceZ=Z+.125,lo=.04,hi=2.52;
  const reveal=(a,b,y0,y1,z0,z1,material,name)=>box(b-a,y1-y0,z1-z0,k*(a+b)/2,(y0+y1)/2,(z0+z1)/2,material,name);
  reveal(inner,outer,0,doorHeight,rearZ,seatZ,liner,'continuous rectangular reveal within the larger arcade');
  reveal(inner,sl,0,doorHeight,seatZ,faceZ,liner,'stone front rebate | opening edge');
  reveal(sr,outer,0,doorHeight,seatZ,faceZ,liner,'stone front rebate | outer return');
  reveal(sl,sr,0,lo,seatZ,faceZ,liner,'stone front rebate | bottom closure');
  reveal(sl,sr,hi,doorHeight,seatZ,faceZ,liner,'stone front rebate | top closure');
  reveal(sl,sr,lo,hi,seatZ,faceZ,bronze,'bronze seam strip outside opening');
 }
 box(2.20,.024,.28,0,-.004,Z-.04,foot,'8mm near-flush slab threshold');
 box(2.34,.12,.34,0,2.61,Z-.043,liner,'rectangular stone transom below arch crown');
 const ww=R-L,hh=Head-Sill,cx=(R+L)/2,cy=(Head+Sill)/2;
 box(ww+.13,.08,.32,cx,Sill-.034,Z-.09,foot,'integral study-window sill');
 for(const x of [L+.004,R-.004])box(.008,hh,.145,x,cy,Z-.071,bronze,'8mm steel-alloy window jamb');
 for(const y of [Sill+.004,Head-.004])box(ww-.016,.008,.145,cx,y,Z-.071,bronze,'8mm steel-alloy window head');
 // The old visible outer face remains in its original plane. A real
 // thin physical sheet adds the inward face and four closed edges,
 // seated 2 mm inside each existing rebate without changing the sill.
 const studyGlazing=new T.BoxGeometry(ww-.012,hh-.012,.010);
 studyGlazing.translate(0,0,-.005);
 put(studyGlazing,glass,'single pane over genuine study-window aperture',cx,cy,Z-.089);
 // Voussoirs follow a closed, continuous barrel/parabolic outline, not an
 // engineering certification. A backing ring makes each exposed raked seam physical.
 const half=2.125,spring=1.72,rise=2.03,thick=.38,archDepth=.34,front=Z+.106,rear=front-archDepth;
 const intr=t=>[t*half,spring+rise*(1-t*t)];
 const shell=t=>[t*(half+thick),spring+(rise+thick)*(1-t*t)];
 const sections=14;
 function block(a,b,from,to,material,name){
  const sh=new T.Shape();
  const t=Array.from({length:5},(_,i)=>a+(b-a)*i/4);
  t.forEach((u,i)=>{const q=intr(u);if(!i)sh.moveTo(...q);else sh.lineTo(...q);});
  [...t].reverse().forEach(u=>sh.lineTo(...shell(u)));sh.closePath();
  return put(new T.ExtrudeGeometry(sh,{depth:to-from,curveSegments:1,bevelEnabled:false}),material,name,0,0,from);
 }
 for(let i=0;i<sections;i++){
  const a=-1+2*i/sections,b=-1+2*(i+1)/sections,joint=.0021;
  block(a,b,rear,front-.023,liner,'continuous backing arch segment '+i);
  block(i?a+joint:a,i<sections-1?b-joint:b,front-.023,front,archtones[i%3],'individual cast voussoir '+i);
 }
 for(const s of [-1,1]){
  const span=thick;box(span,spring,archDepth,s*(half+thick/2),spring/2,(front+rear)/2,liner,'real arch pier contacting the springing');
  box(span+.08,.18,archDepth+.075,s*(half+thick/2),.09,(front+rear)/2,foot,'real pier footing');
 }
 // Sloped concrete roof plates share a skewed seam, but geometry stays inside
 // the original approach clearance. Height and section are independent of entry.
 const rr=Z+.105,xx=X+.08,k=.115,cut=z=>.24+k*z,roofThickness=.16;
 function plateShape(poly,plane,name){
  const points=poly.flatMap(([x,z])=>[x,plane(x,z),z]).concat(poly.flatMap(([x,z])=>[x,plane(x,z)-roofThickness,z]));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);
  const sh=geo.toNonIndexed();geo.dispose();sh.computeVertexNormals();for(let i=0;i<6;i++)sh.addGroup(i*6,6,i===0?0:i===1?1:2);
  return put(sh,[roof,soffit,edge],name);
 }
 const low=(x,z)=>4.43+.015*x+.012*z,high=(x,z)=>4.65+.011*x-.008*z;
 plateShape([[-xx,-rr],[cut(-rr),-rr],[cut(rr),rr],[-xx,rr]],low,'complete skew fold low roof plate');
 plateShape([[cut(-rr),-rr],[xx,-rr],[xx,rr],[cut(rr),rr]],high,'complete skew fold high roof plate');
 function cap(a,b,back,z0,z1,p,n){
  const sh=new T.Shape();sh.moveTo(a,wallH);sh.lineTo(b,wallH);sh.lineTo(b,p(b,back)-roofThickness);sh.lineTo(a,p(a,back)-roofThickness);sh.closePath();
  put(new T.ExtrudeGeometry(sh,{depth:z1-z0,bevelEnabled:false}),wall,n,0,0,z0);
 }
 for(const z of [-Z,Z]){
  const zz=z>0?Z-D:-Z,breakX=cut(z);cap(-X,breakX,z,zz,zz+D,low,'upper concrete wall seated below lower roof');
  cap(breakX,X,z,zz,zz+D,high,'upper concrete wall seated below higher roof');
 }
 for(const s of [-1,1]){
  const x=s*(X-D/2),plane=s<0?low:high;
  const h0=plane(x,-Z)-roofThickness,h1=plane(x,Z)-roofThickness;
  const sh=new T.Shape();sh.moveTo(Z-D,wallH);sh.lineTo(-Z+D,wallH);sh.lineTo(-Z+D,h1);sh.lineTo(Z-D,h0);sh.closePath();
  const side=put(new T.ExtrudeGeometry(sh,{depth:D,bevelEnabled:false}),wall,'concrete side cap with true roof slope',x-D/2,0,0);
  side.rotation.y=Math.PI/2;
 }
 // A real stepped closure, not a constant-height box. Both profile
 // ends use the actual roof overhang ±rr, and every level follows the
 // existing low/high roof planes and skew cut. The foot is seated just
 // into the lower plate; the return is flush within the higher plate.
 // Warm stone face, a slim charcoal metal return and a bevel explain
 // the roof fold while keeping the original entry and footprint intact.
 function foldProfile(z){
  const c=cut(z),at=(x,fn,delta)=>[c+x,fn(c+x,z)+delta,z];
  return [at(-.100,low,-.012),at(.065,low,-.012),at(.065,high,-.006),
          at(-.045,high,-.006),at(-.065,high,-.026),at(-.065,low,.012)];
 }
 const start=foldProfile(-rr),end=foldProfile(rr),N=start.length,points=[...start,...end],idx=[],surfaces=[];
 const face=(indices,material)=>{surfaces.push({start:idx.length,count:indices.length,material});idx.push(...indices);};
 for(let i=0;i<N;i++){
  const j=(i+1)%N;
  // Profile is CCW in x/y, with outward side faces along the true slope.
  face([i,j,j+N,i,j+N,i+N],[0,1,1,1,2,1][i]);
 }
 // Both finite end caps are solid warm-stone faces at the eaves.
 // The little seating foot gives the profile a re-entrant corner.
 // Triangulate that exact polygon (not a fan across the concavity).
 function capFold(profile,offset,sign){
  const flat=profile.map(v=>new T.Vector2(v[0],v[1]));
  for(const tri of T.ShapeUtils.triangulateShape(flat,[])){
   const [a,b,c]=tri,[u,v,w]=tri.map(i=>flat[i]);
   const area=(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);
   const order=area*sign>=0?[a,b,c]:[a,c,b];
   face(order.map(i=>i+offset),2);
  }
 }
 capFold(start,0,-1);capFold(end,N,1);
 const folded=new T.BufferGeometry();
 folded.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));folded.setIndex(idx);
 const solidFold=folded.toNonIndexed();folded.dispose();solidFold.computeVertexNormals();
 for(const q of surfaces)solidFold.addGroup(q.start,q.count,q.material);
 put(solidFold,[soffit,edge,archtones[0]],'solid skew fold closure band | continuous raked solid');
 return {root,footprint:{w,d},door:{x:0,z:Z,width:2.2,height:2.55},
  arch:{pieces:sections,clearSpan:half*2,spring,crown:spring+rise,front,rear},
  exhibitSight:{x:0,z:-.65},aperture:{minX:L,maxX:R,minY:Sill,maxY:Head,z:Z}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMathStructure=api;
})(typeof window==='undefined'?globalThis:window);
