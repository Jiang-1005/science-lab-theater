(() => {
  'use strict';
  const {DayShadowCore:C,DayShadowStage:G,DayShadowEvidence:E}=globalThis;
  const ids='shadow-viewport shadow-canvas shadow-diagram shadow-note shadow-length shadow-direction shadow-altitude view-tools solar-time solar-time-value rod-height rod-height-value latitude latitude-value latitude-summary time-9 time-12 time-15 record-shadow records-shadow records-count record-list clear-records compare-marks view-front view-top view-light zoom-in zoom-out'.split(' ');
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const canvas=e['shadow-canvas'],viewport=e['shadow-viewport'],diag=e['shadow-diagram'],note=e['shadow-note'],tools=e['view-tools'];
  if(!C||!E||!canvas||!viewport||!e['solar-time']){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const M=Math.PI,wrap=x=>((x%(2*M))+2*M)%(2*M),inc=M/12,front={yaw:-.30,pitch:.56,zoom:1,...G?.FRONT_VIEW};
  let q=C.solve(C.DEFAULTS),camera={...front},stage=null,retained=null,presented=false,drag=null,records=[],comment='',reframe=0,evidence='pending',boardCompare=false,viewName='front',compareReturn=null,restoreLens=null;
  const set=(el,x)=>{const s=String(x??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,x)=>{const s=String(x??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  const safeText='杆不动。比较 09:00、12:00 和 15:00。';
  const hints={cropped:'影尖超出画面，可用“−”缩小或“回正”看全。',
    rod:'立杆挡住了影尖。换个角度，或切到俯视，再记录。',back:'现在看到的是测量板的背面或侧边。转到正面看清影尖，再记录。',
    instrument:'台面时刻盘挡住了影尖。换个角度或切到俯视，再记录。',pending:'等待当前影子显示，暂不能记录。'};
  function updateNote(){
    const alias=records.some((a,i)=>records.slice(0,i).some(b=>a.shadow.lengthCm!==b.shadow.lengthCm&&E.reading(a).length===E.reading(b).length));
    set(note,(hints[evidence]||(comment||safeText))+(alias?' 影长保留两位小数，部分相同显示值是舍入所致。':''));
  }
  function syncJournal(){
    const exists=records.some(row=>row.params.minutes===q.params.minutes),b=e['record-shadow'],
      blocked=evidence!=='visible'&&evidence!=='diagram';
    b.disabled=exists||records.length>=3||evidence==='pending';
    set(b,records.length>=3?'已记 3 条':exists?'这一刻已记录':evidence==='pending'?'等待画面':blocked?'俯视看影尖':'记下这一刻');
    e['compare-marks'].hidden=!stage||records.length<2;
    e['compare-marks'].setAttribute('aria-pressed',String(boardCompare));
    set(e['compare-marks'],boardCompare?'返回原视角':'俯看已记落点');
    updateNote();
  }
  // Re-check at the moment of recording as layout or the tab may have become
  // hidden since the previously presented camera frame.
  function currentEvidence(){
    if(document.hidden)return 'pending';
    if(stage){const state=presented?(stage.observation?.(q)||(stage.project?.('tip')?.visible===false?'cropped':'visible')):'pending';return state==='visible'&&obscuredByDial()?'instrument':state;}
    const r=diag.getBoundingClientRect();
    return !diag.hidden&&r.width>=30&&r.height>=30?'diagram':'pending';
  }
  function labels(){
    const read=E.reading(q),p=q.params;
    set(e['shadow-length'],read.length);set(e['shadow-direction'],read.direction);set(e['shadow-altitude'],read.altitude);
    e['solar-time'].value=String(p.minutes);e['rod-height'].value=String(p.rodCm);e.latitude.value=String(p.latitudeDeg);
    set(e['solar-time-value'],q.timeLabel);set(e['rod-height-value'],p.rodCm+' cm');set(e['latitude-value'],p.latitudeDeg+'°');
    set(e['latitude-summary'],'地点 · 北纬 '+p.latitudeDeg+'°');
    e['solar-time'].setAttribute('aria-valuetext',q.timeLabel);
    e['rod-height'].setAttribute('aria-valuetext',p.rodCm+' 厘米');
    e.latitude.setAttribute('aria-valuetext','北纬 '+p.latitudeDeg+' 度');
    for(const h of [9,12,15])e['time-'+h].setAttribute('aria-pressed',String(p.minutes===h*60));
    syncJournal();
    for(const [k,x] of Object.entries({east:q.shadow.eastCm,north:q.shadow.northCm,length:q.shadow.lengthCm,altitude:q.sun.altitudeDeg,minutes:p.minutes,rod:p.rodCm,latitude:p.latitudeDeg,records:records.length}))attr(viewport,k,x);
  }
  function showRecords(){
    const d=e['records-shadow'];set(e['records-count'],records.length);d.hidden=records.length===0;
    if(!records.length)d.open=false;
    const rows=records.slice().sort((a,b)=>a.params.minutes-b.params.minutes).map(rec=>{
      const row=document.createElement('tr'),ind=E.reading(rec);
      for(const value of [rec.timeLabel,ind.length+' cm',ind.direction]){
        const cell=document.createElement('td');cell.textContent=value;row.appendChild(cell);
      }
      return row;
    });
    e['record-list'].replaceChildren(...rows);
  }
  // Immutable, teacher-confirmed readings only. Plane coordinates are the
  // measured centimetres of the existing rig (+east x, +north -z).
  function arrange(rows,flat=false){
    const a=rows.map(r=>({time:r.timeLabel,x:r.shadow.eastCm,n:r.shadow.northCm})).sort((a,b)=>a.x-b.x);
    if(!a.length)return a;
    const spread=Math.max(a.at(-1).x-a[0].x,...a.map(p=>Math.abs(p.x)));
    const hw=flat?6.8:Math.min(8.5,1.66+.063*spread),hh=hw*.345,sep=2*hw+(flat?1.1:.40);
    // Separate the *labels*, never spread the measured points. Pool only
    // overlapping neighbours; leaders stay in east-west order.
    const blocks=[];
    a.forEach((p,i)=>{
      blocks.push({v:p.x-i*sep,k:1});
      while(blocks.length>1&&blocks.at(-2).v>blocks.at(-1).v){
        const b=blocks.pop(),c=blocks.pop();blocks.push({v:(c.v*c.k+b.v*b.k)/(c.k+b.k),k:c.k+b.k});
      }
    });
    const limit=flat?59.8:65,low=-limit+hw,high=limit-hw-(a.length-1)*sep;
    let i=0;for(const b of blocks)for(let j=0;j<b.k;j++,i++)a[i].lx=Math.max(low,Math.min(high,b.v))+i*sep;
    let ln=Math.max(...a.map(p=>p.n))+hh+(flat?2.1:1.35)+Math.min(2,spread*.025);
    if(flat)ln=Math.min(ln,29.7-hh);
    if(!flat&&Math.abs(ln-9.25)<1.4+hh&&a.some(p=>Math.abs(p.lx)<1.4+hw))ln=9.25+1.5+hh;
    a.forEach((p,i)=>{
      const near=Math.min(Math.abs(p.x-(a[i-1]?.x??Infinity)),Math.abs(p.x-(a[i+1]?.x??Infinity)));
      Object.assign(p,{hw,hh,ln,r:Math.min(flat?.59:.36,.29*near)});
    });return a;
  }
  let inkBoard=null;
  function releaseInk(){
    if(!inkBoard)return;
    inkBoard.group?.removeFromParent();
    for(const item of inkBoard.owned)item.dispose();
    inkBoard=null;
  }
  function confirmedInk(scene,T){
    if(!records.length){if(inkBoard)releaseInk();return null;}
    const rig=scene.getObjectByName('day-shadow-apparatus');
    if(inkBoard&&inkBoard.rig===rig&&inkBoard.rows===records)return inkBoard;
    releaseInk();
    if(!rig)return null;
    const group=new T.Group(),owned=[],points=arrange(records);
    inkBoard={rig,rows:records,group,points,owned};
    group.name='day-shadow-confirmed-marks';rig.add(group);
    const own=x=>(owned.push(x),x);
    const mat=hex=>own(new T.MeshBasicMaterial({color:hex,side:T.FrontSide}));
    const ink=mat(0xa24629),line=mat(0x9f7760);
    function flat(parent,id,geo,m,x,y,n){
      const obj=new T.Mesh(own(geo),m);obj.name=id;obj.position.set(x,y,-n);obj.rotation.x=-Math.PI/2;parent.add(obj);return obj;
    }
    for(const p of points){
      const mark=new T.Group();mark.name='day-shadow-confirmed-'+p.time.replace(':','');group.add(mark);
      flat(mark,'day-shadow-confirmed-point',new T.RingGeometry(p.r*.52,p.r,40),ink,p.x,.003,p.n);
      const dx=p.lx-p.x,dy=p.ln-p.hh-p.n,len=Math.hypot(dx,dy);
      if(len>p.r){
        const fraction=p.r/len,startX=p.x+dx*fraction,startN=p.n+dy*fraction;
        flat(mark,'day-shadow-confirmed-leader',new T.PlaneGeometry(len-p.r,Math.min(.09,p.r*.48)),line,
          (startX+p.lx)/2,-.011,(startN+p.ln-p.hh)/2).rotateZ(Math.atan2(dy,dx));
      }
      // A matte time slip physically printed onto the board; never billboard,
      // never draw it through the opaque plate or cover the live shadow tip.
      const cv=document.createElement('canvas');cv.width=384;cv.height=132;const c=cv.getContext('2d');
      let m;if(c){
        c.fillStyle='#ffecd2';c.fillRect(0,0,384,132);c.fillStyle='#ad7552';c.fillRect(0,0,384,7);
        c.fillStyle='#56331f';c.font='bold 101px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(p.time,192,71);
        const tex=own(new T.CanvasTexture(cv));tex.colorSpace=T.SRGBColorSpace;
        m=own(new T.MeshBasicMaterial({map:tex,side:T.FrontSide}));
      }else m=mat(0xffecd2);
      const tag=flat(mark,'day-shadow-confirmed-time',new T.PlaneGeometry(2*p.hw,2*p.hh),m,p.lx,.003,p.ln);
      tag.userData.recordedTime=p.time;
    }
    group.updateWorldMatrix(true,true);return inkBoard;
  }
  function fitConfirmed(view,layer,T){
    if(!layer||!view.isOrthographicCamera)return;
    // Explicit compare view: absolute measured bounds, not a succession of
    // relative zooms. Include the original live tip, rod foot and north datum.
    const xs=[-1.55,1.55,-1.4,1.4,q.shadow.eastCm-.65,q.shadow.eastCm+.65];
    const ns=[-1.55,1.55,9.25-1.4,9.25+1.4,q.shadow.northCm-.65,q.shadow.northCm+.65];
    for(const p of layer.points){
      xs.push(p.x-p.r,p.x+p.r,p.lx-p.hw,p.lx+p.hw);ns.push(p.n-p.r,p.n+p.r,p.ln-p.hh,p.ln+p.hh);
    }
    const lo=Math.min(...xs),hi=Math.max(...xs),south=Math.min(...ns),north=Math.max(...ns);
    const center=layer.rig.localToWorld(new T.Vector3((lo+hi)/2,0,-(north+south)/2)).applyMatrix4(view.matrixWorldInverse);
    const rect=canvas.getBoundingClientRect(),aspect=rect.width/rect.height;
    const hh=Math.max(4,(north-south)/2,(hi-lo)/(2*aspect))*1.095;
    view.left=center.x-hh*aspect;view.right=center.x+hh*aspect;view.bottom=center.y-hh;view.top=center.y+hh;view.updateProjectionMatrix();
  }
  function flatten(){
    let svg=E.renderDiagram(q);
    if(records.length){
      const grid=svg.match(/data-svg-units-per-cm="([.\d]+)" data-origin-x="([.\d]+)" data-origin-y="([.\d]+)"/);
      if(grid){
        const [s,ox,oy]=grid.slice(1).map(Number),X=x=>ox+s*x,Y=n=>oy-s*n;
        const ink=arrange(records,true).map(p=>{
          const x=X(p.x),y=Y(p.n),lx=X(p.lx),ly=Y(p.ln),w=2*p.hw*s,h=2*p.hh*s;
          return '<g data-confirmed-time="'+p.time+'"><path d="M'+x+' '+y+' L'+lx+' '+(ly+h/2)+'" fill="none" stroke="#9f7760" stroke-width=".7"/>'
            +'<circle data-confirmed-tip="true" cx="'+x+'" cy="'+y+'" r="'+(p.r*s)+'" fill="none" stroke="#a24629" stroke-width="'+Math.min(.95,p.r*s*.5)+'"/>'
            +'<rect x="'+(lx-w/2)+'" y="'+(ly-h/2)+'" width="'+w+'" height="'+h+'" rx="1" fill="#ffecd2"/>'
            +'<text x="'+lx+'" y="'+(ly+h*.23)+'" text-anchor="middle" font-size="'+(h*.8)+'" font-family="monospace" font-weight="700" fill="#56331f">'+p.time+'</text></g>';
        }).join('');
        svg=svg.replace('<g data-day-shadow-shape="true">',ink+'<g data-day-shadow-shape="true">');
      }
    }
    diag.innerHTML=svg;
  }
  // A fixed bearing or a new input owns the camera immediately. A late
  // move from the old touch must not rotate a newly selected north view.
  function releaseOrbit(){
    const held=drag;if(!held)return;
    drag=null;if(canvas.style)canvas.style.cursor=''; // pointer capture release can itself deliver a loss event
    try{if(canvas.hasPointerCapture(held.id))canvas.releasePointerCapture(held.id);}catch(_){}
  }
  function fallback(keep=false){
    releaseOrbit();const old=stage;stage=null;presented=false;shot=null;parts=null;
    if(!keep){releaseInk();releaseTimeDial();releaseSunGuide();}
    if(old){if(keep)retained=old;else try{old.dispose();}catch(_){}}
    if(document.activeElement===canvas||tools.contains(document.activeElement))e['solar-time'].focus();
    canvas.hidden=true;canvas.tabIndex=-1;tools.hidden=true;diag.hidden=false;attr(viewport,'renderMode','2d');flatten();evidence=currentEvidence();syncJournal();
  }
  // The shared stage also supplies the native hall model. Only this standalone
  // page gets a grip: use the existing per-stage Three injection, never modify
  // the global renderer, the donor geometry, or another canvas.
  // A *model-time selector*, not a sundial reading the model's own shadow.
  // It sits on the SE part of the board, south of every equinox shadow.
  // No light source, second gnomon, image-space hit rectangle or alternate simulation.
  let timeDial=null;
  function releaseTimeDial(){if(timeDial){timeDial.body.removeFromParent();timeDial.resources.forEach(r=>r.dispose());timeDial=null;}}
  function modelTimeDial(scene,T){
    if(timeDial?.scene!==scene){
      releaseTimeDial();const rig=scene.getObjectByName('day-shadow-apparatus');if(!rig)return;
      const body=new T.Group(),arm=new T.Group(),resources=new Set(),owned=o=>(resources.add(o),o);
      const mat=(col,rough=.54,metal=.1)=>owned(new T.MeshStandardMaterial({color:col,roughness:rough,metalness:metal}));
      const brass=mat(0xb08c4e,.38,.47),bezel=mat(0x53695f,.39,.40),enamel=mat(0xf1eedb,.64,.04),hand=mat(0x984f30,.40,.19),steel=mat(0x71867c,.38,.56),stocks=mat(0x3d534a,.64,.09);
      body.name='day-shadow-model-time-dial';body.position.set(7.72,0,7.40);rig.add(body);
      const mesh=(parent,id,g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(owned(g),m);o.name='day-shadow-time-'+id;o.position.set(x,y,z);parent.add(o);return o;};
      const spin=(par,id,profile,m,x=0,z=0)=>mesh(par,id,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),m,x,0,z);
      // The bottom pad rests on the real measuring plane (-.024 cm). The lathed
      // casing has a turned lower lip and recessed cream face, not stacked billboards.
      // Keep the real hand and its graduations in the original radial track.
      // Put the existing hour labels on the outer enamel band, beyond the
      // rotating pointer. Give that band a solid, integral case and keep
      // the entire dial just outside the original compass inlay.
      const hourBand=.58,faceRadius=1.96+hourBand,caseR=r=>r?r+hourBand:0;
      spin(body,'turned-case',[[0,-.024],[1.92,-.024],[1.99,.01],[2.10,.08],[2.10,.14],[2.02,.18],[2.02,.22],[2.13,.27],[2.14,.34],[2.10,.395],[1.99,.395],[1.96,.338],[0,.338]].map(([r,y])=>[caseR(r),y]),bezel);
      spin(body,'beaded-rim',[[2.072,.357],[2.108,.363],[2.112,.381],[2.092,.394],[2.069,.392]].map(([r,y])=>[caseR(r),y]),brass);
      mesh(body,'ivory-face',new T.CylinderGeometry(caseR(1.988),caseR(1.983),.035,64),enamel,0,.347);
      const tickPos=[],p=(r,a,y)=>[Math.sin(a)*r,y,-Math.cos(a)*r];
      for(let i=0;i<=32;i++){
        const angle=(i-16)*Math.PI/24,major=i%4===0,mid=i%2===0,wide=major?.015:.008;
        const low=major?1.54:mid?1.68:1.75,hi=1.88;
        const a=p(low,angle-wide,.3675),b=p(hi,angle-wide,.3675),c=p(hi,angle+wide,.3675),d=p(low,angle+wide,.3675);
        tickPos.push(...a,...c,...b,...a,...d,...c);
      }
      const tickG=new T.BufferGeometry();tickG.setAttribute('position',new T.Float32BufferAttribute(tickPos,3));tickG.computeVertexNormals();
      const plain=owned(new T.MeshBasicMaterial({color:0x34534a,side:T.DoubleSide,toneMapped:false}));mesh(body,'etched-quarter-hours',tickG,plain);
      const plate=document.createElement('canvas');plate.width=plate.height=512;const ctx=plate.getContext?.('2d');
      if(ctx?.fillText){const px=256/faceRadius;
        ctx.fillStyle='#324c43';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 45px sans-serif';
        for(const hour of [8,10,12,14,16]){const a=(hour-12)*Math.PI/6;ctx.fillText(String(hour),256+px*2.23*Math.sin(a),256-px*2.23*Math.cos(a));}
        ctx.font='bold 32px "Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif';ctx.fillText('模型时刻',256,256+px*(133*1.96/256));
        const tx=owned(new T.CanvasTexture(plate));tx.colorSpace=T.SRGBColorSpace;
        const ink=owned(new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false}));
        const layer=mesh(body,'printed-hours',new T.PlaneGeometry(2*faceRadius,2*faceRadius),ink,0,.370);layer.rotation.x=-Math.PI/2;layer.userData.inkOnly=true;
      }
      arm.name='day-shadow-time-rotating-hand';body.add(arm);
      const shape=new T.Shape();shape.moveTo(-.115,-.51);shape.quadraticCurveTo(-.27,-.49,-.23,-.27);shape.lineTo(-.16,.97);shape.lineTo(0,1.68);shape.lineTo(.16,.97);shape.lineTo(.23,-.27);shape.quadraticCurveTo(.25,-.50,.114,-.51);shape.closePath();
      // True circular bore through the revolving hand; the bevel must still clear the fixed axle.
      const bore=new T.Path();for(let i=0;i<48;i++){const a=-2*Math.PI*i/48,x=.145*Math.cos(a),y=.145*Math.sin(a);if(i===0)bore.moveTo(x,y);else bore.lineTo(x,y);}bore.closePath();shape.holes.push(bore);
      const pointer=mesh(arm,'pointer',new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelSegments:2,bevelThickness:.016,bevelSize:.017,curveSegments:3}),hand,0,.42);pointer.rotation.x=-Math.PI/2;
      mesh(arm,'thumb-pad',new T.CylinderGeometry(.27,.24,.19,24),brass,0,.586,-.90);
      const gripPos=[];for(let i=-2;i<=2;i++){const x=i*.073,halfZ=Math.sqrt(.21*.21-x*x);gripPos.push(x,.685,-.90-halfZ,x,.685,-.90+halfZ);}
      const gg=owned(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(gripPos,3))),gc=owned(new T.LineBasicMaterial({color:0x6a5136,toneMapped:false})),marks=new T.LineSegments(gg,gc);marks.name='day-shadow-time-cut-thumb-lines';arm.add(marks);
      // Fixed lower seat, narrow axle through the hand, and upper cap with real axial clearance.
      spin(body,'pivot-boss',[[0,.36],[.22,.36],[.22,.391],[.105,.391],[.105,.525],[.22,.525],[.22,.535],[.135,.55],[.135,.63],[.095,.65],[0,.65]],steel);
      const slit=mesh(body,'pivot-slot',new T.BoxGeometry(.115,.01,.028),stocks,0,.650);slit.rotation.y=.37;
      timeDial={scene,body,arm,resources,rig,sample:null,plane:new T.Plane(),ray:new T.Raycaster(),normal:new T.Vector3(),origin:new T.Vector3(),local:new T.Vector3()};
    }
    if(!timeDial||timeDial.sample===q)return;
    timeDial.arm.rotation.y=-(q.params.minutes-720)*M/360;
    timeDial.body.updateWorldMatrix(true,true);
    timeDial.body.userData.minutes=q.params.minutes;timeDial.sample=q;
  }
  function pickTime(frame,x,y){
    const T=globalThis.THREE,t=timeDial,r=canvas.getBoundingClientRect(),start=shot;
    function valid(q){
      const a=shot,b=canvas.getBoundingClientRect(),gl=a?.renderer.getContext?.();
      return t&&timeDial===t&&a&&a.frame===q&&t.sample===q&&start?.scene===a.scene&&start?.view===a.view&&presented&&stage&&!document.hidden&&!canvas.hidden&&b.width>=30&&b.height>=30&&b.width===a.w&&b.height===a.h&&['width','height','left','top'].every(k=>b[k]===r[k])&&!gl?.isContextLost?.()&&gl?.drawingBufferWidth!==0&&gl?.drawingBufferHeight!==0;
    }
    if(!valid(frame))return null;
    const {scene,view}=start;let gripY=.367,bias=0;
    function aim(x,y){if(!Number.isFinite(x)||!Number.isFinite(y)||x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height)return false;
      t.ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),view);
      t.normal.set(0,1,0).transformDirection(t.body.matrixWorld);
      if(t.ray.ray.direction.dot(t.normal)>-.17)return false; // no pickup through the board or grazing edge
      t.origin.set(0,gripY,0);t.body.localToWorld(t.origin);t.plane.setFromNormalAndCoplanarPoint(t.normal,t.origin);return !!t.ray.ray.intersectPlane(t.plane,t.local);
    }
    if(!aim(x,y))return null;
    t.body.worldToLocal(t.local);if(Math.hypot(t.local.x,t.local.z)>2.80)return null;
    // Only visible opaque surfaces can start an edit. Printed alpha planes and
    // engraved lines are decoration; touching the board itself is still orbit.
    const occluders=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material?.visible&&!o.material.transparent)occluders.push(o);});
    const surface=t.ray.intersectObjects(occluders,false)[0],object=surface?.object;let k=object;
    while(k&&k!==t.body)k=k.parent;if(k!==t.body)return null;
    let onHand=object?.parent===t.arm;
    if(onHand){
      // A finger grasps the solid knurled pad at its actual elevation, not
      // the face under it. Retain the contact angle so a tap on the pointer
      // never changes time from parallax, even at an oblique view.
      t.body.worldToLocal(t.local.copy(surface.point));gripY=t.local.y;
      const a=Math.atan2(t.local.x,-t.local.z);bias=(frame.params.minutes-720)*M/360-a;
      bias=Math.atan2(Math.sin(bias),Math.cos(bias));
    }
    const sample=(sx,sy)=>{if(!aim(sx,sy))return null;t.body.worldToLocal(t.local);
      const radius=Math.hypot(t.local.x,t.local.z),raw=Math.atan2(t.local.x,-t.local.z)+bias,a=Math.atan2(Math.sin(raw),Math.cos(raw));
      if(radius<.50||radius>4.9||Math.abs(a)>2*M/3+.045)return null; // do not jump across the unused 16→08 gap
      return Math.max(480,Math.min(960,5*Math.round((720+a*360/M)/5)));
    };
    const minute=sample(x,y);if(minute===null)return null;
    return {clock:true,onHand,scene,view,lens:view.clone(false),valid,sample,minute};
  }
  // A grazing camera can put this newly added instrument in front of the
  // actual tapered footprint. Never allow a fresh "seen" journal entry
  // for a shadow whose original visible near-tip rays are now all hidden.
  // Board, sun, native hall and their shared observation routine stay unchanged.
  function obscuredByDial(){
    const t=timeDial,s=shot,T=globalThis.THREE;if(!t||!s||s.frame!==q||t.scene!==s.scene)return false;
    if(s.dialCover!==undefined)return s.dialCover;
    // All valid equinox tips are north of the origin. Even the shortest is
    // >2 cm north, whereas our case is >4.8 cm south and <0.7 cm tall.
    if(s.view.getWorldDirection(t.normal).y<=-.17)return s.dialCover=false;
    if(!t.inkCheck){const cast=t.rig.getObjectByName('day-shadow-cast'),rod=t.rig.getObjectByName('day-shadow-gnomon'),
      shaft=t.rig.getObjectByName('day-shadow-gnomon-brass-rod'),cone=t.rig.getObjectByName('day-shadow-gnomon-point');
      if(!cast||!rod||!shaft||!cone)return false;const opaque=[];
      t.body.traverseVisible(o=>{if(o.isMesh&&o.material.visible&&!o.material.transparent)opaque.push(o);});
      t.inkCheck={cast,shaft,cone,rod:rod.children.filter(o=>o.isMesh),opaque,ray:new T.Raycaster(),v:new T.Vector3(),ndc:new T.Vector2()};
    }
    const c=t.inkCheck,x=q.shadow.eastCm,z=-q.shadow.northCm,len=q.shadow.lengthCm,r=c.shaft.geometry.parameters.radiusTop,h=c.cone.geometry.parameters.height;
    let hadVisibleInk=false;
    for(const f of [.985,.958,.925])for(const side of [0,-.78,.78]){
      const off=side*r*Math.min(1,(1-f)*q.params.rodCm/h);
      c.v.set(f*x-z*off/len,0,f*z+x*off/len).project(s.view);
      if(Math.max(Math.abs(c.v.x),Math.abs(c.v.y),Math.abs(c.v.z))>1)continue;
      c.ray.setFromCamera(c.ndc.set(c.v.x,c.v.y),s.view);
      const ink=c.ray.intersectObject(c.cast,false)[0];if(!ink)continue;
      if((c.ray.intersectObjects(c.rod,false)[0]?.distance??Infinity)<ink.distance-1e-5)continue;
      hadVisibleInk=true;
      if((c.ray.intersectObjects(c.opaque,false)[0]?.distance??Infinity)>=ink.distance-1e-5)return s.dialCover=false;
    }
    return s.dialCover=hadVisibleInk;
  }

  // Optional teaching construction: the one actual solar ray through the
  // gnomon top, and its altitude in that vertical plane. Never a second lamp,
  // opaque object, measurement or pick target; leave both existing tips and
  // ruler legible even when the teacher changes the view.
  let lightGuide=false,sunGuide=null;
  function releaseSunGuide(){
    if(!sunGuide)return;
    sunGuide.group.removeFromParent();
    for(const line of [sunGuide.beam,sunGuide.arc]){line.geometry.dispose();line.material.dispose();}
    sunGuide=null;
  }
  function modelSunGuide(scene,view,T){
    if(!lightGuide){if(sunGuide)sunGuide.group.visible=false;return;}
    const rig=scene.getObjectByName('day-shadow-apparatus');
    const top=rig?.getObjectByName('day-shadow-gnomon-true-top'),tip=rig?.getObjectByName('day-shadow-tip');
    if(!top||!tip)return;
    if(sunGuide?.rig!==rig){
      releaseSunGuide();
      const group=new T.Group();group.name='day-shadow-solar-guide';rig.add(group);
      function lines(name,color,opacity,segments){
        const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(segments*6),3).setUsage(T.DynamicDrawUsage);
        geo.setAttribute('position',pos);geo.setDrawRange(0,0);
        const line=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,depthTest:true,toneMapped:false}));
        line.name=name;line.frustumCulled=false;group.add(line);return line;
      }
      sunGuide={rig,group,beam:lines('day-shadow-solar-beam',0xb16b22,.82,18),arc:lines('day-shadow-solar-altitude-arc',0xaa5930,.86,30)};
    }
    const {group,beam,arc}=sunGuide;group.visible=false;
    const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const s=rig.worldToLocal(tip.getWorldPosition(v())),r=rig.worldToLocal(top.getWorldPosition(v())),o=v();
    const box=canvas.getBoundingClientRect(),dir=view.getWorldDirection(v());
    if(boardCompare||box.width<30||box.height<30||dir.y>=-.045)return;
    const px=p=>{const n=rig.localToWorld(p.clone()).project(view);return {x:n.x*box.width/2,y:n.y*box.height/2,inFrame:Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z))<=1};};
    const S=px(s),R=px(r),O=px(o);
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const shadowPixels=distance(S,O),beamPixels=distance(S,R);
    const lineDistance=(a,b,c)=>Math.abs((a.x-b.x)*(c.y-b.y)-(a.y-b.y)*(c.x-b.x))/Math.max(1e-6,distance(b,c));
    // A top-down or end-on view collapses the triangle. Showing a ray there
    // would overwrite the actual measured shadow. Reveal only at a legible
    // oblique view; the selected toggle is remembered, not a forced camera.
    if(!S.inFrame||!R.inFrame||!O.inFrame||beamPixels<25||shadowPixels<10||lineDistance(R,S,O)<9)return;
    const span=s.distanceTo(r),u=r.clone().sub(s).normalize(),horizontal=o.clone().sub(s).normalize();
    const perpendicular=v(-u.y*horizontal.x,Math.hypot(u.x,u.z),-u.y*horizontal.z);
    const ink=tip.getObjectByName('day-shadow-tip-open-ink'),vertices=ink?.geometry?.attributes?.position;
    let ringPx=0;
    // Protect the actual open-ring model at all zooms, not a guessed
    // constant radius that the enlarged ring could grow beyond.
    for(let i=0;vertices&&i<vertices.count;i++){
      const p=rig.worldToLocal(ink.localToWorld(v().fromBufferAttribute(vertices,i)));
      ringPx=Math.max(ringPx,distance(px(p),S));
    }
    const tipClear=Math.max(11,ringPx+2),shaft=rig.getObjectByName('day-shadow-gnomon-brass-rod'),
      radiusOfRod=shaft?.geometry?.parameters?.radiusTop||0,
      side=v(-horizontal.z,0,horizontal.x),
      shadowClear=Math.max(2.5,1+lineDistance(px(s.clone().lerp(o,.5).addScaledVector(side,radiusOfRod)),S,O));
    const low=Math.max(.83/span,tipClear/beamPixels,shadowClear/lineDistance(R,S,O)),high=1-Math.max(.10/span,3/beamPixels);
    const make=(line,points)=>{
      const a=line.geometry.attributes.position;
      for(let i=0;i<points.length;i++)a.setXYZ(i,points[i].x,points[i].y,points[i].z);
      a.needsUpdate=true;line.geometry.setDrawRange(0,points.length);line.visible=points.length>0;
    };
    const points=[],at=t=>s.clone().addScaledVector(u,span*t);
    for(let i=0;i<13;i++){
      const a=Math.max(low,i/13),b=Math.min(high,(i+.58)/13);
      if(b>a)points.push(at(a),at(b));
    }
    // Open direction chevron, from rod towards the shadow. Its arms stay in
    // the same vertical ray plane and outside both sensitive endpoint areas.
    const f=.54,a=at(f),size=Math.min(.68,span*.045),b=a.clone().addScaledVector(u,size);
    const wings=[b.clone().addScaledVector(perpendicular,size*.53),b.clone().addScaledVector(perpendicular,-size*.53)];
    if(f>low+.1&&f<high-.1&&[a,...wings].every(p=>distance(px(p),S)>tipClear&&lineDistance(px(p),S,O)>shadowClear)){
      points.push(a,wings[0],a,wings[1]);
    }
    if(points.length<4){make(beam,[]);make(arc,[]);return;}
    make(beam,points);
    const angle=q.sun.altitudeDeg*M/180,radius=Math.min(q.shadow.lengthCm*.72,span*.36,Math.max(3.3,q.shadow.lengthCm*.20)),arcPoints=[];
    const along=a=>s.clone().addScaledVector(horizontal,radius*Math.cos(a)).add(v(0,radius*Math.sin(a),0));
    const allowed=p=>{const a=px(p);return a.inFrame&&distance(a,S)>tipClear&&lineDistance(a,S,O)>shadowClear&&distance(a,R)>3;};
    // Draw a contiguous arc that actually reaches the solar ray, or leave
    // it off altogether. An occluded fragment ending below the true angle
    // would be a false protractor reading.
    for(let i=27;i>=0;i--){
      const p=along(i*angle/28),n=along((i+1)*angle/28);
      if(!allowed(p)||!allowed(n))break;
      arcPoints.unshift(p,n);
    }
    make(arc,arcPoints);
    group.visible=beam.visible||arc.visible;
  }

  let shot=null,parts=null;
  function makePageStage(){
    const T=globalThis.THREE,opts={standaloneCompassScale:true,onError:()=>fallback()};
    if(T?.WebGLRenderer){
      const CapturingRenderer=class extends T.WebGLRenderer{
        constructor(...args){
          super(...args);
          // Three installs render on each WebGLRenderer instance.
          const render=this.render.bind(this);
          this.render=(scene,view)=>{
            const grip=(drag?.mode==='rod'||drag?.mode==='clock')&&drag.pick;
            if(grip&&grip.view===view&&grip.scene===scene){
              // fit() may reframe changed apparatus dimensions. Present and
              // measure through the exact held lens for the whole stroke.
              view.copy(grip.lens,false);view.updateMatrixWorld(true);
            }
            // A comparison changes the camera's real fitted frustum. On
            // return, restore the exact prior lens only for the same scene,
            // board conditions and canvas size. A resized or changed rig
            // must reframe normally to avoid a stale measured scale.
            if(restoreLens){
              const back=restoreLens,box=canvas.getBoundingClientRect();restoreLens=null;
              if(back.scene===scene&&back.w===box.width&&back.h===box.height&&
                 back.rod===q.params.rodCm&&back.lat===q.params.latitudeDeg){
                view.copy(back.lens,false);view.updateMatrixWorld(true);
              }
            }
            modelTimeDial(scene,T);
            const layer=confirmedInk(scene,T);if(boardCompare)fitConfirmed(view,layer,T);
            modelSunGuide(scene,view,T);
            const result=render(scene,view),r=canvas.getBoundingClientRect();
            shot={scene,view,renderer:this,frame:q,w:r.width,h:r.height};return result;
          };
        }
      };
      opts.THREE=Object.create(T,{WebGLRenderer:{value:CapturingRenderer}});
    }
    return G.createStage(canvas,opts);
  }
  function pickRod(frame,x,y){
    const T=globalThis.THREE,r=canvas.getBoundingClientRect(),start=shot;
    function seen(q){
      const cur=shot,now=canvas.getBoundingClientRect(),gl=cur?.renderer.getContext?.();
      return cur&&start&&cur.scene===start.scene&&cur.view===start.view&&cur.frame===q&&
        stage&&presented&&!document.hidden&&!canvas.hidden&&now.width>=30&&now.height>=30&&
        now.width===cur.w&&now.height===cur.h&&now.width===r.width&&now.height===r.height&&
        now.left===r.left&&now.top===r.top&&!gl?.isContextLost?.()&&gl?.drawingBufferWidth!==0&&gl?.drawingBufferHeight!==0;
    }
    if(!seen(frame)||!Number.isFinite(x)||!Number.isFinite(y)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
    const {scene,view}=start;
    if(!parts||parts.scene!==scene){
      const rig=scene.getObjectByName('day-shadow-apparatus'),pivot=rig?.getObjectByName('day-shadow-gnomon'),
        board=rig?.getObjectByName('day-shadow-ground-reference');
      if(!pivot||!board)return null;
      parts={scene,rig,caster:new T.Raycaster(),targets:[board,...pivot.children.filter(o=>o.isMesh)]};
    }
    const {rig,caster,targets}=parts;
    caster.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),view);
    const hit=caster.intersectObjects(targets,false)[0],n=hit?.object.name;
    if(n!=='day-shadow-gnomon-brass-rod'&&n!=='day-shadow-gnomon-point')return null;
    if(timeDial?.scene===scene&&caster.intersectObject(timeDial.body,true).some(h=>h.object.isMesh&&!h.object.material.transparent&&h.distance<hit.distance-1e-5))return null;
    const h=frame.params.rodCm;
    if(rig.worldToLocal(hit.point.clone()).y<h*.56)return null;
    const unit=yy=>rig.localToWorld(new T.Vector3(0,yy,0)).project(view),
      a=unit(h),b=unit(h+1),dx=(b.x-a.x)*r.width*.5,dy=(a.y-b.y)*r.height*.5,norm=Math.hypot(dx,dy);
    if(!(norm>=2))return null; // End-on: no legible vertical motion.
    return {dx,dy,norm,scene,view,lens:view.clone(false),valid:seen};
  }
  function draw(){
    if(!stage){flatten();evidence=currentEvidence();syncJournal();return;}
    try{
      if(drag?.pick&&!drag.sameSurface()){releaseOrbit();}
      const a=stage,ok=a.render(q,{...camera,allowCrop:camera.zoom>1,compareTime:true,reframe});
      if(stage!==a)return;
      if(ok===false){fallback();return;}
      presented=ok!==null;evidence=currentEvidence();syncJournal();
      for(const k of ['yaw','pitch','zoom'])attr(canvas,k,camera[k]);
    }catch(_){fallback();}
  }
  function install(){
    if(!G?.createStage){fallback();return;}
    canvas.hidden=false;canvas.tabIndex=0;
    try{stage=retained||makePageStage();}catch(_){stage=null;}
    retained=null;
    if(!stage){fallback();return;}
    tools.hidden=false;diag.hidden=true;attr(viewport,'renderMode','3d');draw();
  }
  function apply(k,raw,fromRod=false){
    if(!fromRod&&drag?.pick)releaseOrbit();
    const next=C.solve({...q.params,[k]:raw});
    if(!next?.ok){labels();return;}
    if(boardCompare)leaveComparison();
    const updatedCondition=next.params.latitudeDeg!==q.params.latitudeDeg||next.params.rodCm!==q.params.rodCm;
    if(updatedCondition&&records.length){
      records=[];showRecords();comment='地点或杆高变了，重新记录才好比较。';
    }else comment='';
    q=next;labels();draw();
  }
  const inputs=[['solar-time','minutes'],['rod-height','rodCm'],['latitude','latitudeDeg']];
  for(const [id,key] of inputs)e[id].addEventListener('input',()=>apply(key,e[id].value));
  for(const hour of [9,12,15])e['time-'+hour].addEventListener('click',()=>apply('minutes',hour*60));
  e['record-shadow'].addEventListener('click',()=>{
    if(records.length>=3||records.some(r=>r.params.minutes===q.params.minutes))return;
    evidence=currentEvidence();syncJournal();
    if(evidence==='pending')return;
    // First click recovers a real, north-up observation; never log on its
    // behalf. The teacher explicitly records the newly visible result.
    if(evidence!=='visible'&&evidence!=='diagram'){fixed('top',false);return;}
    records=[...records,q];showRecords();e['records-shadow'].open=true;
    const morning=records.find(r=>r.params.minutes===540),noon=records.find(r=>r.params.minutes===720),afternoon=records.find(r=>r.params.minutes===900);
    comment=morning&&noon&&afternoon?'9 点和 15 点一样长，但方向不同；正午最短。':'记下 '+q.timeLabel+' 的影子。';
    labels();draw();
  });
  e['clear-records'].addEventListener('click',()=>{if(boardCompare)leaveComparison();records=[];comment='';showRecords();labels();draw();e['record-shadow'].focus();});
  function pressed(which){viewName=which;e['view-front'].setAttribute('aria-pressed',String(which==='front'));e['view-top'].setAttribute('aria-pressed',String(which==='top'));}
  function leaveComparison(){
    const back=compareReturn;releaseOrbit();compareReturn=null;boardCompare=false;restoreLens=null;reframe++;
    if(back){camera={...back.pose};pressed(back.name);restoreLens=back;}
  }
  function fixed(which,keep=true,compare=false){
    releaseOrbit();restoreLens=null;if(!compare)compareReturn=null;
    boardCompare=compare;reframe++;camera={...front,zoom:keep?camera.zoom:front.zoom};
    if(which==='top'){camera.yaw=0;camera.pitch=M/2;}pressed(which);draw();
  }
  // Explicit camera commands own the new view, rather than unexpectedly
  // restoring an old comparison snapshot. The comparison toggle itself,
  // time/condition edits, and clearing observations return to its caller.
  function turn(dx,dy){if(!stage)return;restoreLens=null;if(boardCompare){boardCompare=false;compareReturn=null;reframe++;}camera={...camera,yaw:wrap(camera.yaw+dx),pitch:wrap(camera.pitch+dy)};pressed('orbit');draw();}
  function zoom(n){if(!stage)return;releaseOrbit();restoreLens=null;if(boardCompare){boardCompare=false;compareReturn=null;reframe++;}camera={...camera,zoom:Math.max(.73,Math.min(1.55,Math.round((camera.zoom+n)*100)/100))};draw();}
  e['compare-marks'].addEventListener('click',()=>{
    if(!stage||records.length<2)return;
    if(boardCompare){leaveComparison();draw();return;}
    const box=canvas.getBoundingClientRect(),back=shot;
    if(!presented||document.hidden||canvas.hidden||!back||back.frame!==q||box.width!==back.w||box.height!==back.h)return;
    compareReturn={pose:{...camera},name:viewName,lens:back.view.clone(false),scene:back.scene,
      w:back.w,h:back.h,rod:q.params.rodCm,lat:q.params.latitudeDeg};
    fixed('top',false,true);
  });
  e['view-front'].addEventListener('click',()=>fixed('front'));e['view-top'].addEventListener('click',()=>fixed('top'));
  e['view-light']?.addEventListener('click',()=>{
    if(!stage||!presented)return;
    releaseOrbit();lightGuide=!lightGuide;
    e['view-light'].setAttribute('aria-pressed',String(lightGuide));draw();
  });
  e['zoom-out'].addEventListener('click',()=>zoom(-.15));e['zoom-in'].addEventListener('click',()=>zoom(.15));
  canvas.addEventListener('pointerdown',p=>{
    if(!stage||!presented||document.hidden||drag||!p.isPrimary||p.button!==0)return;
    const pick=pickTime(q,p.clientX,p.clientY)||pickRod(q,p.clientX,p.clientY),rect=canvas.getBoundingClientRect();
    drag={id:p.pointerId,kind:p.pointerType,x:p.clientX,y:p.clientY,moved:false,mode:pick?.clock?'clock':pick?'undecided':'orbit',
      pick,startHeight:q.params.rodCm,slop:p.pointerType==='touch'?6:4,sameSurface(){
        const s=canvas.getBoundingClientRect();return !document.hidden&&!canvas.hidden&&s.left===rect.left&&s.top===rect.top&&s.width===rect.width&&s.height===rect.height;
      }};
    try{canvas.setPointerCapture(p.pointerId);}catch(_){}
    // A rod height is a measurement condition, not a camera preview.
    // Never arm an edit (which would discard old observations) unless the
    // browser actually granted this specific canvas pointer ownership.
    if(pick&&canvas.hasPointerCapture?.(p.pointerId)!==true)releaseOrbit();
  });
  function moveGrip(p,endpoint=false){
    if(!drag||drag.id!==p.pointerId){
      if(!endpoint&&!drag&&p.pointerType==='mouse'&&stage&&presented&&canvas.style)
        canvas.style.cursor=pickTime(q,p.clientX,p.clientY)?'pointer':pickRod(q,p.clientX,p.clientY)?'ns-resize':'';
      return;
    }
    const x=p.clientX-drag.x,y=p.clientY-drag.y;
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    if(drag.pick){
      const {dx,dy,norm}=drag.pick;
      if(p.pointerType!==drag.kind||p.isPrimary!==true||
         canvas.hasPointerCapture?.(p.pointerId)!==true||
         (endpoint?p.button!==0:(p.pointerType==='mouse'&&p.buttons!==1))||
         !presented||!drag.sameSurface()||!drag.pick.valid(q)){releaseOrbit();return;}
      if(drag.mode==='clock'){
        if(endpoint&&p.buttons!==undefined&&p.buttons!==0){releaseOrbit();return;}
        if(!drag.moved&&(!endpoint||drag.pick.onHand)&&Math.hypot(x,y)<drag.slop)return;
        if(Math.hypot(x,y)>=drag.slop)drag.moved=true;
        const minutes=drag.pick.sample(p.clientX,p.clientY);
        if(minutes!==null&&minutes!==q.params.minutes)apply('minutes',minutes,true);
        return;
      }
      const axial=(x*dx+y*dy)/norm,across=(x*dy-y*dx)/norm;
      if(drag.mode==='undecided'){
        if(Math.hypot(x,y)<drag.slop)return;
        if(Math.abs(axial)>=1.2*Math.abs(across))drag.mode='rod';
        else if(Math.abs(across)>=1.2*Math.abs(axial)){drag.pick=null;drag.mode='orbit';}
        else return; // No accidental record-clearing edit on a diagonal tap.
      }
      if(drag.mode==='rod'){
        if(canvas.style)canvas.style.cursor='ns-resize';
        const [lo,hi]=C.LIMITS.rodCm,h=Math.max(lo,Math.min(hi,Math.round(drag.startHeight+axial/norm)));
        if(h!==q.params.rodCm)apply('rodCm',h,true); // exact same solve/journal channel as the original slider
        return;
      }
    }
    if(endpoint||(!drag.moved&&Math.hypot(x,y)<4))return;
    drag.x=p.clientX;drag.y=p.clientY;drag.moved=true;turn(-x*M/300,y*M/300);
  }
  canvas.addEventListener('pointermove',p=>moveGrip(p));
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,p=>{
    if(!drag||drag.id!==p.pointerId)return;
    // A lost event for an earlier grip may arrive after a fresh capture.
    if(name==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId))return;
    if(name==='pointerup'&&drag?.id===p.pointerId&&drag.pick)moveGrip(p,true);
    const refit=name==='pointerup'&&['rod','clock'].includes(drag?.mode)&&stage&&presented&&
      ['rod','tip'].some(k=>stage.project?.(k)?.visible===false);
    releaseOrbit();
    if(refit){reframe++;draw();}
  });
  canvas.addEventListener('blur',releaseOrbit);
  globalThis.addEventListener?.('blur',releaseOrbit);
  globalThis.addEventListener?.('pagehide',releaseOrbit);
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)releaseOrbit();draw();});
  canvas.addEventListener('keydown',p=>{
    if(!stage||p.defaultPrevented||p.isComposing||p.altKey||p.ctrlKey||p.metaKey)return;
    const moves={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(p.key==='Home'){p.preventDefault();fixed('front',false);}
    else if(moves[p.key]){p.preventDefault();releaseOrbit();turn(...moves[p.key]);}
    else if(['+','=','-'].includes(p.key)){p.preventDefault();zoom(p.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',p=>{p.preventDefault();fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);else setTimeout(install,0);});
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(draw);ro.observe(viewport);ro.observe(canvas);}
  showRecords();labels();install();
})();
