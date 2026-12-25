/* A world-space display of Core's rigid cube-net frames. The stage never
 * folds the net, predicts validity, repairs edits, or offsets overlaps.
 * Source has a right-handed basis with y down; use R=diag(1,-1,-1).
 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CubeNetStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=2*PI;
  const IDS=['A','B','C','D','E','F'];
  const THICK=.042,BEVEL=.017,FACE_Z=THICK*.5+.00055;
  const DEFAULT={azimuth:331,elevation:23,zoom:1};
  const style={A:['#f1eadc','#faf3dc','#92704b','#805530'],B:['#dceddd','#edfae9','#63836d','#3d6a55'],
    C:['#f6e2ce','#fff0db','#ae825f','#885333'],D:['#dcebed','#edf8f3','#5f8691','#426e7f'],
    E:['#ebdfeb','#faf1f7','#967890','#785871'],F:['#e4e9f7','#f0f4ff','#7588aa','#4f6788']};
  const finite=(x,d)=>Number.isFinite(x)?x:d;
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf3f7ed,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 37%,#fffdf4 0%,#f3f7ed 51%,#e1ede8 100%)';
    const scene=new T.Scene(),scaffold=new T.Group();scaffold.name='net-pieces';scene.add(scaffold);
    const camera=new T.OrthographicCamera(-1,1,1,-1,.01,180);
    const own=new Set(),keep=x=>{own.add(x);return x;};
    const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const mat=(color,opt={})=>keep(new T.MeshPhongMaterial({color,shininess:25,specular:'#b7c4af',...opt}));
    const flat=(color,opt={})=>keep(new T.MeshBasicMaterial({color,...opt}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    scene.add(new T.HemisphereLight(0xfffcf0,0xc4d6cb,1.78));
    add(scene,new T.DirectionalLight(0xfff3da,1.60),-9,11,12);
    add(scene,new T.DirectionalLight(0xd9f5fb,.81),8,3,-10);
    function tile(w=512,h=512){const d=root.document.createElement('canvas');d.width=w;d.height=h;return d;}
    function tex(w,h){
      const m=keep(new T.CanvasTexture(tile(w,h)));m.colorSpace=T.SRGBColorSpace;
      m.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);m.minFilter=T.LinearFilter;m.generateMipmaps=false;
      return m;
    }
    function text(c,txt,x,y,size,ink,lim=Infinity,weight='700'){
      c.font=weight+' '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
      if(Number.isFinite(lim))c.fillText(txt,x,y,lim);else c.fillText(txt,x,y);
    }
    function rounded(c,x,y,w,h,r){
      c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
      c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);
      c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
    }
    function oxide(c,w,h,id){
      let bits=0xaa6819+303*id.charCodeAt(0);
      for(let i=0;i<6450;i++){
        bits=(Math.imul(bits,1664525)+1013904223)>>>0;const x=bits/w%w;
        bits=(Math.imul(bits,1664525)+1013904223)>>>0;const y=bits/h%h;
        bits=(Math.imul(bits,1664525)+1013904223)>>>0;
        if(i%3===0)c.fillStyle='rgba(105,89,52,.039)';else c.fillStyle='rgba(255,255,252,.111)';
        c.fillRect(x,y,1+(bits%4)/4,(i%4+1)*.30);
      }
    }
    const panel=keep(new T.BoxGeometry(1,1,THICK,6,6,6));
    {
      const {position:p}=panel.attributes,axis=[1,1,THICK],counts=[6,6,6],a=new T.Vector3(),r=new T.Vector3(),b=new T.Vector3();
      for(let i=0;i<p.count;i++){
        a.fromBufferAttribute(p,i);r.copy(a);
        for(let k=0;k<3;k++){
          const cells=counts[k],j=Math.round((a.getComponent(k)/axis[k]+.5)*cells),t=j/(cells)-.5;
          // On each face saturate to the bevel's middle flat span, with the
          // last two vertices tracing its polished fractional edge.
          const u=k<2?Math.abs(t)>.34:Math.abs(t)>.20;
          b.setComponent(k,u?(t<0?-1:1)*(axis[k]*.5-BEVEL):t*axis[k]);
          r.setComponent(k,u?Math.sign(t)*((Math.abs(t)-.1)/.4):0);
        }
        r.normalize();
        r.multiplyScalar(BEVEL).add(b);
        // Adjacent physical boards meet at the zero-thickness hinge. A
        // 45-degree bevel on both sides keeps the two finite slabs disjoint.
        const half=.5-Math.abs(r.z);
        p.setXYZ(i,clamp(r.x,-half,half),clamp(r.y,-half,half),r.z);
      }
      panel.computeVertexNormals();panel.computeBoundingBox();
    }
    const faceWidth=1-2*FACE_Z,faceSheet=keep(new T.PlaneGeometry(faceWidth,faceWidth));
    const inkMats={};
    function drawFace(map,id,k,selected,conflict){
      const [card,highlight,shadow,ink]=style[id],im=map.image,w=im.width,h=im.height,c=im.getContext('2d');
      c.clearRect(0,0,w,h);c.save();rounded(c,5,5,w-10,h-10,14);c.clip();
      const g=c.createLinearGradient(0,0,w,h);
      g.addColorStop(0,highlight);g.addColorStop(.55,card);g.addColorStop(1,k>0?card:shadow+'80');
      c.fillStyle=g;c.fillRect(0,0,w,h);oxide(c,w,h,id);
      c.strokeStyle=shadow+'83';c.lineWidth=2.5;rounded(c,13,13,w-26,h-26,17);c.stroke();
      c.strokeStyle='#fffff0bd';c.lineWidth=3;rounded(c,17,17,w-34,h-34,15);c.stroke();
      c.fillStyle=shadow;
      for(const [x,y] of [[.082,.082],[.918,.082],[.082,.918],[.918,.918]]){
        c.beginPath();c.arc(x*w,y*h,4.4,0,TAU);c.fill();
      }
      if(conflict){
        c.fillStyle='#faefeedd';c.fillRect(29,29,w-58,h-58);
        c.strokeStyle='#a254688e';c.lineWidth=5;
        for(let x=-h;x<w+h;x+=31){c.beginPath();c.moveTo(x,0);c.lineTo(x+h,h);c.stroke();}
        c.fillStyle='#fff5ef';rounded(c,67,145,w-134,215,23);c.fill();
        c.strokeStyle='#a15669';c.lineWidth=5;c.stroke();
        text(c,'重合',w*.5,h*.398,65,'#833e57',w*.65);
        text(c,conflict.join(' / '),w*.5,h*.573,90,'#673346',w*.70);
      }else{
        const x=w*.5,y=h*.51,R=w*.266;
        c.beginPath();c.arc(x,y,R,0,TAU);c.fillStyle='#fffff14c';c.fill();
        c.strokeStyle=shadow+'79';c.lineWidth=4;c.stroke();
        c.beginPath();c.arc(x,y,R+12,0,TAU);c.strokeStyle='#ffffeca8';c.lineWidth=4;c.stroke();
        c.save();c.shadowColor='#fffde8bd';c.shadowBlur=2;c.shadowOffsetY=4;
        text(c,id,x,y+3,w*.352,ink,w*.57);c.restore();
        c.beginPath();c.arc(x,y+R+48,6,0,TAU);c.fillStyle=shadow;c.fill();
      }
      if(selected){
        c.strokeStyle='#355f77';c.lineWidth=11;c.setLineDash([18,7]);rounded(c,27,27,w-54,h-54,18);c.stroke();
        c.setLineDash([]);
      }
      c.restore();
      map.needsUpdate=true;
    }
    function piece(id){
      const g=add(scaffold,new T.Group());g.name='face-'+id;
      const body=add(g,new T.Group());body.name='body-'+id;
      const cardboard=add(body,new T.Mesh(panel,mat(style[id][2])));cardboard.name='slab-'+id;cardboard.userData.faceId=id;
      const maps=[];
      for(const s of [1,-1]){
        const map=tex(512,512);maps.push(map);
        const o=add(body,new T.Mesh(faceSheet,flat('#fff',{map,transparent:true,alphaTest:.62,depthWrite:true})),0,0,s*FACE_Z);
        o.name=(s>0?'inside-':'outside-')+id;o.rotation.y=s>0?0:PI;o.userData.faceId=id;
      }
      const meta={id,g,body,cardboard,maps,lastInk:null};inkMats[id]=meta;
      return meta;
    }
    const pieces=IDS.map(piece);
    const basis=new T.Matrix4(),u=new T.Vector3(),v=new T.Vector3(),out=new T.Vector3(),origin=new T.Vector3(),
      p=new T.Vector3(),direction=new T.Vector3(),central=new T.Vector3(),ray=new T.Raycaster(),ndc=new T.Vector2();
    let width=1,height=1,dpr=0,dead=false,frames=[],active=[],seen=false,lastPose=null,lastL=0,lastA=null,lastEvidence=false,lastSelection='';
    const R=(out,p)=>out.set(p[0],-p[1],-p[2]);
    const good=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
    function setState(pose,analysis,edge,reveal,sel){
      const valid=Array.isArray(pose?.faces)?pose.faces.filter(f=>IDS.includes(f.id)&&good(f.center)&&good(f.u)&&good(f.v)&&good(f.normal)):[];
      const use=finite(pose?.angleDeg,0),terminal=Math.abs(use-90)<1e-7;
      const conflicts=terminal?(pose.overlaps??analysis?.overlaps??[]):[];
      const representative=new Map(),labels=new Map();
      for(const group of conflicts){
        if(!Array.isArray(group.faceIds))continue;
        const ids=[...new Set(group.faceIds.filter(x=>valid.some(f=>f.id===x)))].sort();
        if(ids.length<2)continue;
        for(const id of ids)representative.set(id,ids[0]);labels.set(ids[0],ids);
      }
      frames=[];active=[];
      for(const n of pieces){
        const f=valid.find(x=>x.id===n.id);
        n.g.visible=!!f;if(!f)continue;
        // local +y is printed text up, so local +z is the inside side.
        R(u,f.u);R(v,f.v).negate();R(out,f.normal).negate();basis.makeBasis(u,v,out);
        n.g.quaternion.setFromRotationMatrix(basis);R(n.g.position,f.center).multiplyScalar(edge);
        n.g.scale.setScalar(edge);
        const main=representative.get(f.id)??f.id,ids=labels.get(f.id);
        n.body.visible=main===f.id;
        n.g.userData={faceId:f.id,sourceFrame:f,edgeLength:edge,insideAxis:out.toArray(),outwardAxis:out.clone().negate().toArray()};
        n.body.userData={deduplication:main===f.id?'visible':'native-coincident-plane',mouth:'no-offset',overlay:reveal&&!!ids};
        frames.push(n);
        if(n.body.visible){
          active.push(n.cardboard);
          // A not-yet-revealed prediction for a hidden co-located face may
          // not highlight the representative and implicitly give the pair away.
          const chosen=sel.includes(f.id)||reveal&&!!ids?.some(x=>sel.includes(x));
          const tone=chosen+':'+(reveal&&ids?ids.join(','):'');
          if(tone!==n.lastInk){
            for(const [i,m] of n.maps.entries())drawFace(m,n.id,i===0?1:-1,chosen,reveal?ids:null);
            n.lastInk=tone;
          }
        }
      }
      scene.userData={angleDeg:use,requestedAngle:pose?.requestedAngle,edgeLength:edge,visibleFaces:frames.length,
        evidenceShown:reveal&&labels.size>0,frameSource:'CubeNetCore',coordinateChange:'x,-y,-z'};
    }
    function fit(cfg,edge){
      const aspect=width/height;const q=frames.length;
      origin.set(0,0,0);for(const f of frames)origin.add(f.g.position);if(q)origin.multiplyScalar(1/q);
      const pose=orbit.pose({azimuth:finite(cfg?.azimuth,DEFAULT.azimuth),elevation:finite(cfg?.elevation,DEFAULT.elevation)},origin.toArray(),Math.max(12,edge*19));
      camera.position.set(...pose.position);camera.up.set(...pose.up);camera.lookAt(origin);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;camera.far=Math.max(180,edge*160);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const f of frames){
        f.g.updateMatrix();
        for(const x of [-.502,.502])for(const y of [-.502,.502])for(const z of [-FACE_Z,FACE_Z]){
          p.set(x,y,z).applyMatrix4(f.g.matrix);
          const X=m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12],Y=m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13];
          l=Math.min(l,X);r=Math.max(r,X);b=Math.min(b,Y);t=Math.max(t,Y);
        }
      }
      if(!q){l=b=-.5*edge;r=t=.5*edge;}
      const x=(l+r)*.5,y=(b+t)*.5;
      central.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);
      camera.position.add(central);camera.updateMatrixWorld(true);
      const zoom=clamp(finite(cfg?.zoom,1),.72,2.4);
      const fr=Math.max((r-l)*.5/(aspect*.86),(t-b)*.5/.83,edge*.48)/zoom;
      camera.top=fr;camera.bottom=-fr;camera.right=fr*aspect;camera.left=-fr*aspect;camera.updateProjectionMatrix();
    }
    function render(o={}){
      if(dead||!o.pose)return;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const d=Math.min(root.devicePixelRatio||1,w>=850?1.45:1.7);
      if(w!==width||h!==height||d!==dpr){width=w;height=h;dpr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      const edge=Math.max(.01,finite(o.edgeLength,1)),reveal=!!o.showEvidence,
        selection=Array.isArray(o.selected)?o.selected:[o.selected],sel=selection.filter(x=>IDS.includes(x)).sort(),key=sel.join(',');
      if(lastPose!==o.pose||lastA!==o.analysis||lastL!==edge||lastEvidence!==reveal||lastSelection!==key){
        setState(o.pose,o.analysis,edge,reveal,sel);
        lastPose=o.pose;lastA=o.analysis;lastL=edge;lastEvidence=reveal;lastSelection=key;
      }
      fit(o.camera,edge);renderer.render(scene,camera);seen=true;
    }
    function pick(x,y){
      if(dead||!seen||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const q=canvas.getBoundingClientRect?.();if(!q?.width||!q?.height||x<q.left||x>q.left+q.width||y<q.top||y>q.top+q.height)return null;
      ray.setFromCamera(ndc.set(2*(x-q.left)/q.width-1,1-2*(y-q.top)/q.height),camera);
      return ray.intersectObjects(active,false)[0]?.object.userData.faceId??null;
    }
    function projectFace(id){
      const o=inkMats[id]?.g;if(!o?.visible||!seen||dead)return null;
      o.getWorldPosition(p).project(camera);direction.set((p.x+1)*.5*width,(1-p.y)*.5*height,p.z);
      return{x:direction.x,y:direction.y,depth:direction.z};
    }
    function getPixelsPerCm(){
      // Orthographic CSS scale. Do not use the DPR-scaled draw buffer.
      return seen&&!dead?height/(camera.top-camera.bottom):null;
    }
    function destroy(){
      if(dead)return;dead=true;own.forEach(a=>a.dispose());own.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,pick,projectFace,getPixelsPerCm,destroy});
  }
  return Object.freeze({create});
});
