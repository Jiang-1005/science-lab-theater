(() => {
  'use strict';
  const {StirDissolveCore:C,StirDissolveStage:G,StirDissolveEvidence:E}=globalThis;
  const ids='stir-viewport stir-canvas stir-diagram stir-time stir-note time-value material-a material-b swap-tools view-tools view-prefix fullscreen setting-a setting-b vessel-a vessel-b dissolved-a dissolved-b solid-a solid-b crossing-a crossing-b recent-a recent-b run reset view-front view-top zoom-out zoom-in'.split(' ');
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const canvas=e['stir-canvas'],viewport=e['stir-viewport'],diag=e['stir-diagram'],note=e['stir-note'],tools=e['view-tools'];
  if(!C||!E||!canvas||!viewport||!e.run){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const question=note.textContent;
  const tau=2*Math.PI,wrap=x=>((x%tau)+tau)%tau,inc=Math.PI/12;
  const front={yaw:-.15,pitch:.36,zoom:1,...G?.FRONT_VIEW};
  // A fresh pair of equal 10 g portions for every configuration. Keep the shared
  // salt solver and thresholds intact. A removed drive is distinct from gear 0.
  const materialLabel={salt:'食盐',sand:'细沙'};
  function configure(a,b){
    if(![a,b].every(x=>x&&(x.material==='salt'||x.material==='sand')&&typeof x.installed==='boolean'))return null;
    const salt=C.solve({stirA:a.installed?a.stir:0,stirB:b.installed?b.stir:0});
    if(!salt.ok)return null;
    const side=(k,x)=>Object.freeze({...salt[k],material:x.material,installed:x.installed,
      hitSec:x.material==='salt'?salt[k].hitSec:null});
    return Object.freeze({...salt,salt,a:side('a',a),b:side('b',b)});
  }
  function sample(solution,time){
    const f=C.sample(solution.salt,time);
    if(!f.ok||(solution.a.material==='salt'&&solution.b.material==='salt'))return f;
    const side=k=>solution[k].material==='salt'?f[k]:Object.freeze({...f[k],solidG:solution.totalG,
      dissolvedG:0,progress:0,reached:false,complete:false});
    return Object.freeze({...f,a:side('a'),b:side('b')});
  }
  const initial=stir=>({material:'salt',installed:true,stir});
  // Reuse the existing swap control only for an isolated material comparison.
  const swapMode=s=>s.a.stir!==s.b.stir||s.a.installed!==s.b.installed?'tool':s.a.material!==s.b.material?'material':null;
  let swapPress=null;
  let q=configure(initial(C.DEFAULTS.stirA),initial(C.DEFAULTS.stirB)),frame=sample(q,0),t=0,last=null,next=null,running=false,pageAway=false;
  let camera={...front},focusedDesk=null,returnPose=null,viewName='front',stage=null,retained=null,presented=false,drag=null,pending=null;
  // A meter close-up is a camera bookmark, never a second clock, meter, or mass display.
  let focusedMeter=null,meterReturn=null,firstTap=null;
  const set=(el,x)=>{const s=String(x??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,x)=>{const s=String(x??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  function feedback(){
    if(q.a.material!==q.b.material){
      const different=q.a.stir!==q.b.stir||q.a.installed!==q.b.installed;
      if(different)return '材料和搅拌条件都不同，不能只比较搅拌效果。';
      if(!t)return '各放 10 g。搅拌条件相同，哪种材料会溶解？';
      const salt=q.a.material==='salt'?'A':'B';
      return salt+' 杯食盐已溶解一部分，另一杯细沙仍是固体。';
    }
    if(q.a.material==='sand')return '两杯各有 10 g 细沙。搅动不等于溶解。';
    if(frame.a.reached&&frame.b.reached&&q.a.hitSec===q.b.hitSec)return q.a.stir?'同样搅拌，两杯同时溶到 9 g。':'两杯都没搅，同时溶到 9 g。';
    if(frame.a.reached||frame.b.reached){
      const first=frame.a.reached&&(!frame.b.reached||q.a.hitSec<q.b.hitSec)?'A':'B';
      return first+' 杯先溶到 9 g。更快不等于最终能溶更多。';
    }
    return question;
  }
  const sameCrossingSide=value=>['a','b'].every(k=>q[k].hitSec===null||(value>=q[k].hitSec)===frame[k].reached);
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
    const prior=frame.t>=1?sample(q,frame.t-1):null;
    for(const key of ['a','b']){
      const f=frame[key],d=q[key],panel=e['vessel-'+key];
      if(sync){
        e['setting-'+key].value=d.installed?String(d.stir):'off';
        e['material-'+key].value=d.material;
        attr(panel,'material',d.material);attr(panel,'installed',d.installed);
      }
      set(e['dissolved-'+key],reading[key].dissolved);
      set(e['solid-'+key],reading[key].solid);
      const grams=prior?.ok?prior[key].solidG-f.solidG:null,recent=e['recent-'+key];
      set(recent,grams===null?'—':(grams>0&&grams<.01?'＜0.01':grams.toFixed(2))+' g');
      attr(recent,'value',grams??'');
      // Label the first reachable tenth on the original timeline, not the
      // model crossing rounded to a tenth where the solute may still be <9 g.
      const firstTick=f.reached?(Math.ceil(d.hitSec*10)/10).toFixed(1):'';
      set(e['crossing-'+key],d.material==='sand'?'细沙未溶解':f.reached?'滑条 '+firstTick+' 秒首达 9 g':'未溶到 9 g');
      for(const [k,x] of Object.entries({solid:f.solidG,dissolved:f.dissolvedG,stir:f.stir,reached:f.reached,hit:f.reached?d.hitSec:''}))attr(panel,k,x);
    }
    if(sync){
      const swap=e['swap-tools'],kind=swapMode(q);
      if(swapPress&&pending){swapPress.valid=false;swapPress.ended=false;}
      swap.hidden=!kind;swap.disabled=kind==='material'&&!!pending;
      set(swap,kind==='material'?'互换材料':q.a.installed&&q.b.installed?'互换搅拌器':q.a.installed?'移到 B 杯':'移到 A 杯');
    }
    set(note,notice||feedback());
    const shown=Math.round(t*10)/10;
    if(running||sync)e['stir-time'].value=String(timeThumb(shown));
    const observed=clockText(shown);
    set(e['time-value'],observed);
    e['stir-time'].setAttribute('aria-valuetext','模拟 '+observed);
    const end=t>=q.limitSec,active=document.activeElement;
    e.run.hidden=false;e.run.disabled=end&&!!pending;
    e.reset.hidden=!running&&t===0;
    set(e.run,end?'再看一次':running?'暂停':t>0?'继续':'开始对照');
    set(e.reset,end?'回到 0 秒':'重来');
    if(e.run.disabled&&active===e.run)e.reset.focus({preventScroll:true});
    if(e.reset.hidden&&active===e.reset)e.run.focus({preventScroll:true});
    attr(viewport,'time',t);attr(viewport,'running',running);
  }
  function flatten(candidate=frame,solution=q){
    diag.innerHTML=E.renderDiagram(solution,candidate);
    for(const k of ['a','b']){
      if(!solution[k].installed)diag.querySelector('[data-stir-wand="'+k+'"]')?.remove();
      if(solution[k].material==='sand')diag.querySelector('[data-stir-solid="'+k+'"]')?.setAttribute('fill','#a77641');
    }
  }
  let measuredSurface=null;
  function observable(){
    if(document.hidden||pageAway)return false;
    const surface=stage?canvas:diag,min=stage?30:2,r=surface.getBoundingClientRect?.();
    if(stage&&r)measuredSurface=r;
    return !surface.hidden&&(!r||(Number.isFinite(r.width+r.height)&&r.width>=min&&r.height>=min));
  }
  function fallback(keep=false){
    const old=stage;stage=null;presented=false;firstTap=null;releaseDrag(drag?.id);if(focusedMeter)leaveMeter();
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||document.activeElement===e['view-front']||tools.contains(document.activeElement))e['stir-time'].focus();
    e['view-front'].hidden=e['view-prefix'].hidden=true;
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diag.hidden=false;
    attr(viewport,'renderMode','2d');flatten();
  }
  function draw(candidate=frame,solution=q){
    if(!observable()){firstTap=null;presented=false;return false;}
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
  // Restore the exact previous pose in one tap, even with the camera controls folded.
  function syncView(){
    const back=e['view-front'];
    back.hidden=!stage||(viewName==='front'&&camera.zoom===front.zoom);
  }
  function paintView(){syncView();if(!repaint())last=null;}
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
    // Seat each plunger in a fixed bushing from the back plate to just
    // below the face. Its bore follows the full stroke of the rounded stem.
    const sleeve=rect(0,0,.704,.309,.046);
    sleeve.holes.push(rect(0,0,.65,.263,.032,true));
    const bushing=solid(sleeve,.218);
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
      const firstBushingFace=parts.reduce((n,[g])=>n+(g.index||g.attributes.position).count,0)/3;
      for(const [x,y] of xy)parts.push([bushing,0xb29662,xyz(x,y,-.104)]);
      const chassis=new T.Mesh(joined(parts),material);chassis.name=K+'gear-chassis-'+id;chassis.userData.gearControl=Object.freeze({side:id,gear:null});group.add(chassis);caps.push(chassis);
      chassis.userData.firstBushingFace=firstBushingFace;
      const keys=xy.map(([x,y],k)=>{
        const o=new T.Mesh(keyGeo[k],material);o.name=K+'gear-key-'+id+'-'+k;o.position.set(x,y,.215);
        o.userData.gearControl=Object.freeze({side:id,gear:k});group.add(o);caps.push(o);return o;
      });layouts.push({id,group,keys,value:-1});
    }
    bits.forEach(g=>g.dispose());bits.clear();
    const solids=[];scene.traverse(o=>{if(o.isMesh)solids.push(o);});
    // Only original, visible physical LCD glass and its front bezel are handles.
    const meters=new Map(),meterHandles=new Map(),allHandles=caps.slice();
    for(const side of ['a','b'])for(const rear of [false,true]){
      const face=scene.getObjectByName(K+'readout-'+(rear?'rear-':'')+side);
      if(!face)continue;
      const id=side+(rear?'-rear':'-front'),action=Object.freeze({meter:id,side,rear}),record={action,face};
      const bezel=face.parent.getObjectByName(K+(rear?'rear-gauge-bezel':'meter-metal-inset')),
        rim=face.parent.getObjectByName(K+(rear?'rear-gauge-body':'meter-back'));
      meters.set(id,record);
      for(const part of [face,bezel,rim])if(part){meterHandles.set(part,record);allHandles.push(part);}
    }
    let seen=null;const drawn=[0,0,0,0];
    const nearCam=new T.OrthographicCamera(-1,1,1,-1,.1,160),centre=v(),direction=v(),size=v();
    function meterPose(side,rear){
      const cam=getCamera();if(!cam)return null;
      if(typeof rear!=='boolean'){
        // Keyboard access uses the existing face most nearly facing the viewer.
        const view=cam.getWorldDirection(v()),score=o=>o?-v(0,0,1).transformDirection(o.face.matrixWorld).dot(view):-Infinity;
        rear=score(meters.get(side+'-rear'))>score(meters.get(side+'-front'));
      }
      const record=meters.get(side+(rear?'-rear':'-front'));if(!record)return null;
      const n=v(0,0,1).transformDirection(record.face.matrixWorld);
      return {id:record.action.meter,yaw:Math.atan2(n.x,n.z),pitch:Math.asin(Math.min(1,Math.max(-1,n.y)))};
    }
    function inspectCamera(c){
      if((!focusedDesk&&!focusedMeter)||!measuredSurface)return c;
      const q=measuredSurface,a=q.width/q.height;
      let half;
      if(focusedMeter){
        const face=meters.get(focusedMeter)?.face;if(!face)return c;
        face.getWorldPosition(centre);face.getWorldScale(size);
        const w=face.geometry.parameters.width*size.x,h=face.geometry.parameters.height*size.y;
        half=Math.max(w*.62/a,h*1.18)/camera.zoom;
      }else{
      // Exactly the same live scene, renderer, simulation and full-orbit
      // orientation. Only centre and orthographic span change for a closer
      // look at the four real keys. No second canvas or screen-space buttons.
        layouts.find(s=>s.id===focusedDesk).group.getWorldPosition(centre);
        half=Math.max(1.47,2.04/a)/camera.zoom;
      }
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
      const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
      const opaque=h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
        return m?.visible!==false&&(!m?.transparent||m.opacity>.10)&&visible(h.object);};
      const near=r.intersectObjects(allHandles,false).find(opaque);if(!near)return null;
      const key=near.object,meter=meterHandles.get(key),normal=v(0,0,1).transformDirection((meter?.face||key).matrixWorld);
      // The guide can occlude a stem but is not a request to refocus the panel.
      if(Number.isInteger(key.userData.firstBushingFace)&&near.faceIndex>=key.userData.firstBushingFace)return null;
      if(normal.dot(r.ray.direction)>-.12||near.face.normal.z<.80)return null;
      for(const h of r.intersectObjects(solids,false)){if(h.distance>=near.distance-1e-6)break;
        if(opaque(h))return null;}
      return meter?meter.action:key.userData.gearControl;
    }
    // The drag source must be visible hardware or a visible grain, never a
    // rectangular screen hotspot. Glass and liquid are transparent to picking.
    function partAt(p,drop=false){
      if(!seen||!stage||!presented||pending||focusedMeter||focusedDesk)return null;
      const b=box(),u=(p.clientX-b[0])/b[2],v=(p.clientY-b[1])/b[3];
      if(!(u>=0&&u<=1&&v>=0&&v<=1)||b.some((n,i)=>n!==drawn[i]))return null;
      r.setFromCamera(new T.Vector2(2*u-1,1-2*v),seen);
      for(const hit of r.intersectObjects(solids,false)){
        const o=hit.object;
        let node=o,kind=null,side=null;
        for(;node&&node.visible;node=node.parent){
          if(node.name.startsWith(K+'station-'))side=node.name.slice(-1);
          if(node.name.startsWith(K+'solid-'))kind='material';
          if(node.name.startsWith(K+'tool-')||node.name.startsWith(K+'drive-'))kind='tool';
          if(drop&&/^stir-dissolve-(beaker|liquid|flat-liquid-top)-[ab]$/.test(node.name))kind='cup';
        }
        if(node)continue; // hidden ancestor
        if(side&&kind)return {side,kind};
        if(!o.material?.transparent)return null;
      }
      return null;
    }
    return {set,present,pick,partAt,inspectCamera,touchRoom,meterPose,dispose(){seen=null;layouts.forEach(k=>k.group.removeFromParent());liveBits.forEach(g=>g.dispose());material.dispose();engaged.dispose();}};
  }

  // One connected free surface on the existing water, not particles or another
  // clock. A shallow bowl is a qualitative sign of stirring, not a measured
  // vortex, a concentration map, or an input into the dissolution calculation.
  function cupSurface(T,scene){
    const prefix='stir-dissolve-',slots=['a','b'].map(id=>({
      top:scene.getObjectByName(prefix+'flat-liquid-top-'+id),
      edge:scene.getObjectByName(prefix+'liquid-perimeter-'+id),tool:scene.getObjectByName(prefix+'tool-'+id),previous:[NaN,NaN,NaN]
    }));
    if(slots.some(({top,edge,tool})=>!top?.geometry||!edge||!tool))throw Error('Missing real cup surface.');
    const original=slots[0].top.geometry.parameters,R=original.radius,N=original.segments;
    // All angles are points of the *original* 112-sided water boundary.
    // Use fewer sectors near the shaft. Boundary/side share positions; side
    // normals are deliberately separate from the free-surface normals.
    const pos=[],norm=[],uv=[],idx=[],U=[],K=[],wave=[],baseZ=slots.map(s=>s.edge.position.y);
    function point(u,a,kind){
      const ca=Math.cos(a),sa=Math.sin(a),i=U.length;U.push(u*u);K.push(kind);
      wave.push(Math.cos(2*a),Math.sin(2*a));
      pos.push(R*u*ca,R*u*sa,0);norm.push(kind?ca:0,kind?sa:0,kind?0:1);uv.push((1+u*ca)/2,(1+u*sa)/2);return i;
    }
    function ring(u,n,kind=0){const out=[];for(let i=0;i<n;i++)out.push(point(u,i*2*Math.PI/n,kind));return out;}
    const origin=point(0,0,0);let pr=null;
    for(const [u,n] of [[.2,N/8],[.4,N/4],[.61,N/2],[.82,N/2],[1,N]]){
      const out=ring(u,n);
      if(!pr){for(let i=0;i<n;i++)idx.push(origin,out[i],out[(i+1)%n]);}
      else for(let j=0;j<pr.length;j++){
        const a=pr[j],b=pr[(j+1)%pr.length],k=j*n/pr.length,x=out[k],y=out[(k+1)%n];
        if(n===pr.length)idx.push(a,x,y,a,y,b);
        else{const z=out[(k+2)%n];idx.push(a,x,y,a,y,b,b,y,z);}
      }
      pr=out;
    }
    // The true rendered triangulation, not the continuous disk approximation:
    // subtract its area-weighted mean. Integrating any of the three displacement
    // fields across the polygon then adds zero volume, at every frame/phase.
    let area=0,mean=0,cmean=0,smean=0;
    const waveAt=i=>4*U[i]*(1-U[i]);
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2],X=i=>pos[3*i],Y=i=>pos[3*i+1],
        A=(X(b)-X(a))*(Y(c)-Y(a))-(Y(b)-Y(a))*(X(c)-X(a));
      area+=A;for(const i of [a,b,c]){mean+=A*U[i]/3;cmean+=A*waveAt(i)*wave[2*i]/3;smean+=A*waveAt(i)*wave[2*i+1]/3;}
    }
    mean/=area;cmean/=area;smean/=area;
    // The fourfold-symmetric rings have exactly zero angular mean. Remove
    // only round-off, so a steady perimeter does not update on ripple frames.
    if(Math.abs(cmean)<1e-12)cmean=0;if(Math.abs(smean)<1e-12)smean=0;
    const side=ring(1,N,1),bottom=ring(1,N,2);
    for(let i=0;i<N;i++){const j=(i+1)%N;idx.push(side[i],bottom[i],bottom[j],side[i],bottom[j],side[j]);}
    const g=new T.BufferGeometry(),f=a=>new T.Float32BufferAttribute(a,3),
      dz=[[],[],[]],dn=[[],[],[]];
    for(let i=0;i<U.length;i++){
      const level=U[i],bottom=K[i]===2,wall=K[i]!==0,cc=wave[2*i],ss=wave[2*i+1],b=waveAt(i),
        x=pos[3*i]/R,y=pos[3*i+1]/R,xx=x*x-y*y,xy=2*x*y,k=4/R;
      const height=[level-mean,b*cc-cmean,b*ss-smean],
        // Derivatives of 4(1-u^2)(x^2-y^2) and 4(1-u^2)2xy, in scene units.
        dx=[2*x/R,k*(-2*x*xx+2*x*(1-level)),k*(-2*x*xy+2*y*(1-level))],
        dy=[2*y/R,k*(-2*y*xx-2*y*(1-level)),k*(-2*y*xy+2*x*(1-level))];
      for(let j=0;j<3;j++){dz[j].push(0,0,bottom?0:height[j]);dn[j].push(wall?0:-dx[j],wall?0:-dy[j],0);}
    }
    g.setIndex(idx);g.setAttribute('position',f(pos));g.setAttribute('normal',f(norm));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.morphTargetsRelative=true;
    g.morphAttributes.position=dz.map(f);g.morphAttributes.normal=dn.map(f);g.computeBoundingSphere();
    // A small immutable view-normal LUT for the tank's soft studio reflections.
    // Both cups share this *same* optical material. No dye, opacity increase by
    // gear, particles, second water sheet, external texture or lighting pass.
    const sz=128,pixels=new Uint8Array(sz*sz*4),sat=x=>Math.max(0,Math.min(1,x)),
      soften=x=>{const u=sat(x);return u*u*(3-2*u);},
      beam=(x,margin,fall)=>soften((margin+fall-Math.abs(x))/fall);
    for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){
      let nx=((i+.5)/sz-.5)/.495,ny=((j+.5)/sz-.5)/.495;
      const d=Math.hypot(nx,ny);if(d>.999){nx*=.999/d;ny*=.999/d;}
      const nz=Math.sqrt(1-nx*nx-ny*ny),x=2*nx*nz,y=2*ny*nz,z=2*nz*nz-1,
        far=soften(-z/.49),upper=soften(z/.45),
        l1=beam(x+.34-.12*(y-.52),.105,.12)*beam(y-.53,.30,.14),
        l2=beam(x-.38-.16*(y-.52),.07,.105)*beam(y-.53,.22,.16),
        ceiling=beam(y-.17+.22*x,.09,.13)*beam(x+.12,.61,.19),
        flash=sat(far*(l1+.73*l2)+upper*.79*ceiling),
        sky=sat(.25+.21*y+.10*z+.06*x),a=(j*sz+i)*4;
      const near=[109+29*sky,160+31*sky,172+32*sky],light=[250,253,241];
      for(let k=0;k<3;k++)pixels[a+k]=Math.round(near[k]+(light[k]-near[k])*flash);
      pixels[a+3]=255;
    }
    const optic=new T.DataTexture(pixels,sz,sz,T.RGBAFormat);
    optic.magFilter=T.LinearFilter;optic.minFilter=T.LinearFilter;optic.generateMipmaps=false;
    optic.colorSpace=T.SRGBColorSpace;optic.needsUpdate=true;
    const cap=new T.MeshMatcapMaterial({color:0xffffff,matcap:optic,transparent:true,opacity:.48,
      depthWrite:false,side:T.DoubleSide,toneMapped:false});
    // A finite ceiling strip gives the eye a reference: straight on still
    // water, bent on the existing sloping surface. This is a reflection of
    // the classroom light, not a painted streak or a flow/velocity vector.
    const lightProject='vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;';
    cap.onBeforeCompile=shader=>{
      // r160 declares FOUR legacy position/normal pairs although these
      // two cup surfaces always have exactly three. Omit only the unused
      // fourth term: the full shape then fits the ES2 minimum of 8 vertex
      // attribute slots; ES3's texture-backed path stays unchanged.
      const threeOnly=(chunk,term)=>T.ShaderChunk[chunk].replace(term,'');
      shader.vertexShader=shader.vertexShader
        .replace('#include <morphtarget_vertex>',threeOnly('morphtarget_vertex','transformed += morphTarget3 * morphTargetInfluences[ 3 ];'))
        .replace('#include <morphnormal_vertex>',threeOnly('morphnormal_vertex','objectNormal += morphNormal3 * morphTargetInfluences[ 3 ];'))
        .replace('#include <common>','#include <common>\nvarying vec3 vCupWorld;')
        .replace('#include <project_vertex>','#include <project_vertex>\nvCupWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec3 vCupWorld;')
        .replace(lightProject,lightProject+
          '\nvec3 cupRay=inverseTransformDirection(reflect(isOrthographic?vec3(0.,0.,-1.):-normalize(vViewPosition),normal),viewMatrix);'+
          '\nvec2 skyPoint=vCupWorld.xz+cupRay.xz*(10.8-vCupWorld.y)/max(.16,cupRay.y);'+
          '\nfloat strip=(fract((skyPoint.x+.19*skyPoint.y+.43)/7.66)-.5)*7.66, band=abs(strip);'+
          '\nfloat shine=smoothstep(.10,.28,cupRay.y)*(.18*(1.-smoothstep(.50,.82,band))+.62*(1.-smoothstep(.055,.18,band))+.18*(1.-smoothstep(.04,.13,abs(strip-.42))));'+
          '\noutgoingLight=mix(outgoingLight,vec3(.98,1.0,.93),shine);diffuseColor.a+=shine*.25;');
    };
    cap.customProgramCacheKey=()=>'stir-water-studio-v1';
    cap.userData.studioSurface=true;
    for(const s of slots){s.top.geometry=g;s.top.material=cap;s.top.updateMorphTargets();}
    const sweep=[0,.105,.278,.54],ripple=[0,.008,.020,.034];
    function update(f,t,i){
      const k=f.stir,s=slots[i],u=Math.min(1,Math.max(0,t/2.4)),start=u*u*(3-2*u),z=sweep[k]*start,
        a=z?2*s.tool.rotation.y:0,c=ripple[k]*start*Math.cos(a),sn=ripple[k]*start*Math.sin(a),m=s.top.morphTargetInfluences;
      // Scrubbing backwards reconstructs the same shape. Paused views do
      // not move on wall time; the 0 gear and a new run are exactly flat.
      if(z===s.previous[0]&&c===s.previous[1]&&sn===s.previous[2])return;
      m[0]=s.previous[0]=z;m[1]=s.previous[1]=c;m[2]=s.previous[2]=sn;
      const edgeY=baseZ[i]+(1-mean)*z-cmean*c-smean*sn;
      if(s.edge.position.y!==edgeY){s.edge.position.y=edgeY;s.edge.updateMatrix();}
    }
    return {apply(frame){update(frame.a,frame.t,0);update(frame.b,frame.t,1);},dispose(){g.dispose();cap.dispose();optic.dispose();}};
  }

  // A single immutable granular mesh at the vessel floor. It represents all
  // undissolved sand, not grain count, volume, settling speed or suspension.
  function sandBed(T){
    const g=new T.BufferGeometry(),base=new T.IcosahedronGeometry(1,0);
    const p=base.attributes.position,xyz=[],rgb=[],tone=new T.Color();
    for(let i=0;i<224;i++){
      const angle=i*Math.PI*(3-Math.sqrt(5)),dist=1.98*Math.sqrt((i+.5)/224);
      const c=Math.cos(angle),s=Math.sin(angle),size=.135+.022*Math.sin(31*i);
      tone.setHex([0xb17838,0xd29851,0xd5a566,0xe3bb77,0xa06c38][i%5]);
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),z=p.getZ(j);
        xyz.push(c*dist+size*(c*x-s*z),size*(.86+p.getY(j)),s*dist+size*(s*x+c*z));
        rgb.push(tone.r,tone.g,tone.b);
      }
    }
    base.dispose();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }

  function coarseSaltStage(){
    const T=globalThis.THREE;if(!T?.Scene)return null;
    let scene,presentCamera,desk,flow,surfaceFrame=null;
    const engine=Object.create(T,{Scene:{value:class extends T.Scene{constructor(){super();scene=this;}}},
      WebGLRenderer:{value:class extends T.WebGLRenderer{constructor(...args){super(...args);const draw=this.render.bind(this);
        this.render=(s,c,...rest)=>{if(surfaceFrame)flow?.apply(surfaceFrame);presentCamera=desk?.inspectCamera(c)||c;return draw(s,presentCamera,...rest);};}}}});
    const view=G.createStage(canvas,{THREE:engine,onError:()=>fallback()});if(!view)return null;
    let geometry,material,indexGeometry,indexMaterial,sand,disposed=false;const release=()=>{sand?.dispose();flow?.dispose();desk?.dispose();geometry?.dispose();material?.dispose();indexGeometry?.dispose();indexMaterial?.dispose();};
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
          // Keep the crystalline top pale. The side facets receive less
          // overhead light, especially at the contact with the cup floor.
          // Bake this into the existing mesh so it follows the shrinking
          // bevels without an outline, a second bed or a per-frame effect.
          const sky=Math.max(0,n.y),height=Math.min(1,Math.max(0,v)),
            light=.16+.22*height+.62*sky*sky,waterShade=1-sky;
          anchor.push(x,0,z);
          colour.push(tint.r*light*(1-.22*waterShade),tint.g*light,tint.b*light*(1+.08*waterShade));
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
      const drives=['a','b'].map(k=>scene.getObjectByName('stir-dissolve-station-'+k).children.filter(
        obj=>obj.name==='stir-dissolve-tool-'+k||obj.name.startsWith('stir-dissolve-drive-')));
      flow=cupSurface(T,scene);desk=speedConsoles(T,scene,()=>presentCamera);
      function render(solution,frame,pose){
        if(disposed)return false;
        if(solution?.ok&&frame?.ok&&solution.totalG>0){
          // Parent scale s is the original cube-root mass fraction. Offset only
          // each grain's floor anchor by (1/s - 1)*anchor so it shrinks in place.
          // Geometry, normal, color and target buffers stay immutable at every tick.
          let min=1;for(let i=0;i<2;i++){
            const side=solution[i?'b':'a'],bed=beds[i];
            for(const part of drives[i])part.visible=side.installed;
            if(side.material==='sand'){
              bed.geometry=sand??=sandBed(T);
              bed.morphTargetInfluences[0]=0;
              continue;
            }
            bed.geometry=geometry;
            const s=Math.cbrt(frame[i?'b':'a'].solidG/solution.totalG);
            if(s>0){beds[i].morphTargetInfluences[0]=1/s-1;min=Math.min(min,s);}
          }
          // Three's default morph bounds assume weights near 0..1; supply the
          // correct current envelope so off-centre late grains still draw and raycast.
          const b=1.69/min+.50;geometry.boundingBox.min.set(-b,0,-b);geometry.boundingBox.max.set(b,.62,b);
          geometry.boundingSphere.center.set(0,.29,0);geometry.boundingSphere.radius=b+.04;
        }
        if(frame?.ok)desk.set(solution.a.installed?frame.a.stir:-1,solution.b.installed?frame.b.stir:-1);
        surfaceFrame=frame?.ok?frame:null;try{const ok=view.render(solution,frame,pose);desk.present(ok&&view.presentedFrame===frame);return ok;}finally{surfaceFrame=null;}
      }
      function project(id){
        if(!focusedDesk&&!focusedMeter)return view.project(id);
        const names={a:'solid-a',b:'solid-b','readout-a':'readout-a','readout-b':'readout-b'},obj=Object.hasOwn(names,id)&&scene.getObjectByName('stir-dissolve-'+names[id]);
        if(!obj||!view.presentedFrame||!presentCamera)return null;
        const q=canvas.getBoundingClientRect(),p=obj.getWorldPosition(new T.Vector3()).project(presentCamera);
        return {x:q.left+(p.x+1)*q.width/2,y:q.top+(1-p.y)*q.height/2,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
      }
      return Object.freeze({render,project,keyAt:desk.pick,partAt:desk.partAt,touchRoom:desk.touchRoom,meterPose:desk.meterPose,get presentedFrame(){return view.presentedFrame;},
        get stageState(){return view.stageState;},dispose(){if(!disposed){disposed=true;release();view.dispose();}}});
    }catch(err){release();view.dispose();throw err;}
  }
  function install(){
    if(!G?.createStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||coarseSaltStage();}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=e['view-prefix'].hidden=false;diag.hidden=true;attr(viewport,'renderMode','3d');syncView();repaint();
  }
  function stop(){running=false;last=null;if(next!==null){cancelAnimationFrame(next);next=null;}}
  const pendingNotice='画面恢复后显示新设置；当前保留上一次观察。';
  function requestObservation(solution,time,notice=''){
    firstTap=null;if(drag?.key||drag?.part)releaseDrag(drag.id);
    const observation=sample(solution,time);if(!observation?.ok){ui(true);return;}
    stop();pending={solution,sample:observation,notice};
    if(!applyPending())ui(true,pendingNotice);
  }
  function tick(stamp){
    next=null;if(!running)return;
    const time=last!==null&&stamp>=last?Math.min(q.limitSec,t+(stamp-last)*.006):t;
    const observation=time===t?frame:sample(q,time);
    if(observation?.ok&&draw(observation)){
      frame=observation;t=observation.t;
      if(last===null||stamp>=last)last=stamp;
      if(t>=q.limitSec)stop();
      ui(!running);
    }else last=null; // Restore the observed pair first; never count hidden wall time.
    queue();
  }
  function queue(){if(running&&next===null)next=requestAnimationFrame(tick);}
  // The same button changes meaning when its clock ends. Do not let a
  // press of Pause which straddles that boundary act as a replay request.
  let runPress=null,runKey=null;
  const replayReady=()=>!running&&t>=q.limitSec&&!pending&&!pageAway&&!document.hidden;
  e.run.addEventListener('pointerdown',p=>{runPress={id:p.pointerId,q,replay:p.button===0&&p.isPrimary===true&&replayReady(),ended:false};});
  e.run.addEventListener('pointerup',p=>{if(runPress)runPress.ended=runPress.id===p.pointerId&&p.button===0&&p.isPrimary===true;});
  e.run.addEventListener('keydown',p=>{
    if(p.key==='Enter'||p.key===' ')runKey={q,replay:!p.repeat&&replayReady()};
  });
  e.run.addEventListener('keyup',p=>{
    if(p.key!=='Enter'&&p.key!==' ')return;
    const old=runKey;
    // Space's native button click follows keyup. Retire the bookmark on
    // the next task, so later assistive clicks have no stale key role.
    setTimeout(()=>{if(runKey===old)runKey=null;},0);
  });
  const retireRunPress=()=>{if(runPress)runPress.replay=false;if(runKey)runKey.replay=false;};
  e.run.addEventListener('pointercancel',retireRunPress);e.run.addEventListener('blur',retireRunPress);
  globalThis.addEventListener?.('blur',retireRunPress);globalThis.addEventListener?.('pagehide',retireRunPress);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)retireRunPress();});
  e.run.addEventListener('click',event=>{
    const press=runPress;runPress=null;
    if(replayReady()){
      const key=runKey;runKey=null;
      if(event.detail>0&&(!press?.replay||!press.ended||press.q!==q))return;
      if(event.detail===0&&key&&(!key.replay||key.q!==q))return;
    }
    firstTap=null;
    // Pause the last delivered sample rather than turning undelivered wall
    // time into a new observation, threshold crossing, or completed run.
    if(drag?.key||drag?.part)releaseDrag(drag.id);
    if(running)stop();
    else{
      if(pageAway||document.hidden)return;
      if(pending&&!applyPending())return;
      if(t>=q.limitSec){
        // Replay is a deliberate action. A failed zero frame may eventually
        // recover as a paused reset, but never start a hidden replay.
        const same=q;
        requestObservation(same,0);
        if(pending||q!==same||t!==0||!observable())return;
      }
      if(t<q.limitSec){last=observable()?performance.now():null;running=true;queue();}
    }
    ui(!running);if(!repaint())last=null;
  });
  e.reset.addEventListener('click',()=>requestObservation(pending?.solution||q,0));
  e['stir-time'].addEventListener('input',()=>requestObservation(pending?.solution||q,e['stir-time'].value));
  function revise(changes,notice){
    const source=pending?.solution||q;
    const candidate=configure({...source.a,...changes.a},{...source.b,...changes.b});
    if(!candidate){ui(true);return;}
    if(['a','b'].every(k=>['material','installed','stir'].every(prop=>source[k][prop]===candidate[k][prop]))){
      if(pending&&!applyPending())ui(true,pendingNotice);
      return;
    }
    requestObservation(candidate,0,notice+(running||t>0?'两杯从 0 秒重做。':''));
  }
  function setSpeed(key,value){
    const was=(pending?.solution||q)[key].installed,installed=value!=='off';
    revise({[key]:{installed,stir:installed?value:0}},!installed?'已取下 '+key.toUpperCase()+' 杯搅拌器。':
      !was?'已装上 '+key.toUpperCase()+' 杯搅拌器。':running||t>0?'已换档。':'');
  }
  function exchange(kind){
    const source=pending?.solution||q;
    const part=k=>kind==='material'?{material:source[k].material}:{installed:source[k].installed,stir:source[k].stir};
    const notice=kind==='material'?'两杯已互换材料。':
      source.a.installed&&source.b.installed?'已互换搅拌器和档位。':'搅拌器已移到 '+(source.a.installed?'B':'A')+' 杯。';
    revise({a:part('b'),b:part('a')},notice);
  }
  for(const key of ['a','b']){
    e['setting-'+key].addEventListener('change',()=>setSpeed(key,e['setting-'+key].value));
    e['material-'+key].addEventListener('change',()=>{
      const material=e['material-'+key].value;
      revise({[key]:{material}},key.toUpperCase()+' 杯换入 10 g '+materialLabel[material]+'。');
    });
  }
  const swap=e['swap-tools'],plainSwap=p=>!p.defaultPrevented&&!p.ctrlKey&&!p.metaKey&&!p.altKey&&!p.shiftKey;
  swap.addEventListener('pointerdown',p=>{
    const kind=swapMode(q);
    swapPress={kind,source:q,id:p.pointerId,type:p.pointerType,stamp:p.timeStamp,ended:false,
      valid:kind==='material'&&!pending&&!pageAway&&!document.hidden&&!swap.hidden&&!swap.disabled&&plainSwap(p)&&p.isPrimary===true&&p.button===0&&p.buttons===1&&
        ['mouse','pen','touch'].includes(p.pointerType)&&Number.isFinite(p.pointerId)&&Number.isFinite(p.timeStamp)};
  });
  swap.addEventListener('pointerup',p=>{const s=swapPress;if(!s)return;
    s.ended=s.valid&&s.id===p.pointerId&&s.type===p.pointerType&&p.isPrimary===true&&p.button===0&&p.buttons===0&&plainSwap(p)&&
      Number.isFinite(p.timeStamp)&&p.timeStamp>=s.stamp&&s.source===q&&!pending&&swapMode(q)==='material';
  });
  const invalidateSwap=()=>{if(swapPress){swapPress.valid=false;swapPress.ended=false;}};
  swap.addEventListener('pointercancel',invalidateSwap);swap.addEventListener('blur',invalidateSwap);
  globalThis.addEventListener?.('blur',invalidateSwap);globalThis.addEventListener?.('pagehide',invalidateSwap);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)invalidateSwap();});
  globalThis.addEventListener?.('pointerdown',p=>{if(swapPress&&swapPress.id!==p.pointerId)invalidateSwap();},true);
  swap.addEventListener('click',p=>{
    const s=swapPress,kind=swapMode(q);swapPress=null;
    if(!kind||swap.hidden)return;
    // A delayed press for one button meaning cannot activate the other.
    if(p.detail!==0&&s&&s.kind!==kind)return;
    if(kind==='material'&&(!plainSwap(p)||pending||pageAway||document.hidden||swap.disabled||
      (p.detail!==0&&(!s?.ended||s.source!==q))))return;
    exchange(kind);
  });
  function pressed(v){viewName=v;e['view-top'].setAttribute('aria-pressed',String(v==='top'));}
  function releaseDrag(id){
    if(!drag||drag.id!==id)return;
    clearTimeout(drag.timer);
    if(drag.carry){
      delete viewport.dataset.carry;
      for(const k of ['a','b'])delete e['vessel-'+k].dataset.carry;
    }
    drag=null;
    try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}
  }
  function leaveMeter(){
    if(!meterReturn)return;
    const prev=meterReturn;meterReturn=focusedMeter=firstTap=null;
    camera={...prev.pose};focusedDesk=prev.desk;returnPose=prev.gearReturn;
    attr(viewport,'meterFocus','');attr(viewport,'gearFocus',focusedDesk||'');
    set(e['view-front'],focusedDesk?'看双杯':'回正');pressed(prev.name);
  }
  function lookAtMeter(side,rear){
    if(!stage||pending||!presented||!observable())return;
    const dest=stage.meterPose(side,rear);if(!dest)return;
    releaseDrag(drag?.id);firstTap=null;
    if(!focusedMeter)meterReturn={pose:{...camera},name:viewName,desk:focusedDesk,gearReturn:returnPose};
    focusedDesk=returnPose=null;focusedMeter=dest.id;
    attr(viewport,'gearFocus','');attr(viewport,'meterFocus',focusedMeter);
    set(e['view-front'],'返回原视角');camera={yaw:dest.yaw,pitch:dest.pitch,zoom:1};pressed('meter');paintView();
  }
  function backFromMeter(){releaseDrag(drag?.id);leaveMeter();paintView();}
  function lookAtKeys(id){
    if(!stage||!['a','b'].includes(id))return;
    firstTap=null;releaseDrag(drag?.id);if(focusedMeter)leaveMeter();
    if(!focusedDesk)returnPose={pose:{...camera},name:viewName};
    focusedDesk=id;attr(viewport,'gearFocus',id);set(e['view-front'],'看双杯');camera={yaw:0,pitch:.63,zoom:1};pressed('keys');paintView();
  }
  function backFromKeys(){
    if(!focusedDesk)return;
    firstTap=null;releaseDrag(drag?.id);const prev=returnPose;focusedDesk=returnPose=null;attr(viewport,'gearFocus','');
    set(e['view-front'],'回正');camera=prev.pose;pressed(prev.name);paintView();
  }
  function fixed(which,keep=true){
    // An explicit camera command owns the new pose, not the old held drag.
    firstTap=null;releaseDrag(drag?.id);if(focusedMeter)leaveMeter();
    if(focusedDesk){focusedDesk=returnPose=null;attr(viewport,'gearFocus','');set(e['view-front'],'回正');}
    camera={...front,zoom:keep?camera.zoom:front.zoom};if(which==='top')camera.pitch=Math.PI/2;
    pressed(which);paintView();
  }
  function turn(dx,dy){if(!stage)return;firstTap=null;camera={...camera,yaw:wrap(camera.yaw+dx),pitch:wrap(camera.pitch+dy)};pressed('orbit');paintView();}
  function zoom(n){if(!stage)return;firstTap=null;if(drag?.key||drag?.part)releaseDrag(drag.id);camera={...camera,zoom:Math.max(.73,Math.min(1.55,Math.round((camera.zoom+n)*100)/100))};paintView();}
  e['view-front'].addEventListener('click',()=>{
    if(focusedMeter)backFromMeter();
    else if(focusedDesk)backFromKeys();
    else fixed('front',false);
    if(stage)canvas.focus({preventScroll:true});
  });
  e['view-top'].addEventListener('click',()=>fixed('top'));
  e['zoom-out'].addEventListener('click',()=>zoom(-.15));e['zoom-in'].addEventListener('click',()=>zoom(.15));
  tools.closest('details').addEventListener('toggle',event=>{
    if(stage&&event.currentTarget.open)tools.scrollIntoView({block:'nearest'});
  });
  const holdsKey=id=>{try{return canvas.hasPointerCapture(id);}catch(_){return false;}};
  const keyModified=p=>p.ctrlKey||p.metaKey||p.altKey||p.shiftKey;
  function keyStayed(p,d,up=false){
    const near=s=>Number.isFinite(s.clientX+s.clientY)&&Math.hypot(s.clientX-d.x,s.clientY-d.y)<4;
    const valid=(s,terminal=false)=>s&&s.isPrimary!==false&&!keyModified(s)&&
      (s.pointerId===undefined||s.pointerId===d.id)&&(!s.pointerType||!d.kind||s.pointerType===d.kind)&&
      (s.buttons===undefined||s.buttons===(terminal?0:1))&&
      (s.button===undefined||(terminal?s.button===0:s.button===0||s.button===-1));
    // A moved primary contact may still turn the original scene. An
    // invalid chord or modifier instead retires the physical tap itself.
    try{
      const samples=p.getCoalescedEvents?.()||[];
      if(!valid(p,up)||!samples.every(s=>valid(s,up&&s?.button===0&&s.buttons===0&&s.timeStamp===p.timeStamp)))return null;
      return near(p)&&samples.every(near);
    }catch(_){return null;}
  }
  // Physical carry owns one stationary source, one actually drawn pose and
  // one contact. A coalesced orbit away from the source cannot become a hold
  // merely because its last sample returns to the first pixel.
  const actualPartPoint=p=>Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&document.elementFromPoint?.(p.clientX,p.clientY)===canvas;
  function partFrame(d){
    const b=canvas.getBoundingClientRect(),css=globalThis.getComputedStyle?.(canvas);
    return d.owner===stage&&d.pose===camera&&d.base===q&&!running&&!pending&&!pageAway&&!document.hidden&&
      document.visibilityState!=='hidden'&&document.visibilityState!=='prerender'&&document.hasFocus?.()!==false&&!canvas.hidden&&presented&&holdsKey(d.id)&&
      css?.visibility!=='hidden'&&css?.visibility!=='collapse'&&css?.display!=='none'&&css?.opacity!=='0'&&
      ['left','top','width','height'].every(k=>Number.isFinite(b[k])&&b[k]===d.bounds[k]);
  }
  function partPacket(p,d,up=false){
    if(!partFrame(d)||!Number.isFinite(p.timeStamp)||p.timeStamp<d.lastStamp)return null;
    const valid=(s,end=false)=>s.pointerId===d.id&&s.pointerType===d.kind&&s.isPrimary===true&&!keyModified(s)&&
      s.buttons===(end?0:1)&&(end?s.button===0:s.button===0||s.button===-1)&&actualPartPoint(s);
    let last=d.lastStamp,left=false;
    const far=s=>Math.hypot(s.clientX-d.x,s.clientY-d.y)>=4;
    try{
      const samples=p.getCoalescedEvents?.()||[];
      if(!Array.isArray(samples)||!valid(p,up))return null;
      for(const [i,s] of samples.entries()){
        const terminal=up&&i===samples.length-1&&s.timeStamp===p.timeStamp&&s.clientX===p.clientX&&s.clientY===p.clientY&&s.buttons===0;
        if(!valid(s,terminal)||!Number.isFinite(s.timeStamp)||s.timeStamp<last||s.timeStamp>p.timeStamp)return null;
        last=s.timeStamp;left=left||far(s);
      }
      d.lastStamp=p.timeStamp;return {left:left||far(p)};
    }catch(_){return null;}
  }
  const stamp=p=>Number.isFinite(p.timeStamp)?p.timeStamp:performance.now();
  function markCarry(x,y){
    const b=drag.bounds;
    viewport.style.setProperty('--carry-x',(x-b.left)+'px');
    viewport.style.setProperty('--carry-y',(y-b.top-47)+'px');
  }
  canvas.addEventListener('contextmenu',p=>{if(drag?.part)p.preventDefault();});
  canvas.addEventListener('pointerdown',p=>{
    if(drag&&p.pointerId!==drag.id){firstTap=null;releaseDrag(drag.id);return;}
    if(!p.isPrimary||p.button!==0||p.buttons!==1)firstTap=null;
    if(!stage||!presented||pageAway||document.hidden||drag||!p.isPrimary||p.button!==0)return;
    // Scrolling the disclosure into view can relocate the canvas without resizing it.
    // Refresh its measured position before raycasting, never in the middle of a tap.
    const bounds=canvas.getBoundingClientRect();
    if(measuredSurface&&(bounds.top!==measuredSurface.top||bounds.left!==measuredSurface.left)){
      firstTap=null;
      if(!repaint()||!stage||!presented)return;
    }
    const key=stage.keyAt?.(p)||null;
    if(!key?.meter||firstTap?.key!==key)firstTap=null;
    if(key&&(p.buttons!==1||keyModified(p))){firstTap=null;return;}
    drag={at:stamp(p),kind:p.pointerType,id:p.pointerId,x:p.clientX,y:p.clientY,moved:false,key,base:key?q:null,bounds:key?canvas.getBoundingClientRect():null};
    try{canvas.setPointerCapture(p.pointerId);}catch(_){if(key){firstTap=drag=null;return;}}
    if(key&&!holdsKey(p.pointerId)){firstTap=null;releaseDrag(p.pointerId);return;}
    if(key||running||p.buttons!==1||keyModified(p)||!holdsKey(p.pointerId))return;
    const part=stage.partAt(p);
    if(!part||!actualPartPoint(p)||!Number.isFinite(p.timeStamp)||!['mouse','pen','touch'].includes(p.pointerType))return;
    const d=drag;
    d.part=part;d.base=q;d.bounds=bounds;d.owner=stage;d.pose=camera;d.lastStamp=p.timeStamp;
    // A normal drag still orbits. Pick up only after a deliberate stationary hold.
    d.timer=setTimeout(()=>{
      if(drag!==d)return;
      const point={clientX:d.x,clientY:d.y},first=partFrame(d)&&actualPartPoint(point)&&stage.partAt(point);
      if(!first||first.kind!==part.kind||first.side!==part.side){releaseDrag(d.id);return;}
      d.carry=true;firstTap=null;
      attr(viewport,'carry',part.kind==='tool'?'搅拌器':materialLabel[q[part.side].material]+' 10 g');
      attr(e['vessel-'+part.side],'carry','source');
      markCarry(d.x,d.y);
    },320);
  });
  canvas.addEventListener('pointermove',p=>{
    if(drag?.id!==p.pointerId)return;
    if(drag.part){
      const packet=partPacket(p,drag);
      if(!packet){releaseDrag(drag.id);return;}
      if(!drag.carry&&packet.left){
        clearTimeout(drag.timer);drag.part=null;drag.moved=true;
      }
    }
    if(drag.carry){
      markCarry(p.clientX,p.clientY);
      const target=drag.part.side==='a'?'b':'a',panel=e['vessel-'+target];
      if(stage?.partAt(p,true)?.side===target)attr(panel,'carry','target');
      else delete panel.dataset.carry;
      return;
    }
    if(drag.key){
      const stayed=keyStayed(p,drag);
      if(p.isPrimary===false||p.buttons!==1||!holdsKey(p.pointerId)||stayed===null){firstTap=null;releaseDrag(p.pointerId);return;}
      if(!stayed){firstTap=null;drag.key=null;}
    }
    const x=p.clientX-drag.x,y=p.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<4)return;
    clearTimeout(drag.timer);
    drag={id:p.pointerId,x:p.clientX,y:p.clientY,moved:true,key:null};turn(-x*Math.PI/300,y*Math.PI/300);
  });
  canvas.addEventListener('pointerup',p=>{
    if(!drag||drag.id!==p.pointerId)return;
    const old=drag,b=old.bounds,u=b&&canvas.getBoundingClientRect(),samePlace=b&&u&&['left','top','width','height'].every(k=>b[k]===u[k]),
      hit=old.key&&p.isPrimary!==false&&holdsKey(p.pointerId)&&p.button===0&&!p.buttons&&samePlace&&!old.moved&&old.base===q&&keyStayed(p,old,true)===true?stage?.keyAt?.(p):null;
    if(old.carry){
      const target=partPacket(p,old,true)&&stage?.partAt(p,true);
      releaseDrag(p.pointerId);
      if(target&&target.side!==old.part.side)exchange(old.part.kind);
      return;
    }
    releaseDrag(p.pointerId);
    if(hit!==old.key||!hit){firstTap=null;return;}
    if(hit.meter){
      const at=stamp(p),prev=firstTap;firstTap=null;
      const kind=p.pointerType;
      if(kind!==old.kind||!['mouse','pen','touch'].includes(kind)||!Number.isFinite(at)||at<old.at||at-old.at>420)return;
      // The second press must be the same physical face, in the same place and
      // pointer modality. A single press never changes camera or experiment.
      const rect=[u.left,u.top,u.width,u.height];
      if(prev&&prev.key===hit&&prev.kind===kind&&at>=prev.at&&at-prev.at<=420&&rect.every((x,i)=>x===prev.rect[i])&&
        Math.hypot(p.clientX-prev.x,p.clientY-prev.y)<=(kind==='touch'?14:8)){
        lookAtMeter(hit.side,hit.rear);
      }else firstTap={key:hit,kind,at,x:p.clientX,y:p.clientY,rect};
      return;
    }
    firstTap=null;
    if(hit.gear===null||(p.pointerType==='touch'&&!stage.touchRoom(hit))){lookAtKeys(hit.side);return;}
    setSpeed(hit.side,hit.gear);
  });
  canvas.addEventListener('pointercancel',p=>{firstTap=null;releaseDrag(p.pointerId);});
  // Implicit release after a successful pointerup fires lostpointercapture too;
  // only loss during a still-held action revokes a valid first tap.
  canvas.addEventListener('lostpointercapture',p=>{if(drag?.id===p.pointerId){firstTap=null;releaseDrag(p.pointerId);}});
  canvas.addEventListener('blur',()=>{firstTap=null;if(drag?.key||drag?.part)releaseDrag(drag.id);});
  globalThis.addEventListener?.('blur',()=>{firstTap=null;if(drag?.key||drag?.part)releaseDrag(drag.id);});
  globalThis.addEventListener?.('pointerdown',p=>{if(drag?.part&&p.pointerId!==drag.id&&p.target!==canvas)releaseDrag(drag.id);},true);
  globalThis.addEventListener?.('scroll',()=>{if(drag?.part&&!partFrame(drag))releaseDrag(drag.id);},true);
  canvas.addEventListener('keydown',p=>{
    // Browser/OS shortcuts never own the classroom camera or gear keys.
    firstTap=null;
    if(!stage||pageAway||document.hidden||p.ctrlKey||p.metaKey||p.altKey)return;
    if((drag?.key||drag?.part)&&['Escape','Home','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','=','-'].includes(p.key)){
      releaseDrag(drag.id);if(p.key==='Escape'){p.preventDefault();return;}
    }
    if(p.key==='Escape'&&focusedMeter){p.preventDefault();backFromMeter();return;}
    if(p.shiftKey&&['a','A','b','B'].includes(p.key)){
      p.preventDefault();lookAtMeter(p.key.toLowerCase());return;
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
    pageAway=true;presented=false;firstTap=null;releaseDrag(drag?.id);
    if(running){stop();ui(true);}
  });
  globalThis.addEventListener?.('pageshow',()=>{
    if(!pageAway)return;
    pageAway=false;if(!document.hidden)repaint();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){firstTap=null;releaseDrag(drag?.id);if(running){stop();ui(true);}}
    else if(!pageAway)repaint();
  });
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
    firstTap=null;if(drag?.key||drag?.part)releaseDrag(drag.id);
    if(!repaint())last=null;
  }).observe(viewport);
  // Let the browser own fullscreen, including native exit, permission policy and resizing.
  const fullscreen=e.fullscreen;
  if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){
    fullscreen.hidden=false;
    document.addEventListener('fullscreenchange',()=>{
      const inFull=document.fullscreenElement===document.documentElement;
      fullscreen.title=inFull?'退出全屏':'进入全屏';
      fullscreen.setAttribute('aria-label',fullscreen.title);
      firstTap=null;releaseDrag(drag?.id);paintView();
    });
    fullscreen.addEventListener('click',async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch(_){set(note,'浏览器未允许切换全屏。');}
    });
  }
  ui(true);install();
})();
