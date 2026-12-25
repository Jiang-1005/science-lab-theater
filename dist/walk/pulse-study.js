(function(g){'use strict';
function build(T,parent,{w=10.8,d=6.1}={}){
 const root=new T.Group();root.name='Passive timing concept study | indexed dry rack';parent.add(root);
 root.position.set(Math.min(3.56,w/2-.87),0,.57);
 const S=(c,r=.64,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const graphite=S('#48545b',.75,.09), anodized=S('#697b84',.54,.20), desk=S('#b8b8ab',.68), enamel=S('#6b969e',.52), warm=S('#b99b71',.72);
 const bags=new Map(), v=new T.Vector3();
 function put(g,m,x=0,y=0,z=0){
  let bag=bags.get(m);if(!bag){bag={p:[],n:[],uv:[],i:[]};bags.set(m,bag);}
  const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,k=bag.p.length/3;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const py=v.y+y;bag.p.push(v.x+x,py>0.06?py+.205*(Math.min(1,(py-.06)/.67)):py,v.z+z);bag.n.push(n.getX(i),n.getY(i),n.getZ(i));bag.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);}
  if(g.index){for(let i=0;i<g.index.count;i++)bag.i.push(k+g.index.getX(i));}else for(let i=0;i<p.count;i++)bag.i.push(k+i);g.dispose();
 }
 const box=(m,x,y,z,a,b,d)=>put(new T.BoxGeometry(a,b,d),m,x,y,z);
 const cylinder=(m,x,y,z,r,q,h,N=24)=>put(new T.CylinderGeometry(r,q,h,N),m,x,y,z);
 const lathe=(m,x,y,z,profile,N=16)=>put(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),N),m,x,y,z);
 for(const x of [-.548,.548])for(const z of [-.207,.207]){
  box(graphite,x,.024,z,.116,.048,.103);
  box(anodized,x,.483,z,.055,.89,.053);
 }
 for(const z of [-.207,.207]){
  box(graphite,0,.889,z,1.155,.079,.072);
  box(graphite,0,.293,z,1.160,.049,.058);
 }
 box(desk,0,.943,0,1.36,.035,.515);
 // Low machined index rail with real fastened seats. No marks represent units,
 // frequencies, or measured samples; there is no running timer or control.
 const pitch=.190, x0=-pitch*2.5, railZ=-.047;
 box(graphite,0,.984,railZ,1.23,.048,.206);
 box(anodized,0,1.023,railZ,1.22,.045,.136);
 for(const x of [-.578,.578]){
  cylinder(graphite,x,1.049,railZ,.018,.018,.011,16);
  box(anodized,x,1.065,railZ,.028,.034,.051);
 }
 for(let i=0;i<6;i++){
  const x=x0+i*pitch;
  box(graphite,x,1.064,railZ,.053,.037,.072);
  box(enamel,x,1.159,railZ,.030,.158,.030);
  box(enamel,x,1.231,railZ,.082,.027,.041);
  // Each physical recess is a closed-bottom holder, not a filled solid boss.
  // Two passive samples nest against the holder floor; the rest remain visibly open.
  const z=.111;
  lathe(graphite,x,.9605,z,[[0,0],[.060,0],[.069,.012],[.069,.056],[.061,.060],[.052,.053],[.052,.015],[0,.015]]);
  if(i===1||i===4){
   const mat=i===1?warm:desk;
   lathe(mat,x,.9755,z,[[0,0],[.037,0],[.044,.012],[.044,.088],[.030,.099],[0,.099]]);
  }
 }
 // Occasional rear locator gives silhouette when seen obliquely. No luminous part.
 box(anodized,0,.977,-.214,1.08,.034,.057);
 for(const x of [-.50,.50])box(graphite,x,.982,.215,.061,.042,.052);
 for(const [m,b] of bags){
  const h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(b.p,3));h.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));h.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));h.setIndex(b.i);h.computeBoundingSphere();
  const draw=new T.Mesh(h,m);draw.name='opaque passive pulse rack | merged actual material';draw.receiveShadow=true;root.add(draw);
 }
 return {root,pitch,markers:6};
}
g.ScienceInformationPulseStudy=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
