/* A desktop instrument set for the virtual DC lesson. All poses are read from
 * the controller and electrical quantities come from MeterCustom or MeterCore. Geometry,
 * colour or cable crossings never create connections. No frame loop or CDN.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MeterStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(x, a));
  const normal = (x, fallback) => Number.isFinite(x) ? x : fallback;
  const W = 11.96, D = 7.68, CX = 2.92, PORT = .775, DECK = .62, TOP = .93;
  const STANDARD = {azimuth:350,elevation:55,zoom:1};
  // Viewed from above, turning the physical control clockwise raises E.
  const emfSweep=1.67*PI,emfAngle=t=>(.5-clamp(t,0,1))*emfSweep;
  const instrument = {
    A:{inner:.6,outer:3,ink:'#075f58',wash:'#d6f2e9',shell:'#098779'},
    V:{inner:3,outer:15,ink:'#164e87',wash:'#ddeefc',shell:'#296ac1'}
  };
  // X, Z, caption, collar. The origins are also the anchor points of leads, the
  // halo, and the hit test. Keep these in the same order as the button panel.
  const sockets = {
    BP:[-CX-1.80,PORT,'+','red'], BM:[-CX+1.80,PORT,'−','black'],
    RP:[CX-1.80,PORT,'左','slate'], RM:[CX+1.80,PORT,'右','slate'],
    AC:[-CX-1.80,-PORT,'COM','black'], A06:[-CX,-PORT,'0.6 A','red'], A3:[-CX+1.80,-PORT,'3 A','red'],
    VC:[ CX-1.80,-PORT,'COM','black'], V3:[ CX,-PORT,'3 V','red'], V15:[CX+1.80,-PORT,'15 V','red']
  };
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
    function words(c,s,x,y,px,color,max=1000) {
      c.font='bold '+px+'px Arial, "Microsoft YaHei", "PingFang SC", sans-serif';
      c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y,max);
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
    const accent={red,black,slate}, heads={}, scales={}, signs={}, cells={}, meterFaces={};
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
    const bores=new Map(),boreGeometries=new Set();
    function sleeve(g,y,outer,inner,h,mat) {
      const key=[outer,inner,h].join(':');
      let geo=bores.get(key);
      if(!geo) {
        geo=new T.LatheGeometry([
          [inner,-h/2],[outer,-h/2],[outer,h/2],[inner,h/2],[inner,-h/2]
        ].map(p=>new T.Vector2(...p)),32);
        bores.set(key,geo);boreGeometries.add(geo);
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
    function fuse(g) {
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
        for(const part of parts) {
          const temp=part.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,part.matrixWorld));
          for(const [k,f] of Object.entries(arr))f.set(temp.attributes[k].array,offset*temp.attributes[k].itemSize);
          for(const i of temp.index.array)index[t++]=offset+i;
          offset+=temp.attributes.position.count;temp.dispose();part.parent.remove(part);
        }
        geo.setIndex(new T.BufferAttribute(index,1));
        mesh(g,geo,material,0,0,0).name='finish-'+material.id;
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
      for(const x of [-CX,CX])for(const z of [-1.965,1.965]) {
        const a=w/2+(x-2.555)*sx,b=h/2+(z-1.565)*sz;
        for(const [y,blur,col] of [[9,26,'#284c657d'],[1,9,'#1a384d65']]) {
          c.save();c.shadowOffsetX=5;c.shadowOffsetY=y;c.shadowBlur=blur;
          c.shadowColor=col;c.fillStyle='#a6bdc7';c.fillRect(a,b,sx*5.11,sz*3.13);c.restore();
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
      c.strokeRect(8,8,w-16,h-16);words(c,'DC–01   /   LAB BENCH',w*.5,h*.52,61,'#325667',610);
    });
    panel(service,0,-.399,0,2.5,.582,flat('#fff',{map:stamp})).rotation.x=PI/2;
    fuse(under);
    for(const x of [-1,1])for(const z of [-1,1]) {
      screw(fixed,5.74*x,.01,3.59*z,.069);
      bar(fixed,x*5.53,-.351,z*3.39,.21,.21,rubber);
      bar(fixed,x*5.53,-.460,z*3.39,.126,.030,steel);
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
      // Keep the whole bezel in the close view. Taller digits recover
      // the ink height at 323 CSS px. On the shorter inner arc constrain
      // each label to the space between adjacent major graduations.
      for(const [scale,r,width] of [[info.outer,rad*1.17,106],[info.inner,rad*.685,76]]) {
        const active=range===scale;
        if(active)arc(r,info.wash,76);
        for(let i=0;i<=30;i+=5) {
          const n=Number((scale*i/30).toFixed(2));
          words(c,String(n),...xy(r,i),active?72:68,active?info.ink:ink,width);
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
      box(face,0,0,0,4.87,.075,2.062,steel,.036);
      box(face,0,.046,0,4.76,.066,1.99,navy,.031);
      const map=paint(1320,552,(c,w,h)=>drawScale(c,w,h,kind,null));
      meterFaces[kind]=panel(face,0,.081,0,4.64,1.94,flat('#ffffff',{map}));
      scales[kind]={map,range:null};
      const pivot=.395*1.94, r=1.94*.656;
      const hand=group(scene,kind+'-needle-mount',x,.9575,z);
      hand.rotation.x=face.rotation.x;
      const needle=group(hand,kind+'-needle',0,.088,pivot);
      // The needle points along −Z at half-scale. It has no mechanical
      // reading when the circuit is open, the meter is reversed or out of range.
      // Keep the blade 0.003 above the scale. Taper the striking end
      // without distorting the shared rounded geometry of the other meter.
      const blade=box(needle,0,0,-r*.46,.047,.008,r*1.11,flat('#bd3616'),.0035);
      blade.geometry=keep(blade.geometry.clone());
      const positions=blade.geometry.attributes.position;
      for(let j=0;j<positions.count;j++){
        const fraction=(positions.getZ(j)+r*1.11/2)/(.24*r);
        positions.setX(j,positions.getX(j)*clamp(fraction,.23,1));
      }
      positions.needsUpdate=true;blade.geometry.computeVertexNormals();
      blade.geometry.computeBoundingBox();blade.geometry.computeBoundingSphere();
      box(needle,0,.0046,-r*.33,.013,.0016,r*.61,flat('#ffb158'));
      heads[kind]=needle;
      bar(face,0,.12,pivot,.146,.075,navy);
      bar(face,0,.164,pivot,.108,.038,steel);
      box(face,0,.185,pivot,.154,.007,.029,navy).rotation.y=.57;
      for(const s of [-1,1])screw(face,2.19*s,.091,.837,.072);
    }
    meter('A',-CX);meter('V',CX);

    caseBase(-CX,1.965,edge);caseBase(CX,1.965,ice);
    // Printed labels on a raised rail stay behind (not underneath) the plug.
    for(const x of [-CX,CX]) {
      const names=x<0?['AC','A06','A3']:['VC','V3','V15'];
      const print=paint(1024,68,(c,w,h)=>{
        c.fillStyle='#f7faf7';c.fillRect(0,0,w,h);
        for(const k of names) {
          const [px,,s,col]=sockets[k];
          words(c,s,w*(.5+(px-x)/4.84),h*.56,60,col==='black'?'#152d3f':'#a42b23',265);
        }
      });
      box(fixed,x,.689,-1.242,4.935,.164,.36,white,.045);
      const printed=panel(fixed,x,.772,-1.242,4.84,.312,flat('#fff',{map:print}));
      printed.name='socket-labels-'+(x<0?'A':'V');
      printed.userData.labels=names.map(id=>({id,x:sockets[id][0],halfWidth:.57}));
      box(fixed,x,.631,PORT,4.944,.07,.84,white,.034);
      const lower=paint(1040,162,(c,w,h)=>{
        c.fillStyle='#eef4f4';c.fillRect(0,0,w,h);
        for(const k of x<0?['BP','BM']:['RP','RM']) {
          const [px,,s,col]=sockets[k],side=Math.sign(px-x);
          words(c,s,w*(.5+(px-x-side*.526)/4.84),h*.52,x<0?91:59,col==='red'?'#c12f27':'#213f56',86);
        }
      });
      const labelPlate=panel(fixed,x,.669,PORT,4.84,.744,flat('#fff',{map:lower}));
      labelPlate.name='socket-labels-'+(x<0?'source':'load');
      labelPlate.userData.labels=(x<0?['BP','BM']:['RP','RM']).map(id=>({
        id,x:sockets[id][0]-Math.sign(sockets[id][0]-x)*.526,halfWidth:.43
      }));
    }
    function readout(tag,x,z,{w=2.04,d=.37,y=.72,host=fixed}={}) {
      const map=paint(576,168,()=>{});
      map.name='source-settings-'+tag;
      map.generateMipmaps=false;map.minFilter=T.LinearFilter;
      signs[tag]={map,text:''};
      box(host,x,y-.037,z,w+.059,.067,d+.034,navy,.026);
      panel(host,x,y,z,w,d,flat('#fff',{map})).name='value-label-'+tag;
    }
    readout('E',-CX,.558);readout('U',-CX,.974);
    readout('R',CX,PORT,{w:1.93,d:.544,y:.73});
    const captions={E:'E  电动势',U:'U  端电压',r:'r  内阻',R:'R  负载'};
    function setSign(tag,text) {
      const d=signs[tag];if(text===d.text)return;
      d.text=text;
      const {image}=d.map,c=image.getContext('2d'),w=image.width,h=image.height;
      c.fillStyle='#153642';c.fillRect(0,0,w,h);
      words(c,captions[tag],w*.255,h*.546,58,'#b9d4d5',w*.43);
      words(c,text,w*.725,h*.545,90,tag==='E'?'#ffe09a':'#dcffef',w*.47);
      c.strokeStyle='#628a90';c.lineWidth=2;
      c.beginPath();c.moveTo(w*.483,28);c.lineTo(w*.483,h-28);c.stroke();
      d.map.needsUpdate=true;
    }
    for(const [id,[x,z,,collar]] of Object.entries(sockets)) {
      const port=group(terminals,'terminal-'+id,x,0,z),metal=accent[collar],base=z<0?DECK:.67;
      port.userData={id,anchor:[x,TOP,z]};
      bar(port,0,base+.014,0,.311,.037,navy);
      bar(port,0,base+.044,0,.282,.039,steel);
      // A blind socket with a real recessed metal seat: the unchanged pin
      // ends at y=.8805, flush on the gold contact floor.
      bar(port,0,.775,0,.238,.182,metal);
      sleeve(port,.883,.238,.104,.034,metal);
      round(port,0,.75,0,.231,.018,metal);
      round(port,0,.872,0,.228,.027,metal);
      round(port,0,.905,0,.18,.029,metal);
      sleeve(port,.902,.154,.104,.015,gold);
      round(port,0,.915,0,.121,.019,gold);
      bar(port,0,.87325,0,.104,.0145,gold);
    }
    fuse(terminals);
    const halo=group(scene,'selected-terminal');
    round(halo,0,0,0,.339,.061,flat('#145a54'));
    round(halo,0,.022,0,.337,.048,flat('#78ffb3'));
    halo.visible=false;

    // Workbench battery holder, pressure contacts and alternating cells. The
    // 1.5/3/6 V presets visibly change the number of cells, not just a caption.
    const tray=-CX-.34, blue=phong('#124e71'),band=phong('#ffc54d');
    box(fixed,tray,.674,2.337,3.987,.157,1.996,rubber,.074);
    for(const z of [1.404,3.27])box(fixed,tray,.788,z,3.986,.252,.134,navy,.065);
    for(const s of [-1,1])box(fixed,tray+1.917*s,.792,2.337,.155,.282,1.828,navy,.074);
    function cell(g,x,z,len,r,dir) {
      const cell=group(g,'cell',x,.757+r,z);cell.rotation.y=dir>0?0:PI;
      bar(cell,0,0,0,r,len,blue,'x');
      bar(cell,-len*.345,0,0,r*1.015,len*.30,copper,'x');
      bar(cell,-len*.171,0,0,r*1.023,len*.035,band,'x');
      bar(cell,-len/2-.035,0,0,r*.48,.093,steel,'x');
      bar(cell,len/2+.012,0,0,r*.86,.028,steel,'x');
      for(const side of [-1,1])round(cell,side*(len*.5-.02),0,0,r-.017,.019,steel,'x');
      for(let j=0;j<4;j++)round(cell,len/2+.041+j*.041,0,0,r*(.64-j*.073),.018,steel,'x');
      box(cell,-.343*len,r+.006,0,.183,.019,.036,white);
      box(cell,-.343*len,r+.006,0,.036,.019,.183,white);
      box(cell,.335*len,r+.005,0,.183,.019,.036,white);
    }
    for(const n of [1,2,4]) {
      const pack=group(scene,'battery-'+n);
      const cols=n===4?2:1;
      for(let i=0;i<n;i++){
        const row=Math.floor(i/cols),z=n===1?2.337:1.914+row*.849;
        cell(pack,tray+(cols===1?0:(i%2-.5)*1.835),z,cols===1?3.26:1.524,.376,row===0?1:-1);
      }
      fuse(pack);pack.visible=false;cells[n]=pack;
    }
    // Arbitrary EMF is an adjustable module; don't imply that 1.5 V cells
    // arranged in a counting exercise produce every possible chosen voltage.
    const source=group(scene,'variable-source',tray,0,2.337);
    const trimBase=phong('#0c6d78','#c5e6e8',89),warm=phong('#e1b261','#ffe2a0',66);
    occlude(box(source,0,.904,0,3.40,.31,1.516,edge,.092)).name='variable-source-casing';
    box(source,0,1.080,0,3.29,.077,1.401,trimBase,.036);
    const moduleFace=paint(760,330,(c,w,h)=>{
      c.fillStyle=gradient(c,h,[[0,'#bcd5d5'],[.5,'#edf6f3'],[1,'#b6d6d9']]);c.fillRect(0,0,w,h);
      c.strokeStyle='#547a80';c.lineWidth=4;c.strokeRect(9,9,w-18,h-18);
      words(c,'可调虚拟电源',w*.62,h*.829,56,'#315660',375);
      // Paint real detents in the faceplate's centimetre axes, not an
      // elliptical arc in texture pixels. Top is -Z; the knob spindle,
      // its enamel pointer and this fixed plate share an actual centre.
      const dx=w/3.19,dz=h/1.302,cx=w*.5-.746*dx,cy=h*.5-.182*dz;
      for(let i=0;i<=45;i++){
        const a=emfAngle(i/45),sn=-Math.sin(a),cs=-Math.cos(a),major=i%5===0;
        c.beginPath();c.moveTo(cx+dx*.315*sn,cy+dz*.315*cs);
        c.lineTo(cx+dx*(major?.402:.35)*sn,cy+dz*(major?.402:.35)*cs);
        c.strokeStyle=major?'#273e42':'#5d7375';c.lineWidth=major?3:1.6;c.stroke();
      }
      for(const [volt,px,pz] of [['1.5',-.31,.455],['6',.31,.455]])
        words(c,volt,cx+dx*px,cy+dz*pz,28,'#174c51',62);
      words(c,'E / V',cx,cy+dz*.61,25,'#174c51',80);
    });
    panel(source,0,1.119,0,3.19,1.302,flat('#fff',{map:moduleFace}));
    const knob=group(scene,'emf-setting-knob',tray-.746,1.141,2.337-.182);
    bar(knob,0,0,0,.278,.093,navy);
    bar(knob,0,.073,0,.252,.123,warm);
    round(knob,0,.139,0,.206,.019,steel);
    // A flat index bridges the steel bead; both feet seat in the brass cap.
    // The section uses radius and height, with the same local -Z datum as the scale.
    const indexProfile=new T.Shape();
    indexProfile.moveTo(.073,.130);indexProfile.lineTo(.182,.130);indexProfile.lineTo(.182,.162);
    indexProfile.lineTo(.230,.162);indexProfile.lineTo(.230,.130);indexProfile.lineTo(.243,.130);
    indexProfile.lineTo(.243,.170);indexProfile.lineTo(.073,.170);indexProfile.closePath();
    const indexGeo=new T.ExtrudeGeometry(indexProfile,{depth:.035,bevelThickness:.001,bevelSize:.001,bevelSegments:2});
    indexGeo.translate(0,0,-.0175);indexGeo.rotateY(PI/2);
    mesh(knob,indexGeo,navy,0,0,0).name='emf-knob-index';
    for(let i=0;i<16;i++){
      const w=TAU*i/16;
      box(knob,.247*Math.sin(w),.066,.247*Math.cos(w),.020,.078,.024,i%2?warm:copper,.004).rotation.y=w;
    }
    readout('r',.615,-.217,{w:1.43,d:.471,y:1.160,host:source});
    for(const [x,z] of [[-1.44,.53],[1.44,.53],[-1.44,-.53],[1.44,-.53]])screw(source,x,1.120,z,.055);
    fuse(source);
    const sx=-CX+1.995,rockZ=2.255,axisY=.877,yokeTop=.8585,seatRadius=.073;
    // An actual rocker cavity: the knob travels between the walls, not
    // through an opaque block. Both side notches receive their steel bush.
    box(fixed,sx,.645,rockZ,.673,.066,1.013,rubber,.028);
    const sideProfile=new T.Shape(),dz=Math.sqrt(seatRadius**2-(yokeTop-axisY)**2);
    sideProfile.moveTo(-.4865,.676);sideProfile.lineTo(.4865,.676);
    sideProfile.quadraticCurveTo(.5065,.676,.5065,.696);sideProfile.lineTo(.5065,.8385);
    sideProfile.quadraticCurveTo(.5065,yokeTop,.4865,yokeTop);sideProfile.lineTo(dz,yokeTop);
    sideProfile.absarc(0,axisY,seatRadius,Math.atan2(yokeTop-axisY,dz),Math.atan2(yokeTop-axisY,-dz),true);
    sideProfile.lineTo(-.4865,yokeTop);sideProfile.quadraticCurveTo(-.5065,yokeTop,-.5065,.8385);
    sideProfile.lineTo(-.5065,.696);sideProfile.quadraticCurveTo(-.5065,.676,-.4865,.676);sideProfile.closePath();
    const sides=new T.ExtrudeGeometry(sideProfile,{depth:.066,curveSegments:16,bevelEnabled:false,steps:1});
    sides.translate(0,0,-.033);sides.rotateY(PI/2);
    for(const sign of [-1,1]){
      const which=sign<0?'left':'right',x=sx+.30375*sign;
      mesh(fixed,sides,rubber,x,0,rockZ).name='free-rocker-yoke-'+which;
      box(fixed,sx,.767,rockZ+.47525*sign,.546,.181,.0615,rubber,.016);
      const support=group(scene,'free-rocker-bearing-'+which,sx+.295*sign,axisY,rockZ);
      sleeve(support,0,.074,.046,.066,steel).rotation.z=PI/2;
    }
    const rocker=group(scene,'battery-switch',sx,axisY,rockZ);
    box(rocker,0,0,0,.512,.175,.834,clay,.075);
    box(rocker,0,.089,-.2,.038,.014,.154,navy);
    round(rocker,0,.089,.178,.075,.019,navy);
    bar(rocker,0,0,0,.043,.619,steel,'x').name='free-rocker-axle';
    const lamp=flat('#546979');
    // The status lens stays with the rocker, nearly flush with its top.
    // A tall cap can cover the far I mark even without touching the mark.
    bar(rocker,0,.0845,-.0195,.094,.008,rubber).scale.x=.119;
    const pilot=bar(rocker,0,.0855,-.0195,.087,.009,lamp);
    pilot.scale.x=.102;pilot.name='source-indicator';
    for(const z of [3.14])screw(fixed,sx,.624,z,.085);

    // A glazed ceramic load in silver saddles. Intentional wire-wound form,
    // with a live resistance plate, not a decorative unchanging colour code.
    const rz=2.373,ry=1.10,glaze=phong('#24a486','#9ae5d9',86),rib=phong('#11806d');
    // The suspended barrel and its two terminal saddles keep their original
    // heights. Mill a shallow blind cradle into the tray under the barrel:
    // the largest ceramic shoulder formerly cut through this flat deck.
    // No material is removed from either saddle foot or its terminal strap.
    const pocketX=1.470,pocketZ=.235,pocketFloor=.681;
    function loadOpening(ox,oz,hx,hz){
      const outline=new T.Shape(),hole=new T.Path();
      outline.moveTo(-ox,-oz);outline.lineTo(ox,-oz);outline.lineTo(ox,oz);outline.lineTo(-ox,oz);outline.closePath();
      hole.moveTo(-hx,-hz);hole.lineTo(-hx,hz);hole.lineTo(hx,hz);hole.lineTo(hx,-hz);hole.closePath();
      outline.holes.push(hole);
      return new T.ShapeGeometry(outline);
    }
    function recessLoadTray(part){
      const stock=part.geometry,p=stock.attributes.position,n=stock.attributes.normal,u=stock.attributes.uv,
        top=Math.max(...Array.from({length:p.count},(_,i)=>p.getY(i))),floor=pocketFloor-part.position.y,
        positions=Array.from(p.array),normals=Array.from(n.array),uv=Array.from(u.array),ix=stock.index.array,triangles=[];
      let ox=0,oz=0;
      for(let i=0;i<p.count;i++)if(p.getY(i)===top){ox=Math.max(ox,Math.abs(p.getX(i)));oz=Math.max(oz,Math.abs(p.getZ(i)));}
      // Retain every original non-top face, including the rounded sides
      // and the underside. Replace only the actual flat crown.
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i],b=ix[i+1],c=ix[i+2];
        if(p.getY(a)===top&&p.getY(b)===top&&p.getY(c)===top)continue;
        triangles.push(a,b,c);
      }
      const opening=loadOpening(ox,oz,pocketX,pocketZ),ap=opening.attributes.position,ai=opening.index.array;
      const push=(x,y,z,nx,ny,nz)=>{
        const j=positions.length/3;positions.push(x,y,z);normals.push(nx,ny,nz);uv.push(x/4.827+.5,.5-z/1.832);return j;
      };
      const start=positions.length/3;
      // ShapeGeometry's normal is +Z; this transform gives the same +Y
      // top normal and the original four flat-crown boundary vertices.
      for(let i=0;i<ap.count;i++)push(ap.getX(i),top,-ap.getY(i),0,1,0);
      for(const j of ai)triangles.push(start+j);
      opening.dispose();
      function surface(points,normal){
        const v=points.map(q=>push(...q,...normal)),
          a=new T.Vector3(...points[1]).sub(new T.Vector3(...points[0])),
          b=new T.Vector3(...points[2]).sub(new T.Vector3(...points[0]));
        if(a.cross(b).dot(new T.Vector3(...normal))>0)triangles.push(v[0],v[1],v[2],v[0],v[2],v[3]);
        else triangles.push(v[0],v[2],v[1],v[0],v[3],v[2]);
      }
      const x=pocketX,z=pocketZ;
      surface([[-x,floor,-z],[x,floor,-z],[x,floor,z],[-x,floor,z]],[0,1,0]);
      surface([[-x,floor,-z],[-x,top,-z],[-x,top,z],[-x,floor,z]],[1,0,0]);
      surface([[x,floor,-z],[x,top,-z],[x,top,z],[x,floor,z]],[-1,0,0]);
      surface([[-x,floor,-z],[-x,top,-z],[x,top,-z],[x,floor,-z]],[0,0,1]);
      surface([[-x,floor,z],[-x,top,z],[x,top,z],[x,floor,z]],[0,0,-1]);
      const geo=keep(new T.BufferGeometry());
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(triangles);
      geo.computeBoundingBox();geo.computeBoundingSphere();part.geometry=geo;
    }
    const loadDeck=box(fixed,CX,.668,rz,4.827,.131,1.832,white,.063);
    recessLoadTray(loadDeck);
    const underside=paint(768,176,(c,w,h)=>{
      c.fillStyle='#e2edef';c.fillRect(0,0,w,h);
      c.fillStyle=gradient(c,h,[[0,'#e2edef'],[.43,'#6f9d9f'],[.58,'#75a3a6'],[1,'#e2edef']]);
      c.fillRect(0,0,w,h);
    });
    // Keep the same printed artwork and UV coordinates everywhere outside
    // the real opening. It cannot bridge over the new blind pocket.
    const loadPrint=panel(fixed,CX,.738,rz,4.2,1.07,flat('#fff',{map:underside})),
      printOpening=keep(loadOpening(.5,.5,pocketX/4.2,pocketZ/1.07)),
      printPos=printOpening.attributes.position,printUv=printOpening.attributes.uv;
    for(let i=0;i<printPos.count;i++)printUv.setXY(i,printPos.getX(i)+.5,printPos.getY(i)+.5);
    loadPrint.geometry=printOpening;
    bar(fixed,CX,ry,rz,.391,2.685,glaze,'x');
    for(let i=-8;i<=8;i++)round(fixed,CX+i*.124,ry,rz,.39,.012,rib,'x');
    for(const s of [-1,1]) {
      const x=CX+1.951*s;
      bar(fixed,CX+s*1.639,ry,rz,.098,.66,steel,'x');
      bar(fixed,CX+s*1.307,ry,rz,.402,.264,white,'x');
      bar(fixed,CX+s*1.438,ry,rz,.353,.112,steel,'x');
      round(fixed,CX+s*1.167,ry,rz,.373,.036,glaze,'x');
      round(fixed,CX+s*1.487,ry,rz,.31,.018,steel,'x');
      box(fixed,x,.776,rz,.467,.113,1.54,steel,.05);
      box(fixed,x,.956,rz,.362,.34,.49,gold,.065);
      for(const side of [-1,1])screw(fixed,x,.833,rz+side*.541,.074);
      bar(fixed,x,1.136,rz,.195,.084,copper);
      screw(fixed,x,1.183,rz,.136);
    }
    // Independent contacts from each socket washer to its own ceramic
    // load saddle. This is a fixed two-terminal model, not a wiring aid.
    // The straps stop well below the working/open ends of the plug wells.
    const loadStraps=group(scene,'free-load-terminal-straps'),bronze=alloy('#bc8754',.25);
    for(const id of ['RP','RM']){
      const [x]=sockets[id];
      box(loadStraps,x,.740,1.326,.089,.058,.890,bronze,.012).name='free-load-terminal-strap-'+id;
    }
    fuse(fixed);

    // One physical plug at each end. Stackable banana jacks preserve a visible
    // metal bond at shared nodes. Each click affects exactly one tube; crossing
    // wires are never represented by dots. Colours match the accessible list.
    const jackets=['#cb552d','#177e80','#6854a3','#c08232','#256ba8','#a9476b','#577248','#b85531']
      .map(col=>phong(col,'#67717b',74));
    const castShadow=flat('#24414e',{transparent:true,opacity:.128,depthWrite:false});
    let previous='',plugCounts=new Map(),leadHeight=1.50,plugBodies=null;
    const isOpaque=o=>o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false;
    const staticSolids=[],wireSolids=[];
    scene.traverse(o=>{if(isOpaque(o))staticSolids.push(o);});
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
    function rewire(input) {
      const wires=(Array.isArray(input)?input:[]).filter(p=>Array.isArray(p)&&p.length===2&&p[0]!==p[1]&&
        p.every(id=>typeof id==='string'&&Object.hasOwn(sockets,id))).slice(0,12);
      const sig=wires.map(pair=>pair.join(':')).join('/');
      if(previous===sig)return;
      previous=sig;
      leads.traverse(o=>{
        if(o.isMesh&&o.geometry!==cylinder&&!boreGeometries.has(o.geometry)){resources.delete(o.geometry);o.geometry.dispose();}
      });
      leads.clear();plugCounts=new Map();leadHeight=1.50;wireSolids.length=0;
      const plugDeck=plugBodies=group(leads,'plug-bodies');
      const spread=[0,-.181,.181,-.362,.362,-.543,.543,-.724,.724];
      function plug(id,jacket) {
        const [x,z]=sockets[id],n=plugCounts.get(id)||0;
        plugCounts.set(id,n+1);
        const y=TOP+.118+n*.166;
        const end=group(plugDeck,'plug-'+id+'-'+n,x,y,z);end.userData={id,index:n};
        bar(end,0,-.091,0,.092,.153,gold);
        // Pin top: -.0145. The next stacked pin stops at -.0015.
        // Use a continuous gold seat between them, leaving the bore clear.
        sleeve(end,-.04675,.134,.093,.0645,jacket);
        sleeve(end,.03225,.134,.102,.0935,jacket);
        sleeve(end,.084,.111,.102,.020,steel);
        bar(end,0,-.008,0,.102,.013,gold);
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
      const routed=[];let high=.95;
      wires.forEach(([a,b],i)=>{
        const mat=jackets[i%jackets.length],left=plug(a,mat),right=plug(b,mat),
          p=left.position,q=right.position,sideP=Math.sign(p.z),sideQ=Math.sign(q.z);
        // Dielectric separation by design. Each port has a private stack
        // fan-out (same XZ at the plug, distinct Y within the first cm), its
        // own spaced vertical columns, then a distinct height in the gutter.
        // The rounded elbows never have to cross a neighbouring column.
        high=Math.max(high+.209,p.y+.226,q.y+.226);
        const v=(x,y,z)=>new T.Vector3(x,y,z);
        // The cable ends 0.125 units into the 0.134-radius side jacket.
        // It does not enter the top contact well; only the next pin may do that.
        const entryP=v(p.x,p.y,p.z-sideP*.125),entryQ=v(q.x,q.y,q.z-sideQ*.125);
        // Preserve a radial straight at the mouth before a stacked lead
        // fans laterally. A slanted end would cut back into the well.
        const path=[entryP,v(p.x,p.y,sideP*.585),v(left.column,p.y,sideP*.570),v(left.column,p.y,sideP*.436),
          v(left.column,high,sideP*.436),v(left.column,high,0),v(right.column,high,0),v(right.column,high,sideQ*.436),
          v(right.column,q.y,sideQ*.436),v(right.column,q.y,sideQ*.570),v(q.x,q.y,sideQ*.585),entryQ];
        const curve=smoothPath(path,.065);
        const segments=clamp(Math.ceil(curve.getLength()*17),40,180),points=curve.getSpacedPoints(segments);
        const separated=!routed.some(other=>overlaps(points,other));
        routed.push(points);
        for(const station of points)leadHeight=Math.max(leadHeight,station.y+.06);
        const lead=mesh(leads,new T.TubeGeometry(curve,segments,.055,10,false),mat);
        lead.name='lead-'+a+'-'+b;lead.userData={ports:[a,b],centres:points,ends:[p,q],separated};
        // The thin silhouette is restricted to the surface, never projected
        // onto the underside or into the glass dial faces.
        const flatPath=path.map(t=>new T.Vector3(t.x+.048,.01,t.z+.045));
        const under=smoothPath(flatPath,.069);
        const shade=mesh(leads,new T.TubeGeometry(under,segments,.067,6,false),castShadow);
        shade.scale.y=.03;shade.position.y=.007;
      });
      // Keep the executable wire paths separate, but batch the connector
      // meshwork across sockets to reduce ordinary/mobile draw calls.
      fuse(plugDeck);
      leads.traverse(o=>{if(isOpaque(o))wireSolids.push(o);});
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
        data.connected!==false&&!data.floating&&!data.overload&&!data.reversed&&data.value>=-1e-9&&data.value<=limit+1e-9);
      hand.userData={range:limit,value:hand.visible?data.value:null,status:data.status||'unwired'};
      if(hand.visible)hand.rotation.y=(1-2*clamp(data.value/limit,0,1))*PI/3;
    }
    const tmp=new T.Vector3(),cursor=new T.Vector2(),picker=new T.Raycaster();
    function drawn(o) {
      for(let n=o;n;n=n.parent)if(!n.visible)return false;
      return o.material.visible!==false&&o.material.opacity>0;
    }
    function inside(o,g) {
      if(!g)return false;
      for(let n=o;n;n=n.parent)if(n===g)return true;
      return false;
    }
    function portAt(hit) {
      if(!hit)return null;
      const {object,point:p}=hit;
      if(inside(object,halo))return halo.userData.port??null;
      if(inside(object,terminals)||inside(object,plugBodies)) {
        // The batches combine materials, not identities. Socket and plug
        // meshes are disjoint columns with the original X/Z anchor.
        for(const [id,[x,z]] of Object.entries(sockets))
          if((p.x-x)**2+(p.z-z)**2<.323**2)return id;
        return null;
      }
      if(object.parent===leads&&object.userData.ports) {
        // A lead is not a button, except the genuine visible entry where
        // its jacket meets one of its own physical connector bodies.
        for(const [i,q] of object.userData.ends.entries())
          if((p.x-q.x)**2+(p.z-q.z)**2<.147**2&&Math.abs(p.y-q.y)<.122)
            return object.userData.ports[i];
        return null;
      }
      // The actual printed label is an intentional second hit surface;
      // blank pixels, dials, source case and unrelated wire are not.
      return object.userData.labels?.find(label=>Math.abs(p.x-label.x)<label.halfWidth)?.id??null;
    }
    let width=1,height=1,dpr=0,dead=false,ready=false;
    function projectPort(id) {
      if(dead||!ready||typeof id!=='string'||!Object.hasOwn(sockets,id))return null;
      const [x,z]=sockets[id];
      tmp.set(x,TOP,z).project(camera);
      return [(1+tmp.x)*width/2,(1-tmp.y)*height/2];
    }
    function surfaceAt(clientX,clientY) {
      if(dead||!ready||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
      const x=clientX-r.left,y=clientY-r.top;
      if(!r.width||!r.height||x<0||x>r.width||y<0||y>r.height)return null;
      cursor.set(2*x/r.width-1,1-2*y/r.height);picker.setFromCamera(cursor,camera);
      const solid=[...staticSolids,...wireSolids].filter(drawn);
      return picker.intersectObjects(solid,false)[0]||null;
    }
    function pick(x,y){return portAt(surfaceAt(x,y));}
    // A physical rotary grip needs a presented view. Keep the same frame
    // lease across E changes, never through a camera, canvas or context change.
    let knobFrame=null;
    function readFrame(){
      const b=canvas.getBoundingClientRect?.(),gl=renderer.getContext?.(),info=renderer.info?.render;
      if(dead||canvas.hidden||!b||![b.left,b.top,b.width,b.height].every(Number.isFinite)||
        b.width<28||b.height<28||canvas.clientWidth!==width||canvas.clientHeight!==height||
        Math.abs(b.width-width)>.6||Math.abs(b.height-height)>.6||!gl||gl.canvas!==canvas||
        gl.isContextLost?.()!==false||!Number.isFinite(info?.frame))return null;
      return {box:[b.left,b.top,b.width,b.height],gl,count:info.frame,triangles:info.triangles};
    }
    const sameBounds=(a,b)=>a?.length===4&&b?.length===4&&a.every((n,i)=>Math.abs(n-b[i])<.02);
    // The new physical switch owns its own actual opaque top-mesh
    // submission. Do not exchange the existing continuous knob's lease.
    let switchFrame=null,switchAttempt=null;
    const switchParts=rocker.children.filter(o=>o.isMesh&&o.name!=='free-rocker-axle');
    const sameList=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
    function switchSurface(){
      const v=readFrame(),info=renderer.info?.render;
      if(!v||root.document?.hidden||root.document?.hasFocus?.()===false||canvas.style?.visibility==='hidden'||
         renderer.domElement!==canvas||renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()===true||
         renderer.info?.autoReset!==true||![info?.frame,info?.calls,info?.triangles].every(Number.isSafeInteger)||
         !(v.gl.drawingBufferWidth>1&&v.gl.drawingBufferHeight>1)||
         v.gl.drawingBufferWidth!==canvas.width||v.gl.drawingBufferHeight!==canvas.height)return null;
      return {...v,info,buffer:[v.gl.drawingBufferWidth,v.gl.drawingBufferHeight]};
    }
    for(const part of switchParts){
      const before=part.onBeforeRender,after=part.onAfterRender;
      const ours=args=>args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===part.geometry&&args[4]===part.material;
      part.onBeforeRender=function(...args){
        before?.apply(this,args);const a=switchAttempt;
        if(a&&ours(args)&&a.info.frame===a.count+1)a.marks.set(part,[a.info.calls,a.info.triangles]);
      };
      part.onAfterRender=function(...args){
        after?.apply(this,args);const a=switchAttempt,m=a?.marks.get(part);
        if(m&&ours(args)&&a.info.frame===a.count+1&&a.info.calls>m[0]&&a.info.triangles>m[1])a.parts.add(part);
      };
    }
    function currentControl(state,view,pose){
      const p=switchFrame,s=switchSurface();
      if(!p||!s||p.state!==state||p.view!==view||p.gl!==s.gl||p.info!==s.info||p.count!==s.count||
        s.triangles<=0||p.angle!==rocker.rotation.x||!sameBounds(p.box,s.box)||!sameList(p.buffer,s.buffer)||
        !sameList(p.world,camera.matrixWorld.elements)||!sameList(p.projection,camera.projectionMatrix.elements))return null;
      if(view==='orbit'&&(p.az!==pose?.azimuth||p.el!==pose?.elevation||p.zoom!==pose?.zoom))return null;
      return p;
    }
    function pickControl(state,view,pose,x,y){
      const p=currentControl(state,view,pose);if(!p)return null;
      const h=surfaceAt(x,y);
      if(!h||h.object.parent!==rocker||!p.parts.has(h.object)||!h.face)return null;
      const local=rocker.worldToLocal(h.point.clone()),normal=h.face.normal.clone().transformDirection(h.object.matrixWorld),
        up=new T.Vector3(0,1,0).transformDirection(rocker.matrixWorld);
      if(local.y<.05||Math.abs(local.z)<.07||normal.dot(up)<.65)return null;
      return {receipt:p,on:local.z<0};
    }
    function revokeControl(){switchFrame=null;}

    // Independent lease for the optional terminal-to-terminal gesture.
    // A CPU ray is necessary but not enough: the exact opaque mesh must
    // have submitted its real primitive to this canvas, scene and eye.
    let wireFrame=null,wireAttempt=null;
    const wireWatched=new WeakSet();
    const wireMesh=o=>isOpaque(o)&&(inside(o,terminals)||inside(o,plugBodies)||
      o.parent===leads&&Array.isArray(o.userData.ports));
    function wireSurface(){
      const s=switchSurface();if(!s)return null;
      for(let n=canvas;n;n=n.parentElement){
        const c=root.getComputedStyle?.(n);
        if(n.hidden||n.hasAttribute?.('hidden')||c?.display==='none'||['hidden','collapse'].includes(c?.visibility)||Number(c?.opacity??1)===0)return null;
      }
      const gl=s.gl;
      try{
        const vp=Array.from(gl.getParameter(gl.VIEWPORT)??[]),cm=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)??[]);
        if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)!==false||
          !sameList(vp,[0,0,...s.buffer])||cm.length!==4||!cm.every(v=>v===true)||
          s.buffer[0]<Math.floor(width)||s.buffer[1]<Math.floor(height))return null;
      }catch(_){return null;}
      return s;
    }
    function watchWireMesh(part){
      if(wireWatched.has(part))return;wireWatched.add(part);
      const before=part.onBeforeRender,after=part.onAfterRender;
      const ours=args=>args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===part.geometry&&args[4]===part.material;
      part.onBeforeRender=function(...args){
        before?.apply(this,args);const a=wireAttempt;
        if(a&&ours(args)&&a.info.frame===a.count+1)a.marks.set(part,[a.info.calls,a.info.triangles]);
      };
      part.onAfterRender=function(...args){
        after?.apply(this,args);const a=wireAttempt,m=a?.marks.get(part),n=a?.native.get(part);
        if(m&&n&&ours(args)&&a.info.frame===a.count+1&&a.info.calls===m[0]+1&&a.info.triangles-m[1]===n.count/3)
          a.parts.set(part,{geometry:part.geometry,material:part.material,world:part.matrixWorld.elements.slice()});
      };
    }
    function beginWireFrame(state,view,pose,eligible){
      wireFrame=null;
      if(!eligible||view!=='top'&&view!=='orbit')return null;
      const host=wireSurface(),direct=renderer.renderBufferDirect;
      if(!host||typeof direct!=='function')return null;
      const a={...host,state,view,az:pose?.azimuth,el:pose?.elevation,zoom:pose?.zoom,marks:new Map(),native:new Map(),parts:new Map(),direct};
      for(const part of [...staticSolids,...wireSolids])if(wireMesh(part))watchWireMesh(part);
      const wrapped=function(eye,world,g,m,part,group){
        const args=arguments;
        if(wireAttempt!==a||this!==renderer||eye!==camera||world!==scene||!part||!wireMesh(part)||
           !a.marks.has(part)||g!==part.geometry||m!==part.material||Array.isArray(m)||m.colorWrite===false||
           m.visible===false||m.depthWrite===false||m.transparent||part.isInstancedMesh)return direct.apply(this,args);
        const gl=a.gl,idx=g.index,n=idx?.count??g.attributes.position?.count??0,
          start=Math.max(g.drawRange.start,group?.start??0),end=Math.min(n,g.drawRange.start+g.drawRange.count,group?group.start+group.count:n),
          count=end-start,bytes=idx?.array?.BYTES_PER_ELEMENT,
          type=bytes===1?gl.UNSIGNED_BYTE:bytes===2?gl.UNSIGNED_SHORT:bytes===4?gl.UNSIGNED_INT:null;
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||count<3||count%3||idx&&!type)return direct.apply(this,args);
        const da=gl.drawArrays,de=gl.drawElements;let calls=0,qualified=0,installed=false;
        const sample=(native,indexed)=>function(...v){
          calls++;
          const expected=indexed?[gl.TRIANGLES,count,type,start*bytes]:[gl.TRIANGLES,start,count];
          // Native color/viewport/FBO checks at the actual draw; the outer
          // frame already checks DOM visibility and canvas geometry.
          try{
            const vp=Array.from(gl.getParameter(gl.VIEWPORT)??[]),cm=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)??[]);
            if(renderer.getContext?.()===gl&&renderer.info?.render===a.info&&a.info.frame===a.count+1&&
              gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.isEnabled(gl.SCISSOR_TEST)===false&&
              sameList(vp,[0,0,...a.buffer])&&cm.length===4&&cm.every(p=>p===true)&&
              indexed===!!idx&&sameList(v,expected))qualified++;
          }catch(_){};
          return native.apply(this,v);
        };
        const wa=sample(da,false),we=sample(de,true);
        try{gl.drawArrays=wa;gl.drawElements=we;installed=gl.drawArrays===wa&&gl.drawElements===we;}catch(_){}
        try{return direct.apply(this,args);}
        finally{
          if(installed&&calls===1&&qualified===1)a.native.set(part,{count});
          try{if(gl.drawArrays===wa)gl.drawArrays=da;if(gl.drawElements===we)gl.drawElements=de;}catch(_){}
        }
      };
      try{renderer.renderBufferDirect=wrapped;if(renderer.renderBufferDirect!==wrapped)return null;}catch(_){return null;}
      wireAttempt=a;a.wrapped=wrapped;return a;
    }
    function finishWireFrame(a,complete){
      if(!a)return;
      wireAttempt=null;
      try{if(renderer.renderBufferDirect===a.wrapped)renderer.renderBufferDirect=a.direct;else return;}catch(_){return;}
      const s=wireSurface();
      if(complete&&s&&a.parts.size&&a.gl===s.gl&&a.info===s.info&&a.count+1===s.count&&sameBounds(a.box,s.box)&&sameList(a.buffer,s.buffer))
        wireFrame={...s,state:a.state,view:a.view,az:a.az,el:a.el,zoom:a.zoom,parts:a.parts,world:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice()};
    }
    function wireCurrent(state,view,pose){
      const f=wireFrame,s=wireSurface();
      if(!f||!s||f.state!==state||f.view!==view||f.gl!==s.gl||f.info!==s.info||f.count!==s.count||s.triangles<=0||
         !sameBounds(f.box,s.box)||!sameList(f.buffer,s.buffer)||!sameList(f.world,camera.matrixWorld.elements)||!sameList(f.projection,camera.projectionMatrix.elements))return null;
      if(view==='orbit'&&(f.az!==pose?.azimuth||f.el!==pose?.elevation||f.zoom!==pose?.zoom))return null;
      return f;
    }
    function wirePart(f,o){
      const p=f?.parts.get(o);return !!p&&p.geometry===o.geometry&&p.material===o.material&&sameList(p.world,o.matrixWorld.elements)&&drawn(o);
    }
    function wiringContact(state,view,pose,x,y,origin=false){
      const f=wireCurrent(state,view,pose);if(!f)return null;
      const h=surfaceAt(x,y);
      return h&&wireMesh(h.object)&&(!origin||inside(h.object,terminals))&&wirePart(f,h.object)?portAt(h):null;
    }
    function wiringPresented(state,view,pose,index){
      const f=wireCurrent(state,view,pose),pair=state?.wires?.[index];
      if(!f||!pair)return false;
      const mesh=leads.children.filter(o=>Array.isArray(o.userData.ports))[index];
      return !!mesh&&sameList(mesh.userData.ports,pair)&&wirePart(f,mesh);
    }

    function gripKnob(state,view,pose,x,y){
      const f=knobFrame;
      const valid=()=>{
        const v=readFrame();
        return !dead&&f&&f===knobFrame&&v&&f.gl===v.gl&&sameBounds(f.box,v.box)&&
          f.eye.matrixWorld.equals(camera.matrixWorld)&&f.eye.projectionMatrix.equals(camera.projectionMatrix);
      };
      if(!f||f.state!==state||f.view!==view||state.closed||!knob.visible||!valid())return null;
      if(view==='orbit'&&(f.az!==pose?.azimuth||f.el!==pose?.elevation||f.zoom!==pose?.zoom))return null;
      const hit=surfaceAt(x,y);
      if(!hit||!inside(hit.object,knob))return null; // sockets/leads/deck can really occlude the knob
      const y0=hit.point.y,centre=knob.getWorldPosition(new T.Vector3()),ray=new T.Raycaster(),on=new T.Vector3();
      function point(x,y) {
        if(!valid()||![x,y].every(Number.isFinite))return null;
        const [l,t,w,h]=f.box;if(x<l||y<t||x>l+w||y>t+h)return null;
        ray.setFromCamera({x:(x-l)*2/w-1,y:1-(y-t)*2/h},f.eye);
        const d=ray.ray.direction;if(d.y>-.34)return null; // edge-on and underside: no guessed input
        const k=(y0-ray.ray.origin.y)/d.y;if(!(k>0))return null;
        ray.ray.at(k,on).sub(centre);const r=Math.hypot(on.x,on.z);
        if(r<.060||r>1.6)return null;
        return {x:on.x,z:on.z,a:Math.atan2(-on.x,-on.z)};
      }
      let prev=point(x,y);
      if(!prev)return null;
      return {next(x,y){
        const p=point(x,y);if(!p)return null;
        const dx=p.x-prev.x,dz=p.z-prev.z,len=dx*dx+dz*dz,
          a=len?clamp(-(prev.x*dx+prev.z*dz)/len,0,1):0;
        // Crossing the spindle has no signed rotary motion. Do not turn a
        // through-centre stroke into a spurious half-turn of the supply.
        if(Math.hypot(prev.x+a*dx,prev.z+a*dz)<.055)return null;
        const arc=Math.atan2(Math.sin(p.a-prev.a),Math.cos(p.a-prev.a));prev=p;
        return -arc*4.5/emfSweep;
      }};
    }
    function frame(rig,top,nearKnob,meterFocus) {
      const aspect=width/height;
      const azimuth=normal(rig?.azimuth,STANDARD.azimuth);
      const elevation=normal(rig?.elevation,STANDARD.elevation);
      const zoom=top?1:clamp(normal(rig?.zoom,1),.72,3.2);
      const minY=-.475,maxY=Math.max(1.56,leadHeight),aim=[0,(minY+maxY)*.5,0];
      if(meterFocus){
        // Same existing physical dial plane and its tilt. Fit its two scales,
        // needle and printed range strip, not a second model or renderer.
        const face=meterFaces[meterFocus];face.updateWorldMatrix(true,false);
        const centre=face.getWorldPosition(new T.Vector3()),normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
        centre.addScaledVector(new T.Vector3(1,0,0).transformDirection(face.matrixWorld),.026);
        centre.addScaledVector(new T.Vector3(0,1,0).transformDirection(face.matrixWorld),-.11);
        camera.position.copy(centre).addScaledVector(normal,26);
        camera.up.set(0,1,0).transformDirection(face.matrixWorld);camera.lookAt(centre);camera.updateMatrixWorld(true);
        const span=Math.max((4.87/2+.026+.075)/aspect,1.36);
        camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
        camera.updateProjectionMatrix();ready=true;return;
      }
      if(nearKnob){
        // Fixed, nearly overhead view of the ORIGINAL variable source and its E
        // and U faces. This shallow offset limits parallax from the elevated
        // enamel pointer to less than half of a 0.05 V hand detent.
        camera.position.set(-3.33,26.88,2.35);camera.up.set(0,0,-1);
        camera.lookAt(-3.33,.88,1.52);camera.updateMatrixWorld(true);
        const span=Math.max(1.18,1.48/aspect);
        camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
        camera.updateProjectionMatrix();ready=true;return;
      }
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
      const span=Math.max(ex/aspect,ey)/zoom;
      camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
      camera.updateProjectionMatrix();ready=true;
    }
    function render(options={}) {
      if(dead)return;
      const oldFrame=knobFrame;knobFrame=null;switchFrame=null;
      const o=options||{},s=o.state||{},result=o.result||s.solution||{};
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>1080?1.45:2,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr) {
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const free=!!s.params||o.free===true;
      const volts=normal(result.volts,normal(s.params?.volts,normal(o.volts,3)));
      const resistance=normal(result.resistance,normal(s.params?.resistance,normal(o.resistance,10)));
      const internal=normal(result.source?.internalResistance,normal(s.params?.internal,.20));
      const powered=s.closed??o.powered??result.closed??false;
      const energized=s.energized??o.energized??(powered&&result.safety==='ok');
      const protectedCircuit=powered&&!energized&&!!(s.trip||result.hazard);
      for(const [n,pack] of Object.entries(cells))pack.visible=!free&&+n===(volts===6?4:volts===1.5?1:2);
      source.visible=knob.visible=free;
      knob.rotation.y=emfAngle((volts-1.5)/4.5);
      rocker.rotation.x=powered?-.176:.176;
      lamp.color.set(protectedCircuit?'#ff7943':energized&&result.valid?'#56f59c':'#546979');
      const format=(n,digits=5)=>String(Number(n.toFixed(digits)));
      const printedE=format(volts),exactE=free?(root.MeterCustom?.recordedConditions?.(s)?.volts??String(volts)):printedE;
      // The compact setpoint face is not the exact configured input.
      setSign('E',(exactE===printedE?'':'≈')+printedE+' V');setSign('R',format(resistance)+' Ω');setSign('r',format(internal)+' Ω');
      const terminal=result.source?.voltage;
      let uSign='—';
      if(energized&&o.showResults===true&&Number.isFinite(terminal)){
        // This short plaque cannot print microvolts legibly. If rounding
        // flattens or reverses a real drop, show its direction, not U ≥ E.
        const e=format(volts),u=terminal===volts?e:format(terminal,4);
        uSign=terminal<volts&&+u>=+e?(+e===volts?'< '+e+' V':'< E'):u+' V';
      }
      setSign('U',uSign);
      showReading('A',result.devices?.A);showReading('V',result.devices?.V);
      rewire(o.wires??s.wires);
      halo.visible=typeof o.selected==='string'&&Object.hasOwn(sockets,o.selected);
      halo.userData.port=halo.visible?o.selected:null;
      if(halo.visible) {
        const [x,z]=sockets[o.selected];halo.position.set(x,TOP+.046,z);
      }
      const meterFocus=free?(o.view==='meter-A'?'A':o.view==='meter-V'?'V':null):null;
      frame(o.camera,o.view==='top'||o.view==='overhead',o.view==='knob',meterFocus);
      const pre=free?readFrame():null;
      const nearBuffer=meterFocus?[pre?.gl?.drawingBufferWidth,pre?.gl?.drawingBufferHeight]:null;
      const switchHost=free?switchSurface():null;
      switchAttempt=switchHost?{...switchHost,marks:new Map(),parts:new Set()}:null;
      const wiring=beginWireFrame(s,o.view,o.camera,free&&o.wireProof===true);
      let complete=false;
      try{renderer.render(scene,camera);complete=true;}
      finally{
        finishWireFrame(wiring,complete);
        const a=switchAttempt;switchAttempt=null;const after=switchSurface();
        if(complete&&a?.parts.size&&after&&a.gl===after.gl&&a.info===after.info&&after.count===a.count+1&&
          sameBounds(a.box,after.box)&&sameList(a.buffer,after.buffer))
          switchFrame={...after,parts:a.parts,state:s,view:o.view,angle:rocker.rotation.x,
            az:o.camera?.azimuth,el:o.camera?.elevation,zoom:o.camera?.zoom,
            world:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice()};
      }
      const post=pre&&readFrame();
      if(post&&pre.gl===post.gl&&post.count>pre.count&&post.triangles>0&&sameBounds(pre.box,post.box)){
        const keepPose=oldFrame?.gl===post.gl&&oldFrame.view===o.view&&sameBounds(oldFrame.box,post.box)&&
          oldFrame.eye.matrixWorld.equals(camera.matrixWorld)&&oldFrame.eye.projectionMatrix.equals(camera.projectionMatrix);
        knobFrame=keepPose?oldFrame:{view:o.view,box:post.box,gl:post.gl,eye:camera.clone()};knobFrame.state=s;
        knobFrame.az=o.camera?.azimuth;knobFrame.el=o.camera?.elevation;knobFrame.zoom=o.camera?.zoom;
      }
      // Only the new close reading mode consumes this actual submission
      // result. Original knob/ordinary render contracts are unchanged.
      if(meterFocus)return !!(post&&pre.gl===post.gl&&post.count===pre.count+1&&post.triangles>0&&sameBounds(pre.box,post.box)&&
        nearBuffer[0]>=Math.floor(width)&&nearBuffer[1]>=Math.floor(height)&&
        nearBuffer[0]===post.gl.drawingBufferWidth&&nearBuffer[1]===post.gl.drawingBufferHeight);
    }
    function destroy() {
      if(dead)return;
      dead=true;resources.forEach(r=>r.dispose());resources.clear();scene.clear();renderer.dispose();
    }
    return Object.freeze({render,projectPort,pick,gripKnob,pickControl,currentControl,revokeControl,wireCurrent,wiringContact,wiringPresented,destroy});
  }
  return Object.freeze({create});
});
