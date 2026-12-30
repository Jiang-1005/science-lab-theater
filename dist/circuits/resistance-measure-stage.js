/* Resistance measurement bench from the established virtual meter stage.
 * Three independent front devices, two real analog gauges and twelve
 * physical terminals follow ResistanceMeasureCore. A readable source voltage
 * is still not the unknown sample's branch drop. No real wiring instructions. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ResistanceMeasureStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(x, a));
  const normal = (x, fallback) => Number.isFinite(x) ? x : fallback;
  const W=14.54,D=7.88,CX=3.16,SUPPLY=-4.27,TARGET=4.27,SERIES=0,SPLIT=1.48,PORT=.805,DECK=.62,TOP=.93;
  const STANDARD=Object.freeze({azimuth:352,elevation:56,zoom:1});
  const emfAngle=t=>(-.835+1.67*clamp(t,0,1))*PI;
  const instrument = {
    A:{inner:.6,outer:3,ink:'#075f58',wash:'#d6f2e9',shell:'#098779'},
    V:{inner:3,outer:15,ink:'#164e87',wash:'#ddeefc',shell:'#296ac1'}
  };
  // X, Z, caption, collar. The origins are also the anchor points of leads, the
  // halo, and the hit test. Keep these in the same order as the button panel.
  const sockets = Object.freeze({
    BP:[SUPPLY-SPLIT,PORT,'+','red'], BM:[SUPPLY+SPLIT,PORT,'−','black'],
    LP:[SERIES-SPLIT,PORT,'L1','amber'], LM:[SERIES+SPLIT,PORT,'L2','amber'],
    RP:[TARGET-SPLIT,PORT,'R1','slate'], RM:[TARGET+SPLIT,PORT,'R2','slate'],
    AC:[-CX-1.80,-PORT,'COM','black'], A06:[-CX,-PORT,'0.6 A','red'], A3:[-CX+1.80,-PORT,'3 A','red'],
    VC:[ CX-1.80,-PORT,'COM','black'], V3:[ CX,-PORT,'3 V','red'], V15:[CX+1.80,-PORT,'15 V','red']
  });
  for(const o of Object.values(sockets))Object.freeze(o);
  function create(canvas) {
    const T = root.THREE, O = root.BuoyancyOrbit;
    if (!T || !O || !canvas || !root.document?.createElement) return null;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    } catch (_) { return null; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.setClearColor(0xe8f2f6,0);
    if (renderer.shadowMap) renderer.shadowMap.enabled = false;
    const previousBackground=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 28%,#fffdf1 0%,#f0f7ee 59%,#e5f3ec 100%)';
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.01,80);
    const resources = new Set();
    const keep = a => {resources.add(a);return a;};
    const add = (g,obj,x=0,y=0,z=0) => {obj.position.set(x,y,z);g.add(obj);return obj;};
    function group(g,name,...p) {
      const o=add(g,new T.Group(),...p);o.name=name;return o;
    }
    const fixed=group(scene,'instrument-bench'), leads=group(scene,'leads'), terminals=group(scene,'terminals');
    const occluders=[],occlude=obj=>{occluders.push(obj);return obj;};
    const mesh=(g,geo,mat,...pos)=>add(g,new T.Mesh(keep(geo),mat),...pos);
    const phong=(color,specular='#485b65',shininess=54,more={})=>
      keep(new T.MeshPhongMaterial({color,specular,shininess,...more}));
    const flat=(color,more={})=>keep(new T.MeshBasicMaterial({color,...more}));
    function sheet(w,h,draw) {
      const c=root.document.createElement('canvas');c.width=w;c.height=h;
      draw(c.getContext('2d'),w,h);return c;
    }
    function paint(w,h,draw) {
      const map=keep(new T.CanvasTexture(sheet(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);
      return map;
    }
    function words(c,s,x,y,px,color,max=1000,centerInk=false) {
      c.font='bold '+px+'px Arial, "Microsoft YaHei", "PingFang SC", sans-serif';
      c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;
      if(centerInk) {
        const m=c.measureText(s);
        y+=normal((m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,0);
      }
      c.fillText(s,x,y,max);
    }
    function gradient(c,h,stops) {
      const g=c.createLinearGradient(0,0,0,h);
      for(const [y,col] of stops)g.addColorStop(y,col);
      return g;
    }
    // The six softboxes live in a small in-memory cube map. This gives metal
    // distinct edges while avoiding any costly real-time reflection passes.
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>sheet(128,128,(c,w,h)=>{
      c.fillStyle=gradient(c,h,[[0,'#fafeff'],[.42,'#bbd3e2'],[.51,'#405268'],[.76,'#7996a1'],[1,'#e5f4f6']]);
      c.fillRect(0,0,w,h);c.fillStyle='#fffffa';
      if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(15+i*3,8,17,104);c.fillRect(71,17,36,44);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(color,reflectivity=.34)=>phong(color,'#f1f9ff',95,{envMap:studio,combine:T.MixOperation,reflectivity});
    scene.add(new T.HemisphereLight(0xf7fcff,0xd3e4e9,1.56));
    add(scene,new T.DirectionalLight(0xfff8eb,1.85),-4,8,4);
    add(scene,new T.DirectionalLight(0xc1e1ff,.89),5,4,-5);
    const steel=alloy('#aec0ca',.48), copper=alloy('#cd702e',.17), gold=alloy('#f4bc56',.2);
    const navy=phong('#203948'),edge=phong('#466676'),rubber=phong('#172b38','#293d47',18);
    const white=phong('#f0f6f3'),ice=phong('#cddfea'),clay=phong('#f6c674');
    const red=phong('#ee433a'),black=phong('#253743'),slate=phong('#437287');
    const amber=phong('#c48b48');
    const accent={red,black,slate,amber},heads={},scales={},signs={};
    const quad=keep(new T.PlaneGeometry(1,1)), cylinder=keep(new T.CylinderGeometry(1,1,1,32));
    const cube=keep(new T.BoxGeometry()), fillets=new Map();
    function panel(g,x,y,z,w,d,m) {
      const o=mesh(g,quad,m,x,y,z);o.scale.set(w,d,1);o.rotation.x=-PI/2;return o;
    }
    function bar(g,x,y,z,r,h,m,axis='y') {
      const o=mesh(g,cylinder,m,x,y,z);o.scale.set(r,h,r);
      if(axis==='x')o.rotation.z=-PI/2;
      if(axis==='z')o.rotation.x=PI/2;
      return o;
    }
    const stackSleeves=new Map(),sharedSleeves=new Set();
    function sleeve(g,y,outer,inner,h,mat) {
      const key=[outer,inner,h].join(':');
      let geo=stackSleeves.get(key);
      if(!geo){
        geo=new T.LatheGeometry([[inner,-h/2],[outer,-h/2],[outer,h/2],[inner,h/2],[inner,-h/2]]
          .map(p=>new T.Vector2(...p)),36);
        stackSleeves.set(key,geo);sharedSleeves.add(geo);
      }
      return mesh(g,geo,mat,0,y,0);
    }
    function round(g,x,y,z,r,wire,m,axis='y') {
      const o=mesh(g,new T.TorusGeometry(r,wire,8,36),m,x,y,z);
      if(axis==='x')o.rotation.y=PI/2;
      if(axis==='y')o.rotation.x=-PI/2;
      return o;
    }
    // Radius is independent of the aspect ratio: a 1 mm seam and a large
    // moulded case do not share the same bevel. Optional pitch gives a solid
    // sloped bezel from the flat deck to the elevated back of each dial.
    function box(g,x,y,z,w,h,d,m,r=0,pitch=0) {
      if(!r&&!pitch) {
        const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o;
      }
      const key=[w,h,d,r,pitch].join(':');
      let geo=fillets.get(key);
      if(!geo) {
        r=Math.min(w*.49,h*.49,d*.49,r);
        const n=5, dim=[w,h,d],v=new T.Vector3(),q=v.clone();
        geo=new T.BoxGeometry(w,h,d,n,n,n);
        const pos=geo.attributes.position,nor=geo.attributes.normal;
        for(let i=0;i<pos.count;i++) {
          v.fromBufferAttribute(pos,i);
          for(let j=0;j<3;j++) {
            const t=Math.round((v.getComponent(j)/dim[j]+.5)*n);
            q.setComponent(j,(t<3?-1:1)*(dim[j]/2-r));
            v.setComponent(j,t<3?t-2:t-3);
          }
          v.normalize();nor.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(q);
          if(pitch)v.y-=(v.y/h+.5)*pitch*v.z;
          pos.setXYZ(i,v.x,v.y,v.z);
        }
        if(pitch)geo.computeVertexNormals();
        fillets.set(key,geo);
      }
      return mesh(g,geo,m,x,y,z);
    }
    function screw(g,x,y,z,r=.072) {
      bar(g,x,y,z,r*1.15,.012,edge);bar(g,x,y+.011,z,r,.022,steel);
      box(g,x,y+.024,z,1.44*r,.005,.28*r,navy).rotation.y=x*z>0?.66:-.57;
    }
    // Draw one indexed mesh per finish. Kept separate: needles, selector,
    // switches, plug levels, replaceable cells and rewirable cable paths.
    function fuse(g,terminalOf=null) {
      g.updateMatrixWorld(true);
      const stacks=new Map(),inv=g.matrixWorld.clone().invert();
      g.traverse(obj=>{
        if(!obj.isMesh||!obj.geometry.index||obj.material.transparent||occluders.includes(obj))return;
        if(!stacks.has(obj.material))stacks.set(obj.material,[]);
        stacks.get(obj.material).push(obj);
      });
      for(const [material,parts] of stacks) {
        if(parts.length<2)continue;
        const count=parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
        const indices=parts.reduce((n,o)=>n+o.geometry.index.count,0);
        const geo=new T.BufferGeometry(),arr={};
        for(const [k,s] of [['position',3],['normal',3],['uv',2]]) {
          arr[k]=new Float32Array(count*s);geo.setAttribute(k,new T.BufferAttribute(arr[k],s));
        }
        const index=count>65535?new Uint32Array(indices):new Uint16Array(indices);
        let offset=0,t=0;
        const hitSpans=[];
        for(const part of parts) {
          const temp=part.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,part.matrixWorld));
          for(const [k,f] of Object.entries(arr))f.set(temp.attributes[k].array,offset*temp.attributes[k].itemSize);
          const id=terminalOf?.(part);
          if(id)hitSpans.push([t/3,(t+temp.index.count)/3,id]);
          for(const i of temp.index.array)index[t++]=offset+i;
          offset+=temp.attributes.position.count;temp.dispose();part.parent.remove(part);
        }
        geo.setIndex(new T.BufferAttribute(index,1));
        const combined=mesh(g,geo,material,0,0,0);combined.name='finish-'+material.id;
        if(hitSpans.length)combined.userData.hitSpans=hitSpans;
      }
    }
    // Soft contact shading is painted once. The four cases cast into the same
    // surface rather than producing four independent floating card shadows.
    const surface=paint(1440,920,(c,w,h)=>{
      c.fillStyle=gradient(c,h,[[0,'#f7fbfc'],[1,'#d4e6eb']]);c.fillRect(0,0,w,h);
      const sx=w/(W-.23),sz=h/(D-.23);
      for(let j=-6;j<=6;j++)for(let i=-11;i<=11;i++) {
        c.fillStyle='#58899449';c.fillRect(w/2+i*.5*sx-1.4,h/2+j*.5*sz-1.4,2.8,2.8);
      }
      for(const [x,z] of [[-CX,-1.965],[CX,-1.965],[SUPPLY,1.965],[SERIES,1.965],[TARGET,1.965]]) {
        const wid=z>0?3.96:5.11,a=w/2+(x-wid*.5)*sx,b=h/2+(z-1.565)*sz;
        for(const [y,blur,col] of [[9,26,'#284c657d'],[1,9,'#1a384d65']]) {
          c.save();c.shadowOffsetX=5;c.shadowOffsetY=y;c.shadowBlur=blur;
          c.shadowColor=col;c.fillStyle='#a6bdc7';c.fillRect(a,b,sx*wid,sz*3.13);c.restore();
        }
      }
    });
    occlude(box(fixed,0,-.17,0,W-.18,.22,D-.18,edge,.10)).name='base-frame';
    occlude(box(fixed,0,-.095,0,W,.19,D,white,.09)).name='solid-bench-top';
    panel(fixed,0,.003,0,W-.23,D-.23,flat('#ffffff',{map:surface}));
    // A powder-coated tray and removable strain-relief cover. Nothing is
    // painted as an electrical connection through the opaque board.
    const under=group(scene,'underbody');
    const underSheet=paint(1024,672,(c,w,h)=>{
      c.fillStyle=gradient(c,h,[[0,'#9eb3ba'],[.48,'#d4e3e5'],[1,'#9db5bf']]);c.fillRect(0,0,w,h);
      let seed=17429;
      for(let i=0;i<9000;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const x=w*(seed&65535)/65536,y=h*(seed>>>16)/65536;
        c.fillStyle=i%3?'#e6f0ee2b':'#75949f24';c.fillRect(x,y,3+(seed%18),.5+(i%3)*.28);
      }
      c.strokeStyle='#f4f8f6';c.lineWidth=4;c.strokeRect(19,20,w-38,h-40);
      c.strokeStyle='#507885';c.lineWidth=2;c.strokeRect(12,12,w-24,h-24);
    });
    box(under,0,-.282,0,W-.61,.063,D-.60,ice,.061);
    panel(under,0,-.315,0,W-.87,D-.88,flat('#fff',{map:underSheet})).rotation.x=PI/2;
    for(const x of [-4.77,4.77]){
      box(under,x,-.332,0,.46,.071,D-1.73,edge,.036);
      box(under,x,-.365,0,.303,.019,D-2.08,steel,.0083);
      for(const z of [-2.32,2.32]){
        bar(under,x,-.379,z,.077,.036,steel);
        box(under,x,-.399,z,.100,.007,.026,navy).rotation.y=x*z>0?.66:-.57;
      }
    }
    for(const z of [-2.63,2.63]){
      box(under,0,-.334,z,9.14,.052,.256,edge,.025);
      box(under,0,-.360,z,8.97,.027,.093,steel,.007);
      for(const x of [-3.71,0,3.71]){
        bar(under,x,-.382,z,.062,.025,steel);
        box(under,x,-.395,z,.070,.006,.019,navy).rotation.y=.64;
      }
    }
    const service=group(under,'strain-relief-cover');
    box(service,0,-.327,0,7.64,.079,1.53,edge,.054);
    box(service,0,-.371,0,7.32,.053,1.32,navy,.035);
    for(const x of [-3.33,-1.66,0,1.66,3.33])for(const z of [-.526,.526]){
      bar(service,x,-.407,z,.055,.024,steel);
      box(service,x,-.420,z,.070,.005,.018,navy).rotation.y=.47;
    }
    const stamp=paint(640,156,(c,w,h)=>{
      c.fillStyle='#dce5e4';c.fillRect(0,0,w,h);c.strokeStyle='#547784';c.lineWidth=3;
      c.strokeRect(8,8,w-16,h-16);words(c,'R–02   /   LAB BENCH',w*.5,h*.52,61,'#325667',610);
    });
    panel(service,0,-.399,0,2.5,.582,flat('#fff',{map:stamp})).rotation.x=PI/2;
    fuse(under);
    for(const x of [-1,1])for(const z of [-1,1]) {
      screw(fixed,(W/2-.26)*x,.01,3.69*z,.069);
      bar(fixed,x*(W/2-.45),-.351,z*3.51,.21,.21,rubber);
      bar(fixed,x*(W/2-.45),-.460,z*3.51,.126,.030,steel);
    }
    function caseBase(x,z,shell) {
      box(fixed,x,.11,z,5.08,.19,3.10,rubber,.084);
      box(fixed,x,.247,z,5.27,.24,3.29,shell,.105);
      box(fixed,x,.356,z,5.235,.043,3.257,navy,.02);
      occlude(box(fixed,x,.48,z,5.30,.28,3.32,shell,.112));
      for(const sign of [-1,1]) {
        // Vent/gripe grooves on the outside edges remain visible in profile.
        for(let j=-3;j<=3;j++)
          box(fixed,x+sign*2.645,.477,z+j*.14,.018,.11,.051,navy,.008);
      }
    }
    // One coherent dual scale: 30 divisions in a 120° sweep, just like the
    // larger accessible SVG below the bench. No answer numerals on the case.
    function drawScale(c,w,h,kind,range) {
      const info=instrument[kind],ox=w/2,oy=h*.895,rad=h*.656;
      c.fillStyle=gradient(c,h,[[0,'#dae7e7'],[.06,'#fffef9'],[.9,'#fbfcf7'],[1,'#e4eced']]);
      c.fillRect(0,0,w,h);
      function arc(r,color,weight) {
        c.beginPath();c.arc(ox,oy,r,-5*PI/6,-PI/6);
        c.strokeStyle=color;c.lineWidth=weight;c.stroke();
      }
      const xy=(r,i)=>[ox+r*Math.sin((i-15)*PI/45),oy-r*Math.cos((i-15)*PI/45)];
      const ink='#1a3747';
      for(const [scale,r] of [[info.outer,rad*1.15],[info.inner,rad*.726]]) {
        const active=range===scale;
        if(active)arc(r,info.wash,65);
        for(let i=0;i<=30;i+=5) {
          const n=Number((scale*i/30).toFixed(2));
          words(c,String(n),...xy(r,i),active?55:48,active?info.ink:ink,95);
        }
      }
      arc(rad,ink,3.2);
      for(let i=0;i<=30;i++) {
        const major=i%5===0;
        c.strokeStyle=ink;c.lineWidth=major?7:4;c.beginPath();
        c.moveTo(...xy(rad*1.005,i));c.lineTo(...xy(rad*(major?.84:.916),i));c.stroke();
      }
      words(c,kind,w*.108,h*.25,135,info.ink);
      c.fillStyle=info.ink;c.fillRect(w*.108-44,h*.397,88,7);
      for(let j=0;j<3;j++)c.fillRect(w*.108-44+j*33,h*.422,21,6);
      // Screen print, plus a restrained reflected strip at the lens edge.
      c.fillStyle='#cce0e629';c.beginPath();c.moveTo(w*.80,0);c.lineTo(w*.94,0);
      c.lineTo(w*.78,h);c.lineTo(w*.64,h);c.closePath();c.fill();
      c.strokeStyle='#4359695c';c.lineWidth=5;c.strokeRect(2,2,w-4,h-4);
    }
    function meter(kind,x) {
      const base=phong(instrument[kind].shell),z=-2.455,pitch=.145;
      caseBase(x,-1.965,base);
      occlude(box(fixed,x,.7775,z,4.995,.36,2.14,navy,.075,pitch));
      const face=group(fixed,kind+'-face',x,.9575,z);
      face.rotation.x=Math.atan(pitch);
      const bezel=box(face,0,0,0,4.87,.075,2.062,steel,.036);
      box(face,0,.046,0,4.76,.066,1.99,navy,.031);
      const map=paint(1320,552,(c,w,h)=>drawScale(c,w,h,kind,null));
      const surface=panel(face,0,.081,0,4.64,1.94,flat('#ffffff',{map}));
      // The fixed finish pass merges the bezel into a shared physical mesh. Retain
      // its original actual world-space extent before that merge, without creating a visible copy.
      bezel.updateWorldMatrix(true,false);if(!bezel.geometry.boundingBox)bezel.geometry.computeBoundingBox();
      const bounds=bezel.geometry.boundingBox,bezelCorners=[];
      for(const bx of [bounds.min.x,bounds.max.x])for(const by of [bounds.min.y,bounds.max.y])for(const bz of [bounds.min.z,bounds.max.z])
        bezelCorners.push(bezel.localToWorld(new T.Vector3(bx,by,bz)));
      scales[kind]={map,range:null,surface,bezelCorners};
      const pivot=.395*1.94, r=1.94*.656;
      const hand=group(scene,kind+'-needle-mount',x,.9575,z);
      hand.rotation.x=face.rotation.x;
      const needle=group(hand,kind+'-needle',0,.089,pivot);
      // A thin blade clears the printed scale at .081 without hovering.
      // Keep the same pivot, length and angle; a high raised tip otherwise
      // reads an adjacent graduation from the classroom seat.
      // The needle points along −Z at half-scale. It has no mechanical
      // reading when the circuit is open, the meter is reversed or out of range.
      const blade=box(needle,0,0,-r*.46,.047,.010,r*1.11,flat('#bd3616'),.0043);
      blade.geometry=keep(blade.geometry.clone());
      const positions=blade.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        const distance=positions.getZ(i)+r*1.11/2;
        positions.setX(i,positions.getX(i)*clamp(distance/(.24*r),.24,1));
      }
      positions.needsUpdate=true;blade.geometry.computeVertexNormals();
      blade.geometry.computeBoundingBox();blade.geometry.computeBoundingSphere();
      box(needle,0,.0056,-r*.33,.013,.002,r*.61,flat('#ffb158'));
      heads[kind]=needle;scales[kind].blade=blade;
      bar(face,0,.12,pivot,.146,.075,navy);
      bar(face,0,.164,pivot,.108,.038,steel);
      box(face,0,.185,pivot,.154,.007,.029,navy).rotation.y=.57;
      for(const s of [-1,1])screw(face,2.19*s,.091,.837,.072);
    }
    meter('A',-CX);meter('V',CX);

    const deviceStands=[
      {x:SUPPLY,id:'source-deck',labels:['BP','BM'],coat:edge},
      {x:SERIES,id:'limiter-deck',labels:['LP','LM'],coat:clay},
      {x:TARGET,id:'target-deck',labels:['RP','RM'],coat:ice},
    ];
    for(const q of deviceStands){
      const deck=group(fixed,q.id,q.x,0,1.965),w=3.984,d=3.27;
      box(deck,0,.109,0,w+.04,.198,d,rubber,.088);
      box(deck,0,.266,0,w+.12,.232,d+.13,q.coat,.113);
      box(deck,0,.393,0,w-.014,.042,d-.032,navy,.018);
      occlude(box(deck,0,.510,0,w,.222,d,white,.094)).name=q.id+'-cover';
      box(deck,0,.627,PORT-1.965,w-.16,.071,.737,white,.033);
      // A raised moulding between the binding posts carries the six
      // legends. Keep each glyph clear of the metal foot and the adjoining
      // readout bezel, including the oblique view of the sample barrel.
      const labelZ=.686-1.965;
      box(deck,0,.769,labelZ,2.202,.222,.476,white,.023);
      const low=paint(1000,208,(c,w,h)=>{
        c.fillStyle=gradient(c,h,[[0,'#dbe9e5'],[.18,'#f3f7ee'],[1,'#dce9e4']]);c.fillRect(0,0,w,h);
        for(const id of q.labels){
          const [px,,lab,metal]=sockets[id],side=Math.sign(px-q.x);
          words(c,lab,w*(.5+side*.30),h*.5,lab.length>1?162:225,metal==='red'?'#a73e2e':'#315b5b',232,true);
        }
      });
      panel(deck,0,.881,labelZ,2.126,.421,flat('#fff',{map:low}));
    }
    // Range labels are printed outside the sockets; leaving a jack empty
    // does not turn the unused range into a valid measurement.
    for(const x of [-CX,CX]) {
      const names=x<0?['AC','A06','A3']:['VC','V3','V15'];
      const print=paint(1024,80,(c,w,h)=>{
        c.fillStyle='#f7faf3';c.fillRect(0,0,w,h);
        for(const k of names) {
          const [px,,word,col]=sockets[k];
          words(c,word,w*(.5+(px-x)/4.84),h*.56,60,col==='black'?'#263f43':'#a84234',265);
        }
      });
      box(fixed,x,.689,-1.242,4.935,.164,.36,white,.045);
      panel(fixed,x,.772,-1.242,4.84,.312,flat('#fff',{map:print}));
    }
    function readout(tag,x,z,{w=2.04,d=.37,y=.72,host=fixed}={}) {
      const map=paint(576,168,()=>{});
      map.name='source-settings-'+tag;
      map.generateMipmaps=false;map.minFilter=T.LinearFilter;
      signs[tag]={map,text:''};
      box(host,x,y-.037,z,w+.059,.067,d+.034,navy,.026);
      panel(host,x,y,z,w,d,flat('#fff',{map})).name='value-label-'+tag;
    }
    readout('E',SUPPLY,1.183,{w:2.03,d:.390,y:.691});
    readout('L',SERIES,1.177,{w:2.12,d:.428,y:.690});
    readout('X',TARGET,1.170,{w:2.13,d:.429,y:.689});
    readout('V',TARGET,3.294,{w:3.22,d:.503,y:.720});
    const captions={E:'源电动势',L:'已知串联',X:'未知样品',V:'伏表跨接'};
    function setSign(tag,text) {
      const d=signs[tag];if(text===d.text)return;
      d.text=text;
      const {image}=d.map,c=image.getContext('2d'),w=image.width,h=image.height;
      c.fillStyle='#28494a';c.fillRect(0,0,w,h);
      words(c,captions[tag],w*.238,h*.548,54,'#c3d8ce',w*.396);
      words(c,text,w*.746,h*.550,tag==='V'?75:86,tag==='E'?'#ffe0a3':'#f3f4d4',w*.453);
      c.strokeStyle='#587f76';c.lineWidth=2;
      c.beginPath();c.moveTo(w*.463,29);c.lineTo(w*.463,h-29);c.stroke();
      d.map.needsUpdate=true;
    }
    for(const [id,[x,z,,collar]] of Object.entries(sockets)) {
      const port=group(terminals,'terminal-'+id,x,0,z),metal=accent[collar],base=z<0?DECK:.67;
      port.userData={id,anchor:[x,TOP,z]};
      bar(port,0,base+.014,0,.311,.037,navy);
      bar(port,0,base+.044,0,.282,.039,steel);
      // All appliances take the same plug. Give the meter, source and
      // limiter the same blind bore as the sample, instead of drawing
      // their contact floor across the inserted metal pin.
      const wall=(r,lo,hi,mat)=>mesh(port,new T.LatheGeometry([[.106,lo],[r,lo],
        [r,hi],[.106,hi],[.106,lo]].map(p=>new T.Vector2(...p)),36),mat);
      wall(.238,.684,.9,metal);
      wall(.154,.8945,.9095,gold);
      bar(port,0,.8745,0,.112,.012,gold);
      round(port,0,.75,0,.231,.018,metal);
      round(port,0,.872,0,.228,.027,metal);
      round(port,0,.905,0,.18,.029,metal);
      round(port,0,.915,0,.121,.019,gold);
      fuse(port);
    }
    const halo=group(scene,'selected-terminal');
    round(halo,0,0,0,.339,.060,flat('#36564d'));
    round(halo,0,.022,0,.337,.043,flat('#f6d48f'));
    for(let i=0;i<4;i++){const a=i*TAU/4;box(halo,.437*Math.cos(a),.005,.437*Math.sin(a),.093,.039,.093,flat('#fff6dc'),.014);}
    halo.visible=false;

    // The rocker turns through a real pocket in its bezel and the original
    // source lid. Keep the rounded stock and its printed UVs, only remove
    // the swept opening. New internal faces close the physical pocket.
    function cutSwitchPocket(part,planes,close=true){
      const stock=part.geometry,p=stock.attributes.position,n=stock.attributes.normal,u=stock.attributes.uv,
        ix=stock.index?.array??Array.from({length:p.count},(_,i)=>i),positions=[],normals=[],uv=[],faces=[];
      for(let i=0;i<ix.length;i+=3)faces.push(Array.from(ix.slice(i,i+3)).map(j=>({
        p:new T.Vector3().fromBufferAttribute(p,j),n:new T.Vector3().fromBufferAttribute(n,j),
        u:u?new T.Vector2().fromBufferAttribute(u,j):new T.Vector2()
      })));
      function clip(poly,axis,limit,above){
        const out=[],inside=v=>above?v.p.getComponent(axis)>=limit:v.p.getComponent(axis)<=limit;
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length],pa=inside(a),pb=inside(b);
          if(pa)out.push(a);
          if(pa!==pb){const t=(limit-a.p.getComponent(axis))/(b.p.getComponent(axis)-a.p.getComponent(axis)),
              q=a.p.clone().lerp(b.p,t);
            q.setComponent(axis,limit);out.push({p:q,n:a.n.clone().lerp(b.n,t).normalize(),u:a.u.clone().lerp(b.u,t)});
          }
        }
        return out.filter((v,i)=>v.p.distanceToSquared(out[(i+out.length-1)%out.length].p)>1e-24);
      }
      function emit(a,b,c,normal=null){
        const cross=b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
        if(cross.lengthSq()<1e-22)return;
        if(normal&&cross.dot(normal)<0)[b,c]=[c,b];
        for(const v of [a,b,c]){
          positions.push(...v.p.toArray());normals.push(...(normal||v.n).toArray());uv.push(...v.u.toArray());
        }
      }
      function center(poly){return poly.reduce((q,v)=>q.add(v.p),new T.Vector3()).multiplyScalar(1/poly.length);}
      for(const face of faces){
        let regions=[face];
        // Matching subdivisions on both sides of each cut avoid T-junctions.
        for(const [axis,limit] of planes)regions=regions.flatMap(poly=>{
          const low=clip(poly,axis,limit,false),high=clip(poly,axis,limit,true);
          if(poly.every(v=>Math.abs(v.p.getComponent(axis)-limit)<1e-12))return [poly];
          return [low,high].filter(p=>p.length>=3);
        });
        for(const poly of regions){
          const q=center(poly);
          if(planes.every(([axis,limit,above])=>above?q.getComponent(axis)>=limit-1e-12:q.getComponent(axis)<=limit+1e-12))continue;
          for(let i=1;i+1<poly.length;i++)emit(poly[0],poly[i],poly[i+1]);
        }
      }
      function section(axis,limit){
        const points=new Map(),add=q=>points.set(q.toArray().map(x=>Math.round(x*1e9)).join(','),q);
        for(const f of faces)for(let j=0;j<3;j++){
          const a=f[j].p,b=f[(j+1)%3].p,da=a.getComponent(axis)-limit,db=b.getComponent(axis)-limit;
          if(Math.abs(da)<1e-12)add(a.clone().setComponent(axis,limit));
          if(da*db<0)add(a.clone().lerp(b,da/(da-db)).setComponent(axis,limit));
        }
        const ps=[...points.values()],c=ps.reduce((q,p)=>q.add(p),new T.Vector3()).multiplyScalar(1/ps.length),
          [u,v]=[0,1,2].filter(j=>j!==axis);
        ps.sort((a,b)=>Math.atan2(a.getComponent(v)-c.getComponent(v),a.getComponent(u)-c.getComponent(u))-
          Math.atan2(b.getComponent(v)-c.getComponent(v),b.getComponent(u)-c.getComponent(u)));
        return ps.map(p=>({p,n:new T.Vector3(),u:new T.Vector2()}));
      }
      if(close)planes.forEach(([axis,limit,above],i)=>{
        let poly=section(axis,limit);
        for(let j=0;j<planes.length;j++)if(j!==i)poly=clip(poly,...planes[j]);
        if(poly.length<3)return;
        const normal=new T.Vector3().setComponent(axis,above?1:-1),
          c={p:center(poly),n:normal,u:new T.Vector2()};
        for(let j=0;j<poly.length;j++)emit(c,poly[j],poly[(j+1)%poly.length],normal);
      });
      const geo=keep(new T.BufferGeometry());
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeBoundingBox();geo.computeBoundingSphere();
      part.geometry=geo;
    }
    // Keep the original one-sided printed sheet as one flush surface.
    // Four connected regions share exact vertices at the switch aperture;
    // each region has its own interior fan and the unchanged UV mapping.
    function cutSwitchPrint(part,x0,x1,y0,y1){
      const p=[],n=[],u=[],regions=[
        [[-.5,-.5],[x0,-.5],[x0,y0],[x0,y1],[x0,.5],[-.5,.5]],
        [[x1,-.5],[.5,-.5],[.5,.5],[x1,.5],[x1,y1],[x1,y0]],
        [[x0,-.5],[x1,-.5],[x1,y0],[x0,y0]],
        [[x0,y1],[x1,y1],[x1,.5],[x0,.5]]
      ];
      function add([x,y]){p.push(x,y,0);n.push(0,0,1);u.push(x+.5,y+.5);}
      for(const poly of regions){
        const c=poly.reduce((a,v)=>[a[0]+v[0]/poly.length,a[1]+v[1]/poly.length],[0,0]);
        for(let i=0;i<poly.length;i++){add(c);add(poly[i]);add(poly[(i+1)%poly.length]);}
      }
      const geo=keep(new T.BufferGeometry());
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));geo.computeBoundingBox();geo.computeBoundingSphere();
      part.geometry=geo;
    }
    const lidOpening=[[0,.721,true],[0,1.271,false],[2,-.288,true],[2,.422,false]];
    const trimBase=phong('#397c74','#c4e3d7',85),warm=phong('#d7aa68','#ffe1aa',64);
    const source=group(scene,'adjustable-source',SUPPLY,0,2.305);
    // Seat the raised enclosure into its own deck. Preserve the .948 top
    // datum so the lid, power dial, switch and physical jacks do not move.
    occlude(box(source,0,.7835,0,3.62,.329,1.77,edge,.09)).name='variable-source-casing';
    cutSwitchPocket(box(source,0,.976,0,3.51,.089,1.643,trimBase,.043),lidOpening);
    const moduleFace=paint(760,345,(c,w,h)=>{
      c.fillStyle=gradient(c,h,[[0,'#bad5ce'],[.45,'#ecf6e8'],[1,'#bbd5cb']]);c.fillRect(0,0,w,h);
      c.strokeStyle='#587e79';c.lineWidth=4;c.strokeRect(9,9,w-18,h-18);
      words(c,'DC',w*.188,h*.834,74,'#316860',151);
      words(c,'可调虚拟电源',w*.617,h*.837,53,'#3c6861',413);
      const x=w*.282,y=h*.377,r=h*.27;
      for(let i=0;i<=6;i++){
        const a=emfAngle(i/6),u=-Math.sin(a),v=-Math.cos(a);
        c.beginPath();c.moveTo(x+r*.80*u,y+r*.80*v);c.lineTo(x+r*u,y+r*v);
        c.strokeStyle='#3b6e64';c.lineWidth=i%2?2.7:4.4;c.stroke();
        if(i%2===0)words(c,(1.5+.75*i)+' V',x+r*1.27*u,y+r*1.27*v,23,'#264e49',56,true);
      }
    });
    cutSwitchPrint(panel(source,0,1.027,0,3.43,1.574,flat('#fff',{map:moduleFace})),
      .721/3.43,1.271/3.43,-.422/1.574,.288/1.574);
    const knob=group(source,'emf-setting-knob',-.747,1.057,-.191);
    bar(knob,0,0,0,.28,.092,navy);
    bar(knob,0,.070,0,.252,.129,warm);
    round(knob,0,.137,0,.211,.019,steel);
    box(knob,0,.148,-.141,.043,.010,.126,navy,.008);
    for(let i=0;i<16;i++){
      const a=TAU*i/16;box(knob,.247*Math.sin(a),.069,.247*Math.cos(a),.023,.079,.023,i%2?warm:copper,.004).rotation.y=a;
    }
    const rockerBase=group(source,'switch-bed',.996,1.0,.067);
    // The lid clearance is wider than this recess so the two interior
    // wall surfaces never coincide. The original bezel still covers it.
    cutSwitchPocket(box(rockerBase,0,0,0,.674,.172,.821,rubber,.098),
      [[0,-.263,true],[0,.263,false],[2,-.341,true],[2,.341,false],[1,-.0305,true]]);
    const rocker=group(rockerBase,'battery-switch',0,.104,0);
    box(rocker,0,0,0,.514,.164,.665,clay,.069);
    box(rocker,0,.083,-.143,.037,.015,.122,navy);
    round(rocker,0,.085,.132,.065,.014,navy);
    // Small bored cheeks lie inside the original bezel rim; their lower
    // integral feet seat into it rather than adding exposed bulky collars.
    const cheek=new T.Shape();
    cheek.moveTo(-.012,-.04);cheek.lineTo(.012,-.04);cheek.lineTo(.012,0);
    for(let i=1;i<64;i++){const a=PI*i/64;cheek.lineTo(.012*Math.cos(a),.012*Math.sin(a));}
    cheek.lineTo(-.012,0);cheek.lineTo(-.012,-.04);cheek.closePath();
    const bore=new T.Path();bore.moveTo(.008,0);
    for(let i=1;i<64;i++){const a=TAU*i/64;bore.lineTo(.008*Math.cos(a),-.008*Math.sin(a));}
    bore.closePath();cheek.holes.push(bore);
    const switchSleeve=new T.ExtrudeGeometry(cheek,{depth:.007,bevelEnabled:false,curveSegments:32});
    switchSleeve.translate(0,0,-.0035);
    for(const s of [-1,1]){
      const seat=mesh(rockerBase,switchSleeve,steel,s*.2785,.104,0);
      seat.rotation.y=PI/2;seat.name='switch-bearing-seat';
      bar(rocker,s*.2695,0,0,.007,.025,steel,'x').name='switch-pivot-stub';
    }
    const lamp=flat('#6d8782');
    bar(source,.436,1.048,-.309,.111,.037,rubber);
    bar(source,.436,1.078,-.309,.079,.035,lamp).name='source-indicator';
    for(const [x,z] of [[-1.57,.61],[1.57,.61],[-1.57,-.61],[1.57,-.61]])screw(source,x,1.022,z,.055);

    function twoTerminalsInside(body,id,m){
      // Keep both suspended barrels clear of the solid mounting tray and
      // retain their original axle-to-post engagement. Only the upper
      // virtual support stack rises; each foot and jack stays on its datum.
      const z=2.292,lift=.081,y=1.081+lift;
      box(body,0,.680,z,3.783,.125,1.49,white,.066);panel(body,0,.755,z,3.49,.917,m);
      for(const sign of [-1,1]){
        const x=sign*1.542;
        if(id==='limiter')bar(body,sign*1.445,y,z,.084,.19,steel,'x');
        else bar(body,sign*1.167,y,z,.071,.745,steel,'x');
        box(body,x,.787,z,.355,.104,1.207,steel,.045);
        box(body,x,.924+lift*.5,z,.262,.306+lift,.431,gold,.054);
        for(const side of [-1,1])screw(body,x,.841,z+side*.431,.060);
        bar(body,x,1.108+lift,z,.161,.086,copper);
        screw(body,x,1.154+lift,z,.102);
        // Physical bond from the foot of each isolated socket to the own
        // module's strap. No x-axis hidden parallel wire joins the two jacks.
        // Keep the .675 underside seated and carry the upper face just
        // into the lug (.735 bottom), so the two actual meshes make contact.
        const rail=box(body,sign*SPLIT,.707,1.353,.088,.064,1.144,m,.023);rail.name=id+'-terminal-bus-'+sign;
      }
      return {z,y};
    }
    const limiter=group(scene,'limiter-instrument',SERIES,0,0),
      target=group(scene,'unknown-sample',TARGET,0,0);
    const knownResistor=phong('#b17d51','#ffe8ba',72),stoneMetal=phong('#9f6842','#efd7a1',51),
      targetJade=phong('#437f76','#bfe1cb',72),targetRing=phong('#335e59','#8fbcae',67);
    const lm=twoTerminalsInside(limiter,'limiter',knownResistor),rx=twoTerminalsInside(target,'target',targetJade);
    // One physical cartridge per rating. Each pin seats in its own socket
    // (x 1.35..1.54). The two fixed buses, plugs and cables stay on the bench.
    const ratings=new Map([[5,'#bc8130'],[10,'#a76038'],[30,'#366d8a']]);
    const inventory=new Map(),rack=new T.Group();
    rack.name='resistor-tray';
    const wrap=keep(new T.CylinderGeometry(.355,.355,1.198,48,1,true,-PI));
    // Put the rating on the curved enamel, readable from the front and above.
    const tex=wrap.attributes.uv;
    for(let i=0;i<tex.count;i++)tex.setXY(i,tex.getY(i),1-tex.getX(i));
    function makeResistor(ohms){
      const part=new T.Group(),color=ratings.get(ohms);
      part.name='series-cartridge-'+ohms;part.userData.ohms=ohms;
      bar(part,0,0,0,.348,2.13,phong(color,'#ffe8ba',58),'x').name='known-'+ohms+'-ohm-resistor';
      const print=paint(320,600,(c,w,h)=>{
        c.fillStyle='#fff8df';c.fillRect(0,0,w,h);
        c.fillStyle=color;
        for(const x of [8,w-19])c.fillRect(x,0,11,h);
        for(const y of [h*.365,h*.865])words(c,ohms+' Ω',w/2,y,123,'#142f38',w*.81,true);
      });
      mesh(part,wrap,phong('#fff','#142426',23,{map:print})).rotation.z=-PI/2;
      for(const sign of [-1,1]){
        for(const x of [.638,.74,.842])round(part,sign*x,0,0,.348,.016,stoneMetal,'x');
        bar(part,sign*1.005,0,0,.364,.198,white,'x');
        round(part,sign*1.119,0,0,.299,.025,steel,'x');
        bar(part,sign*1.233,0,0,.064,.27,gold,'x');
      }
      fuse(part);inventory.set(ohms,part);return part;
    }
    let mounted=makeResistor(10);
    add(limiter,mounted,0,lm.y,lm.z);
    function install(ohms){
      if(ohms===mounted.userData.ohms||!ratings.has(ohms))return;
      limiter.remove(mounted);
      mounted=inventory.get(ohms)??makeResistor(ohms);
      mounted.rotation.x=0;add(limiter,mounted,0,lm.y,lm.z);
      limiter.userData.resistanceOhm=ohms;
    }
    // This shallow parts tray appears only on demand. Keep the original
    // orthographic bench framing. Hidden spares cost no draw or picking work.
    function presentSpares(show){
      if(!show){if(rack.parent)scene.remove(rack);return;}
      if(!rack.children.length){
        box(rack,0,0,-.51,6.54,1.30,.22,edge,.105);
        for(const sign of [-1,1])box(rack,sign*1.59,0,-.39,3.04,1.04,.10,navy,.048);
      }
      let x=-1.59;
      for(const rating of ratings.keys())if(rating!==mounted.userData.ohms){
        const part=inventory.get(rating)??makeResistor(rating);
        if(part.parent!==rack)rack.add(part);
        part.position.set(x,0,0);part.rotation.x=.848;x+=3.18;
      }
      const px=Math.min(66,width/7.05,height/5.15),unit=2*camera.top/height;
      rack.scale.setScalar(px*unit);rack.quaternion.copy(camera.quaternion);
      rack.position.set(0,camera.top-(.65*px+7)*unit,-6).applyMatrix4(camera.matrixWorld);
      if(!rack.parent)scene.add(rack);
    }
    const sampleBody=bar(target,0,rx.y,rx.z,.381,2.25,targetJade,'x');
    sampleBody.name='anonymous-ceramic-sample-body';
    const ribWire=.009,sampleRibs=Array.from({length:15},(_,i)=>
      round(target,(i-7)*.106,rx.y,rx.z,.381,ribWire,targetRing,'x'));
    for(const s of [-1,1]){
      bar(target,s*1.103,rx.y,rx.z,.397,.192,steel,'x');
      round(target,s*1.153,rx.y,rx.z,.331,.017,navy,'x');
    }
    const sampleNames=Object.freeze({x1:'甲',x2:'乙',x3:'丙'});
    function printSample(c,w,h,id){
      c.fillStyle='#d9ebe0';c.fillRect(0,0,w,h);
      c.strokeStyle='#69948d';c.lineWidth=4;c.strokeRect(5,5,w-10,h-10);
      // Identification only, never the unknown resistance. The same fitted
      // ceramic film is repainted when the actual sample is exchanged.
      words(c,'R ?',w*.27,h*.52,84,'#315f5b',w*.42);
      c.beginPath();c.moveTo(w*.49,h*.16);c.lineTo(w*.49,h*.84);c.lineWidth=3;c.stroke();
      const letter=Object.hasOwn(sampleNames,id)?sampleNames[id]:'';
      words(c,'样品'+letter,w*.744,h*.34,53,'#315f5b',w*.45);
      words(c,letter?id:'—',w*.744,h*.75,43,'#315f5b',w*.40);
    }
    const sampleSeal=paint(460,135,(c,w,h)=>printSample(c,w,h,''));
    // The identifying film follows this exact ceramic and its shallow ribs.
    // A flat plaque over the crown leaves a visible detached edge in orbit.
    const sealW=1.25,sealD=.427,sealRows=20,sealCols=[-sealW/2,sealW/2];
    for(const rib of sampleRibs)for(let i=-2;i<=2;i++){
      const x=rib.position.x+ribWire*Math.sin(i*PI/4);
      if(Math.abs(x)<sealW/2)sealCols.push(x);
    }
    sealCols.sort((a,b)=>a-b);
    target.updateMatrixWorld(true);
    const crown=target.localToWorld(new T.Vector3(0,rx.y,rx.z));
    const fitting=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.5);
    const xyz=[],uv=[],ix=[],hits=[];
    for(const [i,x] of sealCols.entries()){
      const surfaces=[sampleBody,...sampleRibs.filter(r=>Math.abs(r.position.x-x)<ribWire+1e-8)];
      for(let j=0;j<=sealRows;j++){
        const t=j/sealRows,z=(t-.5)*sealD;
        fitting.ray.origin.set(crown.x+x,crown.y+.54,crown.z+z);
        hits.length=0;fitting.intersectObjects(surfaces,false,hits);
        xyz.push(x,(hits[0]?.point.y??(crown.y+.381))-crown.y+.0028,z);
        uv.push(x/sealW+.5,1-t);
        if(i&&j){
          const k=i*(sealRows+1)+j,l=k-sealRows-1;
          ix.push(l-1,l,k-1,k-1,l,k);
        }
      }
    }
    const fitted=new T.BufferGeometry();
    fitted.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    fitted.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    fitted.setIndex(ix);fitted.computeVertexNormals();
    const sampleFilm=mesh(target,fitted,flat('#fff',{map:sampleSeal}),0,rx.y,rx.z);sampleFilm.name='sample-unknown-seal';
    const sampleMeshes=new Set([sampleBody,...sampleRibs,sampleFilm]);
    // Respect all physical occluders for selection, including the tops and
    // undersides of the magnetically attached meter housings.
    occlude(sampleBody);
    limiter.userData={resistanceOhm:10,pair:['LP','LM'],definingSpec:true};
    target.userData={sampleId:null,pair:['RP','RM'],resistanceUnmarked:true};
    const place=group(scene,'measurement-placement');place.visible=true;
    const sampleMul=['#437f76','#496e83','#946e69','#507c59','#6b7396'];
    const meterState={A:'unwired',V:'unwired'};
    fuse(fixed);
    // One physical plug at each end. Stackable banana jacks preserve a
    // visible metal bond at shared nodes. Cable jackets are tied to the
    // connection, not to a row number; restoring the pair preserves its cue.
    const jackets=['#cb552d','#177e80','#6854a3','#c08232','#256ba8','#a9476b','#577248','#b85531']
      .map(col=>phong(col,'#67717b',74));
    const castShadow=flat('#24414e',{transparent:true,opacity:.128,depthWrite:false});
    let previous='',plugCounts=new Map(),leadHeight=1.50,activeJackets=new Map();
    const jacketHistory=new Map(),cableKey=(a,b)=>a<b?a+':'+b:b+':'+a;
    function jacketsFor(wires) {
      const linked=new Map(),uses=Array(jackets.length).fill(0);
      if(!wires.length)jacketHistory.clear();
      for(const [a,b] of wires) {
        const key=cableKey(a,b),prior=activeJackets.get(key);
        if(prior===undefined||linked.has(key))continue;
        linked.set(key,prior);uses[prior]++;
      }
      for(const [a,b] of wires) {
        const key=cableKey(a,b);
        if(linked.has(key))continue;
        const least=Math.min(...uses),prior=jacketHistory.get(key);
        const choice=prior!==undefined&&uses[prior]===least?prior:uses.indexOf(least);
        linked.set(key,choice);jacketHistory.set(key,choice);uses[choice]++;
      }
      activeJackets=linked;
      return wires.map(([a,b])=>jackets[linked.get(cableKey(a,b))]);
    }
    // Check the actual *segments* produced by TubeGeometry, not just the
    // control points. A pair of crossing leads must remain separate in 3D;
    // the shim is deliberately a little larger than the two jacket radii.
    const clearance=.124, ray=new T.Ray(), edgeB=new T.Line3(), nearest=new T.Vector3();
    function overlaps(a,b) {
      for(let i=1;i<a.length;i++) {
        const from=a[i-1],to=a[i],length=from.distanceTo(to);
        const loX=Math.min(from.x,to.x)-clearance,hiX=Math.max(from.x,to.x)+clearance,
          loY=Math.min(from.y,to.y)-clearance,hiY=Math.max(from.y,to.y)+clearance,
          loZ=Math.min(from.z,to.z)-clearance,hiZ=Math.max(from.z,to.z)+clearance;
        ray.origin.copy(from);ray.direction.subVectors(to,from).normalize();
        for(let j=1;j<b.length;j++) {
          const c=b[j-1],d=b[j];
          if((c.x<loX&&d.x<loX)||(c.x>hiX&&d.x>hiX)||(c.y<loY&&d.y<loY)||
             (c.y>hiY&&d.y>hiY)||(c.z<loZ&&d.z<loZ)||(c.z>hiZ&&d.z>hiZ))continue;
          if(ray.distanceSqToSegment(c,d,nearest)>=clearance*clearance)continue;
          if(nearest.distanceToSquared(from)<=length*length)return true;
          edgeB.set(c,d).closestPointToPoint(to,true,nearest);
          if(nearest.distanceToSquared(to)<clearance*clearance)return true;
        }
      }
      return false;
    }
    function rewire(input,levelGap=.145) {
      const wires=(Array.isArray(input)?input:[]).filter(p=>Array.isArray(p)&&p.length===2&&p[0]!==p[1]&&
        p.every(id=>typeof id==='string'&&Object.hasOwn(sockets,id))).slice(0,16);
      const sig=wires.map(pair=>pair.join(':')).join('/');
      if(previous===sig)return;
      previous=sig;
      leads.traverse(o=>{
        if(o.isMesh&&o.geometry!==cylinder&&!sharedSleeves.has(o.geometry)){resources.delete(o.geometry);o.geometry.dispose();}
      });
      leads.clear();plugCounts=new Map();leadHeight=1.50;
      const plugDeck=group(leads,'plug-bodies'),materials=jacketsFor(wires);
      const spread=[0,-.149,.149,-.298,.298,-.447,.447,-.596,.596,-.745,.745];
      function plug(id,jacket) {
        const [x,z]=sockets[id],n=plugCounts.get(id)||0;
        plugCounts.set(id,n+1);
        const y=TOP+.118+n*.166;
        const end=group(plugDeck,'plug-'+id+'-'+n,x,y,z);end.userData={id,index:n};
        bar(end,0,-.091,0,.092,.153,gold);
        // The next plug's pin ends at y=-.0015. Seat it against an
        // actual conductive floor joined to this plug's own pin.
        bar(end,0,-.058,0,.134,.042,jacket);
        sleeve(end,.0195,.134,.101,.119,jacket);
        sleeve(end,.081,.111,.101,.014,steel);
        bar(end,0,-.008,0,.106,.013,gold);
        leadHeight=Math.max(leadHeight,y+.094);
        return {position:new T.Vector3(x,y,z),column:x+spread[n]};
      }
      function smoothPath(coordinates,fillet) {
        const points=coordinates.filter((point,index)=>!index||point.distanceToSquared(coordinates[index-1])>1e-12);
        const path=new T.CurvePath(); let cursor=points[0];
        function line(to) {
          if(cursor.distanceToSquared(to)>1e-12)path.add(new T.LineCurve3(cursor,to));
          cursor=to;
        }
        for(let j=1;j<points.length-1;j++){
          const l=points[j-1],c=points[j],r=points[j+1];
          const before=l.distanceTo(c),after=r.distanceTo(c),bend=Math.min(fillet,before*.34,after*.34);
          const first=c.clone().lerp(l,bend/before),last=c.clone().lerp(r,bend/after);
          line(first);path.add(new T.QuadraticBezierCurve3(first,c,last));
          cursor=last;
        }
        line(points[points.length-1]);return path;
      }
      // Lower the gutter so the high COM lead clears the V scale at
      // the default 25° view. Keep the existing fan-out and jack anchors.
      // Reject the compact path if any actual tube segments get too close.
      const routed=[];let high=.95,clear=true;
      wires.forEach(([a,b],i)=>{
        const mat=materials[i],left=plug(a,mat),right=plug(b,mat),
          p=left.position,q=right.position,sideP=Math.sign(p.z),sideQ=Math.sign(q.z);
        // Dielectric separation by design. Each port has a private stack
        // fan-out (same XZ at the plug, distinct Y within the first cm), its
        // own spaced vertical columns, then a distinct height in the gutter.
        // The rounded elbows never have to cross a neighbouring column.
        high=Math.max(high+levelGap,p.y+.226,q.y+.226);
        const v=(x,y,z)=>new T.Vector3(x,y,z);
        // The conductor joins the SIDE of each stackable plug. The
        // full-radius render tube must not run into the receiving bore.
        const faceP=v(p.x,p.y,p.z-sideP*.124),faceQ=v(q.x,q.y,q.z-sideQ*.124);
        const path=[faceP,v(p.x,p.y,sideP*.654),v(left.column,p.y,sideP*.570),v(left.column,p.y,sideP*.436),
          v(left.column,high,sideP*.436),v(left.column,high,0),v(right.column,high,0),v(right.column,high,sideQ*.436),
          v(right.column,q.y,sideQ*.436),v(right.column,q.y,sideQ*.570),v(q.x,q.y,sideQ*.654),faceQ];
        const curve=smoothPath(path,.065);
        const segments=clamp(Math.ceil(curve.getLength()*17),40,180),points=curve.getSpacedPoints(segments);
        const separated=!routed.some(other=>overlaps(points,other));
        if(!separated)clear=false;
        routed.push(points);
        for(const station of points)leadHeight=Math.max(leadHeight,station.y+.06);
        const lead=mesh(leads,new T.TubeGeometry(curve,segments,.055,10,false),mat);
        // Keep the electrical anchor in the plug centre, while visible
        // insulating geometry ends at its molded connector.
        lead.name='lead-'+a+'-'+b;lead.userData={ports:[a,b],centres:[p,...points,q],separated};
        // The thin silhouette is restricted to the surface, never projected
        // onto the underside or into the glass dial faces.
        const flatPath=path.map(t=>new T.Vector3(t.x+.048,.01,t.z+.045));
        const under=smoothPath(flatPath,.069);
        const shade=mesh(leads,new T.TubeGeometry(under,segments,.067,6,false),castShadow);
        shade.scale.y=.03;shade.position.y=.007;
      });
      // Keep the executable wire paths separate, but batch the connector
      // meshwork across sockets to reduce ordinary/mobile draw calls.
      if(!clear&&levelGap<.209){previous=null;return rewire(input,.209);}
      fuse(plugDeck,part=>part.parent.userData.id);
    }
    function showReading(kind,d) {
      const data=d||{},meter=instrument[kind],grade=scales[kind],hand=heads[kind];
      const limit=data.status!=='conflict'&&(data.range===meter.inner||data.range===meter.outer)?data.range:null;
      if(grade.range!==limit) {
        const img=grade.map.image;
        drawScale(img.getContext('2d'),img.width,img.height,kind,limit);
        grade.map.needsUpdate=true;grade.range=limit;
      }
      hand.visible=!!(data.status==='reading'&&limit&&Number.isFinite(data.value)&&
        data.readable!==false&&data.connected!==false&&!data.floating&&!data.overload&&!data.reversed&&data.value>=-1e-9&&data.value<=limit+1e-9);
      hand.userData={range:limit,value:hand.visible?data.value:null,status:data.status||'unwired',placement:data.placement??'unwired'};
      meterState[kind]=data.status||'unwired';
      if(hand.visible)hand.rotation.y=(1-2*clamp(data.value/limit,0,1))*PI/3;
    }
    const tmp=new T.Vector3(),cursor=new T.Vector2(),picker=new T.Raycaster();
    let width=1,height=1,dpr=0,dead=false,ready=false;
    function projectPort(id) {
      if(dead||!ready||typeof id!=='string'||!Object.hasOwn(sockets,id))return null;
      const [x,z]=sockets[id];
      tmp.set(x,TOP,z).project(camera);
      return [(1+tmp.x)*width/2,(1-tmp.y)*height/2];
    }
    const hitSurfaces=[];
    function pickTarget(clientX,clientY,parts=false) {
      if(dead||!ready||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
      const x=clientX-r.left,y=clientY-r.top;
      if(!r.width||!r.height||x<0||x>r.width||y<0||y>r.height)return null;
      // Trace the actual click. A visible wire over a neighbouring terminal
      // is not a contact and cannot be picked through, even on a small phone.
      hitSurfaces.length=0;
      scene.traverseVisible(o=>{
        if(o.isMesh&&o.parent!==halo&&!o.material?.transparent&&o.renderOrder>=0)hitSurfaces.push(o);
      });
      cursor.set(2*x/r.width-1,1-2*y/r.height);picker.setFromCamera(cursor,camera);
      const hit=picker.intersectObjects(hitSurfaces,false)[0];
      if(!hit)return null;
      const span=hit.object.userData.hitSpans?.find(([from,to])=>hit.faceIndex>=from&&hit.faceIndex<to);
      if(span)return span[2];
      if(parts&&sampleMeshes.has(hit.object))return controlPresented(hit.object,sampleMeshes)?'sample-selector':null;
      for(let o=hit.object;o;o=o.parent){
        if(parts){
          if(o===knob)return knobPresented(hit.object)?'emf-knob':null;
          if(o===mounted||o.name==='value-label-L')return 'limiter';
          if(o.parent===rack&&inventory.get(o.userData.ohms)===o)return 'spare-'+o.userData.ohms;
        }
        if(o===rocker){
          // Pick the actual upper half bearing the printed I or O. The casing,
          // pivot seam, reverse face and any wire in front are not a switch.
          const p=rocker.worldToLocal(tmp.copy(hit.point));
          return p.y>.035&&Math.abs(p.z)>.055?(p.z<0?'power-on':'power-off'):null;
        }
        if((o.name.startsWith('terminal-')||o.name.startsWith('plug-'))&&Object.hasOwn(sockets,o.userData.id))return o.userData.id;
      }
      return null;
    }
    // Keep the existing jack-only API used by wire routing and port projection.
    function pick(x,y){
      const id=pickTarget(x,y);return id&&Object.hasOwn(sockets,id)?id:null;
    }
    function frame(rig,mode) {
      const aspect=width/height;
      if(mode==='meter-a'||mode==='meter-v'){
        // Read the original printed face along its actual normal. Fit the
        // whole physical outer bezel, not just a conveniently cropped number.
        // Neither the needle, texture nor any instrument geometry is copied.
        const {surface,bezelCorners}=scales[mode==='meter-a'?'A':'V'];
        surface.updateWorldMatrix(true,false);
        const aim=surface.localToWorld(new T.Vector3()),
          up=surface.localToWorld(new T.Vector3(0,1,0)).sub(aim).normalize(),
          norm=surface.localToWorld(new T.Vector3(0,0,1)).sub(aim).normalize();
        camera.position.copy(aim).addScaledVector(norm,18);
        camera.up.copy(up);camera.lookAt(aim);camera.updateMatrixWorld(true);
        let ex=0,ey=0;
        for(const corner of bezelCorners){
          const point=tmp.copy(corner).applyMatrix4(camera.matrixWorldInverse);
          ex=Math.max(ex,Math.abs(point.x));ey=Math.max(ey,Math.abs(point.y));
        }
        const halfH=Math.max(ex/aspect,ey)*1.024;
        camera.top=halfH;camera.bottom=-halfH;camera.right=halfH*aspect;camera.left=-camera.right;
        camera.updateProjectionMatrix();ready=true;return;
      }
      if(mode==='switch'){
        // Keep the physical cap, lamp and bezel in the same scene. Full-board
        // I/O marks are only a few CSS pixels apart on a classroom phone.
        // Aim at the stationary housing rather than the moving rocker face.
        const aim=rockerBase.localToWorld(tmp.set(-.16,.11,0)),pose=O.pose({azimuth:8,elevation:76},aim.toArray(),12);
        camera.position.set(...pose.position);camera.up.set(...pose.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
        const px=Math.min(220,width/1.42,height/.96),halfH=height/(2*px);
        camera.top=halfH;camera.bottom=-halfH;camera.right=halfH*aspect;camera.left=-camera.right;
        camera.updateProjectionMatrix();ready=true;return;
      }
      const top=mode==='top'||mode==='overhead',front=mode==='front',low=mode==='horizontal';
      const azimuth=front||low?0:normal(rig?.azimuth,STANDARD.azimuth);
      const elevation=front?35:low?0:normal(rig?.elevation,STANDARD.elevation);
      const zoom=top?1:clamp(normal(rig?.zoom,1),.72,3.2);
      const minY=-.475,maxY=Math.max(1.56,leadHeight),aim=[0,(minY+maxY)*.5,0];
      if(top) {
        camera.position.set(0,26+aim[1],0);camera.up.set(0,0,-1);
      } else {
        const pose=O.pose({azimuth,elevation},aim,26);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      // Fit the actual board plus highest present plug/wire. Either pole
      // needs the full underside depth, unlike a front-facing fixed tilt.
      const y=(maxY-minY)*.5;
      const ex=Math.abs(m[0])*W/2+Math.abs(m[8])*D/2+Math.abs(m[4])*y+.18;
      const ey=Math.abs(m[1])*W/2+Math.abs(m[9])*D/2+Math.abs(m[5])*y+.18;
      const safe=Math.max(ex/aspect,ey);
      const span=rig?.allowCrop===true?safe/zoom:Math.max(safe*1.012,safe*1.065/zoom);
      camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
      camera.updateProjectionMatrix();ready=true;
    }
    function project(id){
      if(!projectPort(id))return null;
      const [x,z]=sockets[id],n=plugCounts.get(id)||0,py=n?TOP+.208+(n-1)*.166:TOP,
        rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width,height};
      let nominal=null;
      // Report an exposed point on the metal or plug, not its occluded
      // geometrical centre. A point below the board remains unavailable.
      for(const [dx,dz] of [[0,0],[.078,0],[-.078,0],[0,.078],[0,-.078],[.119,.041],[-.119,.041],[.041,-.119],[-.041,-.119]]){
        tmp.set(x+dx,py,z+dz).project(camera);
        const px=rect.left+(1+tmp.x)*rect.width/2,pyCss=rect.top+(1-tmp.y)*rect.height/2;
        if(nominal===null)nominal={x:px,y:pyCss,visible:false};
        if(Math.abs(tmp.x)<=1&&Math.abs(tmp.y)<=1&&pick(px,pyCss)===id)return {x:px,y:pyCss,visible:true};
      }
      return nominal;
    }
    const placementLabel={target:'样品两端',source:'跨电源',other:'其它位置',unwired:'未跨接'};
    function emfLabel(volts,exact) {
      const print=String(Number(volts.toFixed(3)));
      // The board fits three decimal places. Keep a rounded setting visibly
      // approximate so adjacent exact inputs are not mistaken for the same.
      const actual=typeof exact==='string'?exact:String(volts);
      if(actual===print)return print+' V';
      if(print==='6')return '< 6 V';
      if(print==='1.5')return '> 1.5 V';
      return '≈'+print+' V';
    }
    // A draw call alone cannot establish what is visible through the glass.
    // Record the actual model-view matrices of each scale and each blade.
    let receipt=null,submitted=null;
    const sameView=p=>p.eye.equals(camera.matrixWorld)&&p.view.equals(camera.matrixWorldInverse)&&
      p.lens.equals(camera.projectionMatrix)&&p.inverse.equals(camera.projectionMatrixInverse);
    for(const kind of ['A','V']){
      for(const mesh of [scales[kind].surface,scales[kind].blade]){
        let start=null;
        const valid=(r,s,c,g,m)=>submitted&&r===renderer&&s===scene&&c===camera&&
          g===mesh.geometry&&m===mesh.material&&!r.getRenderTarget()&&!r.getScissorTest()&&
          r.info.render.frame===submitted.frame&&sameView(submitted);
        mesh.onBeforeRender=(...args)=>{
          start=valid(...args)?{shot:submitted,calls:renderer.info.render.calls,world:mesh.matrixWorld.clone()}:null;
        };
        mesh.onAfterRender=(...args)=>{
          if(start&&start.shot===submitted&&valid(...args)&&renderer.info.render.calls>start.calls&&
             start.world.equals(mesh.matrixWorld)&&mesh.modelViewMatrix.equals(
               new T.Matrix4().multiplyMatrices(submitted.view,start.world))){
            submitted.meshes.set(mesh,start.world);
          }
          start=null;
        };
      }
    }
    // A physical knob opens the existing voltage field; it never sets a
    // value or authenticates meter evidence. Accept only its submitted own
    // mesh in the current main pass, not an unpainted/occluded proxy.
    const knobMeshes=new Set();
    knob.traverse(o=>{if(o.isMesh)knobMeshes.add(o);});
    for(const mesh of [...knobMeshes,...sampleMeshes]){
      let start=null;
      const valid=(r,s,c,g,m)=>submitted&&r===renderer&&s===scene&&c===camera&&
        g===mesh.geometry&&m===mesh.material&&m.visible&&!r.getRenderTarget()&&
        !r.getScissorTest()&&r.info.render.frame===submitted.frame&&sameView(submitted);
      mesh.onBeforeRender=(...args)=>{
        const r=renderer.info.render;
        start=valid(...args)?{shot:submitted,calls:r.calls,triangles:r.triangles,world:mesh.matrixWorld.clone()}:null;
      };
      mesh.onAfterRender=(...args)=>{
        const r=renderer.info.render,n=mesh.geometry.index?.count??mesh.geometry.attributes.position.count;
        if(start&&start.shot===submitted&&valid(...args)&&r.calls===start.calls+1&&
           r.triangles===start.triangles+n/3&&start.world.equals(mesh.matrixWorld)&&
           mesh.modelViewMatrix.equals(new T.Matrix4().multiplyMatrices(submitted.view,start.world))){
          submitted.meshes.set(mesh,start.world);
        }
        start=null;
      };
    }
    function controlPresented(mesh,parts){
      const p=receipt,s=submissionSurface();
      return !!(parts.has(mesh)&&p&&s&&p.gl===s.gl&&p.frame===s.frame&&p.w===s.w&&p.h===s.h&&
        sameView(p)&&p.meshes.get(mesh)?.equals(mesh.matrixWorld));
    }
    function knobPresented(mesh){return controlPresented(mesh,knobMeshes);}
    function observable(kind,p){
      const {surface,blade}=scales[kind],hand=heads[kind];
      if(!p.meshes.get(surface)?.equals(surface.matrixWorld)||!p.meshes.get(blade)?.equals(blade.matrixWorld))return false;
      const normal=new T.Vector3(0,0,1).transformDirection(surface.matrixWorld);
      if(normal.dot(new T.Vector3(0,0,1).transformDirection(camera.matrixWorld))<=0)return false;
      const solids=[];
      scene.traverseVisible(o=>{
        if(o.isMesh&&o.material.visible&&!o.material.transparent&&o.material.depthWrite!==false&&
           o.layers.test(camera.layers))solids.push(o);
      });
      const pt=new T.Vector3(),ray=new T.Raycaster();
      function first(node,x,y,z){
        pt.set(x,y,z).applyMatrix4(node.matrixWorld).project(camera);
        if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>1)return null;
        ray.setFromCamera(pt,camera);
        return ray.intersectObjects(solids,false)[0]?.object;
      }
      // Read the shaft AND the point. The highlight is part of the hand.
      const radius=1.94*.656;
      const visibleAt=t=>first(hand,0,0,-radius*t)?.parent===hand;
      if(!visibleAt(.97)||![.36,.55,.74].some(visibleAt))return false;
      // The two closest distinct graduations flanking the needle must
      // land on the face. At a scale end use both neighbouring divisions.
      const nearest=Math.round(15-hand.rotation.y*45/PI);
      for(const i of nearest<=0?[1,2]:nearest>=30?[28,29]:[nearest-1,nearest+1]){
        const angle=(i-15)*PI/45,r=.96*.656;
        if(first(surface,r*1.94/4.64*Math.sin(angle),r*Math.cos(angle)-.395,0)!==surface)return false;
      }
      return true;
    }
    function submissionSurface(){
      const gl=renderer.getContext?.(),info=renderer.info?.render;
      if(dead||canvas.hidden||root.document.hidden||!canvas.clientWidth||!canvas.clientHeight||
         canvas.clientWidth!==width||canvas.clientHeight!==height||
         canvas.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})===false||
         renderer.getRenderTarget?.()||renderer.getScissorTest?.()||!Number.isFinite(info?.frame)||
         gl?.canvas!==canvas||gl.isContextLost()||gl.drawingBufferWidth<=1||gl.drawingBufferHeight<=1||
         gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height)return null;
      return {gl,frame:info.frame,w:canvas.width,h:canvas.height};
    }
    function hasPresented(solution,kind){
      const p=receipt,s=submissionSurface();
      if(!p||!s||p.q!==solution||p.gl!==s.gl||p.frame!==s.frame||p.w!==s.w||p.h!==s.h||
         !sameView(p))return false;
      const needle=heads[kind];
      return needle.visible&&needle.userData.value===solution.devices[kind].value&&
        needle.userData.range===solution.devices[kind].range&&observable(kind,p);
    }
    function render(options={}) {
      receipt=null;
      if(dead)return false;
      const o=options??{},s=o.state??{},q=o.solution??o.result??s.solution;
      if(!q||q.ok===false||!q.devices)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>1080?1.42:1.72,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr) {
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const volts=normal(q.volts,normal(s.params?.volts,3)),
        power=q.closed??s.closed??false,energized=q.energized??s.energized??false,
        protectedCircuit=power&&!energized&&!!(q.trip||s.trip||q.hazard||q.safety==='blocked'),
        p=q.devices.V?.placement??'unwired',experiment=q.experiment??{},rawSample=String(q.sampleId??s.sampleId??'');
      knob.rotation.y=emfAngle((volts-1.5)/4.5);rocker.rotation.x=power?-.175:.175;
      lamp.color.set(protectedCircuit?'#d87851':energized?'#75bda2':'#668682');
      const limiterOhm=q.limiter?.resistance??10;
      install(limiterOhm);
      setSign('E',emfLabel(volts,q.voltsExact??s.voltsExact));setSign('L',limiterOhm+' Ω');
      const id=rawSample.replace(/[^\p{L}\p{N}_. -]/gu,'').slice(0,20)||'R ?';
      if(target.userData.sampleId!==id){
        let hash=0;for(const k of id)hash=(hash*31+k.charCodeAt(0))>>>0;
        targetJade.color.set(sampleMul[hash%sampleMul.length]);
        const film=sampleSeal.image;printSample(film.getContext('2d'),film.width,film.height,id);sampleSeal.needsUpdate=true;
        target.userData.sampleId=id;
      }
      setSign('X',id);setSign('V',placementLabel[p]??'未跨接');
      place.userData={placement:p,code:experiment.code??null,recordable:experiment.recordable===true,
        isTargetVoltage:p==='target',isSourceVoltage:p==='source',
        qVoltage:q.devices.V?.status==='reading'?q.devices.V.value:null,canBeReadWithoutTarget:p==='source'};
      showReading('A',q.devices.A);showReading('V',q.devices.V);
      rewire(q.wires??s.wires??o.wires);
      const select=o.armed??o.selected;
      halo.visible=typeof select==='string'&&Object.hasOwn(sockets,select);
      if(halo.visible){const [x,z]=sockets[select];halo.position.set(x,TOP+.046,z);halo.userData={terminal:select};}
      else halo.userData={terminal:null};
      scene.userData={virtualOnly:true,meterStatus:{...meterState},sampleId:id,sourceSetting:volts,
        hasUnknownResistancePlate:false,limiterOhm,availableTerminals:Object.keys(sockets).length};
      frame(o.camera,o.view??'orbit');
      presentSpares(o.spares===true&&!power&&!select);
      const before=submissionSurface(),shot=before&&{q,frame:before.frame+1,meshes:new Map(),
        eye:camera.matrixWorld.clone(),view:camera.matrixWorldInverse.clone(),
        lens:camera.projectionMatrix.clone(),inverse:camera.projectionMatrixInverse.clone()};
      submitted=shot;
      try{renderer.render(scene,camera);}finally{submitted=null;}
      const after=submissionSurface();
      if(before&&after&&before.gl===after.gl&&before.w===after.w&&before.h===after.h&&
         after.frame===before.frame+1&&renderer.info.render.triangles>0){
        if(sameView(shot))receipt={...after,...shot};
      }
      return true;
    }
    function destroy() {
      if(dead)return;
      dead=true;resources.forEach(r=>r.dispose());resources.clear();scene.clear();renderer.dispose();
    }
    return Object.freeze({render,hasPresented,projectPort,project,pick,pickTarget,destroy});
  }
  return Object.freeze({create,defaults:STANDARD,sockets,terminalHeight:TOP});
});
