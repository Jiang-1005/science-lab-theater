/* A desktop instrument set for the virtual DC lesson. All poses are read from
 * the controller and all electrical quantities come from MeterCore. Geometry,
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
    const recess=flat('#101f28'),white=phong('#f0f6f3'),ice=phong('#cddfea'),clay=phong('#f6c674');
    const red=phong('#ee433a'),black=phong('#253743'),slate=phong('#437287');
    const accent={red,black,slate}, heads={}, scales={}, signs={}, cells={};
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
    const annuli=new Map(),sharedSleeves=new Set();
    function sleeve(g,x,y,z,outer,inner,h,m) {
      const key=[outer,inner,h].join(':');
      let shape=annuli.get(key);
      if(!shape){
        shape=new T.LatheGeometry(
          [[inner,-h/2],[outer,-h/2],[outer,h/2],[inner,h/2],[inner,-h/2]]
            .map(p=>new T.Vector2(...p)),32);
        annuli.set(key,shape);sharedSleeves.add(shape);
      }
      return mesh(g,shape,m,x,y,z);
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
        if(!obj.isMesh||!obj.geometry.index||obj.material.transparent||obj.userData.portLabels)return;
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
    box(fixed,0,-.17,0,W-.18,.22,D-.18,edge,.10);
    box(fixed,0,-.095,0,W,.19,D,white,.09);
    panel(fixed,0,.003,0,W-.23,D-.23,flat('#ffffff',{map:surface}));
    for(const x of [-1,1])for(const z of [-1,1]) {
      screw(fixed,5.74*x,.01,3.59*z,.069);
      bar(fixed,x*5.53,-.32,z*3.39,.21,.13,rubber);
      bar(fixed,x*5.53,-.39,z*3.39,.12,.025,steel);
    }
    function caseBase(x,z,shell) {
      box(fixed,x,.11,z,5.08,.19,3.10,rubber,.084);
      box(fixed,x,.247,z,5.27,.24,3.29,shell,.105);
      box(fixed,x,.356,z,5.235,.043,3.257,navy,.02);
      box(fixed,x,.48,z,5.30,.28,3.32,shell,.112);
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
      box(fixed,x,.7775,z,4.995,.36,2.14,navy,.075,pitch);
      const face=group(fixed,kind+'-face',x,.9575,z);
      face.rotation.x=Math.atan(pitch);
      box(face,0,0,0,4.87,.075,2.062,steel,.036);
      box(face,0,.046,0,4.76,.066,1.99,navy,.031);
      const map=paint(1320,552,(c,w,h)=>drawScale(c,w,h,kind,null));
      const surface=panel(face,0,.081,0,4.64,1.94,flat('#ffffff',{map}));
      surface.name=kind+'-printed-scale';
      scales[kind]={map,range:null,surface};
      const pivot=.395*1.94, r=1.94*.656;
      const hand=group(scene,kind+'-needle-mount',x,.9575,z);
      hand.rotation.x=face.rotation.x;
      const needle=group(hand,kind+'-needle',0,.087,pivot);
      // The needle points along −Z at half-scale. It has no mechanical
      // reading when the circuit is open, the meter is reversed or out of range.
      const blade=box(needle,0,0,-r*.46,.047,.008,r*1.11,flat('#bd3616'),.0035);
      blade.geometry=keep(blade.geometry.clone());
      const edge=blade.geometry.attributes.position;
      for(let j=0;j<edge.count;j++)edge.setX(j,edge.getX(j)*Math.max(.28,Math.min(1,(edge.getZ(j)+r*1.11/2)/(.19*r))));
      edge.needsUpdate=true;blade.geometry.computeVertexNormals();blade.geometry.computeBoundingBox();blade.geometry.computeBoundingSphere();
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
      const upper=panel(fixed,x,.772,-1.242,4.84,.312,flat('#fff',{map:print}));
      upper.userData.portLabels=names.map(id=>({id,x:sockets[id][0],half:.54}));
      box(fixed,x,.631,PORT,4.944,.07,.84,white,.034);
      const lower=paint(1040,162,(c,w,h)=>{
        c.fillStyle='#eef4f4';c.fillRect(0,0,w,h);
        for(const k of x<0?['BP','BM']:['RP','RM']) {
          const [px,,s,col]=sockets[k],side=Math.sign(px-x);
          words(c,s,w*(.5+(px-x-side*.526)/4.84),h*.52,x<0?91:59,col==='red'?'#c12f27':'#213f56',86);
        }
      });
      const printLower=panel(fixed,x,.669,PORT,4.84,.744,flat('#fff',{map:lower}));
      printLower.userData.portLabels=(x<0?['BP','BM']:['RP','RM']).map(id=>({id,
        x:sockets[id][0]-Math.sign(sockets[id][0]-x)*.526,half:.41}));
    }
    function readout(tag,x) {
      const map=paint(448,140,()=>{});
      signs[tag]={map,text:''};
      box(fixed,x,.68,PORT,1.895,.095,.634,navy,.045);
      panel(fixed,x,.73,PORT,1.795,.544,flat('#fff',{map}));
    }
    readout('E',-CX);readout('R',CX);
    function setSign(tag,text) {
      const d=signs[tag];if(text===d.text)return;
      d.text=text;
      const {image}=d.map,c=image.getContext('2d');
      c.fillStyle='#173542';c.fillRect(0,0,image.width,image.height);
      words(c,text,224,73,98,tag==='E'?'#fbe6a6':'#c3fff0',398);
      d.map.needsUpdate=true;
    }
    for(const [id,[x,z,,collar]] of Object.entries(sockets)) {
      const port=group(terminals,'terminal-'+id,x,0,z),metal=accent[collar],base=z<0?DECK:.67;
      bar(port,0,base+.014,0,.311,.037,navy);
      bar(port,0,base+.044,0,.282,.039,steel);
      // The first plug stops on a recessed metal seat at y=.8805.
      // A little exposed rim remains a real point of selection.
      bar(port,0,.775,0,.238,.182,metal);
      sleeve(port,0,.883,0,.238,.104,.034,metal);
      round(port,0,.75,0,.231,.018,metal);
      round(port,0,.872,0,.228,.027,metal);
      round(port,0,.905,0,.18,.029,metal);
      sleeve(port,0,.902,0,.154,.104,.015,gold);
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
    function cell(g,x,z,len,r,dir,centre=false,outerReturn=false) {
      const cell=group(g,'cell',x,.757+r,z);cell.rotation.y=dir>0?0:PI;
      bar(cell,0,0,0,r,len,blue,'x');
      bar(cell,-len*.345,0,0,r*1.015,len*.30,copper,'x');
      bar(cell,-len*.171,0,0,r*1.023,len*.035,band,'x');
      bar(cell,-len/2-.035,0,0,r*.48,.093,steel,'x');
      bar(cell,len/2+.012,0,0,r*.86,.028,steel,'x');
      for(const side of [-1,1])round(cell,side*(len*.5-.02),0,0,r-.017,.019,steel,'x');
      if(!centre&&!outerReturn)for(let j=0;j<4;j++)round(cell,len/2+.041+j*.041,0,0,r*(.64-j*.073),.018,steel,'x');
      box(cell,-.343*len,r+.006,0,.183,.019,.036,white);
      box(cell,-.343*len,r+.006,0,.036,.019,.183,white);
      box(cell,.335*len,r+.005,0,.183,.019,.036,white);
      return cell;
    }
    // In the four-cell holder the two centre joints are real separate
    // seats. A helical spring starts inside the original negative cap and
    // ends inside the brass contact that bears against the next cell's
    // positive button. No new teacher sockets, lead routes or solver nodes.
    function centreJoint(pack,cell,row){
      const s=row===0?1:-1,z=cell.position.z,y=cell.position.y;
      const curve=new class extends T.Curve {
        getPoint(t,p=new T.Vector3()){
          const radius=.376*(.625-.241*t),a=TAU*3.12*t;
          return p.set(.774+.155*t,radius*Math.cos(a),radius*Math.sin(a));
        }
      }();
      mesh(cell,keep(new T.TubeGeometry(curve,72,.013,10,false)),steel).name='battery-centre-spring-'+row;
      bar(pack,tray+s*.035,y,z,.184,.091,gold,'x').name='battery-centre-contact-'+row;
      // Restrict the insulating support to the middle gap, not the button.
      box(pack,tray+s*.021,.856,z,.079,.215,.257,navy,.017).name='battery-centre-saddle-'+row;
    }
    const rowLinkMetal=alloy('#bc8754',.25);
    function seatRowLink(pack,ends,len){
      // In the reversed rows, the right ends are the first row's spring
      // (negative) and the second row's button (positive). The original
      // ideal supply already models their series connection.
      const [negative,positive]=ends,ny=negative.position.y,nz=negative.position.z,pz=positive.position.z,
        negativeTip=negative.position.x+len/2+.164+.018,positiveTip=positive.position.x+len/2+.0815,
        x=negativeTip+.055,z=(nz+pz)*.5;
      const bridge=group(pack,'battery-right-row-series-link');
      for(const [id,tip,z0,r] of [['negative',negativeTip,nz,.183],['positive',positiveTip,pz,.139]]){
        const inner=tip-.007,outer=x+.021;
        bar(bridge,(inner+outer)*.5,ny,z0,r,outer-inner,rowLinkMetal,'x').name='battery-row-seat-'+id;
      }
      box(bridge,x,ny,z,.100,.086,pz-nz+.044,rowLinkMetal,.019).name='battery-row-link-metal';
      // The two-cell strap sits slightly inward. A single sloped saddle
      // meets the strap above and the flat crown of the original wall below.
      const wall=tray+1.917,low=.921,high=ny-.043+.009,shoe=new T.Shape([
        [wall-.046,low],[wall+.046,low],[wall+.054,.962],[x+.043,high-.020],
        [x+.038,high],[x-.038,high],[x-.043,high-.020],[wall-.054,.962]
      ].map(v=>new T.Vector2(...v)));
      shoe.closePath();
      const stock=new T.ExtrudeGeometry(shoe,{depth:.246,bevelEnabled:false});
      stock.translate(0,0,-.123);
      mesh(bridge,stock,navy,0,0,z).name='battery-row-link-saddle';
    }
    function seatOuterContact(pack,part,len,side,id){
      // The tray's two external cell contacts seat independently into the original
      // housing. The output wiring and switch remain inside the virtual appliance.
      const y=part.position.y,z=part.position.z,wall=tray+side*1.917;
      // Recess the single-cell return from the adjacent independent switch assembly.
      const x=wall-side*(side>0?.054:.026),deeperStem=side>0?.028:0;
      const seat=group(pack,'battery-outer-'+id);
      sleeve(seat,x,.953,z,.102,.038,.064,navy).name='battery-outer-insulator-'+id;
      bar(seat,x,.977-deeperStem*.5,z,.035,.130+deeperStem,rowLinkMetal).name='battery-outer-feedthrough-'+id;
      bar(seat,x,y,z,.173,.092,rowLinkMetal,'x').name='battery-outer-pad-'+id;
      if(id==='positive'){
        const inside=part.position.x+side*(len*.5+.072),intoPad=x+side*.010;
        bar(seat,(inside+intoPad)*.5,y,z,.121,Math.abs(inside-intoPad),rowLinkMetal,'x').name='battery-outer-button';
      }else{
        const begin=part.position.x+side*(len*.5+.012),end=x-side*.017;
        const curve=new class extends T.Curve {
          getPoint(t,p=new T.Vector3()){
            const a=TAU*3.07*t,r=.216-.102*t;
            return p.set(begin+(end-begin)*t,y+r*Math.cos(a),z+r*Math.sin(a));
          }
        }();
        mesh(seat,new T.TubeGeometry(curve,72,.013,10,false),steel).name='battery-outer-return-spring';
      }
    }
    for(const n of [1,2,4]) {
      const pack=group(scene,'battery-'+n);
      const cols=n===4?2:1,len=cols===1?3.26:1.524,centres=[],rightEnds=[];
      let outerPositive,outerReturn;
      for(let i=0;i<n;i++){
        const row=Math.floor(i/cols),z=n===1?2.337:1.914+row*.849;
        const centre=n===4&&i%2===row,isOuterReturn=i===n-cols;
        const part=cell(pack,tray+(cols===1?0:(i%2-.5)*1.835),z,len,.376,row===0?1:-1,centre,isOuterReturn);
        if(i===0)outerPositive=part;
        if(isOuterReturn)outerReturn=part;
        if(centre)centres.push(part);
        if(i%cols===cols-1)rightEnds.push(part);
      }
      fuse(pack);
      centres.forEach((part,row)=>centreJoint(pack,part,row));
      if(n>1)seatRowLink(pack,rightEnds,len);
      seatOuterContact(pack,outerPositive,len,-1,'positive');
      seatOuterContact(pack,outerReturn,len,n===1?1:-1,'negative');
      pack.visible=false;cells[n]=pack;
    }
    const sx=-CX+1.995;
    // The ordered yoke sides leave a real rectangular swept cavity. A
    // separate seated cross-pin locates the rocker rather than sinking the
    // moving body through the otherwise solid rubber pedestal.
    const rockZ=2.255;
    box(fixed,sx,.645,rockZ,.673,.066,1.013,rubber,.028);
    // Form the same original side stock around the actual steel bearing.
    // This opens the bore through the rubber, without changing the rocker,
    // axle, bearing collars or the original outer dimensions of the yoke.
    const sideTop=.8585,sideBottom=.6785,sideEnd=.5065,sideRound=.018,seatRadius=.073,axisY=.877;
    // Loft the recess through the original rounded outer bevel. Only the
    // outside profile tapers at both faces; the bearing cut stays coaxial.
    const half=.03275,fillet=sideRound,profiles=[],xyz=[],faces=[],cornerSteps=5,boreSteps=48;
    function yokeSection(rho){
      const y0=sideBottom+fillet-rho,y1=sideTop-fillet+rho,z0=sideEnd-fillet+rho,
        r=Math.max(.0002,rho),p=[],add=(z,y)=>p.push(new T.Vector2(z,y));
      const corner=(z,y,start,final=cornerSteps)=>{
        for(let i=1;i<=final;i++){const a=start+i*Math.PI/(2*cornerSteps);add(z+r*Math.cos(a),y+r*Math.sin(a));}
      };
      add(-z0+r,y0);add(z0-r,y0);corner(z0-r,y0+r,-Math.PI/2);
      add(z0,y1-r);corner(z0-r,y1-r,0);
      const a=Math.asin((y1-axisY)/seatRadius),b=-Math.PI-a;
      add(seatRadius*Math.cos(a),y1);
      for(let i=1;i<=boreSteps;i++){const t=a+(b-a)*i/boreSteps;add(seatRadius*Math.cos(t),axisY+seatRadius*Math.sin(t));}
      add(-z0+r,y1);corner(-z0+r,y1-r,Math.PI/2);
      add(-z0,y0+r);corner(-z0+r,y0+r,Math.PI,cornerSteps-1);
      return p;
    }
    const layers=[];
    for(const sign of [-1,1]){
      const t=[0,Math.PI/6,Math.PI/3,Math.PI/2];
      if(sign<0)t.reverse();
      for(const a of t)layers.push([sign*(half-fillet+fillet*Math.sin(a)),fillet*Math.cos(a)]);
    }
    for(const [x,rho] of layers){
      const p=yokeSection(rho);profiles.push(p);
      for(const v of p)xyz.push(x,v.y,v.x);
    }
    const n=profiles[0].length;
    for(let i=0;i<profiles.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;
      faces.push(a,c,d,a,d,b);
    }
    for(const i of [0,profiles.length-1]){
      const p=profiles[i],base=i*n;
      for(const [a,b,c] of T.ShapeUtils.triangulateShape(p,[])){
        const cross=(p[b].x-p[a].x)*(p[c].y-p[a].y)-(p[b].y-p[a].y)*(p[c].x-p[a].x);
        if((cross>0)===(i===0))faces.push(base+a,base+b,base+c);
        else faces.push(base+a,base+c,base+b);
      }
    }
    const sideStock=keep(new T.BufferGeometry());
    sideStock.setAttribute('position',new T.Float32BufferAttribute(xyz,3));sideStock.setIndex(faces);
    const uv=[];for(let i=0;i<xyz.length;i+=3)uv.push(.5+xyz[i+2]/1.013,(xyz[i+1]-sideBottom)/(sideTop-sideBottom));
    sideStock.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sideStock.computeVertexNormals();
    for(const sign of [-1,1]){
      mesh(fixed,sideStock,rubber,sx+.30375*sign,0,rockZ).name='guided-rocker-yoke-'+(sign<0?'left':'right');
      box(fixed,sx,.7685,rockZ+.47525*sign,.542,.180,.0615,rubber,.016);
      const seat=group(scene,'guided-rocker-bearing-'+(sign<0?'left':'right'),sx+.295*sign,.877,rockZ);
      const profile=[[.046,-.033],[.070,-.033],[.074,-.023],[.074,.023],[.070,.033],[.046,.033],[.046,-.033]];
      const metal=mesh(seat,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),36),steel,0,0,0);
      metal.rotation.z=Math.PI/2;
    }
    const rocker=group(scene,'battery-switch',sx,.877,rockZ);
    box(rocker,0,0,0,.512,.175,.834,clay,.075);
    box(rocker,0,.089,-.2,.038,.014,.154,navy);
    round(rocker,0,.089,.178,.075,.019,navy);
    bar(rocker,0,0,0,.043,.619,steel,'x').name='guided-rocker-axle';
    const lamp=flat('#546979');
    bar(fixed,sx,.673,1.466,.145,.086,rubber);
    bar(fixed,sx,.721,1.466,.111,.042,lamp);
    for(const z of [3.14])screw(fixed,sx,.624,z,.085);

    // A glazed ceramic load in silver saddles. Intentional wire-wound form,
    // with a live resistance plate, not a decorative unchanging colour code.
    const rz=2.373,ry=1.10,glaze=phong('#24a486','#9ae5d9',86),rib=phong('#11806d');
    // The suspended ceramic and its end rings sit on the two metal
    // carriers, not inside a slab. Mill only the shallow central pocket
    // into the unchanged rounded stock; the underside and rail lugs stay put.
    const loadTray=box(fixed,CX,.668,rz,4.827,.131,1.832,white,.063),
      slotX=1.455,slotZ=.195,slotFloor=.680-.668;
    function loadTrayPocket(stock){
      const p=stock.attributes.position,n=stock.attributes.normal,u=stock.attributes.uv,
        top=stock.boundingBox?.max.y??.0655,polys=[];
      const vertex=i=>({p:new T.Vector3().fromBufferAttribute(p,i),
        n:new T.Vector3().fromBufferAttribute(n,i),u:new T.Vector2().fromBufferAttribute(u,i)});
      const mix=(a,b,t)=>({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),u:a.u.clone().lerp(b.u,t)});
      function slice(poly,k,value,plus){
        if(!poly.length)return [];
        const out=[],inside=v=>plus?v.p.getComponent(k)>=value:v.p.getComponent(k)<=value;
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length],ia=inside(a),ib=inside(b);
          if(ia)out.push(a);
          if(ia!==ib){const v=mix(a,b,(value-a.p.getComponent(k))/(b.p.getComponent(k)-a.p.getComponent(k)));
            v.p.setComponent(k,value);out.push(v);}
        }
        return out.filter((v,i)=>v.p.distanceToSquared(out[(i+out.length-1)%out.length].p)>1e-22);
      }
      function cells(poly,k,limit){return [slice(poly,k,-limit,false),slice(slice(poly,k,-limit,true),k,limit,false),slice(poly,k,limit,true)];}
      for(let i=0;i<stock.index.count;i+=3){
        const tri=[0,1,2].map(j=>vertex(stock.index.getX(i+j)));
        if(!tri.every(v=>Math.abs(v.p.y-top)<1e-7)){polys.push(tri);continue;}
        // Split the existing flat triangles, preserving their original
        // outer normals and UVs, and omit only the interior of the pocket.
        for(const [a,x] of cells(tri,0,slotX).entries())for(const [b,z] of cells(x,2,slotZ).entries())
          if((a!==1||b!==1)&&z.length>=3)polys.push(z);
      }
      const floorY=slotFloor,roofY=Math.fround(top),a=slotX,b=slotZ;
      function face(points,normal){
        const N=new T.Vector3(...normal);
        polys.push(points.map(q=>({p:new T.Vector3(...q),n:N.clone(),u:new T.Vector2(.5+q[0]/4.827,.5-q[2]/1.832)})));
      }
      face([[-a,floorY,-b],[-a,floorY,b],[a,floorY,b],[a,floorY,-b]],[0,1,0]);
      face([[-a,floorY,-b],[-a,roofY,-b],[-a,roofY,b],[-a,floorY,b]],[1,0,0]);
      face([[a,floorY,b],[a,roofY,b],[a,roofY,-b],[a,floorY,-b]],[-1,0,0]);
      face([[a,floorY,-b],[a,roofY,-b],[-a,roofY,-b],[-a,floorY,-b]],[0,0,1]);
      face([[-a,floorY,b],[-a,roofY,b],[a,roofY,b],[a,floorY,b]],[0,0,-1]);
      // Subdivide all incident edges at their real shared intersections;
      // a long side of a pocket may meet several former top triangles.
      // Keep collinear boundary vertices, so the pocket has no T junction.
      const pts=new Map(),key=v=>v.toArray().map(x=>Math.round(x*1e9)).join(',');
      for(const poly of polys)for(const v of poly)pts.set(key(v.p),v.p);
      const positions=[],normals=[],uv=[],indices=[],points=[...pts.values()];
      function emit(a,b,c){
        if(b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)).lengthSq()<1e-22)return;
        for(const v of [a,b,c]){indices.push(positions.length/3);positions.push(...v.p.toArray());normals.push(...v.n.toArray());uv.push(...v.u.toArray());}
      }
      for(const poly of polys){
        const outline=[];
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length],d=b.p.clone().sub(a.p),l=d.lengthSq();
          if(l<1e-20)continue;
          const splits=[];
          for(const v of points){
            const t=v.clone().sub(a.p).dot(d)/l;
            if(t>1e-7&&t<1-1e-7&&a.p.clone().addScaledVector(d,t).distanceToSquared(v)<1e-16)
              splits.push([t,v]);
          }
          outline.push(a);
          let previous=0;
          for(const [t,v] of splits.sort((a,b)=>a[0]-b[0])){
            if(t-previous<1e-7)continue;
            const q=mix(a,b,t);q.p.copy(v);outline.push(q);previous=t;
          }
        }
        if(outline.length===3){emit(...outline);continue;}
        if(outline.length<3)continue;
        const c={p:new T.Vector3(),n:new T.Vector3(),u:new T.Vector2()},count=outline.length;
        for(const v of outline){c.p.addScaledVector(v.p,1/count);c.n.add(v.n);c.u.addScaledVector(v.u,1/count);}
        c.n.normalize();
        for(let i=0;i<count;i++)emit(c,outline[i],outline[(i+1)%count]);
      }
      const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
      geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
    }
    loadTray.geometry.computeBoundingBox();loadTray.geometry=loadTrayPocket(loadTray.geometry);
    const underside=paint(768,176,(c,w,h)=>{
      c.fillStyle='#e2edef';c.fillRect(0,0,w,h);
      c.fillStyle=gradient(c,h,[[0,'#e2edef'],[.43,'#6f9d9f'],[.58,'#75a3a6'],[1,'#e2edef']]);
      c.fillRect(0,0,w,h);
    });
    const loadPrint=panel(fixed,CX,.738,rz,4.2,1.07,flat('#fff',{map:underside}));
    // Keep the same decorative print and UVs around the actual opening.
    const printX=slotX/4.2,printZ=slotZ/1.07,printP=[],printUV=[],printI=[];
    for(const [x0,x1,y0,y1] of [[-.5,-printX,-.5,.5],[printX,.5,-.5,.5],
      [-printX,printX,-.5,-printZ],[-printX,printX,printZ,.5]]){
      const i=printP.length/3;
      for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]){printP.push(x,y,0);printUV.push(x+.5,y+.5);}
      printI.push(i,i+1,i+2,i,i+2,i+3);
    }
    const printGeo=keep(new T.BufferGeometry());printGeo.setAttribute('position',new T.Float32BufferAttribute(printP,3));
    printGeo.setAttribute('uv',new T.Float32BufferAttribute(printUV,2));printGeo.setIndex(printI);printGeo.computeVertexNormals();
    loadPrint.geometry=printGeo;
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
    // Two independent bronze straps join the actual load socket washers
    // to their own silver saddles. No conductive piece bridges RP and RM.
    // The straps are low enough to leave the removable top plugs untouched.
    const loadStraps=group(scene,'load-terminal-straps'),bronze=alloy('#bc8754',.25);
    for(const id of ['RP','RM']) {
      const [x]=sockets[id];
      box(loadStraps,x,.740,1.326,.089,.058,.890,bronze,.012).name='load-terminal-strap-'+id;
    }
    fuse(fixed);

    // One physical plug at each end. Stackable banana jacks preserve a visible
    // metal bond at shared nodes. Each click affects exactly one tube; crossing
    // wires are never represented by dots. Colours match the accessible list.
    const jackets=['#cb552d','#177e80','#6854a3','#c08232','#256ba8','#a9476b','#577248','#b85531']
      .map(col=>phong(col,'#67717b',74));
    const castShadow=flat('#24414e',{transparent:true,opacity:.128,depthWrite:false});
    let previous='',plugCounts=new Map();
    const apparatusBounds=new T.Box3().setFromObject(scene), cableBounds=new T.Box3();
    const opaque=o=>o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false;
    const fixedPick=[],leadPick=[];
    scene.traverse(o=>{if(opaque(o))fixedPick.push(o);});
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
        if(o.isMesh&&o.geometry!==cylinder&&!sharedSleeves.has(o.geometry)){resources.delete(o.geometry);o.geometry.dispose();}
      });
      leads.clear();plugCounts=new Map();leadPick.length=0;cableBounds.makeEmpty();
      function plug(id,jacket) {
        const [x,z]=sockets[id],n=plugCounts.get(id)||0;
        plugCounts.set(id,n+1);
        const y=TOP+.118+n*.166;
        // The upper pin enters an actual blind well and bears on a metal
        // floor, rather than filling the entire jacket of the lower plug.
        [bar(leads,x,y-.091,z,.092,.153,gold),sleeve(leads,x,y-.04675,z,.134,.093,.0645,jacket),
          sleeve(leads,x,y+.03225,z,.134,.102,.0935,jacket),
          sleeve(leads,x,y+.084,z,.111,.102,.020,steel),
          bar(leads,x,y-.008,z,.102,.013,gold)].forEach(o=>o.userData.terminal=id);
        return new T.Vector3(x,y,z);
      }
      const routed=[];
      wires.forEach(([a,b],i)=>{
        const mat=jackets[i%jackets.length],p=plug(a,mat),q=plug(b,mat);
        const dx=q.x-p.x,dz=q.z-p.z,along=dz===0,long=Math.abs(dx)>2.3;
        const bow=(i%2===0?1:-1)*(.146+.055*(i%3));
        const high=Math.max(p.y,q.y)+.111+.118*(i%3);
        const midpoint=along?Math.sign(p.z)*(.135+.086*(i%3)):bow*.48;
        const segments=long?54:36;
        // Preserve the original path when possible. For each new crossing try
        // a shallow overpass/underpass, then a second lane through the gutter.
        // Existing plugs and earlier routes stay put while adding a new lead.
        let curve,points;
        route:for(const slide of [0,.13,-.13])for(const layer of [0,1,-1,2,-2,3,4,5,6,7,8]) {
          const lift=layer*.162;
          if(high+lift<.93)continue;
          const elbow=(centre,next)=>{
            const outward=new T.Vector3(next.x-centre.x,0,next.z-centre.z).normalize();
            // Route the strain relief in through the side wall, not across
            // the contact well. Keep the free cable outside the connector.
            return [centre.clone().addScaledVector(outward,.125),
              centre.clone().addScaledVector(outward,.189)];
          };
          const nearP=new T.Vector3(p.x+dx*.044,p.y+.026+lift*.52,p.z*.51),
            nearQ=new T.Vector3(q.x-dx*.044,q.y+.026+lift*.52,q.z*.51);
          curve=new T.CatmullRomCurve3([
            ...elbow(p,nearP),nearP,
            new T.Vector3(p.x+dx*.245+(long?0:bow),high+lift,midpoint+slide+(along?0:p.z*.19)),
            new T.Vector3(p.x+dx*.68+(long?0:bow),high+.033+lift,midpoint+slide+(along?0:q.z*.16)),
            nearQ,...elbow(q,nearQ).reverse()
          ]);
          points=curve.getSpacedPoints(segments);
          if(!routed.some(other=>overlaps(points,other)))break route;
        }
        routed.push(points);
        const lead=mesh(leads,new T.TubeGeometry(curve,segments,.055,10,false),mat);
        lead.name='lead-'+a+'-'+b;lead.userData={ports:[a,b],ends:[p,q]};
        // A faint wire silhouette on the tabletop, not on the glass faces.
        const under=new T.CatmullRomCurve3(curve.points.map(t=>new T.Vector3(t.x+.048,.01,t.z+.045)));
        const shade=mesh(leads,new T.TubeGeometry(under,segments,.067,6,false),castShadow);
        shade.scale.y=.03;shade.position.y=.007;
      });
      leads.traverse(o=>{if(opaque(o))leadPick.push(o);});
      cableBounds.setFromObject(leads);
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
    const tmp=new T.Vector3();
    let width=1,height=1,dpr=0,dead=false,ready=false;
    function projectPort(id) {
      if(dead||!ready||typeof id!=='string'||!Object.hasOwn(sockets,id))return null;
      const [x,z]=sockets[id],n=plugCounts.get(id);
      // A plugged column is most directly reached at the visible last cap.
      tmp.set(x,n?TOP+.212+(n-1)*.166:TOP,z).project(camera);
      return [(1+tmp.x)*width/2,(1-tmp.y)*height/2];
    }
    const touchRay=new T.Raycaster(),tap=new T.Vector2();
    let switchReceipt=null;
    function drawn(o) {
      for(let p=o;p;p=p.parent)if(!p.visible)return false;
      return o.material.visible!==false&&o.material.opacity>0;
    }
    function firstHit(clientX,clientY) {
      if(dead||!ready||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
      const x=clientX-r.left,y=clientY-r.top;
      if(!r.width||!r.height||x<0||x>r.width||y<0||y>r.height)return null;
      // A hidden projection must never win a click over a visible solid.
      // Socket rims, plug caps and the actual printed port labels are targets.
      tap.set(2*x/r.width-1,1-2*y/r.height);touchRay.setFromCamera(tap,camera);
      return touchRay.intersectObjects([...fixedPick,...leadPick].filter(drawn),false)[0]||null;
    }
    function pick(clientX,clientY) {
      const hit=firstHit(clientX,clientY);
      if(!hit)return null;
      const {object,point:p}=hit,meta=object.userData;
      if(object.parent===halo)return halo.userData.terminal||null;
      if(meta.terminal)return meta.terminal;
      if(object.parent===terminals){
        for(const [id,[x,z]] of Object.entries(sockets))
          if((p.x-x)**2+(p.z-z)**2<.323**2)return id;
        return null;
      }
      if(meta.ends){
        for(const [i,from] of meta.ends.entries())if(
          (p.x-from.x)**2+(p.z-from.z)**2<.147**2&&Math.abs(p.y-from.y)<.122)return meta.ports[i];
      }
      return meta.portLabels?.find(l=>Math.abs(p.x-l.x)<l.half)?.id||null;
    }
    // A direct physical rocker press belongs only to the latest actually
    // submitted image. A model pose calculated but not drawn is not hittable.
    function switchSurface(){
      if(dead||canvas.hidden||root.document?.hidden||root.document?.hasFocus?.()===false)return null;
      const r=canvas.getBoundingClientRect?.(),gl=renderer.getContext?.();
      if(!r||![r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<=1||r.height<=1||
        !gl||gl.canvas!==canvas||gl.isContextLost?.()||!(gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1))return null;
      return {gl,rect:[r.left,r.top,r.width,r.height],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }
    const sameArray=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    function currentSwitch(){
      const p=switchReceipt,s=switchSurface(),info=renderer.info?.render;
      return p&&s&&p.gl===s.gl&&sameArray(p.rect,s.rect)&&sameArray(p.buffer,s.buffer)&&p.frame===info?.frame&&
        info.triangles>0&&p.angle===rocker.rotation.x&&sameArray(p.world,camera.matrixWorld.elements)&&
        sameArray(p.projection,camera.projectionMatrix.elements)?p:null;
    }
    function pickControl(clientX,clientY){
      const p=currentSwitch();if(!p)return null;
      const h=firstHit(clientX,clientY);
      if(!h||h.object.parent!==rocker||h.object.name==='guided-rocker-axle'||!h.face)return null;
      const local=rocker.worldToLocal(h.point.clone());
      const normal=h.face.normal.clone().transformDirection(h.object.matrixWorld);
      const up=new T.Vector3(0,1,0).transformDirection(rocker.matrixWorld);
      // I and O are the two physical marked faces. Axle, support, rear,
      // edge and the fulcrum are not invisible controls.
      if(local.y<.05||Math.abs(local.z)<.07||normal.dot(up)<.65)return null;
      return {receipt:p,on:local.z<0};
    }
    function revokeControl(){switchReceipt=null;}
    const framedBounds=new T.Box3();
    function frame(rig,top,focus) {
      const aspect=width/height;
      if(focus){
        // Look straight down the normal of the printed face. Its bezel,
        // real moving needle and range strip share the original world transform.
        const plane=scales[focus].surface;
        plane.updateWorldMatrix(true,false);
        const aim=plane.localToWorld(new T.Vector3(0,-.17,0));
        const normal=new T.Vector3(0,0,1).transformDirection(plane.matrixWorld);
        camera.position.copy(aim).addScaledVector(normal,26);
        camera.up.set(0,1,0).transformDirection(plane.matrixWorld);
        camera.lookAt(aim);camera.updateMatrixWorld(true);
        const span=Math.max(2.54/aspect,1.36);
        camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
        camera.updateProjectionMatrix();ready=true;return;
      }
      const azimuth=normal(rig?.azimuth,STANDARD.azimuth);
      const elevation=normal(rig?.elevation,STANDARD.elevation);
      const zoom=top?1:clamp(normal(rig?.zoom,1),.72,3.2);
      const aim=[0,.52,0];
      if(top) {
        camera.position.set(0,26,0);camera.up.set(0,0,-1);
      } else {
        const pose=O.pose({azimuth,elevation},aim,26);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      // Both poles need the full deck depth, and a near-horizontal side
      // must also fit the height of the actual, possibly stacked leads.
      framedBounds.copy(apparatusBounds).union(cableBounds);
      const {min,max}=framedBounds;
      const dx=Math.max(-min.x,max.x), dz=Math.max(-min.z,max.z),dy=Math.max(aim[1]-min.y,max.y-aim[1]);
      const ex=Math.abs(m[0])*dx+Math.abs(m[8])*dz+Math.abs(m[4])*dy+.095;
      const ey=Math.abs(m[1])*dx+Math.abs(m[9])*dz+Math.abs(m[5])*dy+.095;
      const span=Math.max(ex/aspect,ey)/zoom;
      camera.top=span;camera.bottom=-span;camera.right=span*aspect;camera.left=-camera.right;
      camera.updateProjectionMatrix();ready=true;
    }
    // Both printed faces can be drawn in a single landscape frame. Record
    // each actual draw against the requested pose, not the last callback.
    let exposure=null;
    function sameView(p){
      return p.eye.equals(camera.matrixWorld)&&p.view.equals(camera.matrixWorldInverse)&&
        p.lens.equals(camera.projectionMatrix)&&p.inverse.equals(camera.projectionMatrixInverse);
    }
    const towardsEye=new T.Vector3(),faceNormal=new T.Vector3();
    function facesCamera(surface){
      towardsEye.set(0,0,1).transformDirection(camera.matrixWorld);
      return faceNormal.set(0,0,1).transformDirection(surface.matrixWorld).dot(towardsEye)>0;
    }
    for(const {surface} of Object.values(scales)){
      let begin=null;
      const valid=(r,s,c,g,m)=>exposure&&r===renderer&&s===scene&&c===camera&&
        g===surface.geometry&&m===surface.material&&r.info.render.frame===exposure.frame&&
        !r.getRenderTarget()&&!r.getScissorTest()&&sameView(exposure)&&facesCamera(surface);
      surface.onBeforeRender=(...args)=>{
        begin=valid(...args)?{shot:exposure,world:surface.matrixWorld.clone(),calls:renderer.info.render.calls}:null;
      };
      surface.onAfterRender=(...args)=>{
        if(begin&&begin.shot===exposure&&valid(...args)&&begin.world.equals(surface.matrixWorld)&&
           renderer.info.render.calls>begin.calls&&surface.modelViewMatrix.equals(
             new T.Matrix4().multiplyMatrices(exposure.view,begin.world))){
          exposure.faces.set(surface,begin.world);
        }
        begin=null;
      };
    }
    function readableFace(shot,kind){
      const plane=scales[kind].surface;
      if(!shot.faces.get(plane)?.equals(plane.matrixWorld)||!sameView(shot)||!facesCamera(plane)||!drawn(plane))return false;
      // Project the seven actual major graduations. The gauge's own hand
      // may cover a graduation, but a nearer solid is an obstruction.
      const solids=[];
      scene.traverseVisible(o=>{if(opaque(o)&&o.material.visible&&o.layers.test(camera.layers))solids.push(o);});
      const pt=new T.Vector3(),ray=new T.Raycaster(),r=.656*.96;
      for(let i=-3;i<=3;i++){
        const angle=i*PI/9;
        pt.set(r*1.94/4.64*Math.sin(angle),r*Math.cos(angle)-.395,0).applyMatrix4(plane.matrixWorld).project(camera);
        if(Math.max(Math.abs(pt.x),Math.abs(pt.y),Math.abs(pt.z))>1)return false;
        ray.setFromCamera(pt,camera);
        const hit=ray.intersectObjects(solids,false)[0]?.object;
        if(hit!==plane&&hit?.parent!==heads[kind])return false;
      }
      return true;
    }
    function render(options={}) {
      revokeControl();
      if(dead)return;
      const o=options||{},result=o.result||{};
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>1080?1.45:2,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr) {
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const volts=normal(o.volts,normal(result.volts,3));
      const resistance=normal(o.resistance,normal(result.resistance,10));
      const powered=o.powered??result.closed??false;
      for(const [n,pack] of Object.entries(cells))pack.visible=+n===(volts===6?4:volts===1.5?1:2);
      rocker.rotation.x=powered?-.176:.176;
      lamp.color.set(!powered?'#546979':result.safety&&result.safety!=='ok'?'#fa5428':'#56f59c');
      setSign('E',volts.toFixed(1)+' V');setSign('R',String(resistance)+' Ω');
      showReading('A',result.devices?.A);showReading('V',result.devices?.V);
      rewire(o.wires);
      halo.visible=typeof o.selected==='string'&&Object.hasOwn(sockets,o.selected);
      halo.userData.terminal=halo.visible?o.selected:null;
      if(halo.visible) {
        const [x,z]=sockets[o.selected];halo.position.set(x,TOP+.046,z);
      }
      const face=o.view==='dialA'?'A':o.view==='dialV'?'V':null;
      frame(o.camera,o.view==='top'||o.view==='overhead',face);
      const before=renderer.info?.render?.frame,host=switchSurface();
      const shot=face&&host?{frame:before+1,faces:new Map(),eye:camera.matrixWorld.clone(),
        view:camera.matrixWorldInverse.clone(),lens:camera.projectionMatrix.clone(),
        inverse:camera.projectionMatrixInverse.clone()}:null;
      exposure=shot;
      try{renderer.render(scene,camera);}finally{exposure=null;}
      const actual=switchSurface(),info=renderer.info?.render;
      if(host&&actual&&host.gl===actual.gl&&sameArray(host.rect,actual.rect)&&sameArray(host.buffer,actual.buffer)&&
        Number.isFinite(before)&&Number.isFinite(info?.frame)&&info.frame>before&&info.triangles>0){
        switchReceipt={...actual,frame:info.frame,angle:rocker.rotation.x,world:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice()};
      }
      // Preparing the closer camera alone is not a submitted scale.
      if(face)return !!(switchReceipt&&shot&&readableFace(shot,face)&&
        info.frame===before+1&&actual.buffer[0]>=width&&actual.buffer[1]>=height&&
        canvas.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false);
    }
    function destroy() {
      if(dead)return;
      dead=true;resources.forEach(r=>r.dispose());resources.clear();scene.clear();renderer.dispose();
    }
    return Object.freeze({render,projectPort,pick,pickControl,revokeControl,destroy});
  }
  return Object.freeze({create});
});
