/* Open crystalline-structure teaching island; original schematic geometry lives on one host.
 * The host owns walking, camera, renderer and all interaction authority. Units: metres.
 * The pale worktop is a model-display bearing, not a chemical bond or material specimen. */
(function(g,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCrystalIsland=api;})(globalThis,function(){'use strict';
 const site=Object.freeze({x:22,z:-14,half:1.10,top:.90,scale:.064,inner:1.70,outer:3.0});
 function create({THREE:T,mount,stage,core,makeCanvas,inspectStage,inspectCore}={}){
  if(!T?.Group||!T?.ExtrudeGeometry||!mount?.isObject3D||!stage?.buildApparatus||!core?.solve||typeof makeCanvas!=='function')return null;
  const root=new T.Group();root.name='Crystal island | open structure teaching model';root.position.set(site.x,0,site.z);
  const own=new Set(),keep=x=>(own.add(x),x),mat=(c,r,m=0)=>keep(new T.MeshStandardMaterial({color:c,roughness:r,metalness:m})),
   cream=mat(0xe3d7bd,.75),edge=mat(0xa98d65,.64),steel=mat(0x516e65,.48,.27),stone=mat(0x98927e,.68,.13),brass=mat(0xae8b51,.40,.45),sole=mat(0x374944,.88),inkBase=mat(0x36544c,.50,.11);
  const furniture=new T.Group();furniture.name='Square chamfered open model-display stand';root.add(furniture);
  const cube=keep(new T.BoxGeometry(1,1,1)),smallBolt=keep(new T.CylinderGeometry(.012,.012,.008,6));
  const add=(name,geo,material,parent=furniture)=>{const q=new T.Mesh(geo,material);q.name=name;q.receiveShadow=q.castShadow=true;parent.add(q);return q;};
  const box=(name,ma,w,h,d,x,y,z)=>{const q=add(name,cube,ma);q.scale.set(w,h,d);q.position.set(x,y,z);return q;};
  const S=site,carrier=new T.Group();carrier.name='Original crystal schematic | uniform scale bearing';carrier.scale.setScalar(S.scale);root.add(carrier);
  let model=null,alive=true,last=null,currentBounds=null;
  function dispose(){if(!alive)return;alive=false;root.removeFromParent();model?.dispose();root.clear();for(const a of own)a.dispose();own.clear();last=currentBounds=null;}
  try{
   // Closed, smooth bevelled stone and warm laminated edge, real upper/lower surfaces.
   const b=.017,h=.066,a=S.half-b,c=.137,sh=new T.Shape(),pts=[[-a+c,-a],[a-c,-a],[a,-a+c],[a,a-c],[a-c,a],[-a+c,a],[-a,a-c],[-a,-a+c]];
   pts.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();
   const slab=keep(new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:1,steps:1}));
   slab.rotateX(-Math.PI/2);slab.computeBoundingBox();
   const deck=add('Pale model worktop | bevelled real upper surface',slab,[cream,edge]);deck.position.y=S.top-slab.boundingBox.max.y;
   const lo=S.top-slab.boundingBox.max.y+slab.boundingBox.min.y;
   const feet=[],posts=[],supports=[],rails=[];
   for(const x of [-.84,.84])for(const z of [-.84,.84]){
    feet.push(box('Ground bearing | quiet elastomer sole',sole,.20,.024,.20,x,.012,z));
    box('Stone-metal shoe | actual sole contact',stone,.168,.016,.168,x,.032,z);
    posts.push(box('Powder-coated load post',steel,.084,lo-.018-.040,.084,x,(lo-.018+.040)/2,z));
    supports.push(box('Underside worktop bearing pad',stone,.146,.018,.146,x,lo-.009,z));
    box('Bronze upper collar',brass,.091,.034,.091,x,lo-.068,z);
    for(const j of [-1,1])for(const k of [-1,1]){const bolt=add('Shoe recessed hex fastener',smallBolt,brass);bolt.position.set(x+j*.061,.044,z+k*.061);}
   }
   for(const z of [-.84,.84])rails.push(box('Long worktop apron',steel,1.68,.054,.062,0,lo-.027,z));
   for(const x of [-.84,.84])rails.push(box('Cross worktop apron',steel,.062,.054,1.68,x,lo-.027,0));
   rails.push(box('Central worktop bearing rib',steel,.055,.044,1.68,0,lo-.022,0));
   for(const z of [-.84,.84])box('Lower longitudinal brace',steel,1.68,.032,.036,0,.235,z);
   for(const x of [-.84,.84])box('Lower transverse brace',steel,.036,.032,1.68,x,.235,0);
   // A small integral top plate: descriptive, never an interface or scientific value.
   const label=box('Recessed enamel identification plate',inkBase,.61,.004,.146,0,S.top+.002,1.004);
   const cv=makeCanvas('canvas');cv.width=768;cv.height=192;const ctx=cv.getContext('2d');if(!ctx)throw Error('crystal engraving unavailable');
   ctx.fillStyle='#36544c';ctx.fillRect(0,0,768,192);ctx.strokeStyle='#c4aa70';ctx.lineWidth=4;ctx.strokeRect(10,10,748,172);
   ctx.fillStyle='#f2e7ce';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 94px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';ctx.fillText('晶胞模型',384,94,690);
   const tx=keep(new T.CanvasTexture(cv));tx.colorSpace=T.SRGBColorSpace;
   const lettering=add('Inlaid identification ink',keep(new T.PlaneGeometry(.593,.133)),keep(new T.MeshBasicMaterial({map:tx})));
   lettering.rotation.x=-Math.PI/2;lettering.position.set(0,S.top+.0045,1.004);lettering.castShadow=false;
   model=stage.buildApparatus(T,carrier,{Core:core,Inspect:inspectStage,InspectCore:inspectCore});if(!model)throw Error('crystal model unavailable');
   mount.add(root);root.updateWorldMatrix(true,true);
   const inv=new T.Matrix4(),m0=new T.Matrix4(),m1=new T.Matrix4(),inst=new T.Matrix4();
   function measure(){
    root.updateWorldMatrix(true,true);inv.copy(root.matrixWorld).invert();const bounds=new T.Box3();let minimum=Infinity,maximum=-Infinity,meshes=0;
    function extend(geo,m){if(!geo.boundingBox)geo.computeBoundingBox();const q=geo.boundingBox;if(!q||q.isEmpty())return;
     bounds.union(q.clone().applyMatrix4(m));const e=m.elements,v=[e[1],e[5],e[9]],i=v.findIndex(x=>Math.abs(x)>1e-12);
     if(i<0){minimum=Math.min(minimum,e[13]);maximum=Math.max(maximum,e[13]);return;}
     if(v.filter(x=>Math.abs(x)>1e-12).length===1){const k=['x','y','z'][i],u=q.min[k]*v[i]+e[13],w=q.max[k]*v[i]+e[13];minimum=Math.min(minimum,u,w);maximum=Math.max(maximum,u,w);return;}
     const p=geo.getAttribute('position');for(let k=0;k<p.count;k++){const y=v[0]*p.getX(k)+v[1]*p.getY(k)+v[2]*p.getZ(k)+e[13];minimum=Math.min(minimum,y);maximum=Math.max(maximum,y);}
    }
    model.root.traverseVisible(o=>{if(!o.isMesh)return;meshes++;m0.multiplyMatrices(inv,o.matrixWorld);if(o.isInstancedMesh){for(let k=0;k<o.count;k++){o.getMatrixAt(k,inst);m1.multiplyMatrices(m0,inst);extend(o.geometry,m1);}}else extend(o.geometry,m0);});
    if(!meshes||bounds.isEmpty()||![minimum,maximum].every(Number.isFinite))return null;
    bounds.min.y=minimum;bounds.max.y=maximum;return {bounds,meshes};
   }
   function place(o){carrier.position.y=0;if(!model.update(o))return false;const a=measure();
    if(!a||Math.max(Math.abs(a.bounds.min.x),Math.abs(a.bounds.max.x),Math.abs(a.bounds.min.z),Math.abs(a.bounds.max.z))>.91)return false;
    carrier.position.y=S.top-a.bounds.min.y;root.updateWorldMatrix(true,true);const b=measure();if(!b||Math.abs(b.bounds.min.y-S.top)>1e-7||b.bounds.max.y>2.71)return false;
    currentBounds=b.bounds;return true;
   }
   function update(o={}){
    if(!alive||!o.solution?.ok||!core.layout(o.solution,'single')?.ok)return false;
    const inspect=o.inspection;
    if(inspect&&(!inspectStage?.update||!inspectCore?.coordination||inspect.mode!=='coord'||typeof inspect.siteId!=='string'||Object.keys(inspect).some(k=>!['mode','siteId'].includes(k))||o.mode&&o.mode!=='whole'||o.focus&&o.focus!=='all'||!inspectCore.coordination(o.solution,inspect.siteId)?.ok))return false;
    // Only the donor validates and computes scientific geometry. Keep a
    // committed copy so a failed placement cannot expose an ungrounded model.
    const cand={...o,colors:o.colors?{...o.colors}:undefined,inspection:inspect?Object.freeze({mode:'coord',siteId:inspect.siteId}):undefined};
    try{if(place(cand)){last=cand;return true;}}catch(_){}
    if(last){try{if(!place(last))root.visible=false;}catch(_){root.visible=false;}}else root.visible=false;
    return false;
   }
   const q=core.solve({structure:'nacl',a:'.564'});if(!update({solution:q,layout:'single',mode:'whole',focus:'all',ballScale:1}))throw Error('crystal default unsupported');
   return Object.freeze({root,furniture,carrier,model,deck,feet:Object.freeze(feet),posts:Object.freeze(posts),supports:Object.freeze(supports),rails:Object.freeze(rails),label,
    collisionBounds(){if(!alive)return null;root.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(deck);return {minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z};},
    bounds(){if(!alive||!currentBounds)return null;root.updateWorldMatrix(true,true);return currentBounds.clone().applyMatrix4(root.matrixWorld);},update,dispose});
  }catch(e){dispose();throw e;}
 }
 return Object.freeze({site,create});
});