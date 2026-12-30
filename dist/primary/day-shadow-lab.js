(() => {
  'use strict';
  const {DayShadowCore:C,DayShadowStage:G,DayShadowEvidence:E}=globalThis;
  const ids='shadow-viewport shadow-canvas shadow-diagram shadow-note shadow-length shadow-direction shadow-altitude view-tools solar-time solar-time-value rod-height rod-height-value latitude latitude-value latitude-summary time-9 time-12 time-15 time-play record-shadow records-shadow records-count record-list clear-records compare-marks view-front view-top view-light view-ruler zoom-in zoom-out'.split(' ');
  const e=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const canvas=e['shadow-canvas'],viewport=e['shadow-viewport'],diag=e['shadow-diagram'],note=e['shadow-note'],tools=e['view-tools'];
  if(!C||!E||!canvas||!viewport||!e['solar-time']){if(note)note.textContent='教具未完整加载，请刷新。';return;}
  const M=Math.PI,wrap=x=>((x%(2*M))+2*M)%(2*M),inc=M/12,front={yaw:-.30,pitch:.56,zoom:1,...G?.FRONT_VIEW};
  let q=C.solve(C.DEFAULTS),camera={...front},stage=null,retained=null,presented=false,drag=null,records=[],comment='',reframe=0,evidence='pending',boardCompare=false,viewName='front',compareReturn=null,restoreLens=null,playback=null;
  const set=(el,x)=>{const s=String(x??'');if(el.textContent!==s)el.textContent=s;};
  const attr=(el,k,x)=>{const s=String(x??'');if(el.dataset[k]!==s)el.dataset[k]=s;};
  // A session keeps explicitly recorded, same-condition groups separate.
  const conditionRecords=new Map(),conditionKey=s=>s.params.rodCm+'|'+s.params.latitudeDeg;
  const safeText='杆不动。比较 09:00、12:00 和 15:00。';
  const hints={cropped:'影尖超出画面，可用“−”缩小或“回正”看全。',
    rod:'立杆挡住了影尖。换个角度，或切到俯视，再记录。',back:'现在看到的是测量板的背面或侧边。转到正面看清影尖，再记录。',
    ruler:'尺身挡住了影尖，移动尺端或收尺后再记录。',instrument:'台面时刻盘挡住了影尖。换个角度或切到俯视，再记录。',pending:'等待当前影子显示，暂不能记录。'};
  function updateNote(){
    const alias=records.some((a,i)=>records.slice(0,i).some(b=>a.shadow.lengthCm!==b.shadow.lengthCm&&E.reading(a).length===E.reading(b).length));
    set(note,(hints[evidence]||(comment||(rulerOpen?(rulerHintOutside()?'尺端在画面外。收尺后再展开可继续量影；R 近看保留原尺。':'拖橙色尺壳量影；双击尺壳近看刻度。'):safeText)))+(alias?' 影长保留两位小数，部分相同显示值是舍入所致。':''));
  }
  function syncJournal(){
    const exists=records.some(row=>row.params.minutes===q.params.minutes),b=e['record-shadow'],
      blocked=evidence!=='visible'&&evidence!=='diagram';
    b.disabled=!!playback||exists||records.length>=3||evidence==='pending';
    set(b,playback?'暂停后记录':records.length>=3?'已记 3 条':exists?'这一刻已记录':evidence==='pending'?'等待画面':blocked?(evidence==='ruler'?'收尺看影尖':'俯视看影尖'):'记下这一刻');
    e['compare-marks'].hidden=!stage||records.length<2;
    e['compare-marks'].setAttribute('aria-pressed',String(boardCompare));
    set(e['compare-marks'],boardCompare?'返回原视角':'俯看已记落点');
    playLabel();updateNote();
  }
  // Re-check at the moment of recording as layout or the tab may have become
  // hidden since the previously presented camera frame.
  function currentEvidence(){
    if(document.hidden)return 'pending';
    if(stage){const state=presented?(stage.observation?.(q)||(stage.project?.('tip')?.visible===false?'cropped':'visible')):'pending';return state!=='visible'?state:obscuredByDial()?(shot?.rulerCover?'ruler':'instrument'):state;}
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
    set(e['clear-records'],'清空本组记录');
    if(!records.length)d.open=false;
    const rows=records.slice().sort((a,b)=>a.params.minutes-b.params.minutes).map(rec=>{
      const row=document.createElement('tr'),ind=E.reading(rec);
      for(const value of [rec.timeLabel,ind.length+' cm',ind.direction]){
        const cell=document.createElement('td');cell.textContent=value;row.appendChild(cell);
      }
      const action=document.createElement('td'),remove=document.createElement('button');
      remove.type='button';remove.textContent='移除';
      remove.setAttribute('aria-label','移除 '+rec.timeLabel+' 的记录');
      remove.setAttribute('data-shadow-remove',String(rec.params.minutes));
      remove.addEventListener('click',()=>{
        // A stale detached row cannot remove a later record of the same time.
        if(document.hidden||e['records-shadow'].hidden||!e['records-shadow'].open||!records.includes(rec)||!e['record-list'].contains(row))return;
        const focus=document.activeElement===remove,at=Array.from(e['record-list'].children).indexOf(row);
        pausePlayback();releaseOrbit();
        records=records.filter(item=>item!==rec);
        if(boardCompare&&records.length<2)leaveComparison();
        comment='已移除 '+rec.timeLabel+' 的记录。';
        showRecords();labels();draw();
        if(focus){
          const buttons=e['record-list'].querySelectorAll('[data-shadow-remove]');
          (buttons[Math.min(at,buttons.length-1)]??(e['record-shadow'].disabled?e['solar-time']:e['record-shadow'])).focus();
        }
      });
      action.appendChild(remove);row.appendChild(action);
      return row;
    });
    e['record-list'].replaceChildren(...rows);
  }
  // Immutable, teacher-confirmed readings only. Plane coordinates are the
  // measured centimetres of the existing rig (+east x, +north -z).
  function arrange(rows,flat=false,readable=0){
    const a=rows.map(r=>({time:r.timeLabel,x:r.shadow.eastCm,n:r.shadow.northCm})).sort((a,b)=>a.x-b.x);
    if(!a.length)return a;
    const spread=Math.max(a.at(-1).x-a[0].x,...a.map(p=>Math.abs(p.x)));
    const hw=flat?6.8:Math.max(Math.min(8.5,1.66+.063*spread),readable),hh=hw*.345,sep=2*hw+(flat?1.1:.40);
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
      const cap=flat?.59:.36,ordinary=Math.min(cap,.29*near),dense=ordinary<.12;
      // Nearby teacher-confirmed coordinates remain exact. Use the existing
      // ink allowance more fully for a dense mark; the sum of two radii is
      // still at most 80% of their true east-west interval. Never spread data.
      const r=dense?Math.min(cap,.40*near):ordinary;
      Object.assign(p,{hw,hh,ln,r,dense,framingR:ordinary,leaderWidth:dense?.09:Math.min(.09,r*.48)});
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
    // A cluster of far-end observations may share a comparison with the
    // live tip at the opposite end of the day. Keep the same measured
    // points, but allow their existing time slips enough printable area.
    const xs=records.map(r=>r.shadow.eastCm),far=Math.max(...xs.map(Math.abs)),near=Math.min(...xs.map(Math.abs)),
      opposite=xs.every(x=>x*q.shadow.eastCm<0),
      // The outer board strip has room for larger slips; keep the central
      // compass and centimetre scales clear in closer observations.
      readable=boardCompare&&records.length>1&&opposite&&far>=26&&near>=.72*far&&records[0].shadow.northCm>=9
        ?Math.min(10.25,1.66+.166*far):0;
    if(inkBoard&&inkBoard.rig===rig&&inkBoard.rows===records&&inkBoard.readable===readable)return inkBoard;
    releaseInk();
    if(!rig)return null;
    const group=new T.Group(),owned=[],points=arrange(records,false,readable);
    inkBoard={rig,rows:records,group,points,owned,readable};
    group.name='day-shadow-confirmed-marks';rig.add(group);
    const own=x=>(owned.push(x),x);
    const mat=hex=>own(new T.MeshBasicMaterial({color:hex,side:T.FrontSide}));
    const ink=mat(0xa24629),line=mat(0x9f7760);
    function flat(parent,id,geo,m,x,y,n){
      const obj=new T.Mesh(own(geo),m);obj.name=id;obj.position.set(x,y,-n);obj.rotation.x=-Math.PI/2;parent.add(obj);return obj;
    }
    for(const p of points){
      const mark=new T.Group();mark.name='day-shadow-confirmed-'+p.time.replace(':','');group.add(mark);
      const pointInk=p.dense?new T.CircleGeometry(p.r,40):new T.RingGeometry(p.r*.52,p.r,40);
      flat(mark,'day-shadow-confirmed-point',pointInk,ink,p.x,.003,p.n);
      const dx=p.lx-p.x,dy=p.ln-p.hh-p.n,len=Math.hypot(dx,dy);
      if(len>p.r){
        const fraction=p.r/len,startX=p.x+dx*fraction,startN=p.n+dy*fraction;
        flat(mark,'day-shadow-confirmed-leader',new T.PlaneGeometry(len-p.r,p.leaderWidth),line,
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
      // Annotation ink does not authorize a different observation pose.
      const r=p.framingR;xs.push(p.x-r,p.x+r,p.lx-p.hw,p.lx+p.hw);ns.push(p.n-r,p.n+r,p.ln-p.hh,p.ln+p.hh);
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
          // A subpixel hollow ring and shrinking hairline can vanish in
          // the narrow 2D view. Fixed-weight annotation ink may overlap at
          // real coincident pixels; its centres/leader starts still encode
          // the exact recorded coordinates, not invented separated points.
          const leaderPath='<path d="M'+x+' '+y+' L'+lx+' '+(ly+h/2)+'" fill="none" stroke="#9f7760"';
          // Keep the original scalable ink at every size. The coincident
          // same-colour minimum stroke only supplements narrow projection;
          // it cannot thin the existing wide-view leader.
          const leaderInk=leaderPath+' stroke-width=".7"/>'+(p.dense?leaderPath+' stroke-width="1.25" vector-effect="non-scaling-stroke" stroke-linecap="round"/>':'');
          const pointInk=p.dense?' fill="#a24629" stroke="#a24629" stroke-width="1" vector-effect="non-scaling-stroke"':' fill="none" stroke="#a24629" stroke-width="'+Math.min(.95,p.r*s*.5)+'"';
          return '<g data-confirmed-time="'+p.time+'">'+leaderInk
            +'<circle data-confirmed-tip="true" cx="'+x+'" cy="'+y+'" r="'+(p.r*s)+'"'+pointInk+'/>'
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
  function releaseOrbit(keepRuler=false){
    const held=drag;if(!held)return;
    drag=null;if(canvas.style)canvas.style.cursor=''; // pointer capture release can itself deliver a loss event
    if(held.mode==='ruler'&&keepRuler!==true&&held.original){
      rulerSetting=held.original;syncRulerLabel();
      if(stage&&!document.hidden&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(stage&&!document.hidden)draw();});
    }
    try{if(canvas.hasPointerCapture(held.id))canvas.releasePointerCapture(held.id);}catch(_){}
  }
  function fallback(keep=false){
    pausePlayback();releaseOrbit();const old=stage;stage=null;presented=false;shot=null;parts=null;
    if(!keep){releaseInk();releaseTimeDial();releaseSunGuide();dropRuler();leaveRulerFocus(false);}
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
  let rulerKit=null,rulerScene=null,rulerOpen=false,rulerFocus=null,rulerZoom=1,rulerSetting={a:Math.PI,length:8};
  function dropRuler(){if(rulerKit)rulerKit.dispose();rulerKit=rulerScene=null;}
  const rulerDegrees=x=>(90+x*180/Math.PI)%360;
  function syncRulerLabel(){
    const el=e['view-ruler'];if(!el)return;
    el.setAttribute('aria-pressed',String(rulerOpen));
    el.setAttribute('aria-label',rulerOpen?'量影尺，拉出 '+rulerSetting.length.toFixed(1)+' 厘米，方位角 '+rulerDegrees(rulerSetting.a).toFixed(1)+' 度。左右键摆尺，上下键伸缩，Shift 微调，R 近看或返回，按下收尺。':'量影尺，展开零点对准杆轴的 0 至 60 厘米尺');
  }
  function leaveRulerFocus(restore=false){
    if(!rulerFocus)return;const back=rulerFocus;rulerFocus=null;rulerZoom=1;
    if(restore)restoreLens=back;
  }
  let recentRulerTap=null,nativeDoubleSuppressed=null;
  function rulerTouchTap(e){
    const now=e.timeStamp,at={x:e.clientX,y:e.clientY,t:now,scene:shot?.scene,frame:q,angle:rulerSetting.a,length:rulerSetting.length},
      last=recentRulerTap;
    if(last&&Number.isFinite(now)&&now>last.t&&now-last.t<=440&&last.scene===at.scene&&last.frame===at.frame&&last.angle===at.angle&&last.length===at.length&&Math.hypot(at.x-last.x,at.y-last.y)<=14){
      recentRulerTap=null;nativeDoubleSuppressed=at;focusRuler();
    }else recentRulerTap=at;
  }
  function focusRuler(){
    pausePlayback();if(!stage||!presented||!rulerOpen||!rulerKit||!shot)return;
    releaseOrbit();
    if(rulerFocus){leaveRulerFocus(true);draw();return;}
    const b=canvas.getBoundingClientRect(),a=shot;
    if(document.hidden||canvas.hidden||!stage.hasPresented(q)||a.w!==b.width||a.h!==b.height)return;
    rulerFocus={scene:a.scene,lens:a.view.clone(false),w:b.width,h:b.height,rod:q.params.rodCm,lat:q.params.latitudeDeg};
    rulerZoom=1;draw();
  }
  function presentRuler(scene,T){
    if(rulerScene&&rulerScene!==scene)dropRuler();
    if(!rulerOpen){if(rulerKit)rulerKit.root.visible=false;return;}
    if(!rulerKit){const rig=scene.getObjectByName('day-shadow-apparatus');if(!rig||!globalThis.DayShadowRuler?.make)return;
      rulerKit=globalThis.DayShadowRuler.make(T,scene,rig,document);
      if(!rulerKit){rulerOpen=false;leaveRulerFocus(false);syncRulerLabel();if(e['view-ruler'])e['view-ruler'].disabled=true;return;}
      rulerScene=scene;}
    rulerSetting=rulerKit.set(rulerSetting.a,rulerSetting.length,true);
  }
  function pickRuler(frame,x,y){
    if(!rulerOpen||!rulerKit||rulerScene!==shot?.scene)return null;
    const b=canvas.getBoundingClientRect(),start=shot;
    const valid=frame=>{const cur=shot,v=canvas.getBoundingClientRect(),gl=cur?.renderer.getContext?.();
      return !!(cur&&start&&cur.scene===start.scene&&cur.view===start.view&&rulerKit&&rulerOpen&&cur.frame===frame&&presented&&stage&&stage.hasPresented?.(frame)!==false&&!document.hidden&&!canvas.hidden&&v.width>=30&&v.height>=30&&v.width===cur.w&&v.height===cur.h&&['left','top','width','height'].every(k=>v[k]===b[k])&&!gl?.isContextLost?.()&&gl?.drawingBufferWidth!==0&&gl?.drawingBufferHeight!==0);};
    if(!valid(frame))return null;const p=rulerKit.pick(start.view,b,x,y);
    return p?{...p,ruler:true,scene:start.scene,view:start.view,valid}:null;
  }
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
      return t&&timeDial===t&&a&&a.frame===q&&t.sample===q&&start?.scene===a.scene&&start?.view===a.view&&presented&&stage&&stage.hasPresented?.(q)!==false&&!document.hidden&&!canvas.hidden&&b.width>=30&&b.height>=30&&b.width===a.w&&b.height===a.h&&['width','height','left','top'].every(k=>b[k]===r[k])&&!gl?.isContextLost?.()&&gl?.drawingBufferWidth!==0&&gl?.drawingBufferHeight!==0;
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
      const minutes=720+a*360/M,startMinute=frame.params.minutes;
      // The face still selects the old five-minute grid. If the teacher set
      // a precise minute on the slider, a held hand preserves that phase:
      // moving it five minutes and back must recover exactly the chosen time.
      const snap=onHand&&startMinute%5?(minutes<=480?480:minutes>=960?960:startMinute+5*Math.round((minutes-startMinute)/5)):5*Math.round(minutes/5);
      return Math.max(480,Math.min(960,snap));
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
    if(!rulerOpen&&s.view.getWorldDirection(t.normal).y<=-.17)return s.dialCover=false;
    if(!t.inkCheck){const cast=t.rig.getObjectByName('day-shadow-cast'),rod=t.rig.getObjectByName('day-shadow-gnomon'),
      shaft=t.rig.getObjectByName('day-shadow-gnomon-brass-rod'),cone=t.rig.getObjectByName('day-shadow-gnomon-point');
      if(!cast||!rod||!shaft||!cone)return false;const opaque=[];
      t.body.traverseVisible(o=>{if(o.isMesh&&o.material.visible&&!o.material.transparent)opaque.push(o);});
      t.inkCheck={cast,shaft,cone,rod:rod.children.filter(o=>o.isMesh),opaque,ray:new T.Raycaster(),v:new T.Vector3(),ndc:new T.Vector2()};
    }
    const c=t.inkCheck,rulerOpaque=rulerOpen&&rulerKit?.root.visible?rulerKit.opaque.filter(n=>n.visible):null,x=q.shadow.eastCm,z=-q.shadow.northCm,len=q.shadow.lengthCm,r=c.shaft.geometry.parameters.radiusTop,h=c.cone.geometry.parameters.height;
    let hadVisibleInk=false,clearOfClock=false;
    for(const f of [.985,.958,.925])for(const side of [0,-.78,.78]){
      const off=side*r*Math.min(1,(1-f)*q.params.rodCm/h);
      c.v.set(f*x-z*off/len,0,f*z+x*off/len).project(s.view);
      if(Math.max(Math.abs(c.v.x),Math.abs(c.v.y),Math.abs(c.v.z))>1)continue;
      c.ray.setFromCamera(c.ndc.set(c.v.x,c.v.y),s.view);
      const ink=c.ray.intersectObject(c.cast,false)[0];if(!ink)continue;
      if((c.ray.intersectObjects(c.rod,false)[0]?.distance??Infinity)<ink.distance-1e-5)continue;
      hadVisibleInk=true;
      if((c.ray.intersectObjects(c.opaque,false)[0]?.distance??Infinity)<ink.distance-1e-5)continue;
      clearOfClock=true;
      if(!rulerOpaque||(c.ray.intersectObjects(rulerOpaque,false)[0]?.distance??Infinity)>=ink.distance-1e-5)return s.dialCover=false;
    }
    s.rulerCover=!!rulerOpaque&&clearOfClock;return s.dialCover=hadVisibleInk;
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
  function rulerHintOutside(){
    const a=shot,b=canvas.getBoundingClientRect();
    return !!(stage&&presented&&evidence==='visible'&&!playback&&!rulerFocus&&rulerOpen&&a?.rulerOutside&&
      a.frame===q&&a.scene===rulerScene&&a.w===b.width&&a.h===b.height&&
      !document.hidden&&!canvas.hidden&&stage.hasPresented?.(q)===true);
  }
  // The original measuring reel can leave a newly fitted view. Confirm
  // its whole moving assembly is outside one clip plane, not merely its
  // centre or a partly exposed edge. This is a hint, not a new input gate.
  function reelEntirelyOutside(scene,view,T){
    const moving=rulerKit?.moving;
    if(!rulerOpen||rulerScene!==scene||!moving?.visible||!rulerKit.root.visible||
       scene.getObjectById(moving.id)!==moving)return false;
    moving.updateWorldMatrix(true,true);
    const clip=(objects)=>{
      const points=[];
      for(const o of objects){
        if(!o.isMesh||!o.geometry)continue;
        const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
        const b=g.boundingBox;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
          points.push(new T.Vector3(x,y,z).applyMatrix4(o.matrixWorld).project(view));
      }
      return points.length>0&&points.every(v=>Number.isFinite(v.x+v.y+v.z))&&
        ['x','y','z'].some(k=>points.every(v=>v[k]<-1)||points.every(v=>v[k]>1));
    };
    const casing=moving.getObjectByName('day-shadow-ruler-case'),parts=[];
    if(!casing?.visible||!clip([casing]))return false;
    moving.traverseVisible(o=>{if(o.isMesh)parts.push(o);});
    return clip(parts);
  }
  function watchRulerHint(renderer,scene,view,T){
    if(playback||drag?.pick||rulerFocus||!reelEntirelyOutside(scene,view,T))return null;
    const board=scene.getObjectByName('day-shadow-ground-reference'),g=board?.geometry,m=board?.material;
    if(!board?.isMesh||!g?.index||!m||m.colorWrite===false||m.visible===false)return null;
    const before=renderer.info?.render?.frame,gl=renderer.getContext?.(),world=view.matrixWorld.clone(),
      projection=view.projectionMatrix.clone(),vp=new T.Vector4(),boardStart=board.onBeforeRender,
      boardEnd=board.onAfterRender,sceneEnd=scene.onAfterRender;
    let first=null,boardSeen=false,sceneSeen=false;
    function actual(owner,origin,eye){
      const v=renderer.getCurrentViewport?.(vp);
      return owner===renderer&&origin===scene&&eye===view&&Number.isFinite(before)&&
        renderer.info?.render?.frame===before+1&&renderer.domElement===canvas&&gl?.canvas===canvas&&
        renderer.getContext?.()===gl&&!gl.isContextLost?.()&&!document.hidden&&!canvas.hidden&&
        gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&canvas.width>0&&canvas.height>0&&
        renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
        v&&v.x===0&&v.y===0&&v.z===canvas.width&&v.w===canvas.height&&
        world.equals(view.matrixWorld)&&projection.equals(view.projectionMatrix)&&reelEntirelyOutside(scene,view,T);
    }
    const beforeHook=function(owner,origin,eye,geometry,material,...args){
      boardStart?.call(this,owner,origin,eye,geometry,material,...args);
      first=this===board&&geometry===g&&material===m&&actual(owner,origin,eye)?renderer.info.render.triangles:null;
    };
    const boardHook=function(owner,origin,eye,geometry,material,...args){
      boardEnd?.call(this,owner,origin,eye,geometry,material,...args);
      const mask=gl?.getParameter?.(gl.COLOR_WRITEMASK);
      if(Number.isFinite(first)&&this===board&&geometry===g&&material===m&&board.geometry===g&&board.material===m&&
         board.visible&&m.visible!==false&&m.colorWrite!==false&&g.drawRange.start===0&&
         g.drawRange.count>=g.index.count&&(renderer.info.render.triangles-first)*3===g.index.count&&
         (mask===undefined||mask?.length===4&&mask.every(Boolean))&&actual(owner,origin,eye))boardSeen=true;
    };
    const sceneHook=function(owner,origin,eye,...args){
      sceneEnd?.call(this,owner,origin,eye,...args);
      sceneSeen=this===scene&&boardSeen&&actual(owner,origin,eye);
    };
    board.onBeforeRender=beforeHook;board.onAfterRender=boardHook;scene.onAfterRender=sceneHook;
    return {finish(){
      if(board.onBeforeRender===beforeHook)board.onBeforeRender=boardStart;
      if(board.onAfterRender===boardHook)board.onAfterRender=boardEnd;
      if(scene.onAfterRender===sceneHook)scene.onAfterRender=sceneEnd;
      return sceneSeen&&actual(renderer,scene,view)&&renderer.info.render.triangles>0;
    }};
  }
  function sweepLens(p,scene,view,T){
    if(p.scene&&p.scene!==scene||p.view&&p.view!==view||!samePlaySurface(p))return false;
    if(p.lens){view.copy(p.lens,false);view.updateMatrixWorld(true);return true;}
    const rig=scene.getObjectByName('day-shadow-apparatus');
    if(!rig)return false;
    view.updateMatrixWorld(true);rig.updateWorldMatrix(true,true);
    // Compare every time in one actual lens. Equinox north coordinate stays
    // constant, while the x extrema are the two exact core endpoints.
    const ends=C.LIMITS.minutes.map(minutes=>C.solve({...q.params,minutes}));
    if(!ends.every(a=>a?.ok))return false;
    const lowX=Math.min(-11.4,...ends.map(a=>a.shadow.eastCm-.84)),
      highX=Math.max(11.4,...ends.map(a=>a.shadow.eastCm+.84)),
      lowZ=Math.min(-11.4,...ends.map(a=>-a.shadow.northCm-.84)),highZ=11.4;
    let lx=view.left,rx=view.right,ly=view.bottom,ry=view.top;
    const rim=.35; // margin on actual model bounds, never on an already fitted lens
    for(const x of [lowX,highX])for(const y of [-.30,q.params.rodCm+.43])for(const z of [lowZ,highZ]){
      const v=rig.localToWorld(new T.Vector3(x,y,z)).applyMatrix4(view.matrixWorldInverse);
      lx=Math.min(lx,v.x-rim);rx=Math.max(rx,v.x+rim);ly=Math.min(ly,v.y-rim);ry=Math.max(ry,v.y+rim);
    }
    if(lx<view.left-1e-9||rx>view.right+1e-9||ly<view.bottom-1e-9||ry>view.top+1e-9){
      const r=canvas.getBoundingClientRect(),a=r.width/r.height,hh=Math.max((rx-lx)/(2*a),(ry-ly)/2);
      const cx=(lx+rx)/2,cy=(ly+ry)/2;
      view.left=cx-a*hh;view.right=cx+a*hh;view.top=cy+hh;view.bottom=cy-hh;view.updateProjectionMatrix();
    }
    p.scene=scene;p.view=view;p.lens=view.clone(false);return true;
  }
  function renderSweep(p,renderer,scene,view,render,T){
    p.receipt=null;
    const live=['day-shadow-cast','day-shadow-tip-open-ink','day-shadow-time-thumb-pad'].map(n=>scene.getObjectByName(n));
    if(live.some(o=>!o?.isMesh||!o.geometry?.attributes?.position||o.geometry.drawRange.count===0))return render(scene,view);
    scene.updateMatrixWorld(true);view.updateMatrixWorld(true);
    const world=view.matrixWorld.clone(),projection=view.projectionMatrix.clone(),gl=renderer.getContext?.(),before=renderer.info?.render?.frame,viewport=new T.Vector4();
    function surface(){
      const v=renderer.getCurrentViewport?.(viewport);
      return playback===p&&p.expected===q&&samePlaySurface(p)&&!document.hidden&&!canvas.hidden&&
        renderer.domElement===canvas&&gl?.canvas===canvas&&renderer.getContext?.()===gl&&!gl.isContextLost?.()&&
        gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&canvas.width>0&&canvas.height>0&&
        renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
        v&&v.x===0&&v.y===0&&v.z===canvas.width&&v.w===canvas.height&&
        view.matrixWorld.equals(world)&&view.projectionMatrix.equals(projection);
    }
    if(!Number.isFinite(before)||!surface())return render(scene,view);
    const seen=new Set(),hooks=[],end=scene.onAfterRender;let sceneEnded=false;
    for(const o of live){
      const g=o.geometry,m=o.material,mt=o.matrixWorld.clone(),range={...g.drawRange},old=o.onAfterRender;
      const hook=function(owner,origin,camera,geometry,material,...rest){
        old?.call(this,owner,origin,camera,geometry,material,...rest);
        if(owner===renderer&&origin===scene&&camera===view&&geometry===g&&material===m&&o.geometry===g&&o.material===m&&
          o.matrixWorld.equals(mt)&&g.drawRange.start===range.start&&g.drawRange.count===range.count&&scene.getObjectById(o.id)===o&&
          surface()&&renderer.info.render.frame===before+1)seen.add(o);
      };
      hooks.push({o,old,hook});o.onAfterRender=hook;
    }
    const sceneHook=function(owner,origin,camera,...rest){
      end?.call(this,owner,origin,camera,...rest);
      sceneEnded=owner===renderer&&origin===scene&&camera===view&&seen.size===live.length&&surface()&&renderer.info.render.frame===before+1;
    };
    scene.onAfterRender=sceneHook;
    let result;
    try{result=render(scene,view);}
    finally{if(scene.onAfterRender===sceneHook)scene.onAfterRender=end;for(const h of hooks)if(h.o.onAfterRender===h.hook)h.o.onAfterRender=h.old;}
    if(sceneEnded&&surface()&&renderer.info.render.frame===before+1&&renderer.info.render.triangles>0)p.receipt=q;
    return result;
  }
  function makePageStage(){
    const T=globalThis.THREE,opts={standaloneCompassScale:true,onError:()=>fallback()};
    if(T?.WebGLRenderer){
      const CapturingRenderer=class extends T.WebGLRenderer{
        constructor(...args){
          super(...args);
          // Three installs render on each WebGLRenderer instance.
          const render=this.render.bind(this);
          this.render=(scene,view)=>{
            const grip=(drag?.mode==='rod'||drag?.mode==='clock'||drag?.mode==='ruler')&&drag.pick;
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
            modelTimeDial(scene,T);presentRuler(scene,T);
            const layer=confirmedInk(scene,T);if(boardCompare)fitConfirmed(view,layer,T);
            if(rulerFocus&&rulerKit&&!grip)rulerKit.inspect(view,canvas.getBoundingClientRect(),rulerZoom);
            const p=playback,expected=p?.expected===q;
            const fit=expected&&sweepLens(p,scene,view,T);
            modelSunGuide(scene,view,T);
            const hint=!fit&&watchRulerHint(this,scene,view,T);
            let result,rulerOutside=false;
            try{result=fit?renderSweep(p,this,scene,view,render,T):render(scene,view);}
            finally{if(hint)rulerOutside=hint.finish();}
            const r=canvas.getBoundingClientRect();
            shot={scene,view,renderer:this,frame:q,w:r.width,h:r.height,rulerOutside};return result;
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
        stage&&presented&&stage.hasPresented?.(q)!==false&&!document.hidden&&!canvas.hidden&&now.width>=30&&now.height>=30&&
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
    if(rulerOpen&&rulerKit?.root.visible&&caster.intersectObjects(rulerKit.opaque.filter(n=>n.visible),false).some(v=>v.distance<hit.distance-1e-5))return null;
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
  function playSurface(){
    const n=stage?canvas:diag,b=n.getBoundingClientRect();
    return !n.hidden&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=30&&b.height>=30?{n,left:b.left,top:b.top,width:b.width,height:b.height}:null;
  }
  function samePlaySurface(p){
    const r=playSurface(),s=p.surface;
    return r&&s&&r.n===s.n&&r.width===s.width&&r.height===s.height&&r.left===s.left&&r.top===s.top;
  }
  function playLabel(){
    const e0=e['time-play'];if(e0){e0.setAttribute('aria-pressed',String(!!playback));set(e0,playback?'暂停日影':'播放日影');
      e0.disabled=!playback&&(document.hidden||(stage?!presented:evidence!=='diagram'));}
  }
  function pausePlayback(){
    if(!playback)return;
    const p=playback;playback=null;
    if(p.raf!==null)cancelAnimationFrame(p.raf);
    playLabel();syncJournal();
  }
  function showPlaybackFrame(p,next){
    const before=q;
    if(playback!==p||stage!==p.stage||!samePlaySurface(p)||document.hidden||!next?.ok)return false;
    p.expected=next;p.receipt=null;q=next;draw();
    const flat=stage===null&&diag.querySelector('[data-day-shadow-tip]');
    const valid=playback===p&&stage===p.stage&&samePlaySurface(p)&&!document.hidden&&
      (stage?presented&&stage.hasPresented?.(next)===true&&p.receipt===next:
        evidence==='diagram'&&flat&&Number(flat.getAttribute('data-east-cm'))===next.shadow.eastCm&&Number(flat.getAttribute('data-north-cm'))===next.shadow.northCm);
    p.expected=null;
    if(!valid){
      q=before;pausePlayback();labels();draw();return false;
    }
    if(before!==next)comment='';labels();return true;
  }
  function advancePlayback(p,t){
    if(playback!==p)return;
    p.raf=null;
    if(!Number.isFinite(t)||t<p.last||t-p.last>400||document.hidden||stage!==p.stage||
       !samePlaySurface(p)||(stage&&(!presented||!stage.hasPresented?.(q)))){pausePlayback();return;}
    p.last=t;
    if(t-p.step>=150){
      const minute=Math.min(C.LIMITS.minutes[1],Math.floor(q.params.minutes/5)*5+5),
        next=C.solve({...q.params,minutes:minute});
      if(!showPlaybackFrame(p,next)){pausePlayback();return;}
      p.step=t;
      if(minute===C.LIMITS.minutes[1]){pausePlayback();return;}
    }
    p.raf=requestAnimationFrame(now=>advancePlayback(p,now));
  }
  function startPlayback(){
    if(playback){pausePlayback();return;}
    if(document.hidden||typeof requestAnimationFrame!=='function'||
      (stage?(!presented||!stage.hasPresented?.(q)):currentEvidence()!=='diagram'))return;
    releaseOrbit();if(boardCompare)leaveComparison();if(rulerFocus)leaveRulerFocus(true);
    const surface=playSurface(),now=performance.now();if(!surface||!Number.isFinite(now))return;
    const p={stage,surface,last:now,step:now,raf:null,scene:null,view:null,lens:null,expected:null,receipt:null};
    playback=p;playLabel();syncJournal();
    const next=q.params.minutes===C.LIMITS.minutes[1]?C.solve({...q.params,minutes:C.LIMITS.minutes[0]}):q;
    if(!showPlaybackFrame(p,next)){pausePlayback();return;}
    p.raf=requestAnimationFrame(t=>advancePlayback(p,t));
  }
  // A press owns the button role it saw: paused/finished playback can
  // change the label before pointer release or Space's native click.
  const playButton=e['time-play'];let playPress=null,playKey=null;
  const playIntent=()=>({run:playback,solution:q});
  const plainPlay=p=>!p.altKey&&!p.ctrlKey&&!p.metaKey&&!p.shiftKey&&!p.isComposing;
  function usePlayIntent(intent){
    if(intent?.run){if(playback===intent.run)pausePlayback();return;}
    if(intent&&(playback||q!==intent.solution))return;
    startPlayback();
  }
  const retirePlayIntent=()=>{if(playPress)playPress.valid=false;if(playKey)playKey.valid=false;};
  playButton?.addEventListener('pointerdown',p=>{
    playPress={...playIntent(),id:p.pointerId,type:p.pointerType,valid:plainPlay(p)&&p.isPrimary===true&&p.button===0&&p.buttons===1&&
      ['mouse','pen','touch'].includes(p.pointerType),ended:false};
  });
  playButton?.addEventListener('pointerup',p=>{
    const r=playPress;if(r)r.ended=r.valid&&p.pointerId===r.id&&p.pointerType===r.type&&p.isPrimary===true&&p.button===0&&p.buttons===0&&plainPlay(p);
  });
  playButton?.addEventListener('pointercancel',retirePlayIntent);
  playButton?.addEventListener('keydown',p=>{
    if(!['Enter',' '].includes(p.key)||!plainPlay(p))return;
    if(p.repeat){p.preventDefault();return;}
    playKey={...playIntent(),key:p.key,valid:true};
  });
  playButton?.addEventListener('keyup',p=>{
    if(playKey?.key!==p.key)return;
    const r=playKey;if(!plainPlay(p))r.valid=false;
    // A Space click follows native keyup; don't let the ticket outlive it.
    setTimeout(()=>{if(playKey===r)playKey=null;},0);
  });
  playButton?.addEventListener('blur',retirePlayIntent);
  globalThis.addEventListener?.('blur',retirePlayIntent);globalThis.addEventListener?.('pagehide',retirePlayIntent);
  globalThis.addEventListener?.('pointerdown',p=>{if(playPress&&p.pointerId!==playPress.id)playPress.valid=false;},true);
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)retirePlayIntent();});
  playButton?.addEventListener('click',p=>{
    const press=playPress;playPress=null;
    if(!plainPlay(p))return;
    const physical=p.detail>0||['mouse','pen','touch'].includes(p.pointerType);
    if(physical){
      if(!p.pointerType&&typeof globalThis.PointerEvent!=='function'&&!press){startPlayback();return;}
      if(!press?.valid||!press.ended||p.pointerType&&p.pointerType!==press.type)return;
      usePlayIntent(press);return;
    }
    const key=playKey;playKey=null;
    if(key&&!key.valid)return;
    usePlayIntent(key);
  });
  function apply(k,raw,fromRod=false){
    pausePlayback();if(!fromRod&&drag?.pick)releaseOrbit();if(rulerFocus)leaveRulerFocus(true);
    const next=C.solve({...q.params,[k]:raw});
    if(!next?.ok){labels();return;}
    if(boardCompare)leaveComparison();
    const updatedCondition=next.params.latitudeDeg!==q.params.latitudeDeg||next.params.rodCm!==q.params.rodCm;
    if(updatedCondition){
      // The old rows are never mixed with another rod height or latitude.
      const previous=records;
      if(previous.length)conditionRecords.set(conditionKey(q),{rows:previous,open:e['records-shadow'].open});
      const saved=conditionRecords.get(conditionKey(next));conditionRecords.delete(conditionKey(next));
      records=saved?.rows||[];
      if(previous.length||records.length){showRecords();if(saved)e['records-shadow'].open=saved.open;}
      comment=records.length?'已恢复同条件的原记录。':conditionRecords.size?'原条件记录保留；回到原杆高、纬度可查看。':'';
    }else comment='';
    q=next;labels();draw();
  }
  const inputs=[['solar-time','minutes'],['rod-height','rodCm'],['latitude','latitudeDeg']];
  for(const [id,key] of inputs)e[id].addEventListener('input',()=>apply(key,e[id].value));
  for(const hour of [9,12,15])e['time-'+hour].addEventListener('click',()=>apply('minutes',hour*60));
  e['record-shadow'].addEventListener('click',()=>{
    if(playback)return;if(records.length>=3||records.some(r=>r.params.minutes===q.params.minutes))return;
    evidence=currentEvidence();syncJournal();
    if(evidence==='pending')return;
    // First click recovers a real, north-up observation; never log on its
    // behalf. The teacher explicitly records the newly visible result.
    if(evidence==='ruler'){toggleRuler(false);return;}
    if(evidence!=='visible'&&evidence!=='diagram'){fixed('top',false);return;}
    records=[...records,q];showRecords();e['records-shadow'].open=true;
    const morning=records.find(r=>r.params.minutes===540),noon=records.find(r=>r.params.minutes===720),afternoon=records.find(r=>r.params.minutes===900);
    comment=morning&&noon&&afternoon?'9 点和 15 点一样长，但方向不同；正午最短。':'记下 '+q.timeLabel+' 的影子。';
    labels();draw();
  });
  e['clear-records'].addEventListener('click',()=>{pausePlayback();if(boardCompare)leaveComparison();records=[];comment=conditionRecords.size?'已清空本组，其他条件记录保留。':'';showRecords();labels();draw();e['record-shadow'].focus();});
  function pressed(which){viewName=which;e['view-front'].setAttribute('aria-pressed',String(which==='front'));e['view-top'].setAttribute('aria-pressed',String(which==='top'));}
  function leaveComparison(){
    const back=compareReturn;releaseOrbit();compareReturn=null;boardCompare=false;restoreLens=null;reframe++;
    if(back){camera={...back.pose};pressed(back.name);restoreLens=back;}
  }
  function fixed(which,keep=true,compare=false){
    pausePlayback();releaseOrbit();leaveRulerFocus(false);restoreLens=null;if(!compare)compareReturn=null;
    boardCompare=compare;reframe++;camera={...front,zoom:keep?camera.zoom:front.zoom};
    if(which==='top'){camera.yaw=0;camera.pitch=M/2;}pressed(which);draw();
  }
  // Explicit camera commands own the new view, rather than unexpectedly
  // restoring an old comparison snapshot. The comparison toggle itself,
  // time/condition edits, and clearing observations return to its caller.
  function turn(dx,dy){pausePlayback();if(!stage)return;leaveRulerFocus(false);restoreLens=null;if(boardCompare){boardCompare=false;compareReturn=null;reframe++;}camera={...camera,yaw:wrap(camera.yaw+dx),pitch:wrap(camera.pitch+dy)};pressed('orbit');draw();}
  function zoom(n){pausePlayback();if(!stage)return;releaseOrbit();if(rulerFocus){rulerZoom=Math.max(.73,Math.min(1.40,rulerZoom+n));draw();return;}restoreLens=null;if(boardCompare){boardCompare=false;compareReturn=null;reframe++;}camera={...camera,zoom:Math.max(.73,Math.min(1.55,Math.round((camera.zoom+n)*100)/100))};draw();}
  e['compare-marks'].addEventListener('click',()=>{
    pausePlayback();if(!stage||records.length<2)return;
    if(boardCompare){leaveComparison();draw();return;}if(rulerFocus){leaveRulerFocus(true);draw();}
    const box=canvas.getBoundingClientRect(),back=shot;
    if(!presented||document.hidden||canvas.hidden||!back||back.frame!==q||box.width!==back.w||box.height!==back.h)return;
    compareReturn={pose:{...camera},name:viewName,lens:back.view.clone(false),scene:back.scene,
      w:back.w,h:back.h,rod:q.params.rodCm,lat:q.params.latitudeDeg};
    fixed('top',false,true);
  });
  e['view-front'].addEventListener('click',()=>fixed('front'));e['view-top'].addEventListener('click',()=>fixed('top'));
  e['view-light']?.addEventListener('click',()=>{
    pausePlayback();if(!stage||!presented)return;
    releaseOrbit();lightGuide=!lightGuide;
    e['view-light'].setAttribute('aria-pressed',String(lightGuide));draw();
  });
  e['zoom-out'].addEventListener('click',()=>zoom(-.15));e['zoom-in'].addEventListener('click',()=>zoom(.15));
  function toggleRuler(value){
    pausePlayback();if(!stage||!presented||!globalThis.DayShadowRuler)return;
    releaseOrbit();recentRulerTap=nativeDoubleSuppressed=null;if(!value)leaveRulerFocus(true);
    if(value&&rulerKit&&shot){
      // The teacher's placed length persists between ordinary folds. If a later
      // time/height crop has left the stowed case completely unreachable, wind
      // it back to a short, known starting length on reopening, never to an answer.
      // Check the true reel body, not its centre or an inset screen band:
      // a hand can still reach a casing that is partly visible at the edge.
      const m=rulerKit.root.getObjectByName('day-shadow-ruler-case'),T=globalThis.THREE;
      if(m){const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();
        const b=g.boundingBox,P=[];m.updateWorldMatrix(true,false);
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
          P.push(new T.Vector3(x,y,z).applyMatrix4(m.matrixWorld).project(shot.view));
        // A separating clip plane is conservative: uncertain/partly visible
        // remains in place. No answers or screen-inset thresholds enter here.
        if(P.every(v=>!Number.isFinite(v.x+v.y+v.z))||
           ['x','y','z'].some(k=>P.every(v=>v[k]<-1)||P.every(v=>v[k]>1)))rulerSetting={a:M,length:6};
      }
    }
    rulerOpen=value;syncRulerLabel();draw();
  }
  e['view-ruler']?.addEventListener('click',()=>toggleRuler(!rulerOpen));
  e['view-ruler']?.addEventListener('keydown',p=>{
    pausePlayback();if(!rulerOpen||!rulerKit||!stage||!presented||p.altKey||p.ctrlKey||p.metaKey||p.isComposing)return;
    if(p.key==='r'||p.key==='R'){p.preventDefault();focusRuler();return;}
    if(p.key==='Escape'){p.preventDefault();if(rulerFocus&&!drag){leaveRulerFocus(true);draw();return;}if(drag?.mode==='ruler'){releaseOrbit();draw();}else toggleRuler(false);return;}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(p.key))return;
    p.preventDefault();releaseOrbit();
    const da=(p.key==='ArrowLeft'?-1:p.key==='ArrowRight'?1:0)*(p.shiftKey?.5:5)*M/180,
      dl=(p.key==='ArrowDown'?-1:p.key==='ArrowUp'?1:0)*(p.shiftKey?.1:1);
    rulerSetting=rulerKit.set(rulerSetting.a+da,rulerSetting.length+dl,true);syncRulerLabel();draw();
  });
  syncRulerLabel();
  canvas.addEventListener('dblclick',e=>{
    const t=nativeDoubleSuppressed;
    if(t&&Number.isFinite(e.timeStamp)&&e.timeStamp>=t.t&&e.timeStamp-t.t<=700&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<=18){nativeDoubleSuppressed=null;return;}
    if(!drag&&rulerOpen&&e.button===0&&pickRuler(q,e.clientX,e.clientY)){e.preventDefault?.();focusRuler();}
  });
  canvas.addEventListener('pointerdown',p=>{
    pausePlayback();
    // A second touch cannot continue a single-contact rod edit: changing
    // the measurement condition switches its visible observation group.
    // Retire the original grip just as for the measuring ruler; never roll
    // back a height that was already validly changed before the second touch.
    if(drag&&p.pointerId!==drag.id&&(drag.mode==='ruler'||drag.mode==='clock'||
        (drag.kind==='touch'&&p.pointerType==='touch'&&(drag.mode==='undecided'||drag.mode==='rod')))){
      releaseOrbit();return;
    }
    if(!stage||!presented||document.hidden||drag||!p.isPrimary||p.button!==0)return;
    const pick=pickRuler(q,p.clientX,p.clientY)||pickTime(q,p.clientX,p.clientY)||pickRod(q,p.clientX,p.clientY),rect=canvas.getBoundingClientRect();
    if(!pick?.ruler)recentRulerTap=null;
    if(pick&&p.buttons!==1)return;
    // A model-time choice belongs to one ordinary physical contact.
    // An auxiliary pen/mouse switch must not turn the lesson clock.
    if(pick?.clock&&(p.isPrimary!==true||!['mouse','pen','touch'].includes(p.pointerType)||
      !Number.isFinite(p.pointerId)||!Number.isFinite(p.timeStamp)||p.altKey||p.ctrlKey||p.metaKey||p.shiftKey))return;
    drag={id:p.pointerId,kind:p.pointerType,x:p.clientX,y:p.clientY,moved:false,mode:pick?.ruler?'ruler':pick?.clock?'clock':pick?'undecided':'orbit',original:pick?.ruler?{...rulerSetting}:null,
      pick,rodPath:!!pick&&!pick.clock&&!pick.ruler,lastStamp:Number.isFinite(p.timeStamp)?p.timeStamp:null,startHeight:q.params.rodCm,slop:p.pointerType==='touch'?6:4,sameSurface(){
        const s=canvas.getBoundingClientRect();return !document.hidden&&!canvas.hidden&&s.left===rect.left&&s.top===rect.top&&s.width===rect.width&&s.height===rect.height;
      }};
    try{canvas.setPointerCapture(p.pointerId);}catch(_){}
    // A rod height is a measurement condition, not a camera preview.
    // Never arm an edit (which changes the measurement group) unless the
    // browser actually granted this specific canvas pointer ownership.
    if(pick&&canvas.hasPointerCapture?.(p.pointerId)!==true)releaseOrbit();
  });
  function moveGrip(p,endpoint=false){
    if(!drag||drag.id!==p.pointerId){
      if(!endpoint&&!drag&&p.pointerType==='mouse'&&stage&&presented&&canvas.style)
        canvas.style.cursor=pickRuler(q,p.clientX,p.clientY)?'grab':pickTime(q,p.clientX,p.clientY)?'pointer':pickRod(q,p.clientX,p.clientY)?'ns-resize':'';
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
      if(drag.mode==='ruler'){
        if(endpoint?p.buttons!==0:(p.buttons!==1||(p.button!==undefined&&p.button!==-1&&p.button!==0))){releaseOrbit();return;}
        if(!drag.moved&&Math.hypot(x,y)<drag.slop){if(endpoint){drag.commitRuler=true;drag.rulerTap=true;}return;}
        const next=drag.pick.sample(p.clientX,p.clientY);if(!next){releaseOrbit();return;}
        drag.moved=true;rulerSetting=next;if(canvas.style)canvas.style.cursor='grabbing';if(endpoint){drag.commitRuler=true;syncRulerLabel();}draw();return;
      }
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
        else return; // No accidental condition edit on a diagonal tap.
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
  // The rod/orbit boundary belongs to the first qualifying physical sample,
  // not the final coordinate of a coalesced delivery. Validate the whole
  // packet before any measurement can switch the teacher's visible observations.
  function moveGripPath(p,endpoint=false){
    const d=drag,clock=d?.mode==='clock';
    if((!d?.rodPath&&!clock)||d.id!==p.pointerId){moveGrip(p,endpoint);return;}
    const time=Number.isFinite(p.timeStamp)?p.timeStamp:null;
    const valid=(s,up)=>s&&s.pointerId===d.id&&s.pointerType===d.kind&&s.isPrimary===true&&
      Number.isFinite(s.clientX)&&Number.isFinite(s.clientY)&&
      (!clock||(Number.isFinite(s.timeStamp)&&!s.altKey&&!s.ctrlKey&&!s.metaKey&&!s.shiftKey))&&
      (up?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===-1||s.button===0||s.button===undefined));
    if(!valid(p,endpoint)||!canvas.hasPointerCapture?.(d.id)||!presented||!d.sameSurface()||
      (d.pick&&!d.pick.valid(q))||(p.timeStamp!==undefined&&time===null)){releaseOrbit();return;}
    if(time!==null&&d.lastStamp!==null&&time<d.lastStamp)return;
    let samples;try{samples=p.getCoalescedEvents?.()??[];}catch(_){releaseOrbit();return;}
    if(!Array.isArray(samples)||samples.length&&time===null){releaseOrbit();return;}
    let previous=-Infinity;const path=[];
    for(const s of samples){
      const up=endpoint&&s?.button===0&&s?.buttons===0&&s?.timeStamp===time&&s.clientX===p.clientX&&s.clientY===p.clientY;
      if(!valid(s,up)||(!up&&s.button!==-1&&s.button!==0)||!Number.isFinite(s.timeStamp)||s.timeStamp<previous||s.timeStamp>time){releaseOrbit();return;}
      previous=s.timeStamp;
      if((d.lastStamp===null||s.timeStamp>=d.lastStamp)&&!up)path.push(s);
    }
    const last=path.at(-1);
    if(!last||endpoint||last.timeStamp!==time||last.clientX!==p.clientX||last.clientY!==p.clientY)path.push(p);
    if(time!==null)d.lastStamp=time;
    // The clock already uses the terminal position. Authenticate its whole
    // coalesced delivery first, without inventing intermediate time changes.
    if(clock){moveGrip(p,endpoint);return;}
    for(const s of path){
      if(drag!==d)break;
      moveGrip(s,endpoint&&s===p);
    }
  }
  canvas.addEventListener('pointermove',p=>moveGripPath(p));
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,p=>{
    if(!drag||drag.id!==p.pointerId)return;
    // A lost event for an earlier grip may arrive after a fresh capture.
    if(name==='lostpointercapture'&&canvas.hasPointerCapture?.(p.pointerId))return;
    if(name==='pointerup'&&drag.mode==='clock'&&Number.isFinite(p.timeStamp)&&drag.lastStamp!==null&&
      p.timeStamp<drag.lastStamp&&canvas.hasPointerCapture?.(p.pointerId)===true)return;
    if(name==='pointerup'&&drag?.id===p.pointerId&&(drag.pick||drag.rodPath))moveGripPath(p,true);
    const refit=name==='pointerup'&&['rod','clock'].includes(drag?.mode)&&stage&&presented&&
      ['rod','tip'].some(k=>stage.project?.(k)?.visible===false);
    const tapCase=name==='pointerup'&&drag?.mode==='ruler'&&drag.commitRuler&&drag.rulerTap&&p.pointerType==='touch';
    if(name==='pointercancel')recentRulerTap=null;
    releaseOrbit(name==='pointerup'&&drag?.mode==='ruler'&&drag.commitRuler===true);
    if(tapCase)rulerTouchTap(p);
    if(refit){reframe++;draw();}
  });
  canvas.addEventListener('blur',releaseOrbit);
  globalThis.addEventListener?.('blur',()=>{pausePlayback();releaseOrbit();});
  globalThis.addEventListener?.('pagehide',()=>{pausePlayback();releaseOrbit();});
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden){pausePlayback();releaseOrbit();}draw();});
  canvas.addEventListener('keydown',p=>{
    if(p.key==='Escape'&&playback){p.preventDefault();pausePlayback();return;}
    if(!stage||p.defaultPrevented||p.isComposing||p.altKey||p.ctrlKey||p.metaKey)return;
    if(p.key==='Escape'&&drag?.mode==='ruler'){p.preventDefault();releaseOrbit();draw();return;}if((p.key==='r'||p.key==='R')&&rulerOpen){p.preventDefault();focusRuler();return;}if(p.key==='Escape'&&rulerFocus){p.preventDefault();leaveRulerFocus(true);draw();return;}
    const moves={ArrowLeft:[-inc,0],ArrowRight:[inc,0],ArrowUp:[0,inc],ArrowDown:[0,-inc]};
    if(p.key==='Home'){p.preventDefault();fixed('front',false);}
    else if(moves[p.key]){p.preventDefault();releaseOrbit();turn(...moves[p.key]);}
    else if(['+','=','-'].includes(p.key)){p.preventDefault();zoom(p.key==='-'?-.15:.15);}
  });
  canvas.addEventListener('webglcontextlost',p=>{p.preventDefault();pausePlayback();fallback(true);});
  canvas.addEventListener('webglcontextrestored',()=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(install);else setTimeout(install,0);});
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(draw);ro.observe(viewport);ro.observe(canvas);}
  showRecords();labels();install();
})();
