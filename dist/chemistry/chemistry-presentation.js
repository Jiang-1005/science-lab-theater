/* Validate one Three.js default-buffer render before publishing measurements.
 * Scoped to the independent chemistry pages. Keep an attempted render separate
 * from a scene the renderer actually finished with the requested camera. */
((root)=>{
  'use strict';
  function create(renderer,canvas){
    const viewport=new root.THREE.Vector4();
    let last=null;
    const revoke=()=>{last=null;};
    const changed=typeof MutationObserver==='function'?new MutationObserver(revoke):null;
    changed?.observe(canvas,{attributes:true,attributeFilter:['width','height']});
    function surface(w,h,d){
      const gl=renderer.getContext(),r=canvas.getBoundingClientRect();
      const x=Math.floor(w*d),y=Math.floor(h*d);
      if(!canvas.isConnected||canvas.hidden||root.document.hidden||w<2||h<2||
        canvas.clientWidth!==w||canvas.clientHeight!==h||!(r.width>1&&r.height>1)||
        canvas.width!==x||canvas.height!==y||renderer.domElement!==canvas||
        !gl||gl.canvas!==canvas||gl.isContextLost()||gl.drawingBufferWidth!==x||
        gl.drawingBufferHeight!==y||renderer.getPixelRatio()!==d||
        renderer.getRenderTarget()!==null||renderer.getScissorTest())return null;
      const v=renderer.getViewport(viewport);
      if(v.x!==0||v.y!==0||v.z!==w||v.w!==h)return null;
      return gl;
    }
    const cameraPose=c=>[...c.matrixWorld.elements,...c.matrixWorldInverse.elements,
      ...c.projectionMatrix.elements,...c.position.toArray(),...c.quaternion.toArray(),c.zoom];
    const sameEye=(c,pose)=>cameraPose(c).every((v,i)=>Number.isFinite(v)&&v===pose[i]);
    function current(){
      if(!last)return false;
      const {scene,camera,pose,gl,w,h,d,frame}=last;
      if(changed?.takeRecords().length||renderer.info.render.frame!==frame||
        !scene.visible||!sameEye(camera,pose)||surface(w,h,d)!==gl)revoke();
      return !!last;
    }
    function submit(scene,camera,w,h,d){
      revoke();
      changed?.takeRecords();
      const gl=surface(w,h,d),frame=renderer.info.render.frame;
      if(!gl||!Number.isSafeInteger(frame))return false;
      camera.updateMatrixWorld(true);
      const pose=cameraPose(camera);
      // A skipped call or a render of a substitute scene/camera must not
      // inherit the previous triangles or merely increment a frame counter.
      let complete=0;
      const after=scene.onAfterRender,own=Object.hasOwn(scene,'onAfterRender');
      scene.onAfterRender=function(r,s,c){
        after.call(this,r,s,c);
        if(this===scene&&r===renderer&&s===scene&&c===camera&&sameEye(c,pose)&&
          r.info.render.frame===frame+1&&r.info.render.triangles>0&&
          r.getRenderTarget()===null&&!r.getScissorTest())complete++;
      };
      try{renderer.render(scene,camera);}
      finally{if(own)scene.onAfterRender=after;else delete scene.onAfterRender;}
      if(complete!==1)return false;
      last={scene,camera,pose,gl,w,h,d,frame:frame+1};
      return current();
    }
    return Object.freeze({submit,current,revoke,destroy(){revoke();changed?.disconnect();}});
  }
  root.ChemistryPresentation=Object.freeze({create});
})(globalThis);
