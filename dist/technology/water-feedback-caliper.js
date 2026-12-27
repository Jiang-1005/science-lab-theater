/* Removable deadband scale on the feedback ruler. All dimensions in cm.
 * Mount on the existing stop clip and restart carriage in the same scene. */
(function(root){
  'use strict';
  function build({T,g,cube,mesh,plane,own,tex,basic,alloy,text,register,flag,renderer,cam,scene,canvas}){
    const scale=g(register,'band-scale'),slide=g(flag,'band-slide');
    const steel=alloy('#9bbdbd'),dark=alloy('#203e4a'),plum=alloy('#8c335e',.09);
    const orange=alloy('#b96321',.12),gripInk=basic('#ffd6e7');
    // The front stock sits clear of the blue water cursor. It is attached
    // to the orange jaw at zero, not to the water or the sensing head.
    cube(scale,3.74,7.2,.23,dark,0,-2.18,.425,.095).name='band-gauge-stock';
    const plate=plane(scale,3.54,7,basic('#fff',{map:tex(708,1400,(ctx,w,h)=>{
      ctx.fillStyle='#fffbed';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#e5efec';ctx.fillRect(0,0,w,184);
      text(ctx,'回差  cm',w/2,94,102,'#1b4850',w-60);
      // The printed top is 1.32 cm above the stop. Each 200 texels = 1 cm.
      for(let i=0;i<=20;i++){
        const y=264+i*50,major=i%4===0;
        ctx.fillStyle=i===0?'#a7511a':'#163d45';
        const length=major?231:i%2?68:122,thick=major?16:9;
        ctx.fillRect(w-27-length,y-thick/2,length,thick);
        if(major)text(ctx,String(i/4),309,y,121,ctx.fillStyle,165);
      }
      ctx.fillStyle='#b5ccca';ctx.fillRect(149,242,8,1044);
      ctx.fillStyle='#782f57';ctx.fillRect(149,464,10,800);
      text(ctx,'可',78,758,87,'#782f57',107);text(ctx,'调',78,880,87,'#782f57',107);
    })}),0,-2.18,.545);
    plate.name='band-graduations';
    const shape=new T.Shape();
    shape.moveTo(1.63,0);shape.lineTo(2.22,.36);shape.lineTo(3.97,.36);
    shape.lineTo(3.97,-.36);shape.lineTo(2.22,-.36);shape.closePath();
    const wedge=own(new T.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:false}));
    function index(parent,color,label){
      mesh(parent,wedge,color,0,0,.60).name='band-'+label+'-index';
      plane(parent,.94,.60,basic('#fff',{map:tex(282,180,(ctx,w,h)=>{
        ctx.fillStyle=parent===scale?'#914215':'#77294f';ctx.fillRect(0,0,w,h);
        text(ctx,parent===scale?'停':'启',w/2,h/2,145,'#fff',w-15);
      })}),2.69,0,.746);
    }
    index(scale,orange,'stop');index(slide,plum,'restart');
    cube(scale,.53,.60,.35,steel,3.72,0,.443,.03);
    cube(scale,1.34,.23,.19,steel,2.35,.05,.49);
    cube(slide,.51,.77,.50,steel,3.52,-1.38,.54,.04);
    cube(slide,.57,.96,.14,plum,3.59,-.66,.67,.06);
    const handle=cube(slide,1.67,2.03,.52,plum,3.26,-1.43,.92,.17);
    handle.name='band-grip';
    for(let j=-2;j<=2;j++)cube(slide,1.05,.065,.072,gripInk,3.26,-1.43+j*.232,1.202,.03).name='band-knurl';
    const ray=new T.Raycaster();
    let ticket=null,pending=null;
    function activate(enabled){
      ticket=pending=null;
      scale.visible=slide.visible=enabled;
    }
    function aim(view,aspect){
      const center=register.getWorldPosition(new T.Vector3()).add(new T.Vector3(.20,-3.31,.62));
      const pose=root.BuoyancyOrbit.pose(view,center.toArray(),190);
      cam.position.fromArray(pose.position);cam.up.fromArray(pose.up);cam.lookAt(center);
      const f=Math.max(5.14,4.56/aspect)/Math.max(.71,Math.min(2.55,view.zoom));
      cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;
      cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
    }
    // A pass that merely increments Three's counter cannot authorize a
    // measurement. Require this mesh, this view and the original framebuffer.
    function matches(t){
      return t&&t.frame===renderer.info.render.frame&&renderer.domElement===canvas&&
        renderer.getContext()===t.gl&&!t.gl.isContextLost()&&renderer.getRenderTarget()===null&&
        t.gl.getParameter(t.gl.FRAMEBUFFER_BINDING)===null&&
        canvas.width===t.w&&canvas.height===t.h&&t.gl.drawingBufferWidth===t.w&&t.gl.drawingBufferHeight===t.h&&
        t.camera.equals(cam.matrixWorld)&&t.projection.equals(cam.projectionMatrix)&&
        t.grip.equals(handle.matrixWorld)&&t.scale.equals(plate.matrixWorld)&&slide.visible&&scale.visible;
    }
    function prepare(snapshot){
      scene.updateMatrixWorld();
      pending={snapshot,frame:renderer.info.render.frame+1,camera:cam.matrixWorld.clone(),
        projection:cam.projectionMatrix.clone(),grip:handle.matrixWorld.clone(),scale:plate.matrixWorld.clone(),
        gl:renderer.getContext(),w:canvas.width,h:canvas.height,parts:0};
    }
    for(const part of [handle,plate]){
      part.onAfterRender=function(r,s,c,geometry,material){
        if(r===renderer&&s===scene&&c===cam&&this===part&&geometry===part.geometry&&material===part.material&&matches(pending)){
          pending.parts|=part===handle?1:2;
        }
      };
    }
    function row(t){
      const gl=t.gl,data=new Uint8Array(t.w*4);
      gl.readPixels(0,t.h>>1,t.w,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return gl.getError()===gl.NO_ERROR&&data.some((v,i)=>v!==data[i%4])?data:null;
    }
    function finish(){
      const t=pending;pending=null;
      if(t?.parts!==3||!matches(t)||!renderer.info.render.triangles)return;
      t.row=row(t);if(!t.row)return;
      ticket=t;
      requestAnimationFrame(()=>{if(ticket===t)t.visible=true});
    }
    function exposed(x,y){
      if(document.hidden||!canvas.isConnected||document.elementFromPoint(x,y)!==canvas||
        canvas.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})===false)return false;
      for(let n=canvas;n;n=n.parentElement){
        const s=getComputedStyle(n);
        if(n.hidden||n.inert||s.visibility!=='visible'||s.display==='none'||Number(s.opacity)<.05||
          s.transform!=='none'||s.scale&&s.scale!=='none'||s.rotate&&s.rotate!=='none')return false;
      }
      const f=window.frameElement;
      if(!f)return true;
      const b=f.getBoundingClientRect();
      return f.ownerDocument.elementFromPoint(b.left+f.clientLeft+x,b.top+f.clientTop+y)===f;
    }
    function begin(x,y,snapshot){
      const box=canvas.getBoundingClientRect(),first=ticket;
      function valid(requireVisible=false){
        const t=ticket,b=canvas.getBoundingClientRect();
        if(!t||t.snapshot!==snapshot||requireVisible&&!t.visible||!matches(t)||
          !t.camera.equals(first.camera)||!t.projection.equals(first.projection)||!exposed(x,y)||
          !['left','top','width','height'].every(k=>Math.abs(b[k]-box[k])<.02))return false;
        return row(t)?.every((v,i)=>v===t.row[i])===true;
      }
      if(!valid(true))return null;
      ray.setFromCamera({x:2*(x-box.left)/box.width-1,y:1-2*(y-box.top)/box.height},cam);
      if(ray.ray.direction.z>-.16)return null;
      const hit=ray.intersectObject(scene,true).find(({object:o})=>{
        if(!o.isMesh||!o.material.visible)return false;
        for(let n=o;n;n=n.parent)if(!n.visible)return false;
        return o.name.startsWith('tank-glass-')||!o.material.transparent&&o.material.depthWrite!==false;
      });
      if(hit?.object.parent!==slide)return null;
      const base=handle.getWorldPosition(new T.Vector3()),a=base.clone().project(cam);
      const b=base.add(new T.Vector3(0,-1,0)).project(cam);
      const dx=(b.x-a.x)*box.width/2,dy=(a.y-b.y)*box.height/2,sq=dx*dx+dy*dy;
      if(sq<25)return null;
      function sample(u,v){
        if(!exposed(u,v))return null;
        const delta=((u-x)*dx+(v-y)*dy)/sq;
        // Quarter-centimetre graduations. Retain any exact typed value
        // through a round trip back to the original position.
        if(Math.abs(delta)<.125)return snapshot.paramsExact.band;
        return String(Math.min(5,Math.max(1,Math.round((snapshot.params.band+delta)*4)/4)));
      }
      return {valid,sample};
    }
    return {activate,aim,prepare,finish,begin};
  }
  // Exact strings from the core avoid making a rounded threshold look
  // like a sample of the water surface.
  function threshold(target,band){
    const [a,x='']=target.split('.'),[b,y='']=band.split('.'),n=Math.max(x.length,y.length);
    const z=BigInt(a+x.padEnd(n,'0'))-BigInt(b+y.padEnd(n,'0'));
    if(!n)return String(z);
    const digits=String(z).padStart(n+1,'0'),tail=digits.slice(-n).replace(/0+$/,'');
    return digits.slice(0,-n)+(tail?'.'+tail:'');
  }
  function bind(canvas,{can,owner,begin,render,commit,stopOrbit}){
    let drag=null,generation=0;
    function release(d){
      try{if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)}catch{}
    }
    function cancel(redraw=true){
      ++generation;
      const d=drag;if(!d)return;
      drag=null;release(d);
      if(redraw&&!d.starting)render();
    }
    function batch(e,d){
      let time=d.time;
      try{
        for(const s of e.getCoalescedEvents?.()??[]){
          if(s.pointerId!==d.id||s.pointerType!==d.type||!s.isPrimary||s.buttons!==1||
            ![-1,0].includes(s.button)||!(time<=s.timeStamp&&s.timeStamp<=e.timeStamp)||
            !Number.isFinite(s.clientX)||!Number.isFinite(s.clientY))return false;
          // The existing physical lease also rejects a sample outside the
          // exposed canvas. Coalescing must not hide that lost path.
          if(d.grip.sample(s.clientX,s.clientY)===null)return false;
          time=s.timeStamp;
        }
      }catch{return false}
      return true;
    }
    const valid=d=>drag===d&&owner()===d.base&&can()&&d.grip.valid();
    function down(e){
      if(drag||!can()||e.button!==0||e.buttons!==1||!e.isPrimary||e.ctrlKey||e.altKey||e.metaKey||
         !['mouse','pen','touch'].includes(e.pointerType))return;
      const epoch=generation,base=owner(),grip=begin(e.clientX,e.clientY,base);
      if(!grip)return;
      e.preventDefault();e.stopImmediatePropagation();
      // Orbit cancellation and capture can synchronously leave and restore the
      // page. A matching pose on return must not revive the previous press.
      const current=()=>owner()===base&&can()&&grip.valid(true)&&generation===epoch;
      stopOrbit();
      if(!current()||drag)return;
      const d=drag={base,grip,id:e.pointerId,type:e.pointerType,time:e.timeStamp,value:base.paramsExact.band,starting:true};
      try{
        canvas.setPointerCapture(d.id);
        if(!canvas.hasPointerCapture(d.id)||!current()||drag!==d)return;
        d.starting=false;
      }catch{return}
      finally{
        if(d.starting){
          if(drag===d)drag=null;
          if(drag?.id!==d.id)release(d);
        }
      }
      canvas.focus({preventScroll:true});
    }
    function slide(e,up){
      const d=drag;if(!d||d.ending||e.pointerId!==d.id)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(d.starting||!e.isPrimary||e.pointerType!==d.type||e.timeStamp<d.time||!canvas.hasPointerCapture(d.id)||
        (up?e.buttons!==0||e.button!==0:e.buttons!==1||![-1,0].includes(e.button))||
        !batch(e,d)||!valid(d)){cancel();return}
      d.time=e.timeStamp;
      const exact=d.grip.sample(e.clientX,e.clientY);
      if(exact===null){cancel();return}
      if(d.value!==exact){
        d.value=exact;render();
        if(!valid(d)){cancel();return}
      }
      if(!up)return;
      d.ending=true;release(d);
      if(d.value===d.base.paramsExact.band){cancel();return}
      requestAnimationFrame(()=>{
        if(d!==drag)return;
        if(!valid(d)||!d.grip.valid(true)){cancel();return}
        drag=null;commit(d.value);
      });
    }
    canvas.addEventListener('pointerdown',down);
    canvas.addEventListener('pointermove',e=>slide(e,false));
    canvas.addEventListener('pointerup',e=>slide(e,true));
    window.addEventListener('pointerdown',e=>{
      if(drag){cancel();if(e.target===canvas){e.preventDefault();e.stopImmediatePropagation()}}
    },true);
    window.addEventListener('pointercancel',e=>{if(e.pointerId===drag?.id)cancel()},true);
    window.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.id&&!drag.ending)cancel()},true);
    window.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){cancel();e.preventDefault()}},true);
    for(const type of ['blur','resize','pagehide'])window.addEventListener(type,()=>cancel());
    for(const type of ['fullscreenchange','visibilitychange','input','change','submit'])document.addEventListener(type,()=>cancel(),true);
    canvas.addEventListener('blur',()=>cancel());
    canvas.addEventListener('webglcontextlost',()=>cancel(false));
    document.addEventListener('click',e=>{
      if(drag&&e.target!==canvas){cancel();e.preventDefault();e.stopImmediatePropagation()}
    },true);
    return {cancel,get busy(){return !!drag},get preview(){return drag?.value}};
  }
  root.WaterFeedbackCaliper=Object.freeze({build,bind,threshold});
})(globalThis);
