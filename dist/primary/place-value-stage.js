/* An identity-preserving wooden manipulative. Each Core stick is one actual
 * mesh in both situations, with no animated count, fake proxy or texture count. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PlaceValueStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=PI*2,HALF=PI*.5,L=6.80,R=.238;
  // A tied ten is two supported rows of five. Adjacent straight barrels
  // touch at their actual mesh diameter; the chamfered ends and diagonal
  // gaps remain visible for counting. The loose tray keeps its own pitch.
  const spacing=2*Math.fround(R);
  const defaults=Object.freeze({azimuth:344,elevation:49,zoom:1});
  const finite=(x,f)=>Number.isFinite(x)?x:f,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function arrangement(b,r){
    const bc=b>2?3:2,br=Math.max(1,Math.ceil(b/bc)),
      rc=r<=20?Math.max(7,Math.ceil(r/2)):r<=60?12:17,
      rr=Math.max(1,Math.ceil(r/rc)),laneGap=2.12,
      wb=Math.max(7.55,bc*3.22+.87),wr=Math.max(7.65,rc*.735+1.34);
    return {
      bundle:{count:b,cols:bc,rows:br,span:3.22,width:wb,x:-(wr+laneGap)*.5,heightStep:1.14,depthStep:7.75,y:.93},
      loose:{count:r,cols:rc,rows:rr,span:.735,width:wr,x:(wb+laneGap)*.5,heightStep:.70,depthStep:7.69,y:.61}
    };
  }
  function position(spec,i){
    const row=Math.floor(i/spec.cols),count=Math.min(spec.cols,spec.count-row*spec.cols),col=i%spec.cols;
    return [(col-(count-1)*.5)*spec.span+spec.x,spec.y+(spec.rows-1-row)*spec.heightStep,
      (row-(spec.rows-1)*.5)*spec.depthStep];
  }
  const rng=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  function woodPaint(c,w,h){
    c.fillStyle='#edc68e';c.fillRect(0,0,w,h);
    const x=c.createLinearGradient(0,0,w,0);
    x.addColorStop(0,'#c99761');x.addColorStop(.11,'#e4bc88');x.addColorStop(.47,'#f2d4a5');
    x.addColorStop(.68,'#e9bc82');x.addColorStop(.91,'#eac693');x.addColorStop(1,'#c99a62');
    c.fillStyle=x;c.fillRect(0,h*.134,w,h*.734);
    const r=rng(142799);
    for(let i=0;i<114;i++){
      const x=r()*w,y=h*(.134+r()*.27),len=h*(.18+r()*.30),wobble=(r()-.5)*w*.07;
      c.strokeStyle=i%4===0?'rgba(255,239,198,.31)':'rgba(143,87,40,.18)';c.lineWidth=.48+r()*1.2;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+wobble,y+len*.38,x-wobble,y+len*.7,x+wobble*.5,Math.min(y+len,h*.867));c.stroke();
    }
    for(const y of [h*.068,h*.931]){
      c.fillStyle='#f4dbad';c.fillRect(0,y-h*.059,w,h*.118);
      for(let i=0;i<13;i++){
        const a=.014+i*.035;
        c.strokeStyle=i%4===0?'rgba(169,109,55,.42)':'rgba(165,111,58,.23)';c.lineWidth=1.45;
        c.beginPath();c.ellipse(w*(.54-i*.004),y+h*.0014*i,w*a,h*a*.105,0,0,TAU);c.stroke();
      }
      for(let i=0;i<580;i++){
        c.fillStyle=i%2?'rgba(221,165,98,.26)':'rgba(255,238,190,.38)';
        c.fillRect(r()*w,y+(r()-.5)*h*.106,1,1.1);
      }
    }
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xeaf2e8,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const old=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 45% 29%,#fffcef 0%,#f4f8ed 57%,#e3efe5 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.05,160),assets=new Set();
    const keep=o=>{assets.add(o);return o;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=id;return o;};
    const mesh=(p,g,m,x,y,z)=>put(p,new T.Mesh(g,m),x,y,z);
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,specular:'#adbaa5',shininess:25,...o}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function tile(w,h,draw){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function map(w,h,paint){
      const n=keep(new T.CanvasTexture(tile(w,h,paint)));n.colorSpace=T.SRGBColorSpace;n.generateMipmaps=false;
      n.minFilter=T.LinearFilter;n.anisotropy=Math.min(renderer.capabilities?.getMaxAnisotropy?.()||1,8);return n;
    }
    function type(c,v,x,y,size,fill,max){
      c.font='700 '+size+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillStyle=fill;c.fillText(v,x,y,max);
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>tile(80,80,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fffdf4');g.addColorStop(.45,'#e8ecda');
      g.addColorStop(.74,'#9bb4a6');g.addColorStop(1,'#d4e1cd');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#fffdef';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(6+i*4,8,18,65);c.fillRect(56,14,14,41);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(c,r=.20,o={})=>satin(c,{envMap:studio,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfbfff0,0xd7dbbd,1.61));
    put(scene,new T.DirectionalLight(0xffedcf,1.79),-17,26,17);
    put(scene,new T.DirectionalLight(0xdcefe4,.68),20,8,-19);
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true},
      beam=alloy('#b4cec2',.20,{...clear,opacity:.33}),
      sheet=alloy('#cfded3',.16,{...clear,opacity:.153}),
      ridge=alloy('#71958a',.19),cream=alloy('#e6eddc',.21),
      dark=alloy('#456258',.13),chosen=basic('#b86630',{...clear,opacity:.77}),
      wovenBlue=alloy('#517d70',.10,{shininess:9,specular:'#afc8ae'}),
      lightBlue=alloy('#83a088',.11,{shininess:13}),
      wovenRed=alloy('#a9543f',.12,{shininess:9,specular:'#d7a077'}),
      lightRed=alloy('#c38762',.10,{shininess:13});
    const grain=map(320,512,woodPaint),
      woods=[satin('#fff5dc',{map:grain,shininess:31}),satin('#fdf2d7',{map:grain,shininess:30}),
        satin('#fff1c9',{map:grain,shininess:24})];
    const square=keep(new T.BoxGeometry()),plane=keep(new T.PlaneGeometry()),sphere=keep(new T.SphereGeometry(1,16,12)),
      pickingMark=keep(new T.TorusGeometry(R+.078,.025,10,34));
    function block(p,w,h,d,m,x,y,z){const a=mesh(p,square,m,x,y,z);a.scale.set(w,h,d);return a;}
    function tile3(p,w,h,m,x,y,z){const a=mesh(p,plane,m,x,y,z);a.scale.set(w,h,1);return a;}
    function ball(p,r,m,x,y,z){const a=mesh(p,sphere,m,x,y,z);a.scale.setScalar(r);return a;}
    function woodGeometry(){
      const steps=32,contour=[[-L*.5,R*.801],[-L*.5+.051,R*.973],[-L*.5+.109,R],[L*.5-.109,R],[L*.5-.051,R*.973],[L*.5,R*.801]],
        a=[],uv=[],idx=[];
      for(let i=0;i<contour.length;i++){
        const [z,r]=contour[i];
        for(let j=0;j<=steps;j++){
          const o=j*TAU/steps;a.push(r*Math.cos(o),r*Math.sin(o),z);
          uv.push(j/steps,.136+.728*(z/L+.5));
        }
        if(i<contour.length-1)for(let j=0;j<steps;j++){
          const p=i*(steps+1)+j,q=p+1,b=p+steps+1,c=b+1;idx.push(p,c,b,p,q,c);
        }
      }
      for(const f of [-1,1]){
        const p=a.length/3,v=f>0?.932:.068;
        a.push(0,0,f*L*.5);uv.push(.5,v);
        for(let j=0;j<=steps;j++){
          const o=j*TAU/steps,x=Math.cos(o),y=Math.sin(o);
          a.push(R*.801*x,R*.801*y,f*L*.5);uv.push(.5+x*.449,v+y*.049);
          if(j<steps){if(f>0)idx.push(p,p+j+1,p+j+2);else idx.push(p,p+j+2,p+j+1);}
        }
      }
      const o=keep(new T.BufferGeometry());o.setAttribute('position',new T.Float32BufferAttribute(a,3));o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.setIndex(idx);o.computeVertexNormals();return o;
    }
    const fullStick=woodGeometry();
    // Keep the woven strand surfaces outside the real rod bodies, without
    // moving the rods or shifting either tie along its wooden bundle.
    // Check the faces between braid vertices too: corner chords cut inward
    // slightly farther than their vertices. Keep the outside braid against
    // the wooden silhouette without slicing into the four corner shafts.
    const wrapStandOff=.0245;
    function ropeGeometry(strands){
      const temp=[],idx=[],normal=[];
      for(const [shift,height] of strands){
        const path=[],hw=2*spacing,hh=spacing*.5,r=R+height+wrapStandOff;
        for(const [sx,sy,a0] of [[1,1,0],[-1,1,HALF],[-1,-1,PI],[1,-1,PI+HALF]]){
          for(let i=0;i<=10;i++){
            const a=a0+i*.1*HALF;
            path.push(new T.Vector3(sx*hw+Math.cos(a)*r,sy*hh+Math.sin(a)*r,shift+.011*Math.sin(a*10)));
          }
        }
        const path0=new T.CatmullRomCurve3(path,true,'centripetal'),tmp=new T.TubeGeometry(path0,85,.049,8,true),
          p=tmp.getAttribute('position'),n=tmp.getAttribute('normal'),k=temp.length/3;
        for(let i=0;i<p.count;i++){
          temp.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));
        }
        for(const i of tmp.index.array)idx.push(i+k);
        tmp.dispose();
      }
      const o=keep(new T.BufferGeometry());o.setAttribute('position',new T.Float32BufferAttribute(temp,3));
      o.setAttribute('normal',new T.Float32BufferAttribute(normal,3));o.setIndex(idx);return o;
    }
    const twine=ropeGeometry([[-.164,.028],[-.081,.038],[0,.038],[.081,.035],[.164,.027]]),
      fibers=ropeGeometry([[-.124,.040],[.126,.039]]);
    const shadowMap=map(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(58,94,72,.30)');g.addColorStop(.65,'rgba(58,94,72,.13)');g.addColorStop(1,'rgba(58,94,72,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }),shadowInk=basic('#fff',{map:shadowMap,transparent:true,depthWrite:false});
    const rig=group(scene,'place-value-instrument'),trays=group(rig,'open-teaching-trays'),
      bundles=group(rig,'bundled-sticks'),loose=group(rig,'loose-sticks');
    function board(id,title,hue,pastel){
      const b=group(trays,id+'-tray'),trim=block(b,1,1,1,ridge,0,0,0);
      const texture=map(394,124,(c,w,h)=>{
        c.fillStyle=pastel;c.fillRect(0,0,w,h);c.strokeStyle=hue;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        for(let i=0;i<(id==='bundle'?2:1);i++){c.fillStyle=hue;c.fillRect(29+i*14,26,6,h-52);}
        type(c,title,w*.532,h*.536,74,hue,w*.73);
      }),paint=basic('#fff',{map:texture});
      const floorY=-.129,floorHeight=.175,floorTop=floorY+floorHeight*.5;
      const bottom=block(b,1,floorHeight,1,sheet,0,floorY,0);bottom.name='clear-tray-floor-'+id;bottom.renderOrder=4;
      const shadow=tile3(b,1,1,shadowInk,0,-.39,0);shadow.rotation.x=-HALF;shadow.renderOrder=-20;shadow.name='soft-background-shadow';
      const bars={x:[block(b,.135,.168,1,beam,0,0,0),block(b,.135,.168,1,beam,0,0,0)],
        z:[block(b,1,.168,.111,beam,0,0,0),block(b,1,.168,.111,beam,0,0,0)]};
      const feet=[];for(const sx of [-1,1])for(const sz of [-1,1]){
        const q=group(b,'tray-corner-'+id);
        block(q,.61,.315,.53,cream,0,-.103,0);block(q,.50,.105,.49,dark,0,-.287,0);feet.push({sx,sz,q});
      }
      const rails=[],shelfZ=id==='bundle'?1.97:1.75;
      for(let i=0;i<6;i++){
        const g=group(b,'separated-rest-'+id),shelf=[],feet=[];
        // Rest the bundle on the straight wood, not on a binding cord.
        for(const z of [-shelfZ,shelfZ]){
          const bridge=block(g,1,.09,.22,beam,0,0,z);bridge.name='clear-rest-rail-'+id;shelf.push(bridge);
          for(const sign of [-1,1]){
            const post=block(g,.24,1,.20,beam,0,0,z);post.name='clear-rest-seat-'+id;feet.push({post,sign});
          }
        }
        rails.push({g,shelf,feet});
      }
      const head=group(b,'tray-name-'+id);
      const faceDepth=.20,capHeight=.059,capCenter=.04,inkOffset=.0007;
      const faceZ=faceDepth*.5+inkOffset,capTop=capCenter+capHeight*.5;
      const label=tile3(head,3.57,1.1,paint,0,-.54,faceZ),
        back=tile3(head,3.57,1.1,paint,0,-.54,-faceZ);
      back.rotation.y=PI;
      // Seat the print on its own physical face. The top cover joins the
      // upright above the end of the vertical print, not through its ink.
      const up=tile3(head,3.57,1.10,paint,0,capTop+inkOffset,.492);up.rotation.x=-HALF;
      block(head,3.65,capHeight,1.16,trim.material,0,capCenter,.492);
      block(head,3.67,1.16,faceDepth,trim.material,0,-.54,0);
      function set(spec){
        b.position.x=spec.x;
        const depth=(spec.rows-1)*spec.depthStep+L+1.22,x=spec.width*.5,z=depth*.5;
        bottom.scale.x=spec.width;bottom.scale.z=depth;
        shadow.scale.x=spec.width+1.21;shadow.scale.y=depth+1.59;
        for(let i=0;i<2;i++){
          const s=i?1:-1,a=bars.x[i],d=bars.z[i];
          a.position.x=s*x;a.scale.z=depth;
          d.position.z=s*z;d.scale.x=spec.width;
        }
        for(const q of feet){q.q.position.x=q.sx*(x-.27);q.q.position.z=q.sz*(z-.28);}
        for(const [i,r] of rails.entries()){
          r.g.visible=i<spec.rows;if(!r.g.visible)continue;
          const y=spec.y+(spec.rows-1-i)*spec.heightStep-(id==='bundle'?spacing*.5+R+.044:R+.044);
          r.g.position.set(0,y,(i-(spec.rows-1)*.5)*spec.depthStep);
          for(const a of r.shelf)a.scale.x=spec.width-.60;
          // Four outboard seats connect the existing open rest to the clear base
          // while leaving a clear sightline beneath the middle of every rod.
          const lower=floorTop-.0125-y,upper=-.030;
          for(const {post,sign} of r.feet){
            post.position.x=sign*(x-.48);post.position.y=(lower+upper)*.5;
            post.scale.y=upper-lower;
          }
        }
        head.position.z=z+.14;
        trim.visible=false;
        return {x:spec.x,w:spec.width+.82,d:depth+2.13,y:spec.y+(spec.rows-1)*spec.heightStep+.94};
      }
      return{set,shadow};
    }
    const shells={bundle:board('bundle','成捆','#466e66','#e3eee0'),loose:board('loose','散棒','#936143','#f4e9d9')};
    const rods=new Map(),bundlesNow=new Map(),looseNow=new Map(),halos=new Map();
    let snapshot=null,layout=null,fitting=[],drawn=false,dead=false,w=1,h=1,pixels=0;
    const selectSet=x=>Array.isArray(x)?new Set(x):x&&typeof x.has==='function'?x:null;
    function stick(id){
      if(rods.has(id))return rods.get(id);
      let s=0;for(const n of id)s=(s+n.charCodeAt(0))%woods.length;
      const a=mesh(loose,fullStick,woods[s]);a.name='rod-'+id;a.userData={id,length:L,radius:R,physicalStick:true,axis:'z'};
      rods.set(id,a);return a;
    }
    function outline(id){
      if(halos.has(id))return halos.get(id);
      const n=group(loose,'mark-'+id);
      mesh(n,pickingMark,chosen,0,0,-L*.5+.13);mesh(n,pickingMark,chosen,0,0,L*.5-.13);
      const bar=block(n,.065,.063,L-.27,chosen,-R-.071,.054,0);bar.renderOrder=7;
      halos.set(id,n);return n;
    }
    function bundleModel(id){
      if(bundlesNow.has(id))return bundlesNow.get(id);
      const g=group(bundles,'bundle-'+id);
      g.userData={kind:'bundle',id,childrenAreActualSticks:true};
      for(const [z,main,tint] of [[-1.48,wovenBlue,lightBlue],[1.48,wovenRed,lightRed]]){
        const rope=mesh(g,twine,main,0,0,z);rope.name='bundle-tying-rope';
        mesh(g,fibers,tint,0,.001,z);
        ball(g,.122,tint,.13,.543+wrapStandOff,z).scale.set(.127,.092,.154);
      }
      const halo=group(g,'selected-bundle-outline-'+id);
      halo.visible=false;
      // Bracket corners sit beyond the actual envelope of the ten real ends;
      // unlike an overlay or an extra 'stick', they cannot hide a count.
      for(const z of [-L*.5+.045,L*.5-.045])
        for(const x of [-1,1])for(const y of [-1,1]){
          const h=block(halo,.265,.072,.091,chosen,x*(1.54-.11),y*.632,z);
          const v=block(halo,.073,.207,.091,chosen,x*1.54,y*(.632-.087),z);
          h.renderOrder=v.renderOrder=9;
        }
      const out={g,grip:null,halo};bundlesNow.set(id,out);return out;
    }
    function layoutKey(q){return JSON.stringify([q.bundles.map(c=>[c.id,c.stickIds]),q.loose]);}
    function place(q){
      const key=layoutKey(q);
      if(key===snapshot)return;
      snapshot=key;layout=arrangement(q.bundles.length,q.loose.length);
      fitting=Object.entries(layout).map(([id,s])=>shells[id].set(s));looseNow.clear();
      const active=new Set(q.bundles.map(x=>x.id));const ids=new Set(q.loose);
      for(const [i,c] of q.bundles.entries()){
        const o=bundleModel(c.id),a=position(layout.bundle,i);
        o.g.position.set(...a);
        for(const [i,id] of c.stickIds.entries()){
          ids.add(id);
          const r=stick(id);o.g.add(r);r.visible=true;r.position.set((i%5-2)*spacing,(Math.floor(i/5)-.5)*spacing,0);
          r.userData={...r.userData,kind:'bundle',bundleId:c.id,slot:[i%5,Math.floor(i/5)]};
          if(i===2)o.grip=r;
        }
        o.g.userData.stickIds=[...c.stickIds];
      }
      for(const [i,id] of q.loose.entries()){
        const a=stick(id),s=position(layout.loose,i);
        loose.add(a);a.visible=true;a.position.set(...s);
        a.userData={...a.userData,kind:'loose',bundleId:null,slot:null};
        looseNow.set(id,a);
      }
      // Core retains a stick identifier across bundle/unbundle. A user
      // configure can genuinely retire it, so retire its renderer node too.
      for(const [id,a] of rods)if(!ids.has(id)){
        a.removeFromParent();rods.delete(id);
        if(halos.has(id)){halos.get(id).removeFromParent();halos.delete(id);}
      }
      for(const [id,o] of bundlesNow)if(!active.has(id)){o.g.removeFromParent();bundlesNow.delete(id);}
      scene.userData={total:q.total,actualMeshCount:rods.size,pedagogical:true,modelOnly:true,noHiddenExtras:true};
    }
    function selection(ids,bundleId){
      for(const mark of halos.values())mark.visible=false;
      for(const [id,o] of bundlesNow)o.halo.visible=typeof bundleId==='string'?id===bundleId:ids?.has(id)===true;
      if(ids)for(const [id,r] of looseNow)if(ids.has(id)){
        const mark=outline(id);mark.visible=true;mark.position.copy(r.position);
      }
    }
    const aim=[0,0,0],shift=new T.Vector3(),forward=new T.Vector3(),p0=new T.Vector3(),
      ray=new T.Raycaster(),ndc=new T.Vector2();
    function fit(o){
      const aspect=w/h,s=o.camera??{},view=o.view;
      if(view==='tips'||view==='front'){cam.position.set(0,0,58);cam.up.set(0,1,0);}
      else if(view==='top'){cam.position.set(0,58,0);cam.up.set(0,0,-1);}
      else{
        const p=O.pose({azimuth:finite(s.azimuth,defaults.azimuth),elevation:finite(s.elevation,defaults.elevation)},aim,58);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      for(const b of fitting)for(const x of [b.x-b.w*.5,b.x+b.w*.5])for(const y of [-1.18,b.y])
        for(const z of [-b.d*.5,b.d*.5]){
          const a=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
          left=Math.min(left,a);right=Math.max(right,a);bottom=Math.min(bottom,v);top=Math.max(top,v);
        }
      const x=(left+right)*.5,y=(bottom+top)*.5;
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(shift);cam.updateMatrixWorld(true);
      const z=clamp(finite(s.zoom,1),.74,2.62),base=Math.max(((right-left)*.5+1.05)/aspect,(top-bottom)*.5+1.03,4),
        safe=Math.max(((right-left)*.5+.34)/aspect,(top-bottom)*.5+.35,3.1),
        f=s.allowCrop===true?base/z:Math.max(safe,base/z);
      cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;cam.updateProjectionMatrix();
      cam.getWorldDirection(forward);
      for(const o of Object.values(shells))o.shadow.visible=forward.y<-.035;
    }
    const contextMissing=()=>renderer.getContext?.()?.isContextLost?.()===true;
    function render(o={}){
      drawn=false;
      const q=o.model??(o.state?.ok?o.state:root.PlaceValueCore?.model(o.state));
      if(dead||contextMissing()||q?.ok!==true||!Array.isArray(q.bundles)||!Array.isArray(q.loose))return false;
      const r=canvas.getBoundingClientRect?.();
      // A retained backing store is not a visible counting surface.
      if(!Number.isFinite(r?.width)||!Number.isFinite(r?.height)||r.width<=0||r.height<=0)return false;
      const W=canvas.clientWidth||r.width,H=canvas.clientHeight||r.height,
        p=Math.min(root.devicePixelRatio||1,W>=860?1.46:1.67);
      if(w!==W||h!==H||p!==pixels){w=W;h=H;pixels=p;renderer.setPixelRatio(p);renderer.setSize(w,h,false);}
      place(q);
      if(o.showSelection===false)selection(null,null);
      else selection(selectSet(o.selected),o.selectedBundle??o.selectedBundleId);
      fit(o);
      const before=renderer.info?.render?.frame;
      renderer.render(scene,cam);
      const after=canvas.getBoundingClientRect?.(),info=renderer.info?.render;
      // The real Three renderer exposes both a frame counter and draw calls.
      // Do not reactivate from an early-return/no-op on a still-live context.
      const issued=!Number.isFinite(before)||(info?.frame>before&&info.calls>0);
      drawn=issued&&!contextMissing()&&after?.width===r.width&&after.height===r.height;
      return drawn;
    }
    function isVisible(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;}
    function project(id){
      const n=looseNow.get(id)??bundlesNow.get(id)?.grip;
      if(!n||!drawn||dead||contextMissing()||!isVisible(n))return null;
      n.getWorldPosition(p0).project(cam);
      return{x:(p0.x+1)*w*.5,y:(1-p0.y)*h*.5};
    }
    // Distinguish empty space (where touch slop helps) from the visible
    // face of a solid fixture which is not a counting object.
    const occupied=Symbol('opaque tray fixture');
    function intersect(x,y,r){
      ndc.set((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height);ray.setFromCamera(ndc,cam);
      const hits=ray.intersectObject(rig,true);
      for(const h of hits){
        let o=h.object;
        if(!isVisible(o)||o.material.transparent)continue;
        for(;o&&o!==rig;o=o.parent){
          const n=o.userData;
          if(n.physicalStick&&n.kind==='loose')return{kind:'loose',id:n.id};
          if(n.kind==='bundle')return{kind:'bundle',id:n.bundleId??n.id};
        }
        return occupied;
      }
      return null;
    }
    function pick(x,y){
      const r=canvas.getBoundingClientRect?.();
      if(!drawn||dead||contextMissing()||!r?.width||!r?.height||!Number.isFinite(x)||!Number.isFinite(y)||
        x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      const hit=intersect(x,y,r);
      if(hit===occupied)return null;
      if(hit)return hit;
      const nearby=[];
      for(const [id,kind] of [...[...looseNow.keys()].map(id=>[id,'loose']),...[...bundlesNow.keys()].map(id=>[id,'bundle'])]){
        const p=project(id),a=r.left+p.x*r.width/w,b=r.top+p.y*r.height/h,d=Math.hypot(a-x,b-y);
        if(d<=14)nearby.push({a,b,d,id,kind});
      }
      nearby.sort((a,b)=>a.d-b.d);
      for(const k of nearby){
        const owner=intersect(k.a,k.b,r);
        if(owner?.kind===k.kind&&owner.id===k.id)return owner;
      }
      return null;
    }
    function destroy(){
      if(dead)return;
      dead=true;assets.forEach(a=>a.dispose());assets.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=old??'';
    }
    return Object.freeze({render,pick,project,destroy});
  }
  return Object.freeze({create,defaults,stickLength:L,stickRadius:R});
});
