/* Renderer-neutral classroom moon-phase table for the existing geography hall.
 * This is a schematic, not a physical-scale or eclipse model. Same exact Core and
 * extracted MoonPhaseStage apparatus as the independent page. The caller owns
 * native navigation, input authority, frame receipts and any journal. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMoonHallApparatus=api;})(globalThis,function(){'use strict';
 const freeze=Object.freeze;
 const place=freeze({x:-2.55,z:-1.80,width:2.70,depth:1.72,top:.84,plane:1.18,scale:.062,localCenter:7.09,seatZ:.64});
 function placement(door){
   if(typeof door?.toWorld!=='function'||typeof door?.classify!=='function'||!Array.isArray(door.rects))return null;
   const a=door.toWorld(place.x-place.width/2,place.z-place.depth/2),b=door.toWorld(place.x+place.width/2,place.z+place.depth/2);
   const rect=freeze({minX:a.x,maxX:b.x,minZ:a.z,maxZ:b.z}),seat=freeze(door.toWorld(place.x,place.seatZ)),link=freeze(door.toWorld(-.70,place.seatZ));
   if(!(rect.minX<rect.maxX&&rect.minZ<rect.maxZ)||[seat,link].some(p=>door.classify(p)!=='inside')||
     door.rects.some(r=>rect.minX<r.maxX&&rect.maxX>r.minX&&rect.minZ<r.maxZ&&rect.maxZ>r.minZ))return null;
   return freeze({rect,seat,link,rects:freeze([...door.rects,rect])});
 }
 function build(T,parent,{core,source,makeCanvas,maxAnisotropy=1,door}={}){
   const p=placement(door);
   if(!p||!T?.Group||!parent?.isObject3D||typeof core?.solve!=='function'||typeof source?.buildApparatus!=='function'||
     typeof makeCanvas!=='function')return null;
   const root=new T.Group();root.name='Moon phases | original apparatus on geographic table';
   root.position.set(place.x,0,place.z);parent.add(root);
   const assets=new Set(),own=a=>{assets.add(a);return a;};
   const standard=(color,roughness,metalness=0)=>own(new T.MeshStandardMaterial({color,roughness,metalness}));
   const deckMat=standard('#b4c6bf',.81),edgeMat=standard('#52756e',.64,.14),
     metal=standard('#345c62',.58,.31),brass=standard('#c1a170',.53,.35),footMat=standard('#2d4448',.85);
   function mesh(n,g,m,x=0,y=0,z=0,parent=root){
     const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
   }
   function slab(n,w,d,h,y,r,m){
     const X=w/2,Z=d/2,s=new T.Shape();s.moveTo(-X+r,-Z);s.lineTo(X-r,-Z);s.quadraticCurveTo(X,-Z,X,-Z+r);
     s.lineTo(X,Z-r);s.quadraticCurveTo(X,Z,X-r,Z);s.lineTo(-X+r,Z);s.quadraticCurveTo(-X,Z,-X,Z-r);
     s.lineTo(-X,-Z+r);s.quadraticCurveTo(-X,-Z,-X+r,-Z);s.closePath();
     const g=own(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6}));g.rotateX(-Math.PI/2);
     return mesh(n,g,m,0,y);
   }
   const box=(n,w,h,d,x,y,z,m)=>mesh(n,own(new T.BoxGeometry(w,h,d)),m,x,y,z);
   const cylinder=(n,r,h,x,y,z,m)=>mesh(n,own(new T.CylinderGeometry(r,r,h,32)),m,x,y,z);
   slab('continuous mineral composite working deck',place.width,place.depth,.044,place.top-.044,.052,deckMat);
   slab('matte inset support rim',place.width-.034,place.depth-.034,.048,place.top-.09,.043,edgeMat);
   for(const x of [-1.18,1.18])for(const z of [-.69,.69]){
     box('recessed table foot',.13,.04,.16,x,.02,z,footMat);
     box('rectangular powder coated support post',.088,.716,.088,x,.398,z,metal);
   }
   box('rear horizontal brace',2.36,.068,.073,0,.317,-.69,metal);
   for(const x of [-1.18,1.18])box('side horizontal brace',.073,.068,1.38,x,.317,0,metal);
   const frame=new T.Group();frame.name='uniform scale of independent celestial apparatus';
   frame.position.set(-place.localCenter*place.scale,place.plane,0);frame.scale.setScalar(place.scale);root.add(frame);
   let apparatus;
   const valid=q=>q?.ok===true;
   try{apparatus=source.buildApparatus(T,frame,{makeCanvas,maxAnisotropy,lunarRelief:true,observerGuide:true});}catch(e){root.removeFromParent();for(const a of assets)a.dispose();throw e;}
   if(!apparatus){root.removeFromParent();for(const a of assets)a.dispose();return null;}
   const R=source.orbitRadius*place.scale,rad=source.radii,earthX=frame.position.x,sunX=earthX+apparatus.actors.sun.position.x*place.scale;
   // Low-level mechanical supports visually ground the virtual instrument.
   // They do not define the astronomical orbit/distance or illumination.
   const railY=place.top+.008,rail=mesh('physical carriage rail below schematic orbit',
      own(new T.TorusGeometry(R,.008,10,144)),metal,earthX,railY,0);rail.rotation.x=-Math.PI/2;
   function fixedStem(id,x,r){
     const h=place.plane-r*place.scale-place.top+.004;
     cylinder(id+' fixed mounting flange',.060,.017,x,place.top+.0085,0,brass);
     cylinder(id+' real pedestal stem',.021,h-.014,x,place.top+.014+(h-.014)/2,0,metal);
   }
   fixedStem('Earth',earthX,rad.earth);fixedStem('Sun',sunX,rad.sun);
   const lunarSupport=new T.Group();lunarSupport.name='moving lunar carriage and pedestal';root.add(lunarSupport);
   const supportY=place.plane-rad.moon*place.scale+.003;
   // A real underside channel follows the annular rail. The slot roof is
   // just above the crown of the authored ten-sided tube, not inside it.
   // The radial slot has room for the curved track over the short shoe.
   const crown=.008*Math.cos(Math.PI/10)+.00005,shoe=new T.Shape();
   const outline=[[-.031,-.004],[-.013,-.004],[-.013,crown],[.012,crown],
     [.012,-.004],[.031,-.004],[.031,.0105],[.028,.016],[-.028,.016],[-.031,.0105]];
   outline.forEach(([x,y],i)=>i?shoe.lineTo(x,y):shoe.moveTo(x,y));shoe.closePath();
   const foot=own(new T.ExtrudeGeometry(shoe,{depth:.066,bevelEnabled:false,curveSegments:1}));
   foot.translate(0,railY,-.033);
   const carriage=mesh('lunar rail shoe with open machined channel',foot,brass,0,0,0,lunarSupport);
   mesh('lunar pedestal',own(new T.CylinderGeometry(.013,.013,supportY-(railY+.016),24)),metal,0,(supportY+railY+.016)/2,0,lunarSupport);
   const text=makeCanvas();text.width=768;text.height=128;const cc=text.getContext('2d');
   cc.fillStyle='#345c62';cc.fillRect(0,0,text.width,text.height);cc.fillStyle='#eff4df';
   cc.font='700 66px Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';cc.textAlign='center';cc.textBaseline='middle';cc.fillText('月相观察 · 示意模型',384,67,717);
   const tx=own(new T.CanvasTexture(text));tx.colorSpace=T.SRGBColorSpace;tx.generateMipmaps=true;
   const plateMat=own(new T.MeshBasicMaterial({map:tx,toneMapped:false}));
   box('front station plate mount',.75,.145,.035,0,place.top-.08,place.depth/2-.018,metal);
   mesh('real lunar teaching station plate',own(new T.PlaneGeometry(.72,.12)),plateMat,0,place.top-.08,place.depth/2-.0002);
   let solution=null,dead=false;
   function update(angle,options={}){
     if(dead)return false;
     const q=core.solve({angle});if(!valid(q)||!apparatus.update(q,options))return false;
     lunarSupport.position.set(earthX+R*q.geometry.earthToMoon[0],0,R*q.geometry.earthToMoon[2]);
     carriage.rotation.y=Math.atan2(-q.geometry.earthToMoon[2],q.geometry.earthToMoon[0]);
     lunarSupport.visible=true;
     for(const o of root.children)if(o.name.startsWith('Earth fixed mounting')||o.name==='Earth real pedestal stem')o.visible=options.showEarth!==false;
     solution=q;root.updateMatrixWorld(true);return true;
   }
   function dispose(){if(dead)return;dead=true;apparatus.dispose();root.removeFromParent();for(const a of assets)a.dispose();assets.clear();root.clear();}
   if(!update(core.defaults.angle)){dispose();return null;}
   return freeze({root,apparatus,placement:p,update,getState:()=>solution,dispose});
 }
 return freeze({placement,build,place});
});
