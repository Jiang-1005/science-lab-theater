(function(g){'use strict';
function build(T,scene,{mountLens=null}={}){
 const root=new T.Group();root.name='walk-science-campus';scene.add(root);
 const portals=[],colliders=[],m={};
 // Reuse the original opaque geometry even after static batching. These
 // tiny draw-triangle ranges are hit provenance, not invisible handles.
 const mathReferencePieces=new WeakSet(),mathReferenceFaces=new WeakMap(),mathReferenceBounds=new T.Box3();
 let greenhouse=null,waterBench=null,prismBench=null,lensBench=null,filterBench=null,microscopeBench=null,mathCubeBench=null,mathFractionBench=null,mathToolDisplay=null,earthBench=null,informationBench=null,scienceBench=null;
 const mat=(name,color,roughness=.76,metalness=0)=>m[name]=new T.MeshStandardMaterial({color,roughness,metalness});
 mat('ivory',0xe9dfc8);mat('ash',0xcbbca4);mat('seam',0xd7ccb9);mat('stone',0xcab998);mat('warm',0xf2dcc0);mat('brick',0x9e644a);mat('dark',0x334643);mat('oak',0x956a47);mat('cedar',0xb08254);mat('brass',0xa98447,.36,.54);mat('steel',0x57675d,.46,.35);mat('glass',0x81aea2,.23,.12);mat('ice',0xa3c4c0,.39);mat('water',0x60a8a0,.31,.17);mat('reed',0x68875e);mat('leaf',0x718b53);mat('leaf2',0x89a163);mat('grass',0xa7b47f);mat('night',0x394853);mat('berry',0xc6896c);
 const tint=(c)=>new T.MeshStandardMaterial({color:c,roughness:.68});
 const mesh=(p,geo,ma,x,y,z)=>{const o=new T.Mesh(geo,typeof ma==='string'?m[ma]:ma);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
 const box=(p,w,h,d,x,y,z,c)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z);
 const cyl=(p,rt,rb,h,x,y,z,c,n=32)=>mesh(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z);
 const ball=(p,r,x,y,z,c,n=15)=>mesh(p,new T.SphereGeometry(r,n,12),c,x,y,z);
 const ring=(p,r,w,x,y,z,c)=>mesh(p,new T.TorusGeometry(r,w,9,40),c,x,y,z);
 const group=(parent,x,y,z)=>{const p=new T.Group();p.position.set(x,y,z);parent.add(p);return p;};
 const collision=(x,z,w,d)=>colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
 function sign(p,title,subtitle,y,z){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=720;c.height=168;const a=c.getContext('2d');if(!a)return;
  a.fillStyle='#eee1c9';a.fillRect(0,0,720,168);a.strokeStyle='#886f55';a.lineWidth=4;a.strokeRect(12,12,696,144);
  a.textAlign='center';a.fillStyle='#263f35';a.font='bold 62px sans-serif';a.fillText(title,360,83);a.fillStyle='#635843';a.font='24px sans-serif';a.fillText(subtitle,360,127);
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;
  mesh(p,new T.PlaneGeometry(3.5,.82),new T.MeshBasicMaterial({map:tx}),0,y,z);
 }
 function tree(x,z,n){
  const p=group(root,x,0,z),h=2.4+(n%4)*.24;
  cyl(p,.13,.25,h,0,h/2,0,'oak',9);
  for(let i=0;i<5;i++){const q=ball(p,.96+(i%2)*.14,Math.cos(i*2.12)*.72,h+.22+(i%3)*.31,Math.sin(i*2.12)*.72,(i%2)?'leaf':'leaf2',11);q.scale.set(1,1.15,1);}
 }
 box(root,95,.23,95,0,-.155,0,'grass');
 // Keep the actual courtyard slab's draw witness through static batching.
 let scienceFloor=box(root,61,.16,61,0,-.08,0,'ivory');
 for(let i=-29;i<=29;i+=2){box(root,.016,.008,60,i,.003,0,'seam');box(root,60,.008,.016,0,.004,i,'seam');}
 for(const x of [-29.6,29.6])for(const z of [-27,-21,-15,-9,-3,3,9,15,21,27])tree(x,z,Math.abs(z));
 for(const z of [-29.6,29.6])for(const x of [-25,-20,-15,-10,10,15,20,25])tree(x,z,Math.abs(x));
 const fountain=group(root,0,0,0);
 cyl(fountain,3.3,3.45,.24,0,.12,0,'ash',48);cyl(fountain,3.07,3.07,.04,0,.255,0,'water',48);
 for(let i=0;i<32;i++){const a=i*Math.PI/16,q=box(fountain,.62,.30,.38,3.19*Math.sin(a),.35,3.19*Math.cos(a),i%2?'ivory':'ash');q.rotation.y=a;}
 collision(0,0,5.8,5.8);
 for(const [x,z] of [[-11,-11],[11,-11],[-11,11],[11,11]]){
  box(root,4.4,.32,2.4,x,.16,z,'ash');box(root,4.15,.06,2.15,x,.34,z,'reed');
  for(let i=0;i<6;i++){const b=ball(root,.32+(i%3)*.08,x-1.7+i*.65,.61,z+Math.sin(i*2)*.44,i%3?'leaf':'berry',9);b.scale.y=.76;}
  collision(x,z,4.4,2.4);
  const s=x>0?1:-1;for(let i=0;i<4;i++)box(root,2.2,.06,.11,x+s*2.85,.48,z-.48+i*.23,'cedar');
  for(const k of [-.76,.76])box(root,.14,.47,.67,x+s*2.85+k,.25,z,'steel');
 }
 function lamp(x,z){cyl(root,.064,.14,2.75,x,1.375,z,'dark',12);box(root,.28,.38,.28,x,2.8,z,'warm');box(root,.36,.11,.36,x,3.05,z,'dark');}
 for(const x of [-7,7])for(const z of [-17,-7,7,17])lamp(x,z);
 function art(p,kind,y,d){
  const a=group(p,0,y,0);
  if(kind==='science'){
   const dome=mesh(a,new T.SphereGeometry(2.55,36,14,0,Math.PI*2,0,Math.PI/2),'ice',0,0,0);
   dome.scale.y=.77;cyl(a,2.56,2.59,.20,0,0,0,'steel');const arch=ring(a,2.55,.055,0,0,0,'brass');arch.scale.y=.77;arch.rotation.y=.56;
   const t=cyl(a,.26,.30,1.17,.47,1.29,.71,'dark');t.rotation.z=-.68;ball(a,.18,.84,1.70,.71,'glass');
  }else if(kind==='physics'){
   const triangle=new T.Shape();triangle.moveTo(-1.42,0);triangle.lineTo(1.42,0);triangle.lineTo(0,2.20);triangle.closePath();
   const geo=new T.ExtrudeGeometry(triangle,{depth:1.45,bevelEnabled:true,bevelThickness:.035,bevelSize:.06,bevelSegments:2});
   geo.translate(0,0,-.725);mesh(a,geo,new T.MeshPhysicalMaterial({color:0x81b5ba,roughness:.21,metalness:.05,transparent:true,opacity:.86}),0,.13,0);
   box(a,3.75,.17,2.08,0,.04,0,'brass');for(let j=0;j<5;j++)box(a,.035,.036,.8+j*.10,-.46+j*.22,.15,1.12,tint([0x9f6058,0xbc9552,0xa3ad66,0x528d83,0x597e9e][j]));
  }else if(kind==='chemistry'){
   const points=[[0,1.28,0],[-1.34,.71,.67],[1.4,.76,.42],[.37,1.97,-.89],[-.62,.30,-.78]];
   points.forEach(([x,y,z],i)=>{ball(a,i===0?.49:.33,x,y,z,i===0?'brass':i%2?'ice':'brick');if(i){const start=new T.Vector3(0,1.28,0),end=new T.Vector3(x,y,z),mid=start.clone().lerp(end,.5);const q=cyl(a,.072,.072,start.distanceTo(end),mid.x,mid.y,mid.z,'steel');q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());}});
  }else if(kind==='biology'){
   for(let j=-3;j<=3;j++){const r=ring(a,2.2,.045,0,.02,j*.53,'steel');r.geometry.dispose();r.geometry=new T.TorusGeometry(2.2,.043,7,25,Math.PI);r.scale.y=.67;}
   for(let i=-2;i<=2;i++){const x=i*.65;const q=ball(a,.35,x,.46,0,i%2?'reed':'leaf');q.scale.set(.85,1.7,.72);}
   const pane=mesh(a,new T.CylinderGeometry(2.2,2.2,3.18,27,1,true,0,Math.PI),'glass',0,0,0);pane.rotation.x=Math.PI/2;pane.rotation.y=Math.PI/2;pane.material=new T.MeshStandardMaterial({color:0x9cc5b4,side:T.DoubleSide,transparent:true,opacity:.21,roughness:.3,depthWrite:false});
  }else if(kind==='math'){
   for(let i=0;i<6;i++){const q=box(a,3.6-i*.46,.27,2.37-i*.28,0,.13+i*.27,0,i%2?'stone':'warm');q.rotation.y=i*.19;}
  }else if(kind==='geography'){
   for(let i=0;i<5;i++){const q=cyl(a,2.27-i*.34,2.40-i*.34,.25,.17*i,.12+i*.21,-.07*i,i%2?'reed':'leaf2',7);q.rotation.y=.2+i*.16;}
  }else if(kind==='information'){
   for(let i=0;i<3;i++){const r=ring(a,.64+i*.36,.034,0,.85+i*.19,0,'brass');r.rotation.x=.37+i*.22;}
   cyl(a,.09,.19,1.66,0,.83,0,'steel');ball(a,.23,0,1.64,0,'ice');
  }else{
   for(let i=0;i<11;i++){const a0=i*Math.PI*2/11,q=box(a,.37,.18,.25,1.02*Math.cos(a0),.98+1.02*Math.sin(a0),0,'brass');q.rotation.z=a0;}
   ring(a,.93,.17,0,.98,0,'brass');ring(a,.39,.087,0,.98,0,'steel');
  }
 }
 function buildHall(id,label,sub,x,z,yaw,w,d,h,palette){
  const p=group(root,x,0,z);p.name=id+' pavilion';p.rotation.y=yaw;const front=d/2,side=w/2;
  if(id==='science'&&g.ScienceHallStructure&&g.ScienceHallDoor&&g.ScienceLiveTrappedAirStage&&g.TrappedAirCore){
   const shell=g.ScienceHallStructure.build(T,p,{w,d});
   const shellWitness=g.ScienceHallDoor.certifyShell(shell);
   g.ScienceHallEntrySign?.build(T,p,{d});
   if(shellWitness){
    const support=group(p,0,0,-.90);support.name='Two inverted cups | original contact model';
    const stage=g.ScienceLiveTrappedAirStage.build(T,support,{core:g.TrappedAirCore});
    if(stage)scienceBench={stage,shellWitness,hall:p,benchBounds:{minX:-.9325,maxX:1.0625,minZ:-1.2025,maxZ:-.5975}};
   }
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);return;
  }
  if(id==='information'&&g.ScienceInformationStructure&&g.ScienceInformationDoor&&g.ScienceLiveSensorStage&&g.SampleFreshnessCore){
   const shell=g.ScienceInformationStructure.build(T,p,{w,d});
   const shellWitness=g.ScienceInformationDoor.certifyShell(shell);
   g.ScienceInformationEntrySign?.build(T,p,{d});
   g.ScienceInformationPulseStudy?.build(T,p,{w,d});
   if(shellWitness){
    const sensors=group(p,.25,0,-1.95);
    sensors.name='Local sampled-data model | original teaching bench';
    const stage=g.ScienceLiveSensorStage.build(T,sensors,{core:g.SampleFreshnessCore});
    if(stage)informationBench={stage,shellWitness};
   }
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);return;
  }
  if(id==='technology'&&g.ScienceTechnologyStructure){
   g.ScienceTechnologyStructure.build(T,p,{w,d});
   g.ScienceTechnologyEntrySign?.build(T,p,{d});
   const joint=g.ScienceTechnologyThroughTenon?.build(T,p,{w,d});
   const water=group(p,-.12,0,-.65);
   water.name='Paired tanks | fixed water control display';
   const display=g.ScienceWaterControlDisplay?.build(T,water);
   const durationDial=g.ScienceWaterTimerSelector?.build(T,display);
   waterBench={anchor:water,display,...(joint?.hit?{joint}:{}),...(durationDial?{durationDial}:{})};
   for(const side of ['timer','feedback']){
    const nozzle=display?.root.getObjectByName(side+' open outlet lip above tank');
    if(nozzle)nozzle.userData.keepInstanceTransform=true;
   }
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
   return;
  }
  if(id==='math'&&g.ScienceMathStructure){
   g.ScienceMathStructure.build(T,p,{w,d});
   g.ScienceMathEntrySign?.build(T,p,{d});
   g.ScienceMathRadiusStudy?.build(T,p,{w,d});
   const cube=group(p,-.24,0,-.65);
   cube.name='Six congruent faces | passive cube exhibit';
   const cubeDisplay=g.ScienceCubeNetSculpture?.build(T,cube);
   if(cubeDisplay&&g.CubeNetCore&&g.ScienceLiveCubeStage){
     mathCubeBench=g.ScienceLiveCubeStage.build(T,cubeDisplay,{core:g.CubeNetCore});
     const reference=cubeDisplay.root.getObjectByName('closed six-face comparison cube');
     const cradle=cubeDisplay.root.children.filter(o=>o.name==='mount attached to the bench'||
       o.name==='three-point cradle pin'||o.name==='soft cradle cartouche in contact with face E');
     const inscription=[];cubeDisplay.referencePlaque?.traverse(o=>{if(o.isMesh)inscription.push(o);});
     for(const o of [...(reference?.children??[]),...cradle,...inscription])if(o.isMesh){
       mathReferencePieces.add(o);
       // The native math table can mount a different apparatus. Do not
       // bake its removable reference cube and cradle into the courtyard.
       if(g.ScienceLiveFractionStage&&g.FractionCore&&g.FractionEvidence)o.userData.keepInstanceTransform=true;
     }
     if(g.ScienceLiveFractionStage&&g.FractionCore&&g.FractionEvidence){
       const stationary=/^(floor-seated plinth pad|metal plinth upright|front and rear apron under the stage|stone stage bottom apron|matte wood stage top)$/;
       const cubeObjects=cubeDisplay.root.children.filter(o=>!stationary.test(o.name)),referenceVisibility=new Map();
       mathFractionBench=g.ScienceLiveFractionStage.build(T,cubeDisplay.root,{core:g.FractionCore});
       if(mathFractionBench){
         let choice='cube',circleBench=null;
         const canCircle=()=>!!(g.ScienceLiveCircle&&g.CircleRollCore&&g.CircleRollEvidence&&g.CircleRollStage?.createApparatus);
         const circle=()=>circleBench??(canCircle()?(circleBench=g.ScienceLiveCircle.build(T,cubeDisplay.root)):null);
         mathToolDisplay={choice:()=>choice,canCircle,circle,select(next){
           if(next===choice)return true;
           if(!['cube','fraction','circle'].includes(next)||next==='circle'&&!circle())return false;
           if(choice==='cube')for(const o of cubeObjects){referenceVisibility.set(o,o.visible);o.visible=false;}
           if(choice==='fraction')mathFractionBench.setVisible(false);
           if(choice==='circle')circleBench.setVisible(false);
           if(next==='fraction')mathFractionBench.setVisible(true);
           else if(next==='circle')circleBench.setVisible(true);
           else{for(const [o,v] of referenceVisibility)o.visible=v;referenceVisibility.clear();}
           choice=next;return true;
         }};
       }
     }
   }
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
   return;
  }
  if(id==='geography'&&g.ScienceGeographyStructure){
   g.ScienceGeographyStructure.build(T,p,{w,d});
   g.ScienceGeographyEntrySign?.build(T,p,{d});
   g.ScienceGeographyStrataSpecimens?.build(T,p,{w,d});
   const globe=group(p,-.28,0,-.65);
   globe.name='Day and night globe | fixed explanatory exhibit';
   const earthDisplay=g.ScienceDayNightGlobe?.build(T,globe);
   if(earthDisplay&&g.EarthRotationCore&&g.ScienceLiveEarthStage)
     earthBench=g.ScienceLiveEarthStage.build(T,earthDisplay,{core:g.EarthRotationCore,makeCanvas:()=>g.document.createElement('canvas')});
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
   return;
  }
  if(id==='physics'&&g.SciencePhysicsStructure){
   g.SciencePhysicsStructure.build(T,p,{w,d});
   g.SciencePhysicsEntryPlate?.build(T,p,{d});
   g.SciencePhysicsRearFinish?.build(T,p,{w,d});
   const axis=group(p,0,0,-1.45);
   axis.rotation.y=Math.PI/5;
   axis.name="Central passive optical bench";
   if(typeof mountLens==='function'&&g.SciencePassiveOpticalRail){
    const table=g.SciencePassiveOpticalRail.build(T,axis,{tableOnly:true});
    const holder=group(axis,0,0,0);
    holder.name='Native convex lens mount';
    axis.updateWorldMatrix(true,true);
    lensBench=mountLens(T,holder,{standTop:table.standTop});
    const mounted=object=>{for(let cursor=object;cursor;cursor=cursor.parent)if(cursor===holder)return true;return false;};
    if(lensBench&&mounted(lensBench.root)&&mounted(lensBench.anchor)&&typeof lensBench.update==='function'){
     axis.name='Convex lens apparatus on existing optics worktop';
     // Do not bake the original apparatus into the static courtyard batches.
     holder.traverse(object=>{if(object.isMesh)object.userData.keepInstanceTransform=true;});
    }else{
     axis.remove(holder,table.root);
     lensBench=null;
     g.SciencePassiveOpticalRail.build(T,axis);
    }
   }else g.SciencePassiveOpticalRail?.build(T,axis);
   const optics=group(p,2.68,0,1.34);
   optics.name='Fixed display: adjustable mount and prism (teaching experiment is via the original entrance)';
   if(g.ScienceLivePrismStage&&g.DispersionCore){
    prismBench=g.ScienceLivePrismStage.build(T,optics,{core:g.DispersionCore});
    optics.name='Original dispersion | in-world optical apparatus';
   }else g.SciencePrismBench?.build(T,optics,{exteriorFrontWindow:true});
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
   return;
  }
  if(id==='chemistry'&&g.ScienceChemistryStructure){
   g.ScienceChemistryStructure.build(T,p,{w,d});
   g.ScienceChemistryEntrySign?.build(T,p,{d});
   g.ScienceChemistryRearBench?.build(T,p,{w,d});
   const filtration=group(p,2.85,0,1.05);
   filtration.name='Passive window exhibit: gravity filtration apparatus';
   if(g.ScienceLiveFilterStage&&g.ScienceFiltrationDisplay&&g.WaterFiltrationCore){
    filterBench=g.ScienceLiveFilterStage.build(T,filtration,{display:g.ScienceFiltrationDisplay,core:g.WaterFiltrationCore});
    if(filterBench)filterBench.update(g.WaterFiltrationCore.solve());
    filtration.name='Original classroom separation | in-world filtration apparatus';
   }
   if(!filterBench)g.ScienceFiltrationDisplay?.build(T,filtration,{exteriorFrontWindow:true});
   p.traverse(o=>{if(o.isInstancedMesh)o.userData.keepInstanceTransform=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
   return;
  }
  if(id==='biology'&&g.ScienceBotanicalStructure){
   greenhouse=p;
   g.ScienceBotanicalStructure.build(T,p,{w,d});
   g.ScienceBotanicalContext?.build(T,p,{w,d});
   g.ScienceBotanicalExhibits?.build(T,p,{w,d});
   microscopeBench=g.ScienceBotanicalStation?.build(T,p,{w,d})||null;
   p.traverse(o=>{if(o.isMesh)o.userData.greenhouse=true;});
   const nx=Math.sin(yaw),nz=Math.cos(yaw);
   portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
   collision(x,z,d,w);
   return;
  }
  box(p,w+.50,.16,d+.63,0,.08,.08,'ash');box(p,w+.90,.10,.67,0,.05,front+.69,'stone');
  box(p,w,.28,d,0,h-.14,0,'stone');box(p,w+.72,.23,d+.65,0,h+.12,0,'ivory');box(p,w+.42,.12,d+.41,0,h+.28,0,palette);
  box(p,w,h-.31,.27,0,(h-.31)/2,-front,palette);
  for(const s of [-1,1]){
   box(p,.27,h-.32,d,s*side,(h-.32)/2,0,palette);
   box(p,side-1.16,h-.32,.29,s*((side+1.16)/2),(h-.32)/2,front,palette);
   for(let j=0;j<3;j++){
    const wx=s*(1.67+j*(side-2.02)/3);
    box(p,.62,1.48,.10,wx,1.65,front+.162,'dark');box(p,.52,1.35,.111,wx,1.65,front+.183,'glass');box(p,.024,1.37,.12,wx,1.65,front+.24,'ivory');
    box(p,.17,.22,.16,wx,.84,front+.20,'stone');
   }
  }
  box(p,2.25,.36,.31,0,2.70,front,'stone');box(p,2.21,2.51,.16,0,1.285,front-.10,'dark');
  for(const s of [-1,1]){
   box(p,.084,2.44,.23,s*1.07,1.28,front+.14,'brass');
   box(p,.94,2.29,.065,s*.52,1.30,front+.057,'glass');box(p,.038,.32,.074,s*.21,1.16,front+.12,'brass');
   box(p,.24,2.88,.27,s*1.34,1.44,front+.42,'ivory');box(p,.39,.17,.41,s*1.34,2.82,front+.42,'stone');
   box(p,.18,.40,.18,s*1.55,2.10,front+.21,'warm');
  }
  box(p,3.52,.16,1.04,0,2.96,front+.54,'cedar');
  for(let i=-3;i<=3;i++)box(p,.041,.18,.96,i*.45,2.98,front+.54,'oak');
  sign(p,label,sub,3.56,front+.20);art(p,id,h+.38,d);
  const nx=Math.sin(yaw),nz=Math.cos(yaw);
  portals.push({id,label,x:x+nx*(front+1.24),z:z+nz*(front+1.24),doorX:x+nx*front,doorZ:z+nz*front,width:2.2,normalX:nx,normalZ:nz});
  const turn=Math.abs(nx)>.5;collision(x,z,turn?d:w,turn?w:d);
 }
 const halls=[
 ['science','科学总馆','SCIENCE HALL',0,-23,0,13,8,5.1,'warm'],
 ['math','数学馆','MATHEMATICS',-13,-23,0,9,6.2,4.65,'ivory'],
 ['geography','地理馆','EARTH SCIENCE',13,-23,0,9,6.2,4.6,'ash'],
 ['physics','物理馆','PHYSICS',-22,-5,Math.PI/2,9.4,6.8,4.75,'ice'],
 ['technology','通用技术馆','TECHNOLOGY',-22,8,Math.PI/2,9.4,6.8,4.65,'warm'],
 ['chemistry','化学馆','CHEMISTRY',22,-5,-Math.PI/2,9.4,6.8,4.75,'warm'],
 ['biology','生物馆','BIOLOGY',22,8,-Math.PI/2,9.4,6.8,4.7,'ice'],
 ['information','信息科技馆','INFORMATION',0,23,Math.PI,10.8,6.1,4.65,'ivory']];
 for(const pad of halls)buildHall(...pad);
 // Consolidate the opaque static geometry by material, preserving transformed
 // positions, normals and UVs. Keep transparent panes separate for depth sorting.
 root.updateMatrixWorld(true);
 const batches=new Map(),local=new T.Matrix4().copy(root.matrixWorld).invert();
 root.traverse(o=>{
  // Compute this world-space shortlist only after the original campus
  // matrix update and before removing the source parts during batching.
  if(mathReferencePieces.has(o))mathReferenceBounds.union(new T.Box3().setFromObject(o,true));
  if(!o.isMesh||o.userData.keepInstanceTransform||o.userData.greenhouse||o.material.transparent)return;
  const a=batches.get(o.material)||[];a.push(o);batches.set(o.material,a);
 });
 for(const [surface,items] of batches){
  if(items.length<2)continue;
  const pos=[],nor=[],uv=[],idx=[],mathFaces=[],opticalParts=[];let base=0;
  for(const o of items){
   const firstFace=idx.length/3;
   const geo=o.geometry,pose=new T.Matrix4().multiplyMatrices(local,o.matrixWorld),normal=new T.Matrix3().getNormalMatrix(pose),pAttr=geo.getAttribute('position'),nAttr=geo.getAttribute('normal'),uvAttr=geo.getAttribute('uv'),it=new T.Vector3(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<pAttr.count;i++){
    it.fromBufferAttribute(pAttr,i).applyMatrix4(pose);pos.push(it.x,it.y,it.z);
    // Preserve the exact individual Float32 source envelopes after merging.
    // The original triangles/material/render order remain untouched.
    const f=[Math.fround(it.x),Math.fround(it.y),Math.fround(it.z)];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],f[k]);hi[k]=Math.max(hi[k],f[k]);}
    it.fromBufferAttribute(nAttr,i).applyMatrix3(normal).normalize();nor.push(it.x,it.y,it.z);
    uv.push(uvAttr?uvAttr.getX(i):0,uvAttr?uvAttr.getY(i):0);
   }
   if(geo.index)for(let i=0;i<geo.index.count;i++)idx.push(base+geo.index.getX(i));
   else for(let i=0;i<pAttr.count;i++)idx.push(base+i);
   if(mathReferencePieces.has(o))mathFaces.push([firstFace,idx.length/3]);
   opticalParts.push({begin:base,end:base+pAttr.count,firstFace,lastFace:idx.length/3,lo,hi});
   base+=pAttr.count;o.removeFromParent();geo.dispose();
  }
  const merged=new T.BufferGeometry();
  merged.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  merged.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  merged.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  merged.setIndex(idx);merged.computeBoundingSphere();
  const draw=mesh(root,merged,surface,0,0,0);draw.name='static courtyard material batch';
  draw.userData.opticalOriginalParts={vertices:merged.attributes.position.count,indices:merged.index.count,positionVersion:merged.attributes.position.version,indexVersion:merged.index.version,parts:opticalParts};
  if(items.includes(scienceFloor))scienceFloor=draw;
  if(mathFaces.length)mathReferenceFaces.set(draw,mathFaces);
 }

 function mathReferenceOwnsClick(pointer){
  if(mathReferenceBounds.isEmpty()||!pointer?.ray?.intersectsBox(mathReferenceBounds))return false;
  const first=pointer.intersectObject(scene,true).find(hit=>{
   const o=hit.object;
   if(!o.isMesh)return false;
   for(let n=o;n;n=n.parent)if(!n.visible)return false;
   const m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
   return !!m&&m.visible!==false&&!m.transparent&&m.colorWrite!==false&&m.depthWrite!==false;
  });
  if(!first)return false;
  return mathReferencePieces.has(first.object)||mathReferenceFaces.get(first.object)
   ?.some(([lo,hi])=>first.faceIndex>=lo&&first.faceIndex<hi)===true;
 }
 return {root,greenhouse,waterBench,prismBench,lensBench,filterBench,microscopeBench,mathCubeBench,mathFractionBench,mathToolDisplay,earthBench,informationBench,scienceBench,scienceFloor,mathReferenceOwnsClick,portals,colliders,bounds:{minX:-28,maxX:28,minZ:-28,maxZ:28},start:{x:0,z:8,y:1.65},look:{x:0,y:1.65,z:-14}};
}
g.ScienceWalkCampus={build};
})(typeof window!=='undefined'?window:globalThis);
