/* Virtual classroom workbench support only: a visible deployed extension of
 * the existing stone table, supporting original optical-stock leaf undersides.
 * No science dimensions or independent model controls are changed. */
(function(root,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceOpticalHallSupport=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';
 const freeze=Object.freeze;
 const envelope=freeze({minX:-.99,maxX:1.03,minZ:-.815,maxZ:.815});
 const scale=.026,shift=.02;
 function mount(T,parent,table,factory,holder){
  if(!T||!parent?.isObject3D||!table?.isMesh||table.parent!==parent||holder?.parent!==parent||!factory?.board?.())return null;
  table.geometry.computeBoundingBox();const g=table.geometry.boundingBox,b=factory.board();
  const minX=g.min.x+table.position.x,maxX=g.max.x+table.position.x,minZ=g.min.z+table.position.z,maxZ=g.max.z+table.position.z,stoneTop=g.max.y+table.position.y;
  if(Math.abs(maxX-minX-1.56)>1e-6||Math.abs(maxZ-minZ-1.01)>1e-6||Math.abs(table.position.x)+Math.abs(table.position.z)>1e-8||!table.quaternion.equals(new T.Quaternion()))return null;
  const print=b.children.find(m=>m.geometry?.type==='PlaneGeometry'&&Math.abs(m.geometry.parameters.width-48)<1e-8&&Math.abs(m.geometry.parameters.height-32)<1e-8);
  const deck=b.children.find(m=>m.geometry?.type==='BoxGeometry'&&Math.abs(m.geometry.parameters.width-48.36)<1e-6&&Math.abs(m.geometry.parameters.depth-32.36)<1e-6);
  if(!print||!deck||Math.abs(holder.scale.x-scale)+Math.abs(holder.scale.y-scale)+Math.abs(holder.scale.z-scale)>1e-9)return null;
  // Determine the support height from the actual original optical-sheet
  // mesh and its actual leaf/deck thickness. The leaf bears directly here.
  const top=holder.position.y+(print.position.y-deck.geometry.parameters.height)*scale,thick=.025,bottom=top-thick,clearance=bottom-stoneTop;
  if(!(clearance>.008&&clearance<.03))return null;
  const root=new T.Group();root.name='Deployed optical stock extension | original table retained';parent.add(root);
  root.userData.keepInstanceTransform=true;
  const matte=new T.MeshStandardMaterial({color:'#94aaa9',roughness:.48,metalness:.28}),alloy=new T.MeshStandardMaterial({color:'#344751',roughness:.43,metalness:.54}),tongue=new T.MeshStandardMaterial({color:'#6e8791',roughness:.42,metalness:.48});
  const plates=[],rails=[];function box(name,x0,x1,z0,z1,y0,y1,material,collection){
   if(!(x1>x0&&z1>z0&&y1>y0))throw Error('Invalid visible optical extension');const m=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0),material);
   m.name=name;m.position.set((x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5);m.castShadow=true;m.receiveShadow=true;root.add(m);collection.push(m);return m;
  }
  const side=[{axis:'x',from:envelope.minX,to:minX,edge:minX,outer:envelope.minX},{axis:'x',from:maxX,to:envelope.maxX,edge:maxX,outer:envelope.maxX},
   {axis:'z',from:envelope.minZ,to:minZ,edge:minZ,outer:envelope.minZ},{axis:'z',from:maxZ,to:envelope.maxZ,edge:maxZ,outer:envelope.maxZ}];
  for(const s of side){
   const alongX=s.axis==='x',negative=s.outer<s.edge;
   if(alongX)box('Optical extension | actual side support wing',s.from,s.to,envelope.minZ,envelope.maxZ,bottom,top,matte,plates);
   else box('Optical extension | actual end support wing',minX,maxX,s.from,s.to,bottom,top,matte,plates);
   const positions=alongX?[-.42,-.14,.14,.42]:[-.66,-.24,.24,.66];
   for(const c of positions){
    // Show the continuous rail seat on the top of the existing stone and
    // the exposed sliding tongue beneath its actual support plate. The
    // pieces touch in height; no unsupported invisible collision guard.
    const inboard=s.edge+(negative?.06:-.06),outboard=s.outer+(negative?.012:-.012),lower=stoneTop+clearance*.56;
    const rail=(name,a,b,u,v,y0,y1,mat)=>alongX?box(name,Math.min(a,b),Math.max(a,b),u,v,y0,y1,mat,rails):box(name,u,v,Math.min(a,b),Math.max(a,b),y0,y1,mat,rails);
    rail('Optical extension | continuous seated rail',inboard,outboard,c-.034,c+.034,stoneTop,lower,alloy);
    rail('Optical extension | visible sliding tongue',s.edge,outboard,c-.026,c+.026,lower,bottom,tongue);
   }
  }
  root.visible=false;parent.updateMatrixWorld(true);
  const corner=[new T.Vector3(envelope.minX,0,envelope.minZ),new T.Vector3(envelope.maxX,0,envelope.minZ),new T.Vector3(envelope.minX,0,envelope.maxZ),new T.Vector3(envelope.maxX,0,envelope.maxZ)].map(p=>parent.localToWorld(p));
  const rect=freeze({minX:Math.min(...corner.map(p=>p.x)),maxX:Math.max(...corner.map(p=>p.x)),minZ:Math.min(...corner.map(p=>p.z)),maxZ:Math.max(...corner.map(p=>p.z))});
  let retired=false;
  function show(active){if(retired)return false;root.visible=active===true;return true;}
  function dispose(){if(retired)return;retired=true;root.traverse(o=>o.geometry?.dispose());for(const m of [matte,alloy,tongue])m.dispose();root.removeFromParent();}
  return freeze({root,rect,top,bottom,stoneTop,plates:freeze(plates),rails:freeze(rails),show,dispose});
 }
 return freeze({mount,envelope,scale,shift});
});
