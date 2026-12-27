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
  function create(canvas){return assemble(canvas,null);}
  function assemble(canvas,apparatus){
    const T=apparatus?.THREE??root.THREE,O=root.BuoyancyOrbit;
    if(!T||(!apparatus&&(!O||!canvas||!root.document?.createElement)))return null;
    const assets=apparatus?.assets??new Set();
    let renderer,old,scene,cam;
    if(apparatus){
      // A detached, ordinary group is only a construction parent.  The
      // visitor's hall owns the one real scene, eye, renderer and lights.
      scene=new T.Group();
    }else{
      try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xeaf2e8,0);
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
      old=canvas.style?.background;
      if(canvas.style)canvas.style.background='radial-gradient(ellipse at 45% 29%,#fffcef 0%,#f4f8ed 57%,#e3efe5 100%)';
      scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,.05,160);
    }
    const keep=o=>{assets.add(o);return o;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=id;return o;};
    const mesh=(p,g,m,x,y,z)=>put(p,new T.Mesh(g,m),x,y,z);
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,specular:'#adbaa5',shininess:25,...o}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function tile(w,h,draw){const c=apparatus?apparatus.makeCanvas():root.document.createElement('canvas');c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function map(w,h,paint){
      const n=keep(new T.CanvasTexture(tile(w,h,paint)));n.colorSpace=T.SRGBColorSpace;n.generateMipmaps=false;
      n.minFilter=T.LinearFilter;n.anisotropy=apparatus?apparatus.maxAnisotropy:Math.min(renderer.capabilities?.getMaxAnisotropy?.()||1,8);return n;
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
    if(!apparatus){
      scene.add(new T.HemisphereLight(0xfbfff0,0xd7dbbd,1.61));
      put(scene,new T.DirectionalLight(0xffedcf,1.79),-17,26,17);
      put(scene,new T.DirectionalLight(0xdcefe4,.68),20,8,-19);
    }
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
      const o=keep(new T.BufferGeometry());o.setAttribute('position',new T.Float32BufferAttribute(a,3));o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      // The wrapped grain needs its two UV seam vertices. Shade the same
      // continuous barrel surface as one physical vertex, without merging
      // the separately authored flat end-grain caps or changing the mesh.
      const stride=steps+1,capStart=contour.length*stride;
      o.setIndex(idx.map(k=>k<capStart&&k%stride===steps?k-steps:k));
      o.computeVertexNormals();
      const normal=o.getAttribute('normal');
      for(let i=0;i<contour.length;i++){
        const first=i*stride,last=first+steps;
        normal.setXYZ(last,normal.getX(first),normal.getY(first),normal.getZ(first));
      }
      o.setIndex(idx);return o;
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
    // Four broad, chamfered pedestal seats carry the original tray pads
    // above the hanging nameplate. There is no long rail spanning the clear
    // underside; its original rods remain countable through the open middle.
    // The existing trays are transparent acrylic. Make their substantial
    // elevation seats in the same class of material so oblique underside
    // observation can still see and select the original rods through them.
    const pedestalAcrylic=alloy('#b9d3c5',.24,{...clear,opacity:.153,shininess:64}),
      siliconeSole=alloy('#739d8d',.08,{...clear,opacity:.14,shininess:12});
    const pedestalSection=new T.Shape();
    [[-.36,-1.075],[-.41,-1.045],[-.41,-.390],[-.35,-.330],
      [.35,-.330],[.41,-.390],[.41,-1.045],[.36,-1.075]].forEach(([x,y],i)=>
      i?pedestalSection.lineTo(x,y):pedestalSection.moveTo(x,y));
    pedestalSection.closePath();
    const pedestalGeometry=keep(new T.ExtrudeGeometry(pedestalSection,{depth:.80,bevelEnabled:false,steps:1}));
    pedestalGeometry.translate(0,0,-.40);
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
      const shadow=tile3(b,1,1,shadowInk,0,-1.18,0);shadow.rotation.x=-HALF;shadow.renderOrder=-20;shadow.name='soft-background-shadow';
      const bars={x:[block(b,.135,.168,1,beam,0,0,0),block(b,.135,.168,1,beam,0,0,0)],
        z:[block(b,1,.168,.111,beam,0,0,0),block(b,1,.168,.111,beam,0,0,0)]};
      const feet=[];for(const sx of [-1,1])for(const sz of [-1,1]){
        const q=group(b,'tray-corner-'+id),seat=group(b,'removable-tray-pedestal-'+id);
        block(q,.61,.315,.53,cream,0,-.103,0);block(q,.50,.105,.49,dark,0,-.287,0);
        const body=mesh(seat,pedestalGeometry,pedestalAcrylic,0,0,0),pad=block(seat,.78,.095,.76,siliconeSole,0,-1.1025,0);
        body.name='chamfered-tray-pedestal-'+id;pad.name='pedestal-rubber-'+id;
        feet.push({sx,sz,q,seat});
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
        for(const f of feet){f.q.position.x=f.sx*(x-.27);f.q.position.z=f.sz*(z-.28);f.seat.position.copy(f.q.position);}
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
    let snapshot=null,layout=null,fitting=[],drawn=false,dead=false,w=1,h=1,pixels=0,moving=null;
    const flight=group(rig,'actual-ten-rod-transfer');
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
      const inventory={total:q.total,actualMeshCount:rods.size,pedagogical:true,modelOnly:true,noHiddenExtras:true};
      if(apparatus)Object.assign(rig.userData,inventory);else scene.userData=inventory;
    }
    function selection(ids,bundleId){
      for(const mark of halos.values())mark.visible=false;
      for(const [id,o] of bundlesNow)o.halo.visible=typeof bundleId==='string'?id===bundleId:ids?.has(id)===true;
      if(ids)for(const [id,r] of looseNow)if(ids.has(id)){
        const mark=outline(id);mark.visible=true;mark.position.copy(r.position);
      }
    }
    if(apparatus){
      // The exact geometry authored above is the only model.  No second
      // renderer, scene, camera, gesture or journal authority is allocated.
      rig.removeFromParent();rig.visible=false;
      // The independent backdrop shadow is not a physical part. A mounted
      // tabletop and the hall's own lighting already supply its ground.
      for(const tray of Object.values(shells))tray.shadow.visible=false;
      const retainMeshes=()=>rig.traverse(o=>{if(o.isMesh)o.userData.keepInstanceTransform=true;});
      retainMeshes();
      let state=null,current=null,requestedVisible=false;
      // Success means the authored model was prepared, never that a hall
      // renderer has presented it or any observation is authorised.
      function applyState(next,options={}){
        if(dead||!options||typeof options!=='object')return false;
        const q=apparatus.core.model(next);
        if(q?.ok!==true)return false; // only a real state of the original Core
        place(q);
        if(options.showSelection===false)selection(null,null);
        else selection(selectSet(options.selected),options.selectedBundle??options.selectedBundleId);
        retainMeshes();state=next;current=q;rig.visible=requestedVisible;return true;
      }
      function setVisible(visible){
        if(dead)return false;requestedVisible=visible===true;rig.visible=requestedVisible&&!!current;return rig.visible;
      }
      function localBounds(){
        if(dead||!current)return null;
        rig.updateWorldMatrix(true,true);
        const det=rig.matrixWorld.determinant();
        if(!Number.isFinite(det)||det===0)return null;
        const inv=rig.matrixWorld.clone().invert(),out=new T.Box3().makeEmpty(),m=new T.Matrix4();
        function take(n){
          if(!n.visible)return;
          if(n.isMesh&&n.geometry?.attributes?.position&&n.name!=='soft-background-shadow'){
            const g=n.geometry;
            if(!g.boundingBox)g.computeBoundingBox();
            if(g.boundingBox&&!g.boundingBox.isEmpty())out.union(g.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv,n.matrixWorld)));
          }
          for(const child of n.children)take(child);
        }
        // Even a hidden mounted apparatus has a measurable physical local
        // envelope, without showing its unloaded scene or a fake inventory.
        for(const child of rig.children)take(child);
        return out.isEmpty()?null:Object.freeze({min:Object.freeze(out.min.toArray()),max:Object.freeze(out.max.toArray())});
      }
      function dispose(){
        if(dead)return;dead=true;rig.visible=false;rig.removeFromParent();rig.clear();
        assets.forEach(a=>a.dispose());assets.clear();rods.clear();bundlesNow.clear();looseNow.clear();halos.clear();
        state=null;current=null;requestedVisible=false;
      }
      return Object.freeze({root:rig,applyState,setVisible,localBounds,
        getState:()=>state,getModel:()=>current,rod:id=>dead?null:rods.get(id)??null,dispose});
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
      for(const b of [...fitting,...(o.motionBounds??[])])for(const x of [b.x-b.w*.5,b.x+b.w*.5])for(const y of [-1.18,b.y])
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
      if(dead||moving||contextMissing()||q?.ok!==true||!Array.isArray(q.bundles)||!Array.isArray(q.loose))return false;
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
    const smooth=t=>t*t*(3-2*t);
    function positions(q){
      const l=arrangement(q.bundles.length,q.loose.length),out=new Map();
      q.bundles.forEach((c,i)=>{const a=position(l.bundle,i);c.stickIds.forEach((id,j)=>
        out.set(id,new T.Vector3(a[0]+(j%5-2)*spacing,a[1]+(Math.floor(j/5)-.5)*spacing,a[2])));});
      q.loose.forEach((id,i)=>out.set(id,new T.Vector3(...position(l.loose,i))));return out;
    }
    function bindings(id,visible){
      const b=bundlesNow.get(id);
      if(b)for(const n of b.g.children)if(n!==b.halo&&!n.userData.physicalStick)n.visible=visible;
    }
    function restoreArrangement(q){
      snapshot=null;place(q);
      for(const id of bundlesNow.keys())bindings(id,true);
      selection(null,null);drawn=false;
    }
    function beginTransfer(before,after,action){
      if(dead||moving||!drawn||contextMissing()||snapshot!==layoutKey(before)||
        !before?.ok||!after?.ok||before.total!==after.total||!action?.ok||
        !['bundle','unbundle'].includes(action.kind)||action.stickIds?.length!==10)return false;
      const ids=Array.from(action.stickIds),leg=positions(after);
      if(new Set(ids).size!==10||leg.size!==rods.size||
        !ids.every(id=>rods.has(id)&&leg.has(id)))return false;
      const tied=(action.kind==='bundle'?after:before).bundles.find(b=>b.id===action.bundleId);
      if(!tied||tied.stickIds.some((id,i)=>id!==ids[i]))return false;
      rig.updateWorldMatrix(true,true);
      const p=[...rods.values()].map(r=>rig.worldToLocal(r.getWorldPosition(new T.Vector3())));
      const all=[...p,...leg.values()];
      const lift=Math.max(...all.map(v=>v.y+R),...fitting.map(b=>b.y))+1.55;
      const paths=ids.map((id,i)=>({id,rod:rods.get(id),
        source:rig.worldToLocal(rods.get(id).getWorldPosition(new T.Vector3())),
        target:leg.get(id),lane:lift+i*(spacing+.095)}));
      // Start and target rods are the same identities already in this scene.
      // At the high horizontal phase the real cylinders occupy distinct y
      // lanes; the ordering keeps the two rows apart during tying/untying.
      const x0=Math.min(...all.map(v=>v.x))-1.25,x1=Math.max(...all.map(v=>v.x))+1.25;
      const span=Math.max(...all.map(v=>Math.abs(v.z)))+L*.5+1.35;
      // Both real tray bounds are part of the camera envelope from the
      // first flight frame. Switching which rack can receive the sticks
      // at the high point must not move the teacher's ongoing camera.
      const targetBounds=Object.values(arrangement(after.bundles.length,after.loose.length)).map(spec=>{
        const depth=(spec.rows-1)*spec.depthStep+L+1.22;
        return{x:spec.x,w:spec.width+.82,d:depth+2.13,y:spec.y+(spec.rows-1)*spec.heightStep+.94};
      });
      moving={before,after,kind:action.kind,id:action.bundleId,paths,placed:false,
        bounds:[...fitting.map(v=>({...v})),...targetBounds,{x:(x0+x1)/2,w:x1-x0,d:span*2,y:paths.at(-1).lane+R+.75}]};
      selection(null,null);
      if(moving.kind==='unbundle')bindings(moving.id,false);
      for(const a of paths){
        flight.add(a.rod);a.rod.position.copy(a.source);
        Object.assign(a.rod.userData,{kind:'moving',bundleId:null,slot:null});
      }
      drawn=false;return true;
    }
    function cancelTransfer(){
      if(!moving)return false;
      const q=moving.before;moving=null;restoreArrangement(q);return true;
    }
    const vec=new T.Vector3(),viewport=new T.Vector4();
    function drawTransfer(t,o={}){
      const m=moving;
      if(!m||dead||contextMissing()||root.document.hidden||canvas.hidden||!Number.isFinite(t))return false;
      const r=canvas.getBoundingClientRect?.();
      if(!r||!Number.isFinite(r.width)||!Number.isFinite(r.height)||r.width<=0||r.height<=0)return false;
      const W=canvas.clientWidth||r.width,H=canvas.clientHeight||r.height,p=Math.min(root.devicePixelRatio||1,W>=860?1.46:1.67);
      if(w!==W||h!==H||p!==pixels){w=W;h=H;pixels=p;renderer.setPixelRatio(p);renderer.setSize(w,h,false);}
      t=clamp(t,0,1);const final=t>=1;
      if(final){restoreArrangement(m.after);}
      else{
        if(t>=.68&&!m.placed){
          // All moving rods are high above the two racks when the layout
          // adapts to the new counts. Hide the new bindings until rods land.
          snapshot=null;place(m.after);m.placed=true;
          if(m.kind==='bundle')bindings(m.id,false);
          for(const a of m.paths){
            flight.add(a.rod);
            Object.assign(a.rod.userData,{kind:'moving',bundleId:null,slot:null});
          }
          selection(null,null);
        }
        for(const a of m.paths){
          if(t<.30){const k=smooth(t/.30);vec.set(a.source.x,a.source.y+(a.lane-a.source.y)*k,a.source.z);}
          else if(t<.68){const k=smooth((t-.30)/.38);vec.set(a.source.x+(a.target.x-a.source.x)*k,a.lane,a.source.z+(a.target.z-a.source.z)*k);}
          else{const k=smooth((t-.68)/.32);vec.set(a.target.x,a.lane+(a.target.y-a.lane)*k,a.target.z);}
          a.rod.position.copy(vec);
        }
        scene.userData={...scene.userData,transferring:true,total:m.before.total,actualMeshCount:rods.size};
      }
      fit({...o,camera:{...(o.camera??{}),allowCrop:false},motionBounds:final?[]:m.bounds});
      cam.updateMatrixWorld(true);scene.updateMatrixWorld(true);
      const gl=renderer.getContext?.(),counter=renderer.info?.render?.frame,projection=cam.projectionMatrix.clone(),world=cam.matrixWorld.clone();
      const surface=()=>{const a=canvas.getBoundingClientRect?.(),v=renderer.getCurrentViewport?.(viewport);
        return a&&a.left===r.left&&a.top===r.top&&a.width===r.width&&a.height===r.height&&!canvas.hidden&&!root.document.hidden&&
          renderer.domElement===canvas&&renderer.getContext?.()===gl&&gl?.canvas===canvas&&!gl.isContextLost?.()&&
          canvas.width===Math.floor(w*pixels)&&canvas.height===Math.floor(h*pixels)&&
          gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&renderer.getPixelRatio?.()===pixels&&
          renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
          v&&v.x===0&&v.y===0&&v.z===canvas.width&&v.w===canvas.height&&
          cam.matrixWorld.equals(world)&&cam.projectionMatrix.equals(projection);
      };
      if(!Number.isFinite(counter)||!surface())return false;
      const seen=new Set(),hooks=[],end=scene.onAfterRender;let sceneEnded=false;
      for(const a of m.paths){
        const rod=a.rod,g=rod.geometry,mat=rod.material,mt=rod.matrixWorld.clone(),before=rod.onAfterRender;
        const hook=function(owner,origin,eye,geometry,material,...rest){
          before?.call(this,owner,origin,eye,geometry,material,...rest);
          if(owner===renderer&&origin===scene&&eye===cam&&geometry===g&&material===mat&&rod.geometry===g&&rod.material===mat&&
             scene.getObjectById(rod.id)===rod&&rod.matrixWorld.equals(mt)&&surface()&&renderer.info.render.frame===counter+1)seen.add(rod);
        };
        hooks.push({rod,before,hook});rod.onAfterRender=hook;
      }
      const sceneHook=function(owner,origin,eye,...rest){
        end?.call(this,owner,origin,eye,...rest);
        sceneEnded=owner===renderer&&origin===scene&&eye===cam&&seen.size===10&&surface()&&renderer.info.render.frame===counter+1;
      };
      scene.onAfterRender=sceneHook;
      try{renderer.render(scene,cam);}catch(_){return false;}
      finally{if(scene.onAfterRender===sceneHook)scene.onAfterRender=end;for(const h of hooks)if(h.rod.onAfterRender===h.hook)h.rod.onAfterRender=h.before;}
      if(!sceneEnded||!surface()||renderer.info.render.frame!==counter+1||renderer.info.render.calls<=0)return false;
      drawn=false;
      if(final){moving=null;drawn=true;}
      return true;
    }
    function isVisible(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;}
    function project(id){
      const n=looseNow.get(id)??bundlesNow.get(id)?.grip;
      if(!n||moving||!drawn||dead||contextMissing()||!isVisible(n))return null;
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
      if(moving||!drawn||dead||contextMissing()||!r?.width||!r?.height||!Number.isFinite(x)||!Number.isFinite(y)||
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
    return Object.freeze({render,pick,project,beginTransfer,drawTransfer,cancelTransfer,destroy});
  }
  function createApparatus({THREE=root.THREE,makeCanvas=()=>root.document?.createElement?.('canvas'),
      core=root.PlaceValueCore,maxAnisotropy=1}={}){
    if(!THREE?.Group||typeof makeCanvas!=='function'||typeof core?.model!=='function')return null;
    const assets=new Set(),cap=Number.isFinite(maxAnisotropy)?Math.max(1,Math.min(8,maxAnisotropy)):1;
    try{return assemble(null,{THREE,makeCanvas,core,maxAnisotropy:cap,assets});}
    catch(_){assets.forEach(a=>a.dispose?.());assets.clear();return null;}
  }
  return Object.freeze({create,createApparatus,defaults,stickLength:L,stickRadius:R});
});
