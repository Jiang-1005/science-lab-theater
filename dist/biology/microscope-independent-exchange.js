/* Independent prepared-slide exchange. The instrument supplies its existing
 * scene, renderer, camera, glass and unchanged optical provider. This is a
 * virtual teaching rack, not a specimen-collection or clinical procedure. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MicroscopeIndependentExchange=api;
})(globalThis,()=>{
  'use strict';
  function create(T,e){
    const {scene,renderer,eye,canvas,core:C,samples,Rack,slideParts,mountBed,specimen,mountedTag,plate,coverslip,
      texture,flat,group,mesh,box,pearl,ink}=e;
    if(!samples?.provider||samples.specs?.length!==3||!Rack?.build||!C?.mount||!specimen||!mountedTag)return null;
    const doc=canvas.ownerDocument??globalThis.document,mount=C.mount,scale=.086,specs=samples.specs,oldStain=specimen.material.map,oldTag=mountedTag.material.map,
      stains=new Map([['onion',oldStain],['blank',null]]),tags=new Map([['onion',oldTag]]),stockTags=new Map(),clamp=x=>Math.min(1,Math.max(0,x));
    const host=group(scene,'standalone prepared-slide tray base',4.7,.004,.2);
    host.scale.setScalar(1/scale);host.visible=false;
    // An actual low support board, not a floating copy of the hall bench.
    // The existing rack floor rests on its top face, with the original
    // instrument and its support completely unchanged.
    const support=box(host,0,.006,0,.346,.012,.546,pearl);
    support.name='quartz-slab';
    function cheekStain(){
      const w=384,h=Math.round(w*mount.depthScene/mount.widthScene);
      return texture(w,h,(c)=>{
        const image=c.createImageData(w,h),W=mount.widthScene/mount.scenePerUm,H=mount.depthScene/mount.scenePerUm,
          span=Math.hypot(W,H)*1.08,n=Math.ceil(span*w/W),src=samples.provider('cheek').raster(n,{fovUm:span,fieldX:0,fieldY:0,light:75,blurRatio:0}).data;
        const axis=(i,count,size)=>(n-1)/2+(.5-(i+.5)/count)*size*n/span;
        for(let y=0,k=0;y<h;y++){
          const v=axis(y,h,H),j=Math.floor(v),ay=v-j;
          for(let x=0;x<w;x++,k+=4){
            const u=axis(x,w,W),i=Math.floor(u),ax=u-i,at=4*(j*n+i)+1,
              a=src[at]*(1-ax)+src[at+4]*ax,b=src[at+4*n]*(1-ax)+src[at+4*n+4]*ax,
              rho=((2*u+1)/n-1)**2+((2*v+1)/n-1)**2,shade=(a*(1-ay)+b*ay)/(1-.083*rho-.05*rho*rho),
              deposit=clamp((247-shade)/163);
            image.data[k]=247-205*deposit;image.data[k+1]=247-163*deposit;
            image.data[k+2]=247-81*deposit;image.data[k+3]=Math.round(255*clamp(deposit*2.7));
          }
        }
        c.putImageData(image,0,0);
      });
    }
    const codeColor=id=>id==='cheek'?'#426cab':id==='blank'?'#8b9290':'#13a492';
    const short=id=>id==='onion'?'洋葱':id==='cheek'?'口腔':'空片';
    function tag(s){
      return texture(288,128,(c,w,h)=>{
        c.fillStyle='#effbfa';c.fillRect(0,0,w,h);c.fillStyle=codeColor(s.id);c.fillRect(0,0,32,h);
        c.font='bold 95px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#264654';c.fillText(s.code,165,h/2,176);
      });
    }
    stains.set('cheek',cheekStain());
    for(const s of specs){if(!tags.has(s.id))tags.set(s.id,tag(s));stockTags.set(s.id,tag(s));}
    const rack=Rack.build(T,host,{specs,scale,sole:.0125,makeSlide(g,id){
      const parts=[];
      for(const original of [...slideParts,mountBed]){
        const o=original.clone(false);o.name='prepared-'+id+'-'+(original.name||'glass');
        if(original===specimen){o.material=flat('#ffffff',{map:stains.get(id),transparent:true,depthWrite:false});o.visible=id!=='blank';}
        if(original===mountedTag){o.material=flat('#ffffff',{map:stockTags.get(id)});o.name='prepared-'+id+'-frosted-label';}
        g.add(o);
        // The physical glass, cover, edge and printed label are legitimate
        // handles. Neither clear stain pixels nor the mounting bed are.
        if(original!==specimen&&original!==mountBed)parts.push(o);
      }
      return parts;
    }});
    if(!rack){host.removeFromParent();return null;}
    rack.root.position.set(0,.012,0);
    // Physical plaques bear on the two original separators and the end lip.
    // Their entire projected height is much larger than the little stock code.
    const plates=[];
    for(const [i,id] of ['cheek','blank','onion'].entries()){
      const s=samples.sample(id),z=i===0?-.087:i===1?.087:.255,depth=i===2?.036:.037,
        top=i===2?.034:.030,t=.003;
      const map=texture(384,80,(c,w,h)=>{
        c.fillStyle='#f1f6f4';c.fillRect(0,0,w,h);c.fillStyle=codeColor(id);c.fillRect(0,0,24,h);
        c.font='700 68px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='#183b40';c.fillText(s.code+' '+short(id),204,41,340);
      });
      const topMat=flat('#ffffff',{map}),sideMat=ink;
      const m=mesh(rack.root,new T.BoxGeometry(.1892,t,depth),[sideMat,sideMat,topMat,sideMat,sideMat,sideMat],0,top+t/2,z);
      m.name='prepared-slot-name-'+id;m.userData={sample:id,realPlaque:true};plates.push(m);
    }
    // The selected prepared specimen is one physical assembly. Each
    // legitimate alternative has its own complete set of original pieces;
    // a fault on another slot must not take away this slot's authority.
    const stockPieces=new Map([...rack.slots].map(([id,g])=>[id,
      g.children.filter(n=>n.isMesh&&n.visible)]));
    const mountedPieces=[...slideParts,mountBed],identity=new Map();
    for(const n of [...mountedPieces,...[...stockPieces.values()].flat()]){
      identity.set(n,{g:n.geometry,m:n.material,map:n.material.map});
    }
    function identityOk(n){
      const a=identity.get(n),map=n===specimen?stains.get(active):n===mountedTag?tags.get(active):a?.map;
      return !!a&&n.geometry===a.g&&n.material===a.m&&n.material.map===map;
    }
    const nativeGL=renderer.getContext?.(),methods=new Map(['drawElements','drawArrays'].map(k=>[k,nativeGL?.[k]])),
      tickets=new WeakMap(),ray=new T.Raycaster(),ndc=new T.Vector2();
    const originalGeo=specimen.geometry,tagGeo=mountedTag.geometry;
    let active='onion',open=false,dead=false,pending=null,receipt=null,current=null;
    const visible=n=>{for(let o=n;o;o=o.parent)if(!o.visible)return false;return true;};
    const rect=()=>{const r=canvas.getBoundingClientRect?.();return r&&r.width>1&&r.height>1?[r.left,r.top,r.width,r.height]:null;};
    const sameRect=(a,b)=>!!a&&!!b&&a.every((x,i)=>x===b[i]);
    function mounted(id=active){
      return !dead&&id===active&&rack.active===id&&specimen.parent===e.carriage&&mountedTag.parent===e.carriage&&
        specimen.geometry===originalGeo&&mountedTag.geometry===tagGeo&&specimen.material.visible&&mountedTag.material.visible&&
        specimen.material.colorWrite&&mountedTag.material.colorWrite&&specimen.material.map===stains.get(id)&&
        specimen.visible===(id!=='blank')&&mountedTag.material.map===tags.get(id)&&
        [...rack.slots].every(([k,o])=>o.visible===(k!==id));
    }
    function apply(id){
      if(!samples.sample(id)||!rack.update(id))return false;
      active=id;specimen.visible=id!=='blank';specimen.material.map=stains.get(id);specimen.material.needsUpdate=true;
      specimen.name='mounted-'+id+'-specimen';mountedTag.material.map=tags.get(id);mountedTag.material.needsUpdate=true;
      return mounted(id);
    }
    function setFrame(request,q){
      current=q;open=request===true&&q?.objective===4&&!dead;host.visible=open;
      return open;
    }
    function frame(w,h){
      host.updateMatrixWorld(true);
      const b=new T.Box3().setFromObject(host),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),aspect=w/h,
        half=Math.max(size.z/2,size.x/(2*aspect))*1.12;
      eye.position.copy(center).add(new T.Vector3(0,27,0));eye.up.set(0,0,-1);eye.lookAt(center);
      eye.updateMatrixWorld(true);eye.left=-half*aspect;eye.right=half*aspect;eye.top=half;eye.bottom=-half;eye.updateProjectionMatrix();
    }
    function stamp(o){
      const g=o?.geometry,m=o?.material,d=g?.drawRange,a=g?.attributes,n=g?.index?.count??a?.position?.count;
      if(!o?.isMesh||!identityOk(o)||!visible(o)||!g?.isBufferGeometry||Array.isArray(m)||!m?.visible||!m.colorWrite||
        !(m.opacity>0)||m.wireframe||!Number.isSafeInteger(n)||n<3||n%3||d.start!==0||d.count<n)return null;
      return {o,g,m,n,world:o.matrixWorld.clone(),index:g.index,ia:g.index?.array,iv:g.index?.version,
        attrs:Object.entries(a).map(([k,v])=>[k,v,v.array,v.version,v.count]),
        fields:[m.map,m.map?.version,m.opacity,m.side,m.transparent,m.depthWrite,m.depthTest,m.alphaTest]};
    }
    function same(a){
      const b=a&&stamp(a.o);
      return !!b&&a.g===b.g&&a.m===b.m&&a.n===b.n&&a.world.equals(b.world)&&a.index===b.index&&a.ia===b.ia&&a.iv===b.iv&&
        a.attrs.length===b.attrs.length&&a.attrs.every((v,i)=>v.every((x,j)=>x===b.attrs[i][j]))&&a.fields.every((x,i)=>x===b.fields[i]);
    }
    function borrow(owner,key,make,expected){
      const old=owner[key],d=Object.getOwnPropertyDescriptor(owner,key);
      if(typeof old!=='function'||expected!==undefined&&old!==expected)return null;
      const record={active:true};
      const fn=make(old,record);
      try{Object.defineProperty(owner,key,d&&Object.hasOwn(d,'value')?{...d,value:fn}:{value:fn,writable:true,configurable:true,enumerable:d?.enumerable??false});}
      catch(_){return null;}
      if(owner[key]!==fn)return null;
      record.restore=()=>{record.active=false;if(owner[key]!==fn)return false;
        try{if(d)Object.defineProperty(owner,key,d);else if(!Reflect.deleteProperty(owner,key))return false;return owner[key]===old;}catch(_){return false;}};
      return record;
    }
    function primitive(s,invoke){
      const gl=renderer.getContext?.(),guard=[];
      let valid=gl===nativeGL&&Array.from(methods.values()).every(x=>typeof x==='function'),attempts=0,done=0;
      const good=(key,self,a)=>{
        try{const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),
          type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[s.ia?.BYTES_PER_ELEMENT],
          full=s.index?key==='drawElements'&&a.length===4&&a[1]===s.n&&a[2]===type&&a[3]===0:
            key==='drawArrays'&&a.length===3&&a[1]===0&&a[2]===s.n;
          return self===gl&&full&&a[0]===gl.TRIANGLES&&same(s)&&renderer.getRenderTarget()===null&&
            gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isContextLost()&&!gl.isEnabled(gl.SCISSOR_TEST)&&
            gl.isEnabled(gl.DEPTH_TEST)===s.m.depthTest&&gl.getParameter(gl.DEPTH_WRITEMASK)===s.m.depthWrite&&
            mask?.length===4&&Array.from(mask).every(x=>x===true)&&vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===canvas.width&&vp[3]===canvas.height;
        }catch(_){return false;}
      };
      try{
        if(valid)for(const key of ['drawElements','drawArrays']){
          const b=borrow(gl,key,(old,token)=>function(...a){if(!token.active)return old.apply(this,a);attempts++;const ok=good(key,this,a),r=old.apply(this,a);if(ok)done++;return r;},methods.get(key));
          if(!b){valid=false;break;}guard.push(b);
        }
        return {value:invoke(),get valid(){return valid&&attempts===1&&done===1&&same(s);}};
      }finally{for(const b of guard.reverse())if(!b.restore())valid=false;}
    }
    const required=()=>mountedPieces.filter(n=>n!==specimen||active!=='blank');
    const stockReady=id=>id!==active&&(stockPieces.get(id)??[]).length>0&&
      stockPieces.get(id).every(n=>receipt?.drawn.has(n)&&same(receipt.drawn.get(n)));
    function capture(draw){
      receipt=null;
      const targetList=open?[...stockPieces].filter(([id])=>id!==active).flatMap(([,parts])=>parts):pending?required():[];
      if(!targetList.length){draw();return;}
      const targets=new Map(targetList.map(n=>[n,stamp(n)])),drawn=new Map(),
        cameraWorld=eye.matrixWorld.clone(),lens=eye.projectionMatrix.clone(),box=rect(),gl=renderer.getContext();
      let lease=borrow(renderer,'renderBufferDirect',(old,token)=>function(c,s,g,m,o,part){
        const k=targets.get(o),invoke=()=>old.apply(this,arguments);
        if(!token.active||!k||c!==eye||s!==scene||this!==renderer||g!==k.g||m!==k.m||part!=null||!same(k))return invoke();
        const before=renderer.info.render.calls,result=primitive(k,invoke);
        if(result.valid&&renderer.info.render.calls===before+1)drawn.set(o,k);
        return result.value;
      }),restored=false;
      try{draw();}finally{restored=lease?.restore()===true;}
      if(!restored||!sameRect(box,rect())||!cameraWorld.equals(eye.matrixWorld)||!lens.equals(eye.projectionMatrix)||gl!==renderer.getContext())return;
      receipt={gl,frame:renderer.info.render.frame,box,cameraWorld,lens,drawn,q:current,open,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight,canvas.width,canvas.height]};
      if(pending&&!open&&required().every(n=>drawn.has(n)&&same(drawn.get(n)))&&mounted(pending.after))pending.ready=true;
    }
    function currentReceipt(){
      const r=receipt;
      return !!r&&!canvas.hidden&&!doc?.hidden&&r.q===current&&r.open===open&&r.gl===renderer.getContext?.()&&!r.gl.isContextLost?.()&&
        renderer.getRenderTarget?.()===null&&r.buffer.every((x,i)=>x===[r.gl.drawingBufferWidth,r.gl.drawingBufferHeight,canvas.width,canvas.height][i])&&
        r.frame===renderer.info.render.frame&&sameRect(r.box,rect())&&r.cameraWorld.equals(eye.matrixWorld)&&r.lens.equals(eye.projectionMatrix);
    }
    function ready(){return open&&currentReceipt()&&[...stockPieces.keys()].some(stockReady);}
    function pick(x,y){
      if(!ready()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const [l,t,w,h]=receipt.box;if(x<l||y<t||x>l+w||y>t+h)return null;
      ray.setFromCamera(ndc.set((x-l)*2/w-1,1-(y-t)*2/h),eye);ray.far=eye.far;ray.near=eye.near;
      const physical=[];scene.traverseVisible(n=>{
        if(n.isMesh&&n.material?.visible!==false&&(rack.targets.has(n)||Array.isArray(n.material)||n.material.depthWrite!==false))physical.push(n);
      });
      const hit=ray.intersectObjects(physical,false)[0],id=hit&&rack.targets.get(hit.object),mark=hit&&receipt.drawn.get(hit.object);
      if(!id||!stockReady(id)||!mark||!same(mark))return null;
      const ticket=Object.freeze({id});tickets.set(ticket,{receipt,mesh:hit.object});return ticket;
    }
    function begin(ticket,q){
      const t=tickets.get(ticket);
      if(pending||!t||!ready()||t.receipt!==receipt||q!==current||q.objective!==4||!stockReady(ticket.id)||!same(receipt.drawn.get(t.mesh)))return null;
      const before=active,after=ticket.id;if(!apply(after)){apply(before);return null;}
      const tx={before,after,ready:false};pending=tx;receipt=null;
      return Object.freeze({id:after,verified:()=>pending===tx&&tx.ready&&currentReceipt()&&mounted(after),
        commit(){if(pending!==tx||!tx.ready||!currentReceipt()||!mounted(after)||
          !required().every(n=>receipt.drawn.has(n)&&same(receipt.drawn.get(n))))return false;pending=null;return true;},
        rollback(){if(pending!==tx)return false;pending=null;receipt=null;return apply(before);}});
    }
    function invalidate(){receipt=null;if(pending)pending.ready=false;}
    function dispose(){if(dead)return;dead=true;receipt=null;rack.dispose();host.removeFromParent();}
    return Object.freeze({setFrame,frame,capture,pick,ready,begin,mark:mounted,invalidate,dispose,
      get open(){return open;},get pending(){return !!pending;},get active(){return active;}});
  }
  return Object.freeze({create});
});
