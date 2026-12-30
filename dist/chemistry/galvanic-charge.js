/* Ideal steady window. The existing solver owns I, F and the electron count.
 * This comparison never consumes a reagent, mutates the journal or integrates
 * the decorative direction markers in the circuit. */
((root)=>{
  'use strict';
  function sample(q,time){
    if(!q?.ok||!Number.isInteger(time)||time<0||time>60)return null;
    const amount=q.current*time,electrons=amount*1e6/q.constants.F;
    const extent=electrons/q.constants.electronCount;
    return Object.freeze({q,time,load:q.params.load,current:q.current,amount,electrons,zinc:extent,copper:extent});
  }
  function compare(now,pinned){
    // Keep the same scale throughout each time sweep and for both samples.
    const maxI=Math.max(now.current,pinned?.current??0);
    const limit=maxI*60*1e6/now.q.constants.F>100?700:100;
    return {now,pinned,limit};
  }
  if(typeof module==='object'&&module.exports){module.exports={sample,compare};return;}
  function mount(panel,apply){
    if(!panel)return null;
    const by=k=>document.getElementById('gc-charge-'+k),canvas=by('canvas'),rows={};
    const label=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    const number=x=>Number(x.toPrecision(6)).toString();
    let model=null,stage,dirty=false,tilt=false,alive=true,drag=null;
    const enabled=()=>model&&alive&&!document.hidden&&panel.open&&!dirty;
    for(const [key,name] of [['current','电流 / A'],['amount','电荷量 / C'],['electrons','电子 / µmol'],['zinc','锌氧化 / µmol'],['copper','铜析出 / µmol']]){
      const tr=document.createElement('tr'),th=document.createElement('th');
      th.scope='row';th.textContent=name;tr.append(th);
      rows[key]=['now','pin'].map(s=>{const cell=document.createElement('td');cell.id='gc-charge-'+s+'-'+key;tr.append(cell);return cell;});
      by('rows').append(tr);
    }
    let generation=0;
    function end(){
      const old=drag;drag=null;
      if(old&&canvas.hasPointerCapture(old.id))canvas.releasePointerCapture(old.id);
    }
    function paint(state){
      if(!enabled())return false;
      canvas.hidden=false;
      try{
        if(stage===undefined)stage=root.GalvanicChargeStage?.create(canvas)??null;
        return !!stage?.show(state,tilt);
      }catch{
        stage?.destroy();stage=null;return false;
      }
    }
    function show(drawn=false){
      if(!model||!panel.open||!alive||document.hidden)return;
      const {now,pinned,limit}=model;
      const ok=!dirty&&(drawn||paint(model));
      if(!ok){end();stage?.revoke();}
      canvas.hidden=!ok;by('angle').hidden=!ok;
      by('angle').setAttribute('aria-pressed',String(tilt));
      label(by('hint'),dirty?'先应用参数或恢复示例，换算尺暂时停用。':ok?
        '拖动两个滑块。三行共用 0–'+limit+' µmol 刻度，按 60 秒最大值自动换挡。'+(pinned?'橙色线是定格位置。':''):
        '三维尺暂不可用，可用滑条和表格比较。');
      for(const k of ['load','time']){
        by(k).disabled=dirty;by(k).value=String(now[k]);
        const value=k==='load'?now.q.paramsExact.load+' Ω':now.time+' s';
        by(k).setAttribute('aria-valuetext',value);
        label(by(k==='load'?'r':'t'),value);
      }
      by('pin').disabled=dirty||!now.q.conducting||!now.time;
      by('clear').disabled=!pinned;
      label(by('state'),dirty?'草稿未应用':!now.q.conducting?'回路未通，稳态转移量为零':
        now.time+' s 内的电荷量 ≈ '+number(now.amount)+' C');
      for(const [key,items] of Object.entries(rows)){
        label(items[0],dirty?'—':number(now[key]));
        label(items[1],pinned?number(pinned[key]):'—');
      }
      const p=pinned?.q.paramsExact;
      label(by('source'),pinned?'定格 '+pinned.time+' s · 外载 '+p.load+' Ω · 内阻 '+p.internal+' Ω · Zn²⁺ '+p.zinc+'、Cu²⁺ '+p.copper+' mol/L':'');
    }
    function sync(q,pending){
      if(q===model?.now.q&&pending===dirty)return;
      end();dirty=pending;model=compare(sample(q,model?.now.time??30),model?.pinned??null);show();
    }
    function change(key,value,physical=false){
      if(!enabled())return;
      const {q,time}=model.now;
      const next=key==='load'?root.GalvanicCellCore.solve({...q.paramsExact,load:value}):q;
      if(!next.ok)return;
      const now=sample(next,key==='time'?Number(value):time);
      if(!now||now.time===time&&next.paramsExact.load===q.paramsExact.load)return;
      const candidate=compare(now,model.pinned);
      // Never commit a drag whose new slider position was not drawn.
      if(physical&&!paint(candidate)){end();show();return;}
      model=candidate;
      if(next!==q)apply(q,next);
      show(physical);
    }
    for(const key of ['load','time'])by(key).addEventListener('input',e=>{end();change(key,e.target.value);});
    by('angle').addEventListener('click',()=>{if(enabled()){end();tilt=!tilt;show();}});
    by('pin').addEventListener('click',()=>{
      if(!enabled()||!model.now.q.conducting||!model.now.time)return;
      end();model=compare(model.now,model.now);show();
    });
    by('clear').addEventListener('click',()=>{
      if(!alive||!panel.open||!model)return;
      end();model=compare(model.now,null);show();
    });
    const modified=e=>e.ctrlKey||e.altKey||e.metaKey||e.shiftKey;
    const timed=(p,lo,hi)=>Number.isFinite(p.clientX)&&Number.isFinite(p.clientY)&&
      Number.isFinite(p.timeStamp)&&lo<=p.timeStamp&&p.timeStamp<=hi;
    canvas.addEventListener('pointerdown',e=>{
      if(drag){end();return;}
      if(!enabled()||!stage||canvas.hidden||!e.isPrimary||modified(e)||e.button!==0||e.buttons!==1||
         !Number.isFinite(e.pointerId)||!timed(e,0,performance.now()))return;
      const source=model,surface=stage,grip=stage.grip(source,e.clientX,e.clientY);
      if(!grip)return;
      const owner={grip,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,last:e.timeStamp,generation};
      // Capture can synchronously retire the page or replace the drawing.
      // Reserve the contact first, but do not accept movement until rechecked.
      drag=owner;
      try{
        canvas.setPointerCapture(owner.id);
        owner.armed=canvas.hasPointerCapture(owner.id)&&drag===owner&&owner.generation===generation&&
          enabled()&&!canvas.hidden&&stage===surface&&model===source&&grip.move(source,owner.x,owner.y)!==null;
      }catch{owner.armed=false;}
      if(!owner.armed||drag!==owner){
        if(drag===owner)end();
        else if(drag?.id!==owner.id&&canvas.hasPointerCapture(owner.id))canvas.releasePointerCapture(owner.id);
        return;
      }
      e.preventDefault();
    });
    function authorized(e,owner,up){
      const allowed=p=>p.pointerId===owner.id&&p.pointerType===owner.type&&p.isPrimary===true&&!modified(p)&&
        (up?p.buttons===0&&p.button===0:p.buttons===1&&(p.button===-1||p.button===0));
      // Include the previous event and the ordinary endpoint in the bounds.
      // Equal timestamps are legitimate at reduced clock resolution.
      let last=owner.last;
      if(!allowed(e)||!timed(e,last,performance.now()))return false;
      try{
        if(e.getCoalescedEvents!==undefined){
          for(const sample of e.getCoalescedEvents()){
            if(!allowed(sample)||!timed(sample,last,e.timeStamp))return false;
            last=sample.timeStamp;
          }
        }
      }catch{return false;}
      return true;
    }
    function move(e,up){
      const owner=drag;
      if(!owner||owner.id!==e.pointerId)return;
      if(!owner.armed||!authorized(e,owner,up)||drag!==owner||!enabled()||!canvas.hasPointerCapture(owner.id)){
        if(drag===owner)end();
        return;
      }
      owner.last=e.timeStamp;
      const value=owner.grip.move(model,e.clientX,e.clientY);
      if(value===null){end();show();return;}
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return;
      drag.moved=true;change(drag.grip.key,value,true);
    }
    canvas.addEventListener('pointermove',e=>move(e,false));
    canvas.addEventListener('pointerup',e=>{move(e,true);if(drag?.id===e.pointerId)end();});
    for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(drag?.id===e.pointerId)end();});
    function reset(){generation++;end();stage?.revoke();if(alive&&!document.hidden&&panel.open)show();else canvas.hidden=true;}
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();end();stage?.destroy();stage=null;show();});
    canvas.addEventListener('webglcontextrestored',()=>{stage=undefined;reset();});
    panel.addEventListener('toggle',reset);
    root.addEventListener('blur',end);
    root.addEventListener('pagehide',()=>{alive=false;reset();});
    root.addEventListener('pageshow',()=>{alive=true;reset();});
    document.addEventListener('visibilitychange',reset);
    if(root.ResizeObserver)new ResizeObserver(()=>{if(enabled()&&!canvas.hidden)reset();}).observe(canvas);
    else root.addEventListener('resize',reset);
    return {sync,hasActiveContact:()=>!!drag};
  }
  root.GalvanicCharge=Object.freeze({mount});
})(globalThis);
