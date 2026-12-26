(function(g){
'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Wet Lab rear sink and storage';root.position.set(-.20,0,-d/2+1.05);parent.add(root);
 const S=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const porcelain=S('#d5d4ca',.45), timber=S('#88725b',.72), nickel=S('#a0a29b',.55,.26), slate=S('#46504f',.79),gap=S('#726b5a',.77);
 const bins=new Map(),v=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
 function put(geo,material,x=0,y=0,z=0,rot){
  let b=bins.get(material);if(!b){b={p:[],n:[],uv:[],f:[]};bins.set(material,b);}
  const m=new T.Matrix4().compose(new T.Vector3(x,y,z),rot||new T.Quaternion(),new T.Vector3(1,1,1));
  normal.getNormalMatrix(m);
  const p=geo.attributes.position,a=geo.attributes.normal,uv=geo.attributes.uv,base=b.p.length/3;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);n.fromBufferAttribute(a,i).applyMatrix3(normal).normalize();b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);b.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);}
  if(geo.index){for(let i=0;i<geo.index.count;i++)b.f.push(base+geo.index.getX(i));}else {for(let i=0;i<p.count;i++)b.f.push(base+i);}
  geo.dispose();
 }
 const box=(m,x,y,z,a,b,c)=>put(new T.BoxGeometry(a,b,c),m,x,y,z);
 // Actual feet transfer weight to the floor; each foot seats into cabinet plinth.
 for(const x of [-1.00,1.0])for(const z of [-.235,.235])box(slate,x,.037,z,.105,.074,.11);
 box(gap,0,.102,0,2.20,.075,.55);
 box(timber,0,.187,-.04,2.129,.10,.47);
 for(const x of [-1.09,-.044,1.09])box(timber,x,.495,-.029,.048,.62,.533);
 box(gap,0,.49,-.28,2.15,.588,.035);
 // Open left shelf stays empty; closed sink service panel at right.
 box(timber,-.566,.449,-.029,1.002,.041,.505);
 box(timber,.527,.523,.233,1.069,.509,.044);
 box(slate,.509,.715,.261,.236,.018,.018);
 box(slate,-.566,.792,0,1.018,.09,.572);
 // Right porcelain worktop is genuinely cut around the opening.
 const basinX=.552,b=.50,c=.383, top=.88;
 const left=-1.146,right=1.1435,cutL=basinX-b/2-.008,cutR=basinX+b/2+.008,cutD=c/2+.006,edge=.337;
 box(porcelain,(left+cutL)/2,.849,0,cutL-left,.062,2*edge);
 box(porcelain,(right+cutR)/2,.849,0,right-cutR,.062,2*edge);
 for(const sign of [-1,1])box(porcelain,basinX,.849,sign*(edge+cutD)/2,cutR-cutL,.062,edge-cutD);
 // Tapered 3D porcelain basin. Inner ring winds toward the room; the outer
 // ring returns beneath the deck and the closed bottom provides actual depth.
 const bowl=new T.BufferGeometry(),pos=[],faces=[];
 const rings=[[b+.033,c+.034,.852],[b,c,top],[.399,.282,.742],[.338,.231,.685],[.347,.24,.656],[b+.043,c+.044,.827]];
 for(const [W,D,Y] of rings)for(const [x,z] of [[-W/2,-D/2],[W/2,-D/2],[W/2,D/2],[-W/2,D/2]])pos.push(basinX+x,Y,z);
 for(let j=0;j<rings.length;j++)for(let i=0;i<4;i++){
  // The inner basin and exterior meet through the rim, not at the bottom.
  if(j===3)continue;
  const a=j*4+i, b0=j*4+(i+1)%4,c0=((j+1)%rings.length)*4+(i+1)%4,d0=((j+1)%rings.length)*4+i;
  faces.push(a,d0,b0,b0,d0,c0);
 }
 // Keep the open mouth, with an upward-facing inner floor and a separate
 // downward-facing exterior base. No liquid or props.
 faces.push(12,15,13,13,15,14,16,17,19,17,18,19);
 bowl.setAttribute('position',new T.Float32BufferAttribute(pos,3));bowl.setIndex(faces);
 const flat=bowl.toNonIndexed();bowl.dispose();flat.computeVertexNormals();put(flat,porcelain);
 put(new T.CylinderGeometry(.043,.043,.011,32),nickel,basinX,.686,0);
 put(new T.CylinderGeometry(.024,.024,.085,24),nickel,basinX,.921,-.244);
 const tube=new T.CatmullRomCurve3([[0,.943,-.244],[0,1.08,-.244],[0,1.169,-.221],[0,1.179,-.144],[0,1.129,-.105]].map(a=>new T.Vector3(...a)));
 put(new T.TubeGeometry(tube,20,.014,10,false),nickel,basinX,0,0);
 // No glassware, liquid, text, instructions or faux tap action.
 for(const [mat,b0] of bins){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(b0.p,3));geom.setAttribute('normal',new T.Float32BufferAttribute(b0.n,3));geom.setAttribute('uv',new T.Float32BufferAttribute(b0.uv,2));geom.setIndex(b0.f);
  geom.computeBoundingSphere();const mesh=new T.Mesh(geom,mat);mesh.name='passive furniture | merged opaque manufacture';mesh.receiveShadow=true;root.add(mesh);
 }
 return {root};
}
g.ScienceChemistryRearBench=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
