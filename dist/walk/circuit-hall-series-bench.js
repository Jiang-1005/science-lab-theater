(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCircuitHallSeriesBench=api;})(globalThis,function(){
 'use strict';
 const s=.095,top=.90, ids=['A','B','C','D','E'], parts=['E1','R1','R2','S1','W1'];
 const expected=Object.freeze({
  nodes:[['A',180,357],['B',180,123],['C',465,123],['D',750,123],['E',750,357]],
  parts:[['E1','E','B','A',6],['R1','R','B','C',6],['R2','R','C','D',3],['S1','S','D','E',null],['W1','W','E','A',null]]
 });
 function supports(model){
  return model?.ground==='A'&&model.nodes?.length===5&&model.parts?.length===5&&
    expected.nodes.every(([id,x,y],i)=>{const n=model.nodes[i];return n?.id===id&&n.x===x&&n.y===y;})&&
    expected.parts.every(([id,t,a,b,v],i)=>{const x=model.parts[i];return x?.id===id&&x.t===t&&x.a===a&&x.b===b&&
      (t==='S'?typeof x.closed==='boolean':t==='R'?x.r===v:t==='E'?Number.isFinite(x.v)&&x.v>=.5&&x.v<=24:true);});
 }
 function mount(T,hall,{physical,passives,power,switches,model}={}){
  if(!hall?.isObject3D||!physical?.plan||![passives,power,switches].every(o=>typeof o?.create==='function')||!supports(model))return null;
  const plan=physical.plan(model),pass=passives.create(T),supply=power.create(T),switchFactory=switches.create(T);
  const root=new T.Group(),board=new T.Group(),materials=[],shapes=[];
  let switchGroup=null,sourceGroup=null,closed,retired=false;
  root.name='Virtual series circuit | original functional models';
  root.position.set(-2.85,0,1);root.userData.circuitPrototype='series-original-models';
  board.name='Original series board coordinate scale';board.scale.setScalar(s);board.position.y=top;root.add(board);
  function block(name,w,h,d,x,y,z,color,metalness=0){
   const shape=new T.BoxGeometry(w,h,d), mat=new T.MeshStandardMaterial({color,roughness:.62,metalness});
   shapes.push(shape);materials.push(mat);const mesh=new T.Mesh(shape,mat);
   mesh.name=name;mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  function part(node,name,kind,id){node.name=name;node.userData.circuitTarget={kind,id};board.add(node);return node;}
  const contacts=new Map(),actuators=[];
  const plugEnds=new Map(plan.branches.map(b=>[b.part.id,{a:b.a,b:b.b}]));
  function nodeBridgeTemplate(){
   // Twin real bores around the exposed brass jack shoulders, above the
   // insulators. Each contact keeps its own vertical banana-plug seat.
   const span=.48,r=.184,bore=.1286,shape=new T.Shape();
   shape.moveTo(0,-r);shape.lineTo(span,-r);
   shape.absarc(span,0,r,-Math.PI/2,Math.PI/2,false);
   shape.lineTo(0,r);shape.absarc(0,0,r,Math.PI/2,3*Math.PI/2,false);shape.closePath();
   for(const x of [0,span]){
    const hole=new T.Path();hole.absarc(x,0,bore,0,2*Math.PI,true);shape.holes.push(hole);
   }
   const geo=new T.ExtrudeGeometry(shape,{depth:.033,bevelEnabled:false,curveSegments:24});
   geo.rotateX(-Math.PI/2);
   const metal=new T.MeshStandardMaterial({color:0xb89355,roughness:.41,metalness:.55});
   // Socket lock rings begin .012 above the board. Seat both jacks
   // on bored isolating pads in that real mounting gap, not in mid-air.
   const pad=new T.LatheGeometry([[.064,0],[.171,0],[.177,.004],[.177,.012],[.064,.012],[.064,0]]
    .map(([r,y])=>new T.Vector2(r,y)),32);
   const nylon=new T.MeshStandardMaterial({color:0x3c4b48,roughness:.69,metalness:.05});
   shapes.push(geo,pad);materials.push(metal,nylon);
   function seat(socket){
    const foot=new T.Mesh(pad,nylon);foot.name='Bored junction seat against the inlay';socket.add(foot);
   }
   return {span,geo,metal,seat};
  }
  function lead(a,b,branch,name,plugs,color){
   return part(pass.lead(a,b,{color,rise:.17+branch.clearance,plugs,bias:0,radius:.055}),name,'wire',branch.part.id);
  }
  function putSwitch(b,value){
   if(switchGroup)board.remove(switchGroup);
   switchGroup=part(switchFactory.switchPart(b.length,{closed:value}),'S1 | original blade switch','part','S1');
   switchGroup.position.set(b.mid.x,0,b.mid.z);switchGroup.rotation.y=b.yaw;
   actuators.length=0;switchGroup.traverse(n=>{if(n.isMesh&&n.userData.knifeActuator){n.userData.circuitTarget={kind:'switch',id:'S1'};actuators.push(n);}});
   closed=value;
  }
  const bSwitch=plan.branches.find(x=>x.part.id==='S1');
  function dispose(){if(retired)return;retired=true;root.removeFromParent();pass.dispose();supply.dispose();switchFactory.dispose();for(const x of [...materials,...shapes])x.dispose();contacts.clear();actuators.length=0;}
  try{
   // The board group already uses the top as its zero. Recess the insert
   // into the worktop instead of drawing a slab over the original feet.
   const cover=new T.Shape(),seat=new T.Path(),w=1.44,d=.76,h=.066,iw=1.21,id=.525,ih=.012;
   cover.moveTo(-w/2,-d/2);cover.lineTo(w/2,-d/2);cover.lineTo(w/2,d/2);cover.lineTo(-w/2,d/2);cover.closePath();
   seat.moveTo(-iw/2,-id/2);seat.lineTo(-iw/2,id/2);seat.lineTo(iw/2,id/2);seat.lineTo(iw/2,-id/2);seat.closePath();
   cover.holes.push(seat);
   const rim=new T.ExtrudeGeometry(cover,{depth:h,bevelEnabled:false}),bakelite=new T.MeshStandardMaterial({color:0x283c36,roughness:.62});
   rim.rotateX(-Math.PI/2);shapes.push(rim);materials.push(bakelite);
   const edge=new T.Mesh(rim,bakelite);edge.name='Bakelite circuit worktop';edge.position.y=top-h;root.add(edge);
   block('Bakelite recess below the real inlay',iw,h-ih,id,0,top-(h+ih)*.5,0,0x283c36);
   block('Inset nonconductive board',iw,ih,id,0,top-ih*.5,0,0x4d6b59);
   for(const x of [-.63,.63])for(const z of [-.298,.298])block('Bench steel leg',.072,.834,.072,x,.417,z,0x647271,.35);
   for(const x of [-.63,.63])block('Bench cross-member',.068,.055,.60,x,.18,0,0x647271,.35);
   const {span,geo,metal,seat:placePad}=nodeBridgeTemplate(),west=Math.min(...[...plan.pins.values()].map(p=>p.x));
   for(const [id,q] of plan.pins){
    const color=id==='A'?0x536375:0x217d6b,n=part(pass.terminal({color}),'Jack '+id,'node',id);
    n.position.set(q.x,0,q.z);placePad(n);contacts.set(id,n);
    const a=new T.Object3D();a.name='Electrical attachment '+id;a.position.set(q.x,q.y,q.z);a.userData.circuitTarget={kind:'contact',id};board.add(a);
    // Preserve the canonical node and first branch contact. Move only the
    // second plug to a connected socket toward that branch's own terminal.
    const branches=plan.branches.filter(b=>b.part.a===id||b.part.b===id),next=branches[1];
    if(branches.length!==2){dispose();return null;}
    const end=next.part.a===id?'a':'b',isA=end==='a',
      target=next.part.t==='W'?(isA?next.b:next.a):(isA?next.left:next.right),
      dx=target.x-q.x,dz=target.z-q.z,dist=Math.hypot(dx,dz);
    if(dist<=span){dispose();return null;}
    // Stagger the two far-side horizontal leads into the open inlay
    // instead of lining up both socket rims into a single end-on profile.
    const stagger=q.x===west&&Math.abs(dz)<1e-7,
      ux=stagger?Math.sign(dx)*Math.SQRT1_2:dx/dist,uz=stagger?-Math.sign(q.z)*Math.SQRT1_2:dz/dist;
    const x=q.x+span*ux,z=q.z+span*uz;
    const mate=part(pass.terminal({color}),'Companion socket '+id,'node',id);mate.position.set(x,0,z);placePad(mate);
    const bar=part(new T.Mesh(geo,metal),'Conductive twin-socket bridge '+id,'node',id);
    bar.position.set(q.x,.345,q.z);bar.rotation.y=-Math.atan2(uz,ux);
    plugEnds.get(next.part.id)[end]={x,y:q.y,z};
   }
   for(const b of plan.branches){
    const x=b.part,c={E:0xd74b36,R:0x207b71,S:0xb18429,W:0x37759f}[x.t],term=plugEnds.get(x.id);
    if(x.t==='W'){lead(term.a,term.b,b,x.id+' | continuous lead',true,c);continue;}
    if(x.t==='S')putSwitch(b,x.closed);
    else {
     // The seated teacher approaches the rear side of this fixed board.
     // Turn only the physical gauge, never reverse the positive/negative plugs.
     const g=part(x.t==='E'?supply.source(b.length,{volts:x.v,readoutSide:'rear'}):pass.resistor(b.length,{ohms:x.r}),x.id+' | original component','part',x.id);
     g.position.set(b.mid.x,0,b.mid.z);g.rotation.y=b.yaw;
     if(x.t==='E')sourceGroup=g;
     else {
      // The fixed series table uses axial components with flexible leads,
      // just like the original compare table. Seat the actual round
      // ceramics on two narrow nonconductive cradles, clear of every band.
      // Keep this mechanical pair outside the electrical target group.
      const body=g.getObjectByName('circuit-resistor-ceramic'),length=g.userData.length,
        span=Math.min(length*.69,1.08),r=Math.min(.186,length*.166),
        width=span*.052,locations=[-span*.160,span*.160],halfZ=r*.61;
      if(body?.geometry?.attributes?.position&&span>0){
       body.updateMatrix();const pos=body.geometry.attributes.position,lower=[],p=new T.Vector3();
       // Use the existing faceted cylinder itself, not an ideal larger
       // circular cut that might leave its true bottom edge unsupported.
       for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(body.matrix);
        if(Math.abs(p.x-span*.3775)<1e-5&&p.y<=body.position.y+1e-7&&
           Math.abs(Math.hypot(p.y-body.position.y,p.z)-r)<1e-5)lower.push({z:p.z,y:p.y});
       }
       lower.sort((a,b)=>a.z-b.z);const ring=lower.filter((v,i)=>!i||Math.abs(v.z-lower[i-1].z)>1e-7);
       function surface(z){
        for(let j=1;j<ring.length;j++)if(z>=ring[j-1].z-1e-7&&z<=ring[j].z+1e-7){
         const a=ring[j-1],b=ring[j];return {z,y:a.y+(b.y-a.y)*(z-a.z)/(b.z-a.z)};
        }
        return null;
       }
       const first=surface(-halfZ),last=surface(halfZ),bands=g.children.filter(o=>o.name.startsWith('circuit-resistor-band-')).map(o=>{
        o.updateMatrix();const v=o.geometry.attributes.position;let lo=Infinity,hi=-Infinity;
        for(let i=0;i<v.count;i++){p.fromBufferAttribute(v,i).applyMatrix4(o.matrix);lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);}
        return [lo,hi];
       });
       if(first&&last&&locations.every(center=>bands.every(([lo,hi])=>center+width*.5+.002<lo||center-width*.5-.002>hi))){
        const baseY=.035,baseW=.19,baseD=.32,corner=.018,halfW=baseW*.5,halfD=baseD*.5,footprint=new T.Shape();
        footprint.moveTo(-halfW+corner,-halfD);footprint.lineTo(halfW-corner,-halfD);
        footprint.quadraticCurveTo(halfW,-halfD,halfW,-halfD+corner);footprint.lineTo(halfW,halfD-corner);
        footprint.quadraticCurveTo(halfW,halfD,halfW-corner,halfD);footprint.lineTo(-halfW+corner,halfD);
        footprint.quadraticCurveTo(-halfW,halfD,-halfW,halfD-corner);footprint.lineTo(-halfW,-halfD+corner);
        footprint.quadraticCurveTo(-halfW,-halfD,-halfW+corner,-halfD);footprint.closePath();
        const footGeo=new T.ExtrudeGeometry(footprint,{depth:baseY,bevelEnabled:false,curveSegments:4});footGeo.rotateX(-Math.PI/2);
        const profile=[first,...ring.filter(v=>v.z>-halfZ&&v.z<halfZ),last],upper=new T.Shape();
        upper.moveTo(-first.z,baseY);upper.lineTo(-last.z,baseY);
        for(const v of [...profile].reverse())upper.lineTo(-v.z,v.y);
        upper.closePath();
        const saddleGeo=new T.ExtrudeGeometry(upper,{depth:width,bevelEnabled:false});saddleGeo.rotateY(Math.PI/2);saddleGeo.translate(-width*.5,0,0);
        const footMat=new T.MeshStandardMaterial({color:0xe4e1cf,roughness:.55,metalness:0}),
         saddleMat=new T.MeshStandardMaterial({color:0x56655b,roughness:.84,metalness:0});
        shapes.push(footGeo,saddleGeo);materials.push(footMat,saddleMat);
        const seat=new T.Group();seat.name=x.id+' | mechanical insulating cradle pair';
        seat.userData.mechanicalSupportOnly=true;seat.position.copy(g.position);seat.quaternion.copy(g.quaternion);board.add(seat);
        for(const center of locations){
         const foot=new T.Mesh(footGeo,footMat),pad=new T.Mesh(saddleGeo,saddleMat);
         foot.name=x.id+' | rounded ceramic seating foot';pad.name=x.id+' | compliant ceramic-contact saddle';
         for(const o of [foot,pad]){o.position.x=center;o.userData.mechanicalSupportOnly=true;seat.add(o);}
        }
       }
      }
     }
    }
    lead(term.a,b.left,b,x.id+' | terminal A lead',{a:true},c);
    lead(b.right,term.b,b,x.id+' | terminal B lead',{b:true},c);
   }
   if(contacts.size!==5||!actuators.length||!sourceGroup){dispose();return null;}
   hall.add(root);
  }catch(e){dispose();throw e;}
  return Object.freeze({root,contacts,
   get actuators(){return Object.freeze([...actuators]);},
   get sourceDigits(){return sourceGroup?.getObjectByName('source-voltage-digits')??null;},
   update(next){
    if(retired||!supports(next))return false;
    const volts=next.parts[0].v;
    if(sourceGroup.userData.volts!==volts&&!supply.setVolts?.(sourceGroup,volts))return false;
    const value=next.parts[3].closed;if(value!==closed)putSwitch(bSwitch,value);
    return true;
   },dispose});
 }
 return Object.freeze({mount,supports});
});
