(function(g){'use strict';
function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Fixed circular radius study on a bearing stand';parent.add(root);
 const left=2.735,right=Math.min(4.10,w/2-.32);
 root.position.set((left+right)/2,0,d/2-1.42);
 const m=(c,r=.69,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness});
 const blue=m('#3c577c',.55,.04),birch=m('#b89870'),ochre=m('#c6a76b',.57),ink=m('#34414b',.76);
 // Give only the actual radius arm a darker bronze finish so the
 // center-to-rim direction is distinct from the wooden face.
 const radiusArm=m('#69412b',.57);
 const bags=new Map(),n=new T.Vector3(),v=new T.Vector3(),nx=new T.Matrix3();
 function push(geo,mat,x=0,y=0,z=0,quat){
  let b=bags.get(mat);if(!b){b={p:[],n:[],uv:[],id:[]};bags.set(mat,b);}
  const pose=new T.Matrix4().compose(new T.Vector3(x,y,z),quat||new T.Quaternion(),new T.Vector3(1,1,1));
  nx.getNormalMatrix(pose);const p=geo.attributes.position,q=geo.attributes.normal,uv=geo.attributes.uv,k=b.p.length/3;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(pose);n.fromBufferAttribute(q,i).applyMatrix3(nx).normalize();
   b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);b.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
  }
  if(geo.index){for(let i=0;i<geo.index.count;i++)b.id.push(k+geo.index.getX(i));}else for(let i=0;i<p.count;i++)b.id.push(k+i);
  geo.dispose();
 }
 const box=(c,x,y,z,a,b,d)=>push(new T.BoxGeometry(a,b,d),c,x,y,z);
 const R=.362,ringOuter=.379,cy=1.425,z=.031;
 // The displayed mathematical circle should stay circular when the teacher
 // approaches the actual model. Match the two angular lattices so the
 // wooden disk and its blue inner rim share the same physical boundary.
 const circularSegments=128;
 const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
 const radial=new T.Vector3(.8,.6,0),shaft=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),radial);
 function beam(mat,a,b,z0,width,thickness){
   const mid=(a+b)/2;
   push(new T.BoxGeometry(width,b-a,thickness),mat,radial.x*mid,cy+radial.y*mid,z0,shaft);
 }
 for(const x of [-.407,.407])for(const z0 of [-.175,.175]){
   box(ink,x,.025,z0,.092,.05,.095);box(blue,x,.431,z0,.049,.778,.052);
 }
 for(const z0 of [-.175,.175])box(blue,0,.814,z0,.865,.062,.052);
 box(birch,0,.868,0,.966,.054,.493);
 // The rear spine visibly connects the hub to the base; it isn't a floating ring.
 box(blue,0,1.155,-.079,.114,.522,.128);
 box(ochre,0,.961,-.045,.282,.131,.145);
 push(new T.CylinderGeometry(.052,.052,.104,24),ink,0,cy,-.026,flat);
 push(new T.CylinderGeometry(R,R,.038,circularSegments),birch,0,cy,z,flat);
 const ring=new T.Shape();ring.absarc(0,0,ringOuter,0,Math.PI*2,false);
 const open=new T.Path();open.absarc(0,0,R,0,Math.PI*2,true);ring.holes.push(open);
 push(new T.ExtrudeGeometry(ring,{depth:.055,bevelEnabled:false,curveSegments:circularSegments/2}),blue,0,cy,z-.022);
 // Both ends of the actual indicator support meet fixed hardware. There is
 // no scale or mechanism claim: this device shows a static center-to-rim line.
 const armStart=bags.get(ochre).id.length;
 beam(ochre,0,R,z+.027,.034,.018);
 const armEnd=bags.get(ochre).id.length;
 push(new T.CylinderGeometry(.049,.049,.082,24),ink,0,cy,z+.022,flat);
 push(new T.CylinderGeometry(.026,.027,.015,20),ochre,0,cy,z+.068,flat);
 push(new T.CylinderGeometry(.018,.018,.017,16),ochre,R*.8,cy+R*.6,z+.035,flat);
 for(const [mat,b] of bags){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.id);geo.computeBoundingSphere();
  let finish=mat;
  if(mat===ochre){
   // Preserve the support and both original gold end fittings. Only the
   // actual existing arm indices receive the contrasting material.
   geo.addGroup(0,armStart,0);geo.addGroup(armStart,armEnd-armStart,1);
   geo.addGroup(armEnd,b.id.length-armEnd,0);finish=[ochre,radiusArm];
  }
  const o=new T.Mesh(geo,finish);o.name='opaque fixed circular study | body and support';o.receiveShadow=true;root.add(o);
 }
 return {root,study:{radius:R,centerY:cy}};
}
g.ScienceMathRadiusStudy=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
