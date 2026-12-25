(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory(root);
  else root.ScienceDigestiveHallBench=factory(root);
})(typeof globalThis==='object'?globalThis:this,function(g){
  'use strict';
  function addRearWallAccent(material){
    const enable={value:0};
    if(!material?.isMeshStandardMaterial)return enable;
    const oldHook=material.onBeforeCompile,oldKey=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>oldKey+'|science-gastric-rear-direct-v2';
    material.onBeforeCompile=function(shader,renderer){
      oldHook?.call(this,shader,renderer);
      const shaderText=shader?.fragmentShader;
      const declare='#include <common>';
      const outgoing='vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
      const direct='vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
      if(typeof shaderText!=='string'||!shader.uniforms||[declare,direct,outgoing].some(x=>shaderText.split(x).length!==2))return;
      shader.uniforms.scienceRearStomachAccent=enable;
      shader.fragmentShader=shaderText.replace(declare,declare+'\nuniform float scienceRearStomachAccent;').replace(outgoing,outgoing+`
      // An accent on the actual lit fragment, never on its depth or alpha.
      if(scienceRearStomachAccent>0.5){
        // Lambert's direct contribution already includes the local shadow.
        // An arbitrarily bright hemisphere alone must not trigger this accent.
        float lit=dot(reflectedLight.directDiffuse,vec3(0.2126,0.7152,0.0722));
        float warm=smoothstep(0.016,0.108,lit);
        outgoingLight += (vec3(1.0)-clamp(outgoingLight,vec3(0.0),vec3(1.0)))*vec3(0.25,0.155,0.052)*warm;
      }`);
    };
    return enable;
  }
  function link({T,scene,campus,cup,getWidth,reduced,onExitFocus,api=g}){
    const C=api.DigestiveRouteCore,G=api.DigestiveRouteStage,Table=api.ScienceDigestiveTable;
    const Session=api.ScienceDigestiveSession,Controls=api.ScienceDigestiveControls;
    const old=cup?.door;
    if(!T?.Group||!scene?.add||!campus?.root||!Array.isArray(old?.rects)||!C?.routeCommand||
       !G?.buildInHall||!Table?.build||!Session?.create||!Controls?.build)return null;
    const at=old.toWorld(-3.37,-1.295),table=Table.build(T,scene,{x:at.x,z:at.z,floorY:0,deckHeight:.84});
    if(!table)return null;
    const model=C.buildModel();
    const rig=G.buildInHall(T,table.modelMount,{core:C,model});
    const box=table.collisionBounds();
    if(!rig||!box||![box.minX,box.maxX,box.minZ,box.maxZ].every(Number.isFinite)||
       box.maxX>=-1||box.minX<=-5.8||box.minZ<=-26.7||box.maxZ>=-20.2){
      rig?.dispose();table.dispose();return null;
    }
    const shared=Object.freeze({...old,rects:Object.freeze([...old.rects,Object.freeze(box)])});
    const anchor=new T.Group();anchor.name='digestive bench viewing anchor';anchor.position.set(0,1.19,-.04);table.root.add(anchor);
    const footBlockers=table.root.children.filter(x=>x!==table.modelMount&&x!==anchor);
    const aisle=shared.toWorld(-3.37,2.55),junction=shared.toWorld(0,2.55);
    const pick=ray=>rig.pickRay(ray,[campus.root,...footBlockers]);
    const cast=new T.Raycaster(),body=new T.Box3(),p=new T.Vector3(),q=new T.Vector3(),beadScale=new T.Vector3();
    rig.root.updateWorldMatrix(true,true);
    rig.root.traverse(o=>{if(o.isMesh&&o.userData.organId&&o.name!=='digestive-food-marker')body.union(new T.Box3().setFromObject(o,true));});
    const rearAt=shared.toWorld(-3.37,-3.12),wall=rig.root.getObjectByName('digestive-wall-stomach');
    const wallMaterial=wall?.material,stomach=wall?.parent,accent=addRearWallAccent(wallMaterial);
    let rearDraw=null,preparedRearEye=null;
    if(wall){
      const original=wall.onAfterRender;
      wall.onAfterRender=function(display,world,eye,geometry,material,group){
        original?.call(this,display,world,eye,geometry,material,group);
        if(rearDraw?.display===display&&rearDraw.eye===eye&&world===scene&&geometry===wall.geometry&&
           material===wall.material&&wall.visible&&material.visible&&material.opacity>0)rearDraw.hit=true;
      };
    }
    // An alternate close view uses the installed bead and existing optics.
    // Never resize the relative bolus, create food artwork or touch its route.
    const bead=rig.root.getObjectByName('digestive-food-bead');
    let bolusEye=null,bolusDraw=null;
    if(bead){
      const original=bead.onAfterRender;
      bead.onAfterRender=function(display,world,eye,geometry,material,group){
        original?.call(this,display,world,eye,geometry,material,group);
        if(bolusDraw?.display===display&&bolusDraw.eye===eye&&world===scene&&
           geometry===bead.geometry&&material===bead.material&&bead.visible&&material.visible)
          bolusDraw.hit=true;
      };
    }
    const bolusPose=(eye,{width:w,height:h,top,bottom})=>{
      bolusEye=null;
      if(!bead?.visible||table.root.parent!==scene||rig.root.parent!==table.modelMount||!rig.root.visible||
         ![w,h,top,bottom].every(Number.isFinite)||w<280||bottom-top<112||top<0||bottom>h)return false;
      eye.updateMatrixWorld(true);
      const center=bead.getWorldPosition(p),inEye=q.copy(center).applyMatrix4(eye.matrixWorldInverse);
      const z=-inEye.z;
      // Look through the visitor's existing front eye and keep all normal
      // depth/occlusion. An invalid side, mount or optical path has no view.
      if(!(z>.5&&z<5)||Math.hypot(inEye.x,inEye.y)/z>.66)return false;
      // Keep the physical bolus and seated eye unchanged. Enlarge only the
      // optical image, limiting the perspective footprint of its local context
      // when the real control dock leaves a short observation window.
      const radius=bead.geometry.parameters.radius*bead.getWorldScale(beadScale).x;
      if(!(radius>0&&Number.isFinite(radius)))return false;
      const context=radius*8,den=z*z-context*context;
      if(!(den>0))return false;
      const envelope=v=>(Math.abs(v)*context*context/z+context*Math.sqrt(z*z+v*v-context*context))/den;
      const room=Math.min((w*.5-6)/envelope(inEye.x),((bottom-top)*.5-2.24)/envelope(inEye.y));
      const focal=Math.min(z*7/radius,room),x=focal*inEye.x/z,y=h*.5-focal*inEye.y/z-(top+bottom)*.5;
      const fov=Math.atan(h/(2*focal))*360/Math.PI;
      if(![fov,x,y].every(Number.isFinite))return false;
      eye.fov=fov;eye.filmOffset=0;eye.setViewOffset(w,h,x,y,w,h);bolusEye=eye;
      return true;
    };
    const armBolusDraw=(display,eye)=>{bolusDraw=bolusEye===eye&&eye.view?.enabled?{display,eye,hit:false}:null;};
    const finishBolusDraw=()=>{const hit=bolusDraw?.hit===true;bolusDraw=null;bolusEye=null;return hit;};
    const armRearDraw=(display,eye)=>{
      rearDraw=wall?{display,eye,hit:false}:null;
      accent.value=0;
      if(preparedRearEye!==eye||eye?.view?.enabled!==true||eye.position.x!==rearAt.x||eye.position.z!==rearAt.z||
         !wall?.visible||wall.parent!==stomach||wall.material!==wallMaterial||stomach.userData.selected!==true||
         wallMaterial.emissiveIntensity!==.17||wallMaterial.emissive.getHex()!==0xa1662a)return;
      try{
        const gl=display?.getContext?.();
        if(gl?.canvas===display.domElement&&gl.isContextLost?.()===false&&display.getRenderTarget?.()===null&&
           display.getScissorTest?.()===false)accent.value=1;
      }catch(_){}
    };
    const finishRearDraw=()=>{const hit=rearDraw?.hit===true;rearDraw=null;preparedRearEye=null;accent.value=0;return hit;};
    const rearClear=()=>table.root.parent===scene&&rig.root.parent===table.modelMount&&rig.root.visible&&
      shared.classify(rearAt)==='inside'&&shared.rects.every(b=>
        Math.hypot(Math.max(b.minX-rearAt.x,0,rearAt.x-b.maxX),Math.max(b.minZ-rearAt.z,0,rearAt.z-b.maxZ))>.38);
    let rearFit=null;
    const rearPose=(eye,{width:w,height:h,top,bottom})=>{
      preparedRearEye=null;
      if(!rearClear()||body.isEmpty()||w<280||bottom-top<112||bottom>h||top<0)return false;
      eye.position.set(rearAt.x,1.65,rearAt.z);eye.lookAt(rearAt.x,1.65,rearAt.z+1);eye.updateMatrixWorld(true);
      const key=[w,h,top,bottom].join('|');
      if(rearFit?.key===key){
        eye.fov=rearFit.fov;eye.filmOffset=0;eye.setViewOffset(w,h,rearFit.x,rearFit.y,w,h);preparedRearEye=eye;return true;
      }
      let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
      for(const x of [body.min.x,body.max.x])for(const y of [body.min.y,body.max.y])for(const z of [body.min.z,body.max.z]){
        p.set(x,y,z).applyMatrix4(eye.matrixWorldInverse);
        if(p.z>=-.3)return false;
        left=Math.min(left,-p.x/p.z);right=Math.max(right,-p.x/p.z);
        low=Math.min(low,-p.y/p.z);high=Math.max(high,-p.y/p.z);
      }
      const focal=Math.min((w-40)/(right-left),(bottom-top-20)/(high-low),h*.87),fov=Math.atan(h/(2*focal))*360/Math.PI;
      if(!Number.isFinite(fov)||fov>109)return false;
      eye.fov=fov;eye.filmOffset=0;
      const ox=focal*(left+right)/2,oy=h/2-focal*(low+high)/2-(top+bottom)/2;
      eye.setViewOffset(w,h,ox,oy,w,h);
      // An authored datum in the existing posterior gastric wall, not an overlay.
      // The actual collision-refined mesh and nearer solids still decide the pick.
      q.copy(rig.root.localToWorld(p.set(1.02,.152,-.31))).project(eye);
      const x=(q.x+1)*w/2,y=(1-q.y)*h/2;
      if(q.z<=-1||q.z>=1||x<24||x>w-24||y<top+6||y>bottom-6)return false;
      for(const [dx,dy] of [[0,0],[-2,0],[2,0],[0,-2],[0,2]]){
        cast.setFromCamera({x:2*(x+dx)/w-1,y:1-2*(y+dy)/h},eye);
        if(pick(cast)!=='stomach')return false;
      }
      rearFit={key,fov,x:ox,y:oy};preparedRearEye=eye;return true;
    };
    const controlStage={root:rig.root,getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
      update:rig.update,updateVisibility:rig.prepareView};
    const dig={name:'科学总馆',labName:'食物到哪里去了',stationId:'science-digestive',door:shared,anchor,
      transactionalTransfer:true,approach:shared.approach,arrive:[aisle],depart:[aisle],transfer:junction,
      get view(){return shared.toWorld(-3.37,getWidth()<680?1.95:1.78);},
      get pitch(){return getWidth()<680?-.292:-.095;},narrowFov:76,pauseOnHide:true,stationObject:table.root,
      createStage:()=>controlStage,createSession:()=>Session.create(C,{model,reduced}),
      createControls:(parent,onAction)=>Controls.build({parent,onAction,model,onExitFocus,hasRear:rearClear(),hasBolus:bead?.isMesh===true}),
      prepareDigestiveView:rig.prepareView,rearPose,armRearDraw,finishRearDraw,bolusPose,armBolusDraw,finishBolusDraw,
      pickDigestive:pick};
    cup.door=shared;cup.transfer=junction;cup.transactionalTransfer=true;cup.otherStation=dig;dig.otherStation=cup;
    return Object.freeze({table,rig,station:dig,footprint:box});
  }
  return Object.freeze({link});
});
