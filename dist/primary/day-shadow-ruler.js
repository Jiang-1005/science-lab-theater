/* A student-set instrument. This module never receives a solar solution, shadow tip,
 * or journal; a chosen wrong direction is just as measurable as the right one. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DayShadowRuler=api;
})(globalThis,function(){'use strict';
  const M=Math.PI,TAU=2*M,WIDTH=1.92,NEAR=.52,FAR=NEAR+WIDTH,MAX=60,clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const clean=t=>((t%TAU)+TAU)%TAU;
  function limit(a,obstacle){
    // Keep even the case and its sight on the finite existing tabletop. Never run
    // the strip through the original, fixed clock in the southeast corner.
    const c=Math.cos(a),s=Math.sin(a);
    let hi=MAX;if(s>0)hi=Math.min(hi,(40.92-2.60*Math.max(c,0))/s-1.36);
    if(obstacle){
      const u=obstacle.x*c+obstacle.z*s,v=-obstacle.x*s+obstacle.z*c,d=v-clamp(v,.12,2.61);
      if(u>=0&&Math.abs(d)<obstacle.r)hi=Math.min(hi,u-Math.sqrt(obstacle.r*obstacle.r-d*d)-1.36);
    }
    return clamp(hi,0,MAX);
  }
  function fit(a,length,obstacle){a=clean(a);return {a,length:clamp(length,0,limit(a,obstacle))};}
  function make(T,scene,rig,doc){
    const root=new T.Group();root.name='day-shadow-student-ruler';rig.add(root);
    const moving=new T.Group();moving.name='day-shadow-ruler-reel';root.add(moving);
    const resources=new Set(),touchables=[],covers=[],owned=o=>(resources.add(o),o);
    try{
    const mat=(color,roughness=.62,metalness=.10)=>owned(new T.MeshStandardMaterial({color,roughness,metalness}));
    const brass=mat(0xae884b,.35,.40),ink=mat(0x34574b,.53),rubber=mat(0x42584b,.84),
      ivory=mat(0xf3e5bb,.72),amber=mat(0xc3723e,.42,.14),edge=mat(0xc7b37e,.48,.22);
    function makeMesh(p,id,g,m,x,y,z,grip=false){const q=new T.Mesh(owned(g),m);q.name='day-shadow-ruler-'+id;p.add(q);q.position.set(x,y,z);covers.push(q);if(grip)touchables.push(q);return q;}
    function box(p,id,x,y,z,w,h,d,m,grip=false){return makeMesh(p,id,new T.BoxGeometry(w,h,d),m,x,y,z,grip);}
    function cast(p,id,x,y,z,l,h,d,r,m,grip=false){
      const a=l/2,b=d/2,k=Math.min(a,b,r),s=new T.Shape();s.moveTo(-a+k,-b);s.lineTo(a-k,-b);s.quadraticCurveTo(a,-b,a,-b+k);
      s.lineTo(a,b-k);s.quadraticCurveTo(a,b,a-k,b);s.lineTo(-a+k,b);s.quadraticCurveTo(-a,b,-a,b-k);s.lineTo(-a,-b+k);s.quadraticCurveTo(-a,-b,-a+k,-b);
      const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6}),o=makeMesh(p,id,g,m,x,y,z,grip);o.rotation.x=-M/2;return o;
    }
    // A turned open bearing around the actual 0.292 cm rod; no cap over the
    // rod or second zero rod. The scale datum is the rod axis, not the bezel edge.
    // The retracted reel still has a real independent zero. Keep the
    // original rod clearance and bearing shoulder, but tuck its outer
    // flange inside the available space and seat the fixed shoe at the
    // left of the moving reel, never inside its closed case.
    const bearingOuter=.498,bearingClearance=bearingOuter+.020;
    const profile=[[.373,-.020],[.460,-.020],[bearingOuter,.010],[bearingOuter,.065],[.490,.116],[.435,.116],[.373,.08],[.373,-.020]];
    makeMesh(root,'zero-bearing',new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),64),brass,0,0,0);
    cast(root,'zero-anchor',-.535,-.021,.81,.91,.088,.88,.10,ink);
    // Join the shoe to x=0 below the fully retracted sight blade.
    box(root,'zero-crimp',-.0625,.016,.91,.125,.070,.56,brass);
    // Keep the same visible datum line exactly at x=0, engraved on the
    // opposite shoulder of the stationary bearing, not under the moving reel.
    cast(root,'datum-tab',0,-.019,-.72,.26,.085,.62,.08,ink);
    box(root,'datum-stroke',0,.0705,-.72,.038,.009,.54,ivory);
    const strip=box(root,'steel-tape',0,.021,(NEAR+FAR)/2,1,.082,WIDTH,edge);
    const map=doc.createElement('canvas');map.width=2048;map.height=128;const g=map.getContext('2d');const px=map.width/MAX;
    g.fillStyle='#f8edc7';g.fillRect(0,0,map.width,map.height);
    g.fillStyle='#f2db9b';for(let i=0;i<60;i+=10)g.fillRect(i*px,0,px*5,6);
    // Calibrate the lettering as well as the graduation positions. In this wide
    // texture x and y do not have the same physical px/cm. Engrave the number
    // on both sides of its numbered tick: one copy reads upright after a half-turn.
    // Separate the actual ink footprints into two opposed lanes. Each number
    // sits beside its own heavy graduation, to its reading-right in either
    // direction. At the two ends both inscriptions stay inside the steel.
    const letters=(txt,x,reverse,last=false)=>{
      g.save();g.translate(x,reverse?93:35);if(reverse)g.rotate(M);
      g.scale(px*WIDTH/map.height*(last?.72:1),1);
      g.fillStyle=reverse?'#344b3e':'#513826';g.font='700 52px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,0,0);g.restore();
    };
    g.fillStyle='#d9cba6';g.fillRect(0,63.5,map.width,1);
    for(let m=0;m<=600;m++){
      const cm=m/10,X=cm*px,major=m%50===0,unit=m%10===0,half=m%5===0;
      g.fillStyle=major?'#783e23':half?'#244b3c':'#758269';const wide=major?3.1:unit?2.1:half?1.4:.89,len=major?40:unit?25:half?16:8;
      g.fillRect(X-wide/2,0,wide,len);g.fillRect(X-wide/2,128-len,wide,len);
      if(major){
        const halfGap=px*.5;
        letters(String(cm),X+(cm===MAX?-halfGap:halfGap),false,cm===MAX);
        letters(String(cm),X+(cm===0?halfGap:-halfGap),true,cm===MAX);
      }
    }
    const mask=owned(new T.CanvasTexture(map));mask.colorSpace=T.SRGBColorSpace;mask.wrapS=T.ClampToEdgeWrapping;mask.magFilter=T.LinearFilter;mask.minFilter=T.LinearMipmapLinearFilter;mask.generateMipmaps=true;mask.anisotropy=2;
    const faceMaterial=owned(new T.MeshBasicMaterial({map:mask,color:0xffffff,toneMapped:false}));
    const face=makeMesh(root,'printed-centimeters',new T.PlaneGeometry(1,WIDTH),faceMaterial,0,.064,(NEAR+FAR)/2);face.rotation.x=-M/2;
    // Retracting the tape moves the same weighted case; marks never rescale or
    // slide under the zero. The moving sight has a lateral clearance from the
    // reference line so the shadow tip stays visible when actually aligned.
    // Butt the sole against x=L while keeping its outer edge at L+1.295.
    cast(moving,'protective-sole',.6475,-.023,1.53,1.295,.085,2.09,.26,rubber,true);
    cast(moving,'case',.65,.062,1.53,1.28,.355,2.08,.24,amber,true);
    cast(moving,'lid',.65,.417,1.53,1.16,.057,1.96,.21,ivory,true);
    cast(moving,'thumb-grip',.64,.474,1.71,.79,.11,.84,.18,ink,true);
    for(const a of [-.22,-.07,.08,.23])box(moving,'grip-rib',.64+a,.590,1.71,.051,.024,.54,brass,true);
    // The reference blade joins the front lip of the case and points to x=L
    // without covering the exact comparison line. Its narrow red line and
    // bright brass tip remain readable independently of the HTML data.
    const pointer=box(moving,'sight-blade',.006,.103,0,.138,.079,1,brass,true);
    const pointerInk=box(moving,'sight-index',0,.1455,0,.043,.007,1,ink,true);
    const slot=box(moving,'return-slot',.005,.211,(NEAR+FAR)/2,.055,.113,WIDTH*.80,ink,true);
    const unit=doc.createElement('canvas');unit.width=128;unit.height=64;const u=unit.getContext('2d');
    u.fillStyle='#f3e6bf';u.fillRect(0,0,128,64);u.fillStyle='#3d5143';u.font='700 47px Arial,sans-serif';u.textAlign='center';u.textBaseline='middle';u.fillText('cm',64,34);
    const unitMap=owned(new T.CanvasTexture(unit));unitMap.colorSpace=T.SRGBColorSpace;
    const plate=makeMesh(moving,'units',new T.PlaneGeometry(.78,.35),owned(new T.MeshBasicMaterial({map:unitMap,toneMapped:false})),.66,.478,.82,true);plate.rotation.x=-M/2;
    const zMap=doc.createElement('canvas');zMap.width=zMap.height=64;const zg=zMap.getContext('2d');
    zg.fillStyle='#344e42';zg.fillRect(0,0,64,64);zg.fillStyle='#fff3ca';zg.font='700 54px Arial,sans-serif';zg.textAlign='center';zg.textBaseline='middle';zg.fillText('0',32,33);
    const zTex=owned(new T.CanvasTexture(zMap));zTex.colorSpace=T.SRGBColorSpace;
    const zero=makeMesh(root,'fixed-zero',new T.PlaneGeometry(.51,.50),owned(new T.MeshBasicMaterial({map:zTex,toneMapped:false})),-.38,.070,.91);zero.rotation.x=-M/2;
    const caseBounds=rig.getObjectByName('day-shadow-time-turned-case');
    if(caseBounds&&!caseBounds.geometry.boundingSphere)caseBounds.geometry.computeBoundingSphere();
    const clock=caseBounds?.parent,obstacle=clock?{x:clock.position.x,z:clock.position.z,r:(caseBounds.geometry.boundingSphere?.radius||2.72)+.06}:null;
    let current=null,dead=false;
    function set(a,l,shown=true){
      if(dead)return null;root.visible=!!shown;
      const s=fit(a,l,obstacle);if(current&&current.a===s.a&&current.length===s.length)return current;
      current=s;root.rotation.y=-s.a;moving.position.x=s.length;
      // The sight stays at x=L. At very short lengths retract just the
      // blade's inner end enough to clear the real bearing's outer radius.
      const bladeNear=Math.max(0,s.length+.006-.138/2),
        stop=Math.max(.19,Math.sqrt(Math.max(0,bearingClearance*bearingClearance-bladeNear*bladeNear))),Z1=1.40;
      for(const m of [pointer,pointerInk]){m.position.z=(stop+Z1)/2;m.scale.z=Z1-stop;}
      strip.visible=face.visible=s.length>.00001;
      strip.position.x=face.position.x=s.length/2;strip.scale.x=face.scale.x=Math.max(.00001,s.length);
      mask.repeat.x=s.length/MAX;mask.updateMatrix();
      root.userData={rangeCm:MAX,readingCm:s.length,directionRadians:s.a,origin:'gnomon-axis',settingOnly:true};root.updateWorldMatrix(true,true);return s;
    }
    const caster=new T.Raycaster(),ndc=new T.Vector2(),normal=new T.Vector3(0,1,0),o=new T.Vector3(),dir=new T.Vector3();
    function pick(lens,b,x,y){
      if(dead||!root.visible||!current||!Number.isFinite(x+y)||x<b.left||x>b.left+b.width||y<b.top||y>b.top+b.height||b.width<30||b.height<30)return null;
      const up=normal.clone().transformDirection(rig.matrixWorld);lens.getWorldDirection(dir);if(dir.dot(up)>-.16)return null;
      const aim=(cam,x,y)=>{ndc.set((x-b.left)*2/b.width-1,1-(y-b.top)*2/b.height);caster.setFromCamera(ndc,cam);};
      aim(lens,x,y);const hit=caster.intersectObjects(touchables,false)[0];if(!hit)return null;
      const all=[];scene.traverseVisible(n=>{if(n.isMesh&&n.material?.visible&&!n.material.transparent)all.push(n);});
      const first=caster.intersectObjects(all,false)[0];if(first&&first.distance<hit.distance-.00001&&!touchables.includes(first.object))return null;
      const snap=lens.clone(false);snap.updateMatrixWorld(true);
      const pressed=root.worldToLocal(hit.point.clone()),localY=rig.worldToLocal(hit.point.clone()).y,dx=pressed.x-current.length,dz=pressed.z;
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(up,rig.localToWorld(new T.Vector3(0,localY,0)));
      return {sample(x,y){
        if(!Number.isFinite(x+y)||x<b.left||x>b.left+b.width||y<b.top||y>b.top+b.height)return null;
        aim(snap,x,y);if(!caster.ray.intersectPlane(plane,o))return null;
        const p=rig.worldToLocal(o),r=Math.hypot(p.x,p.z);
        const along=Math.sqrt(Math.max(0,r*r-dz*dz)),a=r>.0001?Math.atan2(p.z,p.x)-Math.atan2(dz,along):current.a;
        return fit(a,along-dx,obstacle);
      },lens:snap,grip:hit.object.name};
    }
    function inspect(view,b,mult=1){
      // Reframe the same physical endpoint and at least the preceding major
      // engraving. No copied crop/reticle/number. Preserve camera orientation
      // unless it cannot show the upper face at all (handled by the caller).
      if(dead||!root.visible||!current||b.width<30||b.height<30||!view.isOrthographicCamera)return false;
      const normal=new T.Vector3(0,1,0).transformDirection(rig.matrixWorld);
      if(view.getWorldDirection(new T.Vector3()).dot(normal)>-.49){
        // An edge-on or underside keyboard entry cannot display engraving:
        // read the actual face from above, then restore the exact original lens.
        const anchor=root.localToWorld(new T.Vector3(current.length*.5,0,(NEAR+FAR)/2));
        view.position.copy(anchor).addScaledVector(normal,134);view.up.set(0,0,-1).transformDirection(rig.matrixWorld);
        view.lookAt(anchor);view.updateMatrixWorld(true);
      }
      const right=new T.Vector3().setFromMatrixColumn(view.matrixWorld,0).normalize(),up=new T.Vector3().setFromMatrixColumn(view.matrixWorld,1).normalize();
      const L=current.length,lo=Math.max(-.85,L-6.70),hi=L+2.02;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const x of [lo,hi])for(const z of [-1.24,FAR+.95])for(const y of [-.03,.65]){
        const v=root.localToWorld(new T.Vector3(x,y,z)),px=v.dot(right),py=v.dot(up);
        x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
      }
      const aspect=b.width/b.height,half=Math.max(2.55,(x1-x0)*.60/aspect,(y1-y0)*.60,b.height/176)/mult,
        px=(x0+x1)/2-view.position.dot(right),py=(y0+y1)/2-view.position.dot(up);
      view.position.addScaledVector(right,px).addScaledVector(up,py);
      view.left=-half*aspect;view.right=half*aspect;view.top=half;view.bottom=-half;view.zoom=1;
      view.updateMatrixWorld(true);view.updateProjectionMatrix();return true;
    }
    return {root,moving,opaque:covers,set,pick,inspect,limit:a=>limit(a,obstacle),dispose(){if(dead)return;dead=true;root.removeFromParent();for(const r of resources)r.dispose();}};
    }catch(_){root.removeFromParent();for(const r of resources)r.dispose?.();return null;}
  }
  return Object.freeze({make,rangeCm:MAX});
});
