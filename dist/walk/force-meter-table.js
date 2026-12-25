/* Scale-table furniture, metres. Makes no apparatus, lights, renderer,
 * room registration, or collision edits. The caller owns any placement. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceForceMeterTable=api;
})(globalThis,function(){
 'use strict';
 const freeze=Object.freeze,half=Math.PI/2;
 const D=freeze({
  width:1,depth:.70,deckY:.84,deckUnderY:.807,skinUnderY:.837,corner:.022,
  postX:.405,postZ:.253,postW:.044,postWall:.0022,postBottom:.034,postTop:.800,
  footW:.070,footD:.062,soleTop:.0115,padTop:.019,
  apronH:.046,apronD:.034,sideBraceY:.257,backBraceY:.296
 });
 const keys=['minX','maxX','minZ','maxZ'];
 function round(p,w,d,r,u=0,v=0){
  const a=u-w*.5,b=u+w*.5,c=v-d*.5,e=v+d*.5;
  p.moveTo(a+r,c);p.lineTo(b-r,c);p.quadraticCurveTo(b,c,b,c+r);
  p.lineTo(b,e-r);p.quadraticCurveTo(b,e,b-r,e);p.lineTo(a+r,e);
  p.quadraticCurveTo(a,e,a,e-r);p.lineTo(a,c+r);p.quadraticCurveTo(a,c,a+r,c);
  p.closePath();return p;
 }
 function build(T,parent,{x,z,floorY=0,yaw=0,floor=null,seedPorts=false}={}){
  if(!T?.Group||!T?.Shape||!T?.ExtrudeGeometry||!T?.MeshStandardMaterial||!T?.DataTexture||
     !T?.Vector3||(parent!=null&&!parent.isObject3D)||![x,z,floorY,yaw].every(Number.isFinite)||
     floor!==null&&!floor?.isMesh)return null;
  const root=new T.Group();root.name='force-meter table | open school workbench';
  // Two small true optical openings in this optional seed-table model only.
  // The existing tray's outside four feet still bear on continuous birch.
  const ports=seedPorts===true?[-.1182,.1182].map(x=>[x,.165,.140,.011]):[];
  const rebates=ports.map(([x])=>[x,.183,.154,.014]);
  root.position.set(x,floorY,z);root.rotation.y=yaw;
  const owned=new Set(),shapes=new Map(),own=r=>{owned.add(r);return r;};
  let dead=false;
  function dispose(){
   if(dead)return false;dead=true;root.removeFromParent();
   for(const v of owned)v.dispose?.();
   owned.clear();shapes.clear();return true;
  }
  function group(name,under=root){
   const node=new T.Group();node.name=name;under.add(node);return node;
  }
  function part(name,obj,mat,under,px=0,py=0,pz=0){
   const m=new T.Mesh(obj,mat);m.name=name;m.position.set(px,py,pz);
   m.castShadow=true;m.receiveShadow=true;m.userData.keepInstanceTransform=true;under.add(m);return m;
  }
  function material(color,roughness,metalness=0,map=null){
   return own(new T.MeshStandardMaterial({color,roughness,metalness,map}));
  }
  function grain(){
   // Architectural birch, not a printed dimension. These subtle pores run
   // down the length of an otherwise matte, uniform working surface.
   const w=128,h=64,p=new Uint8Array(w*h*4);
   let seed=0xd9565331;
   for(let z=0;z<h;z++)for(let x=0;x<w;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const t=z/h+.004*Math.sin(x*.049)+.002*Math.sin(x*.156+z*.099);
    const n=.9*Math.sin(t*185)+.6*Math.sin(t*580+x*.021)+((seed>>>24)/255-.5)*1.3;
    const k=(z*w+x)*4;p[k]=238+n;p[k+1]=222+n;p[k+2]=190+n;p[k+3]=255;
   }
   const tex=own(new T.DataTexture(p,w,h,T.RGBAFormat));tex.colorSpace=T.SRGBColorSpace;
   tex.flipY=false;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.needsUpdate=true;return tex;
  }
  function prism(w,d,h,r=0,bevel=0,hole=null,planar=false,openings=[]){
   const key=JSON.stringify([w,d,h,r,bevel,hole,planar,openings]);
   if(shapes.has(key))return shapes.get(key);
   const a=round(new T.Shape(),w-2*bevel,d-2*bevel,Math.max(.0001,r-bevel));
   if(hole){
    const p=new T.Path();
    if(hole.length===1)p.absarc(0,0,hole[0],0,4*half,true);
    else round(p,hole[0],hole[1],hole[2]);
    a.holes.push(p);
   }
   for(const [x,u,v,rad] of openings)a.holes.push(round(new T.Path(),u,v,rad,x));
   const m=own(new T.ExtrudeGeometry(a,{depth:h-2*bevel,curveSegments:5,steps:1,
    bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2}));
   m.rotateX(-half);
   if(bevel)m.translate(0,bevel,0);
   if(planar){
    const pos=m.getAttribute('position'),uv=m.getAttribute('uv');
    for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/w,.5+pos.getZ(i)/d);
   }
   shapes.set(key,m);return m;
  }
  function cylinder(r,h,n){
   const key='c:'+r+':'+h+':'+n;
   if(!shapes.has(key))shapes.set(key,own(new T.CylinderGeometry(r,r,h,n)));
   return shapes.get(key);
  }
  try{
   const veneer=material(0xffffff,.60,0,grain()),veneerEdge=material(0xd8be96,.60),
    birch=material(0xc6ac89,.72),rail=material(0x3a4d4e,.51,.38),edge=material(0x4f6160,.45,.46),
    cleanZinc=material(0x9ca9a6,.37,.72),rubber=material(0x30383a,.88),collar=material(0x566464,.56,.32);
   const work=group('force-meter table laminate worktop');
   const h=D.skinUnderY-D.deckUnderY,bead=.0035;
   const inside=[D.width-2*bead,D.depth-2*bead,D.corner-bead];
   part('force-meter table birch core',prism(inside[0],inside[1],h,inside[2],0,null,false,ports),birch,work,0,D.deckUnderY);
   // The beech edge is an actual closed rim, with its inner wall meeting
   // the core. It is not a line painted onto an unrounded cuboid.
   part('force-meter table rounded solid edge band',prism(D.width,D.depth,h,D.corner,0,inside),veneerEdge,work,0,D.deckUnderY);
   const deck=part('force-meter table solid upper bearing plane',
    prism(D.width,D.depth,D.deckY-D.skinUnderY,D.corner,.0006,null,true,rebates),veneer,work,0,D.skinUnderY);
   if(ports.length){
    const clear=own(new T.MeshStandardMaterial({color:0xc7e9df,transparent:true,opacity:.13,depthWrite:false,
     side:T.DoubleSide,forceSinglePass:true,roughness:.18,metalness:0}));
    const seal=material(0x567a70,.63),gasket=.00042,glass=.00240;
    for(const [px] of ports){
     // Two rebated safety panes. The wider clear piece physically meets a
     // resilient ring above the 8–9mm plywood ledge; it is not placed over
     // an uncut board. Original tray soles stay on solid wood beyond it.
     const id=px<0?'A':'B';
     part('seed viewing port '+id+' actual seated gasket',prism(.179,.150,gasket,.013,0,[.166,.141,.011]),
      seal,work,px,D.skinUnderY);
     const lens=part('seed viewing port '+id+' clear safety glass',prism(.179,.150,glass,.013),clear,
      work,px,D.skinUnderY+gasket);
     lens.castShadow=false;lens.userData.seedViewingPort=id;
    }
   }
   const frame=group('force-meter table welded open knee frame'),feet=[],posts=[];
   const inner=D.postW-2*D.postWall;
   for(const px of [-D.postX,D.postX])for(const pz of [-D.postZ,D.postZ]){
    const reference=(px<0?'west':'east')+'-'+(pz<0?'rear':'front');
    const leg=group('force-meter table '+reference+' post assembly',frame);leg.position.set(px,0,pz);
    feet.push(part('force-meter table '+reference+' actual rubber sole',
     prism(D.footW,D.footD,D.soleTop,.008,.0011),rubber,leg));
    part('load-spreading pressed foot seat',prism(.058,.050,D.padTop-D.soleTop,.006,.0006),rail,leg,0,D.soleTop);
    part('bearing spindle with square-tube insert',cylinder(.006,.031,18),cleanZinc,leg,0,.031);
    part('levelling hex locknut',cylinder(.010,.007,6),edge,leg,0,.025);
    part('bored lower tube insert',prism(inner,inner,.014,.002,0,[.006]),collar,leg,0,.033);
    posts.push(part('hollow '+reference+' square steel column',
     prism(D.postW,D.postW,D.postTop-D.postBottom,.004,0,[inner,inner,.002]),rail,leg,0,D.postBottom));
    part('top spreader plate against plywood',prism(.076,.069,D.deckUnderY-D.postTop,.006,.0006),edge,leg,0,D.postTop);
    for(const u of [-.027,.027])for(const v of [-.024,.024]){
     part('captured underside mounting screw',cylinder(.004,.004,12),cleanZinc,leg,u,D.postTop-.001,v);
    }
   }
   function railAlongX(name,z0,y0,length,height,depth){
    const part0=part(name,prism(height,depth,length,.003,0,[height-.0044,depth-.0044,.0015]),
     rail,frame,-length*.5,y0,z0);part0.rotation.z=-half;return part0;
   }
   function railAlongZ(name,x0,y0,length,height,width){
    const part0=part(name,prism(width,height,length,.003,0,[width-.0044,height-.0044,.0015]),
     rail,frame,x0,y0,-length*.5);part0.rotation.x=half;return part0;
   }
   const betweenX=2*D.postX-D.postW,betweenZ=2*D.postZ-D.postW,
    apronY=D.postTop-D.apronH*.5;
   const aprons=[
    railAlongX('high front edge apron; opens the knees underneath',D.postZ,apronY,betweenX,D.apronH,D.apronD),
    railAlongX('high rear edge apron',-D.postZ,apronY,betweenX,D.apronH,D.apronD),
    ...[-D.postX,D.postX].map(x0=>railAlongZ('high side edge apron',x0,apronY,betweenZ,D.apronH,D.apronD))
   ];
   const braces=[
    railAlongX('welded rear anti-racking beam, not a front foot bar',-D.postZ,D.backBraceY,betweenX,.035,.031),
    ...[-D.postX,D.postX].map(x0=>railAlongZ('welded side anti-racking tie',x0,D.sideBraceY,betweenZ,.031,.030))
   ];
   const anchor=group('force-meter table centered apparatus contact datum');
   anchor.position.y=D.deckY;
   if(parent)parent.add(root);
   // Capture the initial envelope for ID comparisons and offer live geometry
   // in world or an explicit witness frame, e.g. after the caller seats a
   // formerly detached furniture build in the only approved hall.
   function rectangle(reference){
    root.updateWorldMatrix(true,true);
    const m=deck.matrixWorld.clone(),p=deck.geometry.getAttribute('position'),v=new T.Vector3();
    if(reference){
     reference.updateWorldMatrix(true,false);
     m.premultiply(reference.matrixWorld.clone().invert());
    }
    const b={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m);
     b.minX=Math.min(v.x,b.minX);b.maxX=Math.max(v.x,b.maxX);
     b.minZ=Math.min(v.z,b.minZ);b.maxZ=Math.max(v.z,b.maxZ);
    }
    return b;
   }
   const footprint=freeze(rectangle(null));
   const collisionBounds=(reference=null)=>{
    if(dead||(reference!=null&&!reference.isObject3D))return null;
    const b=rectangle(reference);
    return reference===null&&keys.every(k=>Math.abs(b[k]-footprint[k])<1e-9)?footprint:freeze(b);
   };
   return freeze({root,deck,frame,feet:freeze(feet),anchor,floor,footprint,collisionBounds,
    structure:freeze({posts:freeze(posts),aprons:freeze(aprons),braces:freeze(braces)}),deckHeight:D.deckY,dispose});
  }catch(_){dispose();return null;}
 }
 return freeze({build,dimensions:D});
});
