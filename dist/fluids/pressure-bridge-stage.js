/* A centimetre in this apparatus is one scene unit. The two open tanks
 * show the same block at two times, each with the SAME free-surface datum.
 * Pressure calculations and the exact clearance check belong to the core. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PressureBridgeStage=api;
})(globalThis,function(root){
  'use strict';
  const stations=[-11.75,11.75],depth=18,datum=0;
  function buildApparatus(T,parent,makeCanvas){
    const apparatus=new T.Group(),assets=new Set(),keep=o=>(assets.add(o),o);
    apparatus.name='hydrostatic-comparison';parent.add(apparatus);
    const put=(p,m,name,x,y,z)=>{
      m.name=name;m.position.set(x,y,z);p.add(m);return m;
    };
    const finish=(color,options={})=>keep(new T.MeshPhongMaterial({color,shininess:32,...options}));
    const plain=(color,options={})=>keep(new T.MeshBasicMaterial({color,...options}));
    const clear=(color,opacity)=>plain(color,{transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
    const unit=keep(new T.BoxGeometry(1,1,1)),tile=keep(new T.PlaneGeometry(1,1));
    function block(p,name,m,x,y,z,w,h,d){
      const b=put(p,new T.Mesh(unit,m),name,x,y,z);b.scale.set(w,h,d);return b;
    }
    function pane(p,name,m,x,y,z,w,h,rx=0,ry=0){
      const b=put(p,new T.Mesh(tile,m),name,x,y,z);
      b.scale.set(w,h,1);b.rotation.set(rx,ry,0);return b;
    }
    function texture(w,h,draw){
      const c=makeCanvas();c.width=w;c.height=h;
      draw(c.getContext('2d'),w,h);
      const tex=keep(new T.CanvasTexture(c));
      if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=4;return tex;
    }
    const base=finish(0x284651),rim=finish(0x90c6cb),white=finish(0xfbf6e2),
      brass=finish(0xe8ae5c),slate=finish(0x28545d),glass=clear(0xa8d7dc,.09),
      liquid=clear(0x49b9dc,.13),level=clear(0x38bad6,.28),
      datumInk=plain(0x12879e),topInk=plain(0xb44c1d),bottomInk=plain(0x066958);
    const scale=plain(0xffffff,{map:texture(256,2048,(c,w,h)=>{
      c.fillStyle='#143e4b';c.fillRect(0,0,w,h);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 190px Arial';
      for(let i=0;i<=36;i++){
        const y=(1+i/2)*h/20,major=i%6===0,l=major?83:i%2?26:51;
        c.fillStyle=i?'#fffcdf':'#83edff';
        // Increase the physical ink weight, not the half-centimetre pitch.
        c.fillRect(w-l,y-(major?10:7),l,major?20:14);
        if(major){
          if(i===36){
            // The original plinth covers ink below the tank-floor datum.
            // Seat the terminal number just ABOVE the unchanged 18 cm line.
            // Extend that same line under the end number to disambiguate it
            // from the unnumbered 17 and 17.5 cm graduations.
            c.textBaseline='alphabetic';c.fillText('18',81,y-16,154);
            c.textBaseline='middle';c.fillRect(12,y-4,w-l-12,8);
          }else c.fillText(String(i/2),81,y+3,154);
        }
      }
    })});
    const lid=texture(512,512,()=>{}),upper=finish(0xffffff,{map:lid}),lower=finish(0x288876);
    const faces=[finish(0xd59450),finish(0xd59450),upper,lower,finish(0xeab568),finish(0xeab568)];
    const samples=[],hits=[],knobInk=finish(0xef6926),handleFace=plain(0xffffff,{map:texture(192,192,(c,w,h)=>{
      c.fillStyle='#bf4316';c.fillRect(0,0,w,h);c.fillStyle='#fff8df';
      c.beginPath();
      for(const [x,y] of [[96,10],[155,76],[115,76],[115,116],[155,116],[96,182],[37,116],[77,116],[77,76],[37,76]])c.lineTo(x,y);
      c.closePath();c.fill();
    })});
    const pad=keep(new T.CylinderGeometry(.72,.72,.46,32));
    const footCollar=keep(new T.CylinderGeometry(.83,.83,.16,32));
    const head=keep(new T.CylinderGeometry(.22,.22,.095,24));
    const floor=finish(0xffffff,{map:texture(768,768,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);
      g.addColorStop(0,'#b2d9dc');g.addColorStop(1,'#fcffef');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#98c5c4';
      for(let i=1;i<9;i++){c.fillRect(i*w/9,0,1,h);c.fillRect(0,i*h/9,w,1);}
    })});
    for(const [i,x] of stations.entries()){
      const p=put(apparatus,new T.Group(),i?'after':'before',x,datum,0);
      for(const a of [-1,1])for(const b of [-1,1]){
        put(p,new T.Mesh(pad,base),'foot',a*8.15,-18.99,b*7.65);
        put(p,new T.Mesh(footCollar,rim),'collar',a*8.15,-18.87,b*7.65);
        const u=a*10.2,v=b*7.65;
        put(p,new T.Mesh(head,brass),'retainer',u,-18.15,v);
        block(p,'slot',slate,u,-18.10,v,.285,.01,.056);
        block(p,'bottom-seal',slate,a*9.08,-17.98,b*9.08,.34,.32,.34);
        block(p,'corner',rim,a*9.06,-8.5,b*9.06,.13,19,.13);
      }
      block(p,'plinth',base,0,-18.50,0,22.6,.66,19.15);
      block(p,'floor',[rim,rim,floor,white,rim,rim],0,-18.1,0,18.4,.2,18.4);
      block(p,'brass-inlay',brass,0,-18.43,9.59,21.8,.096,.05);
      for(const sign of [-1,1]){
        // The free surface is a single horizontal boundary above the solid.
        // Only the outer interfaces of the liquid need to be drawn.
        for(const [axis,rot] of [[0,0],[1,Math.PI/2]]){
          pane(p,'wall',glass,axis?sign*9.12:0,-8.5,axis?0:sign*9.12,18,19,0,rot);
          pane(p,'liquid-boundary',liquid,axis?sign*9:0,-9,axis?0:sign*9,18,18,0,rot);
          for(const [y,m] of [[1,rim],[0,datumInk]])
            block(p,y?'lip':'waterline',m,axis?sign*9:0,y,axis?0:sign*9,axis ? .105 : 18.2,.09,axis?18.2:.105);
        }
      }
      pane(p,'surface',level,0,0,0,18,18,-Math.PI/2);
      // The depth scales and the two pairs of sight lines lie in the
      // central section, eliminating parallax with the centre of each face.
      block(p,'scale-support',slate,-10.19,-8.8,0,2.06,20.3,.32);
      pane(p,'depth-scale',scale,-10.19,-9,.165,2.05,20);
      const slab=block(p,'sample',faces,0,0,0,1,1,1);
      const guides=[topInk,bottomInk].map((m,j)=>block(p,j?'bottom-guide':'top-guide',m,0,0,.17,1,.085,.06));
      const item={slab,guides};samples.push(item);
      if(i){
        // The orange shoe slides on a separate external rail. It represents
        // a manipulation handle, not an immersed force sensor or a load.
        block(p,'slide-rail',slate,10.18,-8.5,0,.45,19.7,.4);
        for(const y of [-18,1.1])block(p,'rail-stop',brass,10.18,y,0,1.12,.4,.93);
        block(p,'rail-inlay',brass,10.18,-8.5,.21,.12,19.7,.028);
        const grip=put(p,new T.Group(),'lift',10.18,0,0);
        block(grip,'orange-grip',knobInk,0,0,.64,1.94,2.22,.85);
        pane(grip,'lift-mark',handleFace,0,0,1.071,1.56,1.78);
        for(const s of [-1,1])block(grip,'grip-cheek',knobInk,s*.59,0,-.12,.62,2.22,.74);
        item.handle=grip;
      }
    }
    // Transparent liquid and glass admit a ray. A rim, guide, plinth or
    // the other sample must intercept it before a hidden grip can claim it.
    apparatus.traverseVisible(o=>{
      if(o.isMesh&&!o.material.transparent)hits.push(o);
    });
    let side=null,dead=false;
    function sync(q){
      if(dead||q?.ok!==true||q.tankDepth!==depth)return false;
      const L=Math.sqrt(q.params.area);
      if(side!==L){
        side=L;
        const c=lid.image.getContext('2d'),w=lid.image.width;
        c.fillStyle='#ffdda0';c.fillRect(0,0,w,w);
        c.fillStyle='#b47936';
        // Anchor a one-centimetre grid to a real corner. A non-integral
        // side ends with a partial square rather than a rescaled tick.
        for(let i=1;i<L;i++){
          const u=i*w/L;
          // The same classroom grid has a readable model-space ink width
          // at every face size. Keep its centre at the exact whole cm mark.
          // Near the existing outer border preserve most of any previously
          // visible small partial cell instead of merging it into the ink.
          const half=Math.min(.06*w/L,1+Math.max(0,w-u-9.5)*.35);
          c.fillRect(0,u-half,w,2*half);c.fillRect(u-half,0,2*half,w);
        }
        c.strokeStyle='#a34b1a';c.lineWidth=9;c.strokeRect(4,4,w-8,w-8);
        lid.needsUpdate=true;
      }
      for(const [i,r] of [q.before,q.after].entries()){
        const item=samples[i],y=-(r.topDepth+r.bottomDepth)/2;
        item.slab.position.y=y;item.slab.scale.set(L,q.params.thickness,L);
        if(item.handle)item.handle.position.y=y;
        for(const [j,d] of [r.topDepth,r.bottomDepth].entries()){
          const line=item.guides[j],from=-9.16,to=-L/2;
          line.position.set((from+to)/2,-d,.17);line.scale.x=to-from;
        }
      }
      apparatus.updateMatrixWorld(true);return true;
    }
    function dispose(){
      if(dead)return;
      dead=true;apparatus.removeFromParent();assets.forEach(x=>x.dispose());assets.clear();
    }
    return {apparatus,samples,hits,sync,dispose};
  }
  function create(canvas,{move,preview,onOrbit,onMiss}){
    const T=root.THREE;
    if(!T?.WebGLRenderer)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});}catch(_){return null;}
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-25,25,14,-14,.1,180);
    scene.add(new T.HemisphereLight(0xf6fcff,0xd7e4e0,1.72));
    const sun=new T.DirectionalLight(0xfff3de,1.78);
    sun.position.set(-13,36,22);scene.add(sun);
    const rig=buildApparatus(T,scene,()=>root.document.createElement('canvas'));
    const aim=new T.Vector3(0,-8.94,0),ray=new T.Raycaster(),ndc=new T.Vector2();
    let yaw=.08,pitch=.28,drag=null,q=null,canMove=false,w=0,h=0,shown=null,dpr=0,away=false;
    const wrap=a=>a-Math.round(a/(2*Math.PI))*2*Math.PI;
    const same=(r,s)=>r.width===s.width&&r.height===s.height&&r.left===s.left&&r.top===s.top;
    const density=()=>Math.min(root.devicePixelRatio||1,2);
    function visible(r){
      return !away&&!root.document.hidden&&!canvas.hidden&&canvas.isConnected&&r.width>=30&&r.height>=30&&
        root.getComputedStyle(canvas).visibility==='visible'&&root.getComputedStyle(canvas).opacity!=='0';
    }
    const viewport=new T.Vector4();
    let pending=null;
    function matches(s){
      const gl=s.gl,v=renderer.getCurrentViewport(viewport);
      // r160 sizes the drawing buffer by flooring the logical setSize
      // dimensions times the renderer's actual pixel ratio.
      return s.width===Math.floor(Math.round(w)*dpr)&&s.height===Math.floor(Math.round(h)*dpr)&&
        renderer.domElement===canvas&&gl===renderer.getContext()&&gl.canvas===canvas&&!gl.isContextLost()&&
        canvas.width===s.width&&canvas.height===s.height&&renderer.getPixelRatio()===dpr&&
        gl.drawingBufferWidth===s.width&&gl.drawingBufferHeight===s.height&&
        v.x===0&&v.y===0&&v.z===s.width&&v.w===s.height&&
        renderer.getRenderTarget()===null&&!renderer.getScissorTest()&&
        renderer.info.render.frame===s.frame&&camera.matrixWorld.equals(s.eye)&&
        camera.matrixWorldInverse.equals(s.view)&&camera.projectionMatrix.equals(s.lens);
    }
    // A different scene can have thousands of triangles. Require both real
    // samples and the enclosing scene to finish in this same camera pass.
    for(const [i,item] of rig.samples.entries())item.slab.onAfterRender=(owner,world,eye)=>{
      if(pending&&owner===renderer&&world===scene&&eye===camera&&matches(pending))
        pending.samples|=1<<i;
    };
    scene.onAfterRender=(owner,world,eye)=>{
      if(pending)pending.done=owner===renderer&&world===scene&&eye===camera&&
        pending.samples===3&&matches(pending);
    };
    function current(model=q){
      const r=canvas.getBoundingClientRect(),s=shown;
      const ok=s?.done&&visible(r)&&s.q===model&&r.width===w&&r.height===h&&
        dpr===density()&&matches(s)&&renderer.info.render.triangles>0;
      if(!ok)shown=null;
      return !!ok;
    }
    function draw(model=q){
      shown=null;
      const r=canvas.getBoundingClientRect(),gl=renderer.getContext();
      if(!q||gl.isContextLost())return false;
      if(!visible(r))return null;
      if(w!==r.width||h!==r.height||dpr!==density()||
         canvas.width!==Math.floor(Math.round(w)*dpr)||canvas.height!==Math.floor(Math.round(h)*dpr)){
        w=r.width;h=r.height;dpr=density();
        renderer.setPixelRatio(dpr);
        renderer.setSize(Math.round(w),Math.round(h),false);
      }
      const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
      camera.position.set(70*sy*cp,70*sp,70*cy*cp).add(aim);
      // Carry a continuous up vector through both poles. Horizontal framing
      // and the left/right captions must also work behind the apparatus.
      camera.up.set(-sy*sp,cp,-cy*sp);camera.lookAt(aim);
      const cx=Math.abs(cy),sx=Math.abs(sy),reachX=23.25*cx+9.9*sx,
        reachY=11*Math.abs(cp)+(23.25*sx+9.9*cx)*Math.abs(sp);
      const half=Math.max(reachY,reachX*h/w)*1.036;
      camera.left=-half*w/h;camera.right=-camera.left;camera.top=half;camera.bottom=-half;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      const receipt={q:model,gl,eye:camera.matrixWorld.clone(),view:camera.matrixWorldInverse.clone(),
        lens:camera.projectionMatrix.clone(),width:Math.floor(Math.round(w)*dpr),
        height:Math.floor(Math.round(h)*dpr),frame:renderer.info.render.frame+1,samples:0,done:false};
      pending=receipt;
      try{renderer.render(scene,camera);}finally{pending=null;}
      if(!receipt.done||!same(r,canvas.getBoundingClientRect()))return false;
      shown=receipt;
      if(!current(model))return false;
      canvas.parentElement.dataset.reversed=String(cy<0);
      return true;
    }
    function release(){
      const d=drag;drag=null;
      if(d&&canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id);
      canvas.style.cursor='grab';
    }
    function cancel(){
      const d=drag;if(!d)return;
      release();
      if(d.sliding){
        rig.sync(q);preview(null);
        if(draw()===false)onMiss?.();
      }
    }
    function update(solution,enabled){
      cancel();q=solution;canMove=enabled;
      return rig.sync(q)&&draw();
    }
    function orient(where){
      cancel();
      yaw=where==='orbit' ? .08 : 0;
      pitch=where==='area'?1.17:where==='orbit' ? .28 : 0;
      draw();
    }
    function down(e){
      if(drag){cancel();return;}
      if(!current()||e.button!==0||!e.isPrimary||e.buttons!==1)return;
      const r=canvas.getBoundingClientRect();
      ndc.set(2*(e.clientX-r.left)/w-1,1-2*(e.clientY-r.top)/h);
      ray.setFromCamera(ndc,camera);
      const hit=ray.intersectObjects(rig.hits,false)[0]?.object,item=rig.samples[1];
      const sliding=hit===item.slab||hit?.parent===item.handle;
      const v=new T.Vector3(0,-1,0).project(camera),o=new T.Vector3(0,0,0).project(camera),px=(o.y-v.y)*h/2;
      // The vertical axis disappears when looking straight down. At this
      // angle use the keyboard or turn the apparatus before attempting a slide.
      if(sliding&&(!canMove||Math.abs(px)<2))return;
      try{canvas.setPointerCapture(e.pointerId);}catch(_){return;}
      if(!canvas.hasPointerCapture(e.pointerId))return;
      drag={id:e.pointerId,source:e.pointerType,sliding,x:e.clientX,y:e.clientY,r,yaw,pitch,px,value:null};
      canvas.style.cursor=sliding?'ns-resize':'grabbing';
    }
    function motion(e){
      const d=drag;
      if(!d||e.pointerId!==d.id)return;
      if(!e.isPrimary||e.pointerType!==d.source||!canvas.hasPointerCapture(d.id)||
         (e.type==='pointerup'?e.button!==0||e.buttons!==0:e.buttons!==1)||
         !current(d.value||q)||!same(canvas.getBoundingClientRect(),d.r)){cancel();return;}
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(d.sliding){
        const target=Math.abs(dy)<2?null:preview(q.params.lowering+dy/d.px);
        d.value=target;
        if(!target)preview(null);
        rig.sync(target||q);
      }else{
        yaw=wrap(d.yaw-dx*3.3/w);
        pitch=wrap(d.pitch+dy*3.3/h);
      }
      if(!draw(d.value||q)){
        cancel();
        if(!d.sliding)onMiss?.();
      }else if(!d.sliding&&(dx||dy))onOrbit?.();
    }
    function commit(target){
      // Only a submitted preview can replace the last applied data.
      if(target&&target.params.lowering!==q.params.lowering&&current(target)){
        q=target;move(target);
      }else{
        rig.sync(q);preview(null);
        if(draw()===false)onMiss?.();
      }
    }
    function up(e){
      if(e.pointerId!==drag?.id)return;
      motion(e);
      if(!drag)return;
      const {value,sliding}=drag;release();
      if(sliding)commit(value);
    }
    const events={pointerdown:down,pointermove:motion,pointerup:up,
      pointercancel:cancel,lostpointercapture:cancel,keydown:e=>{
        if(e.key==='Escape'){cancel();return;}
        if(!current(drag?.value||q)||e.ctrlKey||e.metaKey||e.altKey||!e.key.startsWith('Arrow'))return;
        const side=e.key==='ArrowLeft'||e.key==='ArrowRight',sign=e.key==='ArrowDown'||e.key==='ArrowRight'?1:-1;
        if(side||e.shiftKey){
          e.preventDefault();cancel();
          if(side)yaw=wrap(yaw+sign*Math.PI/12);
          else pitch=wrap(pitch-sign*Math.PI/12);
          if(draw())onOrbit?.();else onMiss?.();
        }else if(canMove&&!drag){
          e.preventDefault();
          const next=preview(q.params.lowering+sign*.1);
          if(next&&rig.sync(next)&&draw(next))commit(next);
          else commit(null);
        }
      }};
    for(const [k,f] of Object.entries(events))canvas.addEventListener(k,f);
    const resize=()=>{cancel();draw();};
    const retire=()=>{away=true;cancel();shown=null;};
    const resume=()=>{away=false;resize();};
    const visibility=()=>root.document.hidden?retire():resume();
    const observer=root.ResizeObserver?new root.ResizeObserver(resize):null;
    observer?.observe(canvas);root.addEventListener('resize',resize);
    root.addEventListener('blur',cancel);
    root.addEventListener('pagehide',retire);root.addEventListener('pageshow',resume);
    root.document.addEventListener('visibilitychange',visibility);
    function destroy(){
      cancel();observer?.disconnect();root.removeEventListener('resize',resize);
      root.removeEventListener('blur',cancel);
      root.removeEventListener('pagehide',retire);root.removeEventListener('pageshow',resume);
      root.document.removeEventListener('visibilitychange',visibility);
      for(const [k,f] of Object.entries(events))canvas.removeEventListener(k,f);
      rig.dispose();renderer.dispose();
    }
    return Object.freeze({update,orient,cancel,destroy});
  }
  return Object.freeze({create,buildApparatus});
});
