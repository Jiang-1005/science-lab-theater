/* Dissectible field-mustard flower (Brassica rapa), enlarged classroom model.
 * Structural reference: University of Illinois Digital Flowers, Brassicaceae/6.htm.
 * No claims of actual size, fertility, growth or function from this static specimen.
 */
(function(g){'use strict';
 const PI=Math.PI,TAU=PI*2,f=Object.freeze,lights=['一','二','三','四'],angles=[45,135,225,315].map(a=>a*PI/180),
  dockX=[-.30,-.10,.10,.30], bench=f({x:1.13,z:.72,yaw:-1.055,pivotY:1.13,top:.808,pivotZ:-.092}),turn=a=>(a%360+360)%360;
 function session(){let state=f({mask:0,yaw:0,tilt:0});
  return f({getState:()=>state,dispatch(type,v){
   if(type==='petal'&&Number.isInteger(v)&&v>=0&&v<4)state=f({...state,mask:state.mask^(1<<v)});
   else if(type==='reset'&&(state.mask||state.yaw||state.tilt))state=f({mask:0,yaw:0,tilt:0});
   else if((type==='yaw'||type==='tilt')&&Number.isFinite(v)&&state[type]!==turn(v))state=f({...state,[type]:turn(v)});
   return state;
  }});
 }
 function build(T,group){
  const root=new T.Group();root.name='native brassica flower model';root.position.set(bench.x,0,bench.z);root.rotation.y=bench.yaw;group.add(root);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1,0);
  const paint=(c,r,m=0,extra={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra});
  const oak=paint(0xbb9772,.73),ink=paint(0x284a49,.63),brass=paint(0xbd934d,.44,.46),felt=paint(0x829b91,.91),
   stem=paint(0x729448,.68),green=paint(0xa5b765,.69),skin=paint(0xffffff,.65,0,{vertexColors:true}),
   sepalm=paint(0xffffff,.7,0,{vertexColors:true}),filament=paint(0xe5cb67,.57),pollen=paint(0xd9a638,.68),stigma=paint(0xa4b765,.82);
  const nominal=(n,o)=>{o.name=n;return o;},groupAt=(p,n,x,y,z)=>{const o=nominal(n,new T.Group());p.add(o);o.position.set(x,y,z);return o;};
  const boxG=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,20),ball=new T.SphereGeometry(1,18,13);
  const use=(p,ge,ma,n,x,y,z,xs=1,ys=1,zs=1)=>{const o=nominal(n,new T.Mesh(ge,ma));o.position.set(x,y,z);o.scale.set(xs,ys,zs);p.add(o);o.castShadow=true;o.receiveShadow=true;return o;};
  const box=(p,ma,n,x,y,z,a,b,c)=>use(p,boxG,ma,n,x,y,z,a,b,c);
  const body=(p,ma,n,x,y,z,a,b,c)=>use(p,ball,ma,n,x,y,z,a,b,c);
  function rod(p,ma,n,a,b,r){const d=b.clone().sub(a),m=a.clone().lerp(b,.5),o=use(p,cyl,ma,n,m.x,m.y,m.z,r,d.length(),r);o.quaternion.setFromUnitVectors(up,d.normalize());return o;}
  const tube=(p,ma,n,pts,r,steps)=>use(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts),steps,r,7,false),ma,n,0,0,0);
  // Plywood top and recessed rack; the bronze stem-foot touches the top and
  // the rotating specimen is carried on a real, two-axis U-shaped support.
  const top=bench.top,cy=bench.pivotY,cz=bench.pivotZ;
  box(root,oak,'rounded-edge demonstration worktop',0,top-.025,0,.848,.05,.614);
  box(root,ink,'inset worktop underlip',0,top-.06,0,.823,.023,.586);
  for(const x of [-.352,.352])for(const z of [-.224,.224])box(root,ink,'table leg',x,(top-.067)/2,z,.042,top-.067,.042);
  for(const z of [-.224,.224])box(root,oak,'apron rail',0,.675,z,.737,.076,.028);
  const base=use(root,cyl,ink,'turntable base',0,top+.014,cz,.131,.028,.131);
  use(root,cyl,brass,'turntable bearing',0,top+.034,cz,.105,.012,.105);
  const deck=groupAt(root,'brassica azimuth turntable',0,top+.04,cz);
  use(deck,cyl,ink,'rotating plinth',0,.009,0,.116,.018,.116);
  for(const sign of [-1,1]){
   const pts=[V(sign*.068,.018,0),V(sign*.17,.040,0),V(sign*.235,.099,0),V(sign*.238,cy-deck.position.y,0)];
   tube(deck,ink,'turntable trunnion support '+sign,pts,.009,15);
   const cap=use(deck,cyl,brass,'brassica bearing '+sign,sign*.236,cy-deck.position.y,0,.017,.025,.017);
   cap.rotation.z=PI/2;
  }
  const joint=groupAt(deck,'brassica pitch yoke',0,cy-deck.position.y,0);
  const bow=[];for(let i=0;i<=30;i++){const a=i*PI/30;bow.push(V(.231*Math.cos(a),-.221*Math.sin(a),0));}
  tube(joint,brass,'moving half-yoke',bow,.0044,42);
  rod(joint,brass,'teaching-model mount',V(0,-.223,0),V(0,-.092,0),.0078);
  const flower=groupAt(joint,'single enlarged Brassica rapa flower',0,0,0);
  const foot=new T.LatheGeometry([[0,-.100],[.008,-.100],[.010,-.068],[.013,-.047],[.021,-.024],[.031,-.011],[.036,-.004],[.028,.001],[0,.001]].map(q=>new T.Vector2(...q)),24);
  use(flower,foot,stem,'pedicel and receptacle',0,0,0);
  // Spatulate petals, narrowed claw below and notched rounded limb above.
  // Upper/lower sheets are stitched at all four edges; both faces shade.
  function blade(sepal=false,wide=false){
   const rows=sepal?16:28,cols=sepal?12:20,p=[],c=[],idx=[];const color=new T.Color();
   const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
   for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const t=j/rows,u=2*i/cols-1,b=Math.pow(Math.sin(PI*t),.66);
    let x,y,z;
    if(sepal){
     const width=(wide?.027:.019)*(Math.sin(PI*t)**.63)+.0008;
     x=u*width;y=.124*t-.009*t*t-.0027*u*u*b;
     z=.034*t+.029*Math.sin(PI*t*.7)-.010*u*u*b;
     const d=(side?-.65:.65)*(.0012+.0030*Math.sin(PI*t));z+=d;
     color.setRGB(.105+.16*t+.045*(1-Math.abs(u)),.238+.24*t+.07*(1-Math.abs(u)),.067+.09*t);
    }else{
     const bend=smooth((t-.19)/.65),limb=smooth((t-.18)/.39),edge=Math.abs(u),
      breadth=.0040+.073*limb*(Math.pow(Math.max(0,Math.sin(PI*Math.max(0,t-.18)/.82)),.55))*(.83+.25*t),
      lip=smooth((t-.78)/.22);
     x=u*breadth;
     const ridge=(1-u*u)*Math.sin(t*PI)*limb;
     const r=(.012*t+.163*Math.pow(t,1.62)+.0038*u*u*lip-.0059*(1-u*u)*lip),
      rise=.115*(1-Math.exp(-4.5*t))-.0045*t-.009*edge*edge*Math.sin(PI*t)+.0016*Math.sin(4*u+3*t)*limb;
     z=r;y=rise+.0062*ridge;
     const thickness=(.0008+.0015*Math.sin(PI*t))*(side?-.5:.5);
     y+=thickness*(.10+.90*bend);z-=thickness*(.9-.7*bend);
     // Pigment follows the midrib and secondary veins on the same curved
     // surface; there are no coplanar translucent detail cards.
     const veins=Math.exp(-Math.pow(u/.072,2))+.57*Math.exp(-Math.pow((edge-.19-.29*t)/.057,2))*limb;
     const fade=side?.87:1,claw=1-limb;
     color.setRGB(fade*(.92-.107*veins+.044*edge),fade*(.596+.18*edge-.062*veins+.11*claw),fade*(.027+.039*edge+.065*claw));
    }
    p.push(x,y,z);c.push(color.r,color.g,color.b);
   }
   const at=(s,j,i)=>s*(rows+1)*(cols+1)+j*(cols+1)+i;
   for(let s=0;s<2;s++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=at(s,j,i),b=at(s,j,i+1),cc=at(s,j+1,i+1),d=at(s,j+1,i);
    idx.push(...(s?[a,b,cc,a,cc,d]:[a,cc,b,a,d,cc]));
   }
   function seam(j,i,k,l){const a=at(0,j,i),b=at(0,k,l),aa=at(1,j,i),bb=at(1,k,l);idx.push(a,b,bb,a,bb,aa);}
   for(let i=0;i<cols;i++){seam(0,i,0,i+1);seam(rows,i+1,rows,i);}
   for(let j=0;j<rows;j++){seam(j,cols,j+1,cols);seam(j+1,0,j,0);}
   // Sepals' outward surface faces +z (a vertical blade), not +y like a petal.
   if(sepal)for(let n=0;n<idx.length;n+=3)[idx[n+1],idx[n+2]]=[idx[n+2],idx[n+1]];
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
  }
  const petals=[],parks=[],petalGeo=blade(),calyx=[blade(true),blade(true,true)];
  for(let i=0;i<4;i++){
   const a=i*PI/2;const o=use(flower,calyx[i%2],sepalm,'sepal '+i,.029*Math.sin(a),-.002,.029*Math.cos(a));o.rotation.y=a;o.userData.flowerSepal=i;
  }
  // Two lateral, outer short stamens; four inner long in opposite pairs.
  for(const [i,a] of [PI/2,-PI/2,-.49,.49,PI-.49,PI+.49].entries()){
   const short=i<2,r0=short?.026:.018,r1=short?.088:.055,h=short?.083:.138;
   const st=groupAt(flower,short?'outer short stamen '+i:'inner long stamen '+(i-2),0,.001,0);
   st.rotation.y=a;st.userData.flowerStamen=short?'short':'long';
   const top=V(0,h,r1),start=V(0,0,r0);
   tube(st,filament,'separate free filament',[start,V(0,h*.31,r0+(r1-r0)*.34),V(0,h*.77,r1*.96),top],.00435,12);
   const an=groupAt(st,'dorsifixed two-sided anther',0,h,r1);an.rotation.x=-.24;
   for(const s of [-1,1])body(an,pollen,'anther theca',s*.00505,.006,0,.0059,.018,.0057);
  }
  const ovary=new T.LatheGeometry([[0,-.001],[.011,0],[.017,.010],[.018,.032],[.016,.077],[.013,.091],[.009,.108],[.006,.118],[.0058,.146],[.008,.150],[0,.151]].map(q=>new T.Vector2(...q)),28);
  const pistil=groupAt(flower,'one compound pistil | superior ovary',0,.001,0);
  const ov=use(pistil,ovary,green,'connected superior ovary and style',0,0,0);ov.scale.z=.85;
  body(pistil,stigma,'single shallowly lobed stigma',0,.150,0,.014,.0084,.0124);
  for(const s of [-1,1])body(pistil,stigma,'stigma lobe',s*.0055,.153,0,.0090,.0067,.0093);
  const cluster=groupAt(root,'four removable petals',0,0,0);
  // The four claw seats end at z=.255. Stop the felt just beyond them,
  // before the original flush nameplate starts at z=.258.
  const rack=box(root,felt,'detached petal support pads',0,top+.005,.1665,.833,.010,.182);
  // Each removable claw actually seats on the felt-mounted brass shoe.
  // Its rounded sole reaches both retaining jaws without raising the
  // specimen; the relieved side lands leave the original claw unobscured.
  function socketPlate(w,d,r,h,y){
   const a=w/2,b=d/2,s=new T.Shape();
   s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
   s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
   s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
   s.closePath();
   const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,steps:1,curveSegments:8});
   g.rotateX(-PI/2);g.translate(0,y,0);return g;
  }
  const socketSole=socketPlate(.046,.034,.004,.00096,-.001),
   socketLand=socketPlate(.0114,.030,.003,.0041,-.0001);
  for(let i=0;i<4;i++){
   const a=angles[i],park=groupAt(root,'petal socket '+(i+1),dockX[i],top+.011,.238);
   park.rotation.y=PI;parks.push(park);
   use(park,socketSole,brass,'continuous claw socket sole',0,0,0);
   for(const s of [-1,1]){
    use(park,socketLand,brass,'claw socket rounded side land',s*.0105,0,0);
    box(park,brass,'claw socket jaw',s*.00675,.00798,0,.0055,.01604,.014);
   }
   const o=use(cluster,petalGeo,skin,'removable petal '+(i+1),0,0,0);o.userData.flowerPetal=i;petals.push(o);
  }
  // Labels are ink bonded to one real worktop plaque, not floating captions.
  if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=1024;c.height=96;const q=c.getContext?.('2d');
   if(q){q.fillStyle='#274947';q.fillRect(0,0,1024,96);q.fillStyle='#eff1d9';q.font='600 40px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';q.textAlign='center';q.textBaseline='middle';
    for(let i=0;i<4;i++)q.fillText(['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i],(dockX[i]+.422)/.844*1024,21);
    q.font='500 31px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';q.fillText('芸薹花  ·  Brassica rapa     |     结构放大模型',512,71);
    const image=new T.CanvasTexture(c);image.colorSpace=T.SRGBColorSpace;
    const p=use(root,new T.PlaneGeometry(.838,.046),new T.MeshBasicMaterial({map:image}),'physical flower model nameplate',0,top+.0015,.281);p.rotation.x=-PI/2;p.castShadow=false;
   }
  }
  // Structural surfaces sharing a material and a rigid transform are baked
  // once. The four moving petals remain independent solids; petals never
  // get duplicated for the parking sockets. Anatomical and mechanical
  // source face spans survive in the visible merged geometry for inspection.
  function batch(parent,parts){
   parent.updateWorldMatrix(true,true);
   const back=new T.Matrix4().copy(parent.matrixWorld).invert(),buckets=new Map();
   for(const o of parts){if(!o.isMesh)continue;const b=buckets.get(o.material)||[];b.push(o);buckets.set(o.material,b);}
   for(const [mat,objs] of buckets){if(objs.length<2)continue;
    const xyz=[],norm=[],index=[],range=[],v=V(),mx=new T.Matrix4(),nx=new T.Matrix3();
    for(const o of objs){
     mx.multiplyMatrices(back,o.matrixWorld);nx.getNormalMatrix(mx);const ps=o.geometry.attributes.position,ns=o.geometry.attributes.normal,
      ind=o.geometry.index,off=xyz.length/3,first=index.length/3; 
     for(let k=0;k<ps.count;k++){
      v.fromBufferAttribute(ps,k).applyMatrix4(mx);xyz.push(v.x,v.y,v.z);
      v.fromBufferAttribute(ns,k).applyNormalMatrix(nx);norm.push(v.x,v.y,v.z);
     }
     for(let n=0;n<(ind?.count??ps.count);n++)index.push(off+(ind?ind.getX(n):n));
     const a=V().setFromMatrixPosition(mx);range.push({part:o.name,first,triangles:index.length/3-first,center:[a.x,a.y,a.z]});o.removeFromParent();
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setIndex(index);geo.computeBoundingSphere();
    const m=use(parent,geo,mat,'solid surfaces: '+range[0].part,0,0,0);m.userData.authoredParts=range;
   }
  }
  batch(root,[...root.children,...parks.flatMap(p=>p.children)]);
  batch(deck,[...deck.children]);
  for(const o of flower.children)if(o.userData.flowerStamen){const a=o.children.find(x=>x.name==='dorsifixed two-sided anther');batch(a,[...a.children]);}
  batch(pistil,pistil.children.filter(o=>o.material===stigma));
  let state=null,record=null,guard=null,attempt=null;
  const mount=petals.map((_,i)=>{const a=angles[i],h=groupAt(flower,'petal claw seat '+i,.022*Math.sin(a),.002,.022*Math.cos(a));h.rotation.y=a;return h;});
  const center=groupAt(root,'flower teaching sightline',0,cy+.046,cz);
  const rootInv=new T.Matrix4(),local=new T.Matrix4();
  function update(s){if(s===state)return;state=s;record=null;attempt=null;deck.rotation.y=s.yaw*PI/180;joint.rotation.x=s.tilt*PI/180;
   root.updateWorldMatrix(true,true);rootInv.copy(cluster.matrixWorld).invert();
   for(let i=0;i<4;i++){
    // Retain each authored solid/its optical identity when docked. Exact
    // claw origin mates with its own organic seat or its matching rack notch.
    const point=(s.mask&(1<<i))?parks[i]:mount[i];
    local.multiplyMatrices(rootInv,point.matrixWorld);local.decompose(petals[i].position,petals[i].quaternion,petals[i].scale);
   }
   cluster.updateWorldMatrix(false,true);
  }
  function bindInput(fn){guard=fn;}
  for(const [i,o] of petals.entries())o.onAfterRender=(renderer,scene,camera)=>{
   if(!guard||!state)return;
   const frame=renderer.info?.render?.frame;if(!Number.isSafeInteger(frame))return;
   if(!attempt||attempt.frame!==frame||attempt.renderer!==renderer||attempt.scene!==scene||attempt.camera!==camera||attempt.state!==state)
    attempt={frame,renderer,scene,camera,state,stamp:guard(renderer,scene,camera)};
   const stamp=attempt.stamp;if(!stamp)return;
   if(record?.frame!==frame||record.state!==state||record.renderer!==renderer||record.key!==stamp.key)
    record={frame,state,renderer,scene,camera,gl:stamp.gl,key:stamp.key,pose:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),seen:0};
   record.seen|=1<<i;
  };
  const validMaterial=h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
   if(!m||m.visible===false||m.transparent&&m.opacity<.55)return false;
   for(let n=h.object;n;n=n.parent)if(!n.visible)return false;return true;
  };
  function touch(ray,e,frame,old){
   const r=record;if(!frame||!r||!ray||r.state!==state||r.renderer!==frame.renderer||r.scene!==frame.scene||r.camera!==frame.camera||
    r.gl!==frame.gl||r.key!==frame.key||r.frame!==r.renderer.info?.render?.frame||
    !r.pose.equals(r.camera.matrixWorld)||!r.lens.equals(r.camera.projectionMatrix)||
    (old&&(old.state!==state||old.key!==r.key||!old.pose.equals(r.pose)||!old.lens.equals(r.lens))))return null;
   const hits=ray.intersectObjects(petals,false).filter(validMaterial),first=hits[0];if(!first)return null;
   const id=first.object.userData.flowerPetal;
   if(!(r.seen&(1<<id))||old&&old.id!==id)return null;
   const range=ray.far;let blocked=false;
   try{ray.far=first.distance-1e-6;blocked=ray.intersectObject(r.scene,true).some(validMaterial);}finally{ray.far=range;}
   if(blocked)return null;
   return {id,state,key:r.key,pose:r.pose,lens:r.lens};
  }
  return {root,anchor:center,bindInput,touch,update,pickables:[root],getWorldAnchor:()=>center.getWorldPosition(V())};
 }
 function controls(parent,action){
  const d=parent.ownerDocument,el=d.createElement('section'),details=d.createElement('details'),sum=d.createElement('summary');
  el.className='brassica-hall-controls';el.hidden=true;el.setAttribute('aria-label','芸薹花实体模型操作');
  const title=d.createElement('span'),number=d.createElement('output');title.textContent='花瓣拆装';number.setAttribute('aria-live','polite');
  sum.append(title,number);details.append(sum);const panel=d.createElement('div'),buttons=[];panel.className='flower-ops';
  const choose=(name,txt,fn)=>{const b=d.createElement('button');b.type='button';b.textContent=txt;b.setAttribute('aria-label',name);b.addEventListener('click',()=>{if(!el.hidden)fn();});return b;};
  for(let i=0;i<4;i++){const b=choose('移开或装回第'+lights[i]+'片花瓣',lights[i],()=>action('petal',i));buttons.push(b);panel.append(b);}
  // 0 and 360 share the same physical orientation, but the range has
  // two distinct ends. Preserve only the teacher's explicit upper end.
  const sliders={},upper={yaw:false,tilt:false};
  const reset=choose('恢复完整花朵和观察角度','复原',()=>{
   const prior={...upper};upper.yaw=upper.tilt=false;
   if(action('reset')===false)Object.assign(upper,prior);
  });panel.append(reset);
  for(const [key,name] of [['yaw','转台'],['tilt','翻看']]){
   const l=d.createElement('label'),cap=d.createElement('span'),inpt=d.createElement('input');cap.textContent=name;
   inpt.type='range';inpt.min='0';inpt.max='360';inpt.step='5';inpt.value='0';inpt.setAttribute('aria-label',name+'角度');
   inpt.addEventListener('input',()=>{const n=Number(inpt.value);
    if(!el.hidden&&inpt.value!==''&&Number.isFinite(n)){
     const prior=upper[key];upper[key]=n===360;
     if(action(key,n)===false)upper[key]=prior;
    }
   });l.append(cap,inpt);sliders[key]=inpt;panel.append(l);
  }
  details.append(panel);el.append(details);parent.append(el);
  el.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){details.open=false;sum.focus({preventScroll:true});e.preventDefault();e.stopPropagation();}});
  return {element:el,setVisible(vis){el.hidden=!vis;if(!vis)details.open=false;},update(s){
   const n=buttons.filter((b,i)=>s.mask&(1<<i)).length;
   number.textContent='已移开 '+n+'/4';for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',String(!!(s.mask&(1<<i))));
   for(const k of ['yaw','tilt']){
    if(s[k]!==0)upper[k]=false;
    const shown=upper[k]?360:s[k];
    sliders[k].value=String(shown);sliders[k].setAttribute('aria-valuetext',shown+' 度');
   }
  }};
 }
 function link({T,parent,micro,door,guard}){
  if(!parent||!micro||!door?.toWorld||!Array.isArray(door.rects))return null;
  const {x,z,yaw}=bench,a=.426,b=.31,dx=Math.abs(Math.cos(yaw))*a+Math.abs(Math.sin(yaw))*b,dz=Math.abs(Math.sin(yaw))*a+Math.abs(Math.cos(yaw))*b,
   p=door.toWorld(x-dx,z-dz),q=door.toWorld(x+dx,z+dz),rect=f({minX:Math.min(p.x,q.x),maxX:Math.max(p.x,q.x),minZ:Math.min(p.z,q.z),maxZ:Math.max(p.z,q.z)});
  if(door.rects.some(j=>j.minX<rect.maxX&&j.maxX>rect.minX&&j.minZ<rect.maxZ&&j.maxZ>rect.minZ))return null;
  const view=f(door.toWorld(.035,1.34)),via=f(door.toWorld(.02,.36)),shared=f({...door,rects:f([...door.rects,rect])});
  if([view,via,micro.view].some(s=>door.classify(s)!=='inside'))return null;
  let apparatus=null;const placeholder=groupAnchor();
  function groupAnchor(){const n=new T.Group();n.name='flower bench optical locator';n.position.set(x+Math.sin(yaw)*bench.pivotZ,bench.pivotY+.046,z+Math.cos(yaw)*bench.pivotZ);parent.add(n);return n;}
  const st={stationId:'biology-brassica',name:micro.name,labName:'十字花结构',door:shared,transfer:via,transactionalTransfer:true,returnAimOnEarlyAbort:true,view,
   approach:[],anchor:placeholder,otherStation:micro,get pitch(){return (typeof innerWidth==='number'&&innerWidth<680)?-.505:-.43;},narrowFov:61,
   createStage:()=>prepare(),createSession:session,createControls:controls,prepareNearby:()=>prepare()};
  function prepare(){
   if(apparatus)return apparatus;
   apparatus=build(T,parent);apparatus.update(session().getState());st.stationObject=apparatus.root;apparatus.bindInput((display,scene,cam)=>guard(st,display,scene,cam));return apparatus;
  }
  const prior=typeof micro.prepareNearby==='function'?micro.prepareNearby:null;
  micro.door=shared;micro.transfer=via;micro.transactionalTransfer=true;micro.returnAimOnEarlyAbort=true;
  micro.otherStation=st;micro.stationObject=micro.anchor;micro.prepareNearby=()=>{prior?.();prepare();};
  return st;
 }
 g.ScienceBrassicaHall=f({build,session,link,bench});
})(typeof window==='object'?window:globalThis);
