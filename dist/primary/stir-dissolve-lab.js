(() => {
  'use strict';
  const {StirDissolveCore:C,StirDissolveStage:G,StirDissolveEvidence:E}=globalThis;
  const ids='stir-viewport stir-canvas stir-diagram stir-time stir-note time-value view-tools setting-a setting-b vessel-a vessel-b dissolved-a dissolved-b solid-a solid-b crossing-a crossing-b recent-a recent-b run reset view-front view-top zoom-out zoom-in'.split(' ');
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const canvas=e['stir-canvas'],viewport=e['stir-viewport'],diag=e['stir-diagram'],note=e['stir-note'],tools=e['view-tools'];
  if(!C||!E||!canvas||!viewport||!e.run){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const tau=2*Math.PI,wrap=x=>((x%tau)+tau)%tau,inc=Math.PI/12;
  const front={yaw:-.15,pitch:.36,zoom:1,...G?.FRONT_VIEW};
  let q=C.solve(C.DEFAULTS),frame=C.sample(q,0),t=0,last=null,next=null,running=false,pageAway=false;
  let camera={...front},focusedDesk=null,returnPose=null,viewName='front',stage=null,retained=null,presented=false,drag=null,pending=null;
  const set=(el,x)=>{const s=String(x??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,x)=>{const s=String(x??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  function feedback(){
    if(frame.a.reached&&frame.b.reached&&q.a.hitSec===q.b.hitSec)return '同样搅拌，两杯同时溶到 9 g。';
    if(frame.a.reached||frame.b.reached){
      const first=frame.a.reached&&(!frame.b.reached||q.a.hitSec<q.b.hitSec)?'A':'B';
      return first+' 杯先溶到 9 g。更快不等于最终能溶更多。';
    }
    return '同温同量，哪杯先溶到 9 g？';
  }
  const sameCrossingSide=value=>(value>=q.a.hitSec)===frame.a.reached&&(value>=q.b.hitSec)===frame.b.reached;
  function timeThumb(shown){
    // A native range fires no input when End is pressed at an apparent
    // limit. Keep the last tick free until the experiment actually ends.
    if(t<q.limitSec&&shown===q.limitSec)return q.limitSec-.1;
    if(t<1&&shown>=1)return .9; // One complete model second has not yet been observed.
    if(sameCrossingSide(shown))return shown;
    // Keep the tenth-second thumb on the same side of the observed event
    // so the teacher can advance one actual notch to cross it.
    return (shown>t?Math.floor(t*10):Math.ceil(t*10))/10;
  }
  function clockText(shown){
    if(t>0&&shown===0)return '＜0.1 秒';
    if(t<1&&shown>=1)return '接近 1 秒';
    if(t<q.limitSec&&shown===q.limitSec)return '接近 '+q.limitSec+' 秒';
    // The slider may keep its ordinary tenth-second step. The readout must
    // not round a paused/observed frame across either 9 g crossing.
    for(let digits=1;digits<=3;digits++){
      const clock=digits===1?shown.toFixed(1):t.toFixed(digits),value=Number(clock);
      if(sameCrossingSide(value))return clock+' 秒';
    }
    return '约 '+t.toFixed(3)+' 秒';
  }
  function ui(sync=false,notice=''){
    const reading=E.reading(q,frame);
    // A backward one-model-second observation, not instantaneous rate, wall
    // time, or a hypothetical next second. Both samples use the current gear.
    const prior=frame.t>=1?C.sample(q,frame.t-1):null;
    for(const key of ['a','b']){
      const f=frame[key],d=q[key],panel=e['vessel-'+key];
      if(sync)e['setting-'+key].value=String(d.stir);
      set(e['dissolved-'+key],reading[key].dissolved);
      set(e['solid-'+key],reading[key].solid);
      const grams=prior?.ok?prior[key].solidG-f.solidG:null,recent=e['recent-'+key];
      set(recent,grams===null?'—':(grams>0&&grams<.01?'＜0.01':grams.toFixed(2))+' g');
      attr(recent,'value',grams??'');
      // Label the first reachable tenth on the original timeline, not the
      // model crossing rounded to a tenth where the solute may still be <9 g.
      const firstTick=(Math.ceil(d.hitSec*10)/10).toFixed(1);
      set(e['crossing-'+key],f.reached?'滑条 '+firstTick+' 秒首达 9 g':'未溶到 9 g');
      for(const [k,x] of Object.entries({solid:f.solidG,dissolved:f.dissolvedG,stir:f.stir,reached:f.reached,hit:f.reached?d.hitSec:''}))attr(panel,k,x);
    }
    set(note,notice||feedback());
    const shown=Math.round(t*10)/10;
    if(running||sync)e['stir-time'].value=String(timeThumb(shown));
    const observed=clockText(shown);
    set(e['time-value'],observed);
    e['stir-time'].setAttribute('aria-valuetext','模拟 '+observed);
    e.run.disabled=t>=q.limitSec;
    set(e.run,t>=q.limitSec?'已结束':running?'暂停':t>0?'继续':'开始');
    attr(viewport,'time',t);attr(viewport,'running',running);
  }
  function flatten(candidate=frame,solution=q){diag.innerHTML=E.renderDiagram(solution,candidate);}
  let measuredSurface=null;
  function observable(){
    if(document.hidden||pageAway)return false;
    const surface=stage?canvas:diag,min=stage?30:2,r=surface.getBoundingClientRect?.();
    if(stage&&r)measuredSurface=r;
    return !surface.hidden&&(!r||(Number.isFinite(r.width+r.height)&&r.width>=min&&r.height>=min));
  }
  function fallback(keep=false){
    const old=stage;stage=null;presented=false;releaseDrag(drag?.id);
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e['stir-time'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diag.hidden=false;
    attr(viewport,'renderMode','2d');flatten();
  }
  function draw(candidate=frame,solution=q){
    if(!observable()){presented=false;return false;}
    if(!stage){flatten(candidate,solution);return true;}
    try{
      const a=stage,ok=a.render(solution,candidate,{...camera,allowCrop:camera.zoom>1});
      if(stage===a){
        if(ok===false)fallback();
        else{
          // A transient zero-size canvas accepts a frame but does not draw it.
          // The receipt names this exact pair of A/B readings, not just a time.
          if(a.presentedFrame!==candidate||!observable()){presented=false;return false;}
          presented=true;
          for(const k of ['yaw','pitch','zoom'])attr(canvas,k,camera[k]);
          return true;
        }
      }
    }catch(_){fallback();}
    if(stage||!observable())return false;
    flatten(candidate,solution);return true;
  }
  function applyPending(){
    if(!pending||!draw(pending.sample,pending.solution))return false;
    const p=pending;pending=null;q=p.solution;frame=p.sample;t=frame.t;
    ui(true,p.notice);return true;
  }
  function repaint(){return pending?applyPending():draw();}
  function paintView(){if(!repaint())last=null;}
  // The standalone page owns this one real Three Scene. Keep the common stage and
  // native hall donor untouched. Only this standalone scene receives the coarse salt and drive controls.
  // A small interlocked speed keyboard on each original station. A real
  // punched face plate surrounds four travelling plungers; the selected key
  // stays down even before the clock starts or after a pause. This is only
  // a view/control of the existing speed selector, never another experiment clock.
  function speedConsoles(T,scene,getCamera){
    const bits=new Set(),liveBits=new Set(),layouts=[],caps=[],K='stir-dissolve-',r=new T.Raycaster();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.22});
    const engaged=material.clone();engaged.color.setHex(0xf3c777);
    const own=g=>(bits.add(g),g),v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),I=new T.Matrix4();
    const xyz=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z);
    function rect(cx,cy,w,h,rad,reverse=false){
      const path=reverse?new T.Path():new T.Shape(),x=cx-w/2,y=cy-h/2;
      if(reverse){
        path.moveTo(x+rad,y);path.quadraticCurveTo(x,y,x,y+rad);path.lineTo(x,y+h-rad);path.quadraticCurveTo(x,y+h,x+rad,y+h);
        path.lineTo(x+w-rad,y+h);path.quadraticCurveTo(x+w,y+h,x+w,y+h-rad);path.lineTo(x+w,y+rad);path.quadraticCurveTo(x+w,y,x+w-rad,y);path.closePath();
      }else{
        path.moveTo(x+rad,y);path.lineTo(x+w-rad,y);path.quadraticCurveTo(x+w,y,x+w,y+rad);path.lineTo(x+w,y+h-rad);path.quadraticCurveTo(x+w,y+h,x+w-rad,y+h);
        path.lineTo(x+rad,y+h);path.quadraticCurveTo(x,y+h,x,y+h-rad);path.lineTo(x,y+rad);path.quadraticCurveTo(x,y,x+rad,y);path.closePath();
      }
      return path;
    }
    const solid=(shape,depth,b=0)=>own(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!b,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:3,steps:1}));
    // Merge immutable hardware and each individual cap separately: just five
    // extra opaque draw calls per station, with correctly lit local surfaces.
    function joined(parts){
      const pos=[],norm=[],color=[],index=[],p=v(),n=v(),c=new T.Color();
      for(const [g,rgb,tr=I] of parts){
        const at=g.attributes.position,no=g.attributes.normal,off=pos.length/3,m=new T.Matrix3().getNormalMatrix(tr);c.setHex(rgb);
        for(let j=0;j<at.count;j++){p.fromBufferAttribute(at,j).applyMatrix4(tr);n.fromBufferAttribute(no,j).applyMatrix3(m).normalize();pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);color.push(c.r,c.g,c.b);}
        if(g.index){for(const ix of g.index.array)index.push(ix+off);}else for(let ix=0;ix<at.count;ix++)index.push(off+ix);
      }
      const g=new T.BufferGeometry(),attr=a=>new T.Float32BufferAttribute(a,3);
      g.setAttribute('position',attr(pos));g.setAttribute('normal',attr(norm));g.setAttribute('color',attr(color));g.setIndex(index);
      g.computeBoundingBox();g.computeBoundingSphere();liveBits.add(g);return g;
    }
    function ink(lines,stroke){
      const coords=[],nn=[];for(const [x1,y1,x2,y2] of lines){const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),ex=dy*stroke/len,ey=-dx*stroke/len;
        for(const p of [[x1+ex,y1+ey],[x2+ex,y2+ey],[x2-ex,y2-ey],[x1+ex,y1+ey],[x2-ex,y2-ey],[x1-ex,y1-ey]]){coords.push(p[0],p[1],0);nn.push(0,0,1);}}
      const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));return g;
    }
    const xy=[[-.466,.115],[.466,.115],[-.466,-.374],[.466,-.374]];
    const outer=rect(0,0,2.00,1.32,.13),ring=rect(0,0,2.00,1.32,.13),plate=rect(0,0,1.99,1.31,.13);
    ring.holes.push(rect(0,0,1.86,1.18,.09,true));
    for(const [x,y] of xy)plate.holes.push(rect(x,y,.704,.309,.046,true));
    const back=solid(outer,.054),walls=solid(ring,.170),face=solid(plate,.055);
    const guide=solid(rect(0,0,.65,.263,.032),.225),cap=solid(rect(0,0,.768,.368,.055),.044,.012);
    const segments=[[-.058,.119,.06,.119],[.074,.105,.074,.012],[.074,-.012,.074,-.105],[-.058,-.119,.06,-.119],[-.074,-.105,-.074,-.012],[-.074,.012,-.074,.105],[-.060,0,.060,0]];
    const digitSets=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,6,2,3]];
    const keyGeo=digitSets.map((ds,k)=>joined([[guide,0x424c48,xyz(0,0,-.217)],[cap,k===0?0xd2d8cb:0xe0e8d9],[ink(ds.map(j=>segments[j]),.0145),0x233e39,xyz(k===1?-.074:0,0,.0575)]]));
    const marks={a:[[-.08,-.075,0,.075],[0,.075,.08,-.075],[-.045,-.014,.045,-.014]],
      b:[[-.065,-.075,-.065,.075],[-.065,.075,.033,.075],[.033,.075,.07,.050],[.07,.050,.07,.018],[.07,.018,.033,0],[.033,0,-.05,0],[.033,0,.077,-.023],[.077,-.023,.077,-.055],[.077,-.055,.033,-.075],[.033,-.075,-.065,-.075]]};
    const foot=own(new T.BoxGeometry(.34,.072,.172)),post=own(new T.CylinderGeometry(.092,.108,.405,16));
    for(const [id,sign,tint] of [['a',1,0x658976],['b',-1,0x6b8792]]){
      const host=scene.getObjectByName(K+'station-'+id),group=new T.Group();
      group.name=K+'gear-board-'+id;group.position.set(sign*2.49,.69,3.39);group.rotation.x=-.63;group.updateMatrix();host.add(group);
      const inv=group.matrix.clone().invert(),parts=[[back,0x536259,xyz(0,0,-.158)],[walls,0x738778,xyz(0,0,-.105)],[face,tint,xyz(0,0,.061)]],
        gs=marks[id].slice();for(let j=0;j<3;j++)gs.push([.16+j*.056,-.070,.16+j*.056,-.020+j*.046]);
      parts.push([ink(gs,.010),0xfff4da,xyz(-.072,.445,.118)]);
      for(const s of [-1,1]){
        const x=sign*2.49+s*.59;
        parts.push([foot,0x60776b,inv.clone().multiply(xyz(x,.208,3.36))],[post,0x9aa89b,inv.clone().multiply(xyz(x,.4025,3.36))]);}
      const chassis=new T.Mesh(joined(parts),material);chassis.name=K+'gear-chassis-'+id;chassis.userData.gearControl=Object.freeze({side:id,gear:null});group.add(chassis);caps.push(chassis);
      const keys=xy.map(([x,y],k)=>{
        const o=new T.Mesh(keyGeo[k],material);o.name=K+'gear-key-'+id+'-'+k;o.position.set(x,y,.215);
        o.userData.gearControl=Object.freeze({side:id,gear:k});group.add(o);caps.push(o);return o;
      });layouts.push({id,group,keys,value:-1});
    }
    bits.forEach(g=>g.dispose());bits.clear();
    const solids=[];scene.traverse(o=>{if(o.isMesh)solids.push(o);});
    let seen=null;const drawn=[0,0,0,0];
    const nearCam=new T.OrthographicCamera(-1,1,1,-1,.1,160),centre=v(),direction=v();
    function inspectCamera(c){
      if(!focusedDesk||!measuredSurface)return c;
      const station=layouts.find(s=>s.id===focusedDesk),q=measuredSurface,a=q.width/q.height;
      // Exactly the same live scene, renderer, simulation and full-orbit
      // orientation. Only centre and orthographic span change for a closer
      // look at the four real keys. No second canvas or screen-space buttons.
      station.group.getWorldPosition(centre);
      const half=Math.max(1.47,2.04/a)/camera.zoom;
      nearCam.left=-a*half;nearCam.right=a*half;nearCam.top=half;nearCam.bottom=-half;
      nearCam.position.copy(centre).addScaledVector(direction.set(0,0,1).applyQuaternion(c.quaternion),48);
      nearCam.quaternion.copy(c.quaternion);nearCam.up.copy(c.up);nearCam.updateMatrixWorld(true);nearCam.updateProjectionMatrix();
      return nearCam;
    }
    function touchRoom(which){
      if(!seen||which.gear===null)return false;
      const o=layouts.find(s=>s.id===which.side).keys[which.gear];
      const project=(x,y)=>{const p=o.localToWorld(v(x,y,.057)).project(seen);return new T.Vector2(p.x*drawn[2]/2,p.y*drawn[3]/2);};
      const x=project(.39,0).sub(project(-.39,0)),y=project(0,.19).sub(project(0,-.19));
      // Perpendicular width/height, not the bounding box of a slanted key.
      const area=Math.abs(x.x*y.y-x.y*y.x);
      return area/Math.max(1e-8,x.length(),y.length())>=24;
    }
    function set(a,b){for(const s of layouts){const g=s.id==='a'?a:b;if(s.value===g)continue;
      s.keys.forEach((o,k)=>{const down=k===g;o.position.z=down ? .130 : .215;o.material=down?engaged:material;});s.value=g;}}
    const box=()=>{const q=canvas.getBoundingClientRect();return [q.left,q.top,q.width,q.height];};
    function present(ok){
      seen=ok&&measuredSurface?getCamera():null;
      if(seen){const q=measuredSurface;drawn[0]=q.left;drawn[1]=q.top;drawn[2]=q.width;drawn[3]=q.height;}
    }
    function pick(p){
      if(!seen||!stage||!presented||pending||!observable())return null;
      const b=box(),cam=seen;if(!cam||b.some((n,i)=>n!==drawn[i])||!Number.isFinite(p.clientX+p.clientY)||
        p.clientX<b[0]||p.clientY<b[1]||p.clientX>b[0]+b[2]||p.clientY>b[1]+b[3])return null;
      const screen=new T.Vector2((p.clientX-b[0])*2/b[2]-1,1-(p.clientY-b[1])*2/b[3]);r.setFromCamera(screen,cam);
      // A real top surface, not an invisible screen hotspot. If the front
      // rail, display, or another part of either model is in front, abandon.
      const near=r.intersectObjects(caps,false)[0];if(!near)return null;
      const key=near.object,normal=v(0,0,1).transformDirection(key.matrixWorld);
      if(normal.dot(r.ray.direction)>-.12||near.face.normal.z<.80)return null;
      for(const h of r.intersectObjects(solids,false)){if(h.distance>=near.distance-1e-6)break;
        const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
        if(m?.visible!==false&&(!m?.transparent||m.opacity>.10)&&h.object.visible)return null;}
      return key.userData.gearControl;
    }
    return {set,present,pick,inspectCamera,touchRoom,dispose(){seen=null;layouts.forEach(k=>k.group.removeFromParent());liveBits.forEach(g=>g.dispose());material.dispose();engaged.dispose();}};
  }

  function coarseSaltStage(){
    const T=globalThis.THREE;if(!T?.Scene)return null;
    let scene,presentCamera,desk;
    const engine=Object.create(T,{Scene:{value:class extends T.Scene{constructor(){super();scene=this;}}},
      WebGLRenderer:{value:class extends T.WebGLRenderer{constructor(...args){super(...args);const draw=this.render.bind(this);
        this.render=(s,c,...rest)=>{presentCamera=desk?.inspectCamera(c)||c;return draw(s,presentCamera,...rest);};}}}});
    const view=G.createStage(canvas,{THREE:engine,onError:()=>fallback()});if(!view)return null;
    let geometry,material,indexGeometry,indexMaterial,disposed=false;const release=()=>{desk?.dispose();geometry?.dispose();material?.dispose();indexGeometry?.dispose();indexMaterial?.dispose();};
    try{
      const beds=['a','b'].map(id=>scene.getObjectByName('stir-dissolve-solid-'+id));
      if(beds.some(s=>!s?.isMesh))throw Error('Missing original salt bed');
      // A small clipped cube models visible coarse salt, not ions. One indexed
      // mesh per original cup; grain count and positions are schematic, never mass inputs.
      const rim=.435,c=.08,outline=new T.Shape(),points=[[-rim+c,-rim],[rim-c,-rim],[rim,-rim+c],
        [rim,rim-c],[rim-c,rim],[-rim+c,rim],[-rim,rim-c],[-rim,-rim+c]];
      points.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));outline.closePath();
      const crystal=new T.ExtrudeGeometry(outline,{depth:.86,bevelEnabled:true,bevelThickness:.07,
        bevelSize:.065,bevelSegments:1,steps:1,curveSegments:1});
      const points3=[],tri=[],dedupe=new Map();
      try{
        crystal.translate(0,0,-.43);crystal.rotateX(-Math.PI/2);crystal.computeBoundingBox();
        const v=crystal.attributes.position,n=crystal.attributes.normal,y0=crystal.boundingBox.min.y;
        for(let j=0;j<v.count;j++){
          const p=[v.getX(j),v.getY(j)-y0,v.getZ(j),n.getX(j),n.getY(j),n.getZ(j)],key=p.join('/');
          if(!dedupe.has(key)){dedupe.set(key,points3.length);points3.push(p);}
          tri.push(dedupe.get(key));
        }
      }finally{crystal.dispose();}
      const grains=[[.018,-.048,.59,.56,.54,-.22]],shades=[0xffffff,0xf1f2ec,0xe9efef,0xf7f8ef];
      for(const [count,r,start] of [[6,.84,.24],[11,1.64,.037]])for(let i=0;i<count;i++){
        const a=start+2*Math.PI*i/count+.032*Math.sin(2.2*i),d=r+.038*Math.cos(3.1*i);
        grains.push([d*Math.cos(a),d*Math.sin(a),.46+.09*Math.cos(i*2.1+r),
          .44+.095*Math.sin(i*1.9+r),.46+.07*Math.sin(i*2.7+r),a+.34*Math.sin(1.9*i)]);
      }
      const position=[],normal=[],anchor=[],colour=[],indices=[],n=new T.Vector3(),tint=new T.Color();
      for(let i=0;i<grains.length;i++){
        const [x,z,w,h,d,a]=grains[i],cs=Math.cos(a),sn=Math.sin(a),start=position.length/3;
        tint.setHex(shades[i%shades.length]);
        for(const [u,v,k,nx,ny,nz] of points3){
          position.push(x+cs*w*u+sn*d*k,h*v,z-sn*w*u+cs*d*k);
          n.set(cs*nx/w+sn*nz/d,ny/h,-sn*nx/w+cs*nz/d).normalize();normal.push(n.x,n.y,n.z);
          anchor.push(x,0,z);colour.push(tint.r,tint.g,tint.b);
        }
        for(const j of tri)indices.push(start+j);
      }
      geometry=new T.BufferGeometry();const attr=a=>new T.Float32BufferAttribute(a,3);
      geometry.setAttribute('position',attr(position));geometry.setAttribute('normal',attr(normal));
      geometry.setAttribute('color',attr(colour));geometry.setIndex(indices);
      geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[attr(anchor)];
      geometry.boundingBox=new T.Box3();geometry.boundingSphere=new T.Sphere();
      material=new T.MeshStandardMaterial({color:0xf5f6ef,vertexColors:true,roughness:.42,metalness:0,flatShading:true});
      for(const bed of beds){
        const glass=bed.parent.getObjectByName('stir-dissolve-beaker-'+bed.name.slice(-1));
        bed.position.y=glass.geometry.parameters.points.at(-1).y; // glass's real inside floor
        bed.geometry=geometry;bed.material=material;bed.updateMorphTargets();
        bed.userData.geometryPurpose='enlarged visible coarse solid; positions and count are schematic';
      }
      // A one-headed collar on the actual rotating spindle, not a pair of
      // identical ends that look unchanged after half a turn. Seat the bore
      // on the existing 28-sided spindle; retain the original marker's mesh,
      // y position, rotation, thickness, and one draw call.
      const indexShape=new T.Shape(),indexHole=new T.Path(),N=28,collar=.178,bore=.143;
      const outer=[];
      for(let i=0;i<N;i++){
        const a=i*2*Math.PI/N;
        // Replace the +X arc with one tapered, unmistakable brass pointer.
        if(i===0)outer.push([.357,0]);
        else if(i===1)outer.push([.316,.075]);
        else if(i===N-1)outer.push([.316,-.075]);
        else outer.push([.012+collar*Math.cos(a),.014+collar*Math.sin(a)]);
      }
      outer.forEach(([x,z],i)=>i?indexShape.lineTo(x,z):indexShape.moveTo(x,z));indexShape.closePath();
      for(let i=0;i<N;i++){
        const a=-i*2*Math.PI/N,x=bore*Math.cos(a),z=bore*Math.sin(a);
        i?indexHole.lineTo(x,z):indexHole.moveTo(x,z);
      }
      indexHole.closePath();indexShape.holes.push(indexHole);
      indexGeometry=new T.ExtrudeGeometry(indexShape,{depth:.097,bevelEnabled:false,steps:1,curveSegments:1});
      indexGeometry.translate(0,0,-.097/2);indexGeometry.rotateX(Math.PI/2);
      const ip=indexGeometry.attributes.position,ic=[],inkColor=new T.Color();
      for(let i=0;i<ip.count;i++){
        inkColor.setHex(ip.getX(i)>.20?0xf4ae44:0x927443);
        ic.push(inkColor.r,inkColor.g,inkColor.b);
      }
      indexGeometry.setAttribute('color',attr(ic));indexGeometry.computeBoundingBox();indexGeometry.computeBoundingSphere();
      const markers=['a','b'].map(id=>scene.getObjectByName('stir-dissolve-tool-'+id)?.getObjectByName('stir-dissolve-stir-rotation-index'));
      if(markers.some(m=>!m?.isMesh))throw Error('Missing original rotating index');
      indexMaterial=markers[0].material.clone();indexMaterial.color.setHex(0xffffff);indexMaterial.vertexColors=true;
      for(const marker of markers){marker.geometry=indexGeometry;marker.material=indexMaterial;}
      desk=speedConsoles(T,scene,()=>presentCamera);
      function render(solution,frame,pose){
        if(disposed)return false;
        if(solution?.ok&&frame?.ok&&solution.totalG>0){
          // Parent scale s is the original cube-root mass fraction. Offset only
          // each grain's floor anchor by (1/s - 1)*anchor so it shrinks in place.
          // Geometry, normal, color and target buffers stay immutable at every tick.
          let min=1;for(let i=0;i<2;i++){
            const s=Math.cbrt(frame[i?'b':'a'].solidG/solution.totalG);
            if(s>0){beds[i].morphTargetInfluences[0]=1/s-1;min=Math.min(min,s);}
          }
          // Three's default morph bounds assume weights near 0..1; supply the
          // correct current envelope so off-centre late grains still draw and raycast.
          const b=1.69/min+.50;geometry.boundingBox.min.set(-b,0,-b);geometry.boundingBox.max.set(b,.62,b);
          geometry.boundingSphere.center.set(0,.29,0);geometry.boundingSphere.radius=b+.04;
        }
        if(frame?.ok)desk.set(frame.a.stir,frame.b.stir);
        const ok=view.render(solution,frame,pose);desk.present(ok&&view.presentedFrame===frame);return ok;
      }
      function project(id){
        if(!focusedDesk)return view.project(id);
        const names={a:'solid-a',b:'solid-b','readout-a':'readout-a','readout-b':'readout-b'},obj=Object.hasOwn(names,id)&&scene.getObjectByName('stir-dissolve-'+names[id]);
        if(!obj||!view.presentedFrame||!presentCamera)return null;
        const q=canvas.getBoundingClientRect(),p=obj.getWorldPosition(new T.Vector3()).project(presentCamera);
        return {x:q.left+(p.x+1)*q.width/2,y:q.top+(1-p.y)*q.height/2,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
      }
      return Object.freeze({render,project,keyAt:desk.pick,touchRoom:desk.touchRoom,get presentedFrame(){return view.presentedFrame;},
        get stageState(){return view.stageState;},dispose(){if(!disposed){disposed=true;release();view.dispose();}}});
    }catch(err){release();view.dispose();throw err;}
  }
  function install(){
    if(!G?.createStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||coarseSaltStage();}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diag.hidden=true;attr(viewport,'renderMode','3d');repaint();
  }
  function stop(){running=false;last=null;if(next!==null){cancelAnimationFrame(next);next=null;}}
  const pendingNotice='画面恢复后显示新设置；当前保留上一次观察。';
  function requestObservation(solution,time,notice=''){
    if(drag?.key)releaseDrag(drag.id);
    const sample=C.sample(solution,time);if(!sample?.ok){ui(true);return;}
    stop();pending={solution,sample,notice};
    if(!applyPending())ui(true,pendingNotice);
  }
  function tick(stamp){
    next=null;if(!running)return;
    const time=last!==null&&stamp>=last?Math.min(q.limitSec,t+(stamp-last)*.006):t;
    const sample=time===t?frame:C.sample(q,time);
    if(sample?.ok&&draw(sample)){
      frame=sample;t=sample.t;
      if(last===null||stamp>=last)last=stamp;
      if(t>=q.limitSec)stop();
      ui(!running);
    }else last=null; // Restore the observed pair first; never count hidden wall time.
    queue();
  }
  function queue(){if(running&&next===null)next=requestAnimationFrame(tick);}
  e.run.addEventListener('click',()=>{
    // Pause the last delivered sample rather than turning undelivered wall
    // time into a new observation, threshold crossing, or completed run.
    if(drag?.key)releaseDrag(drag.id);
    if(running)stop();
    else{
      if(pageAway||document.hidden)return;
      if(pending&&!applyPending())return;
      if(t<q.limitSec){last=observable()?performance.now():null;running=true;queue();}
    }
    ui(!running);if(!repaint())last=null;
  });
  e.reset.addEventListener('click',()=>requestObservation(pending?.solution||q,0));
  e['stir-time'].addEventListener('input',()=>requestObservation(pending?.solution||q,e['stir-time'].value));
  function setSpeed(key,value){
    const source=pending?.solution||q;
    const candidate=C.solve({...source.params,[key==='a'?'stirA':'stirB']:value});
    if(!candidate?.ok){ui(true);return;}
    if(candidate.params.stirA===source.params.stirA&&candidate.params.stirB===source.params.stirB){
      // A repeated native selection may differ from the last actually drawn
      // values even when it matches the queued request. Keep both aligned.
      if(pending&&!applyPending())ui(true,pendingNotice);
      return;
    }
    const restarted=running||t>0;
    requestObservation(candidate,0,restarted?'已换档，两杯从 0 秒重做。':'');
  }
  for(const key of ['a','b'])e['setting-'+key].addEventListener('change',()=>{
    if(drag?.key)releaseDrag(drag.id);
    setSpeed(key,e['setting-'+key].value);
  });
  function pressed(v){viewName=v;e['view-front'].setAttribute('aria-pressed',String(v==='front'));e['view-top'].setAttribute('aria-pressed',String(v==='top'));}
  function releaseDrag(id){
    if(!drag||drag.id!==id)return;
    drag=null;
    try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function lookAtKeys(id){
    if(!stage||!['a','b'].includes(id))return;
    releaseDrag(drag?.id);
    if(!focusedDesk)returnPose={pose:{...camera},name:viewName};
    focusedDesk=id;attr(viewport,'gearFocus',id);set(e['view-front'],'看双杯');camera={yaw:0,pitch:.63,zoom:1};pressed('keys');paintView();
  }
  function backFromKeys(){
    if(!focusedDesk)return;
    releaseDrag(drag?.id);const prev=returnPose;focusedDesk=returnPose=null;attr(viewport,'gearFocus','');
    set(e['view-front'],'回正');camera=prev.pose;pressed(prev.name);paintView();
  }
  function fixed(which,keep=true){
    // An explicit camera command owns the new pose, not the old held drag.
    releaseDrag(drag?.id);
    if(focusedDesk){focusedDesk=returnPose=null;attr(viewport,'gearFocus','');set(e['view-front'],'回正');}
    camera={...front,zoom:keep?camera.zoom:front.zoom};if(which==='top')camera.pitch=Math.PI/2;
    pressed(which);paintView();
  }
  function turn(dx,dy){if(!stage)return;camera={...camera,yaw:wrap(camera.yaw+dx),pitch:wrap(camera.pitch+dy)};pressed('orbit');paintView();}
  function zoom(n){if(!stage)return;if(drag?.key)releaseDrag(drag.id);camera={...camera,zoom:Math.max(.73,Math.min(1.55,Math.round((camera.zoom+n)*100)/100))};paintView();}
  e['view-front'].addEventListener('click',()=>focusedDesk?backFromKeys():fixed('front'));e['view-top'].addEventListener('click',()=>fixed('top'));
  e['zoom-out'].addEventListener('click',()=>zoom(-.15));e['zoom-in'].addEventListener('click',()=>zoom(.15));
  const holdsKey=id=>{try{return canvas.hasPointerCapture(id);}catch(_){return false;}};
  function keyStayed(p,d){
    const near=s=>Number.isFinite(s.clientX+s.clientY)&&Math.hypot(s.clientX-d.x,s.clientY-d.y)<4;
    // A returned finger position is not a tap if the device reports that
    // it first moved far away between frame events. Never restart either
    // cup on a chord, a revoked capture, or an uncertain contact.
    try{return near(p)&&(p.getCoalescedEvents?.()||[]).every(near);}catch(_){return false;}
  }
  canvas.addEventListener('pointerdown',p=>{
    if(drag&&p.pointerId!==drag.id){drag.key=null;return;}
    if(!stage||!presented||pageAway||document.hidden||drag||!p.isPrimary||p.button!==0)return;
    const key=stage.keyAt?.(p)||null;
    if(key&&p.buttons!==1)return;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:false,key,base:key?q:null,bounds:key?canvas.getBoundingClientRect():null};
    try{canvas.setPointerCapture(p.pointerId);}catch(_){if(key){drag=null;return;}}
    if(key&&!holdsKey(p.pointerId))releaseDrag(p.pointerId);
  });
  canvas.addEventListener('pointermove',p=>{
    if(drag?.id!==p.pointerId)return;
    if(drag.key){
      if(p.isPrimary===false||p.buttons!==1||!holdsKey(p.pointerId)){releaseDrag(p.pointerId);return;}
      if(!keyStayed(p,drag))drag.key=null;
    }
    const x=p.clientX-drag.x,y=p.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:true,key:null};turn(-x*Math.PI/300,y*Math.PI/300);
  });
  canvas.addEventListener('pointerup',p=>{
    if(!drag||drag.id!==p.pointerId)return;
    const old=drag,b=old.bounds,u=b&&canvas.getBoundingClientRect(),samePlace=b&&u&&['left','top','width','height'].every(k=>b[k]===u[k]),
      hit=old.key&&p.isPrimary!==false&&holdsKey(p.pointerId)&&p.button===0&&!p.buttons&&samePlace&&!old.moved&&old.base===q&&keyStayed(p,old)?stage?.keyAt?.(p):null;
    releaseDrag(p.pointerId);
    if(hit!==old.key||!hit)return;
    if(hit.gear===null||(p.pointerType==='touch'&&!stage.touchRoom(hit))){lookAtKeys(hit.side);return;}
    setSpeed(hit.side,hit.gear);
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,p=>releaseDrag(p.pointerId));
  canvas.addEventListener('blur',()=>{if(drag?.key)releaseDrag(drag.id);});
  globalThis.addEventListener?.('blur',()=>{if(drag?.key)releaseDrag(drag.id);});
  canvas.addEventListener('keydown',p=>{
    // Browser/OS shortcuts never own the classroom camera or gear keys.
    if(!stage||pageAway||document.hidden||p.ctrlKey||p.metaKey||p.altKey)return;
    if(drag?.key&&['Escape','Home','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','=','-'].includes(p.key)){
      releaseDrag(drag.id);if(p.key==='Escape'){p.preventDefault();return;}
    }
    if((p.key==='Escape'&&focusedDesk)||['a','A','b','B'].includes(p.key)){
      p.preventDefault();if(p.key==='Escape')backFromKeys();else lookAtKeys(p.key.toLowerCase());return;
    }
    if(focusedDesk&&/^[0-3]$/.test(p.key)){
      p.preventDefault();releaseDrag(drag?.id);setSpeed(focusedDesk,Number(p.key));return;
    }
    const m={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(p.key==='Home'){p.preventDefault();fixed('front',false);}
    else if(m[p.key]){p.preventDefault();turn(...m[p.key]);}
    else if(['+','=','-'].includes(p.key)){p.preventDefault();zoom(p.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',p=>{p.preventDefault();fallback(true);if(pending)applyPending();});
  canvas.addEventListener('webglcontextrestored',()=>{
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);else setTimeout(install,0);
  });
  // A retained history entry can leave before (or without) a visibility
  // notification. Freeze both cups at their last actually delivered sample,
  // and retire the old gesture before a late release can restart the trial.
  globalThis.addEventListener?.('pagehide',()=>{
    pageAway=true;presented=false;releaseDrag(drag?.id);
    if(running){stop();ui(true);}
  });
  globalThis.addEventListener?.('pageshow',()=>{
    if(!pageAway)return;
    pageAway=false;if(!document.hidden)repaint();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){releaseDrag(drag?.id);if(running){stop();ui(true);}}
    else if(!pageAway)repaint();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
    if(drag?.key)releaseDrag(drag.id);
    if(!repaint())last=null;
  }).observe(viewport);
  ui(true);install();
})();
