/* Sliding charge rule, for the independent Zn/Cu comparison only.
 * A single amount scale serves all three lanes, including the saved pointers. */
((root)=>{
  'use strict';
  function create(canvas){
    const T=root.THREE;
    if(!T||!root.ChemistryPresentation)return null;
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setClearColor(0,0);
    const proof=root.ChemistryPresentation.create(renderer,canvas);
    const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,80);
    scene.name='galvanic-charge-rule';
    const parts=new Set(),keep=o=>{parts.add(o);return o;};
    function add(parent,o,name,x=0,y=0,z=0){
      o.name=name;o.position.set(x,y,z);parent.add(o);return o;
    }
    const make=(parent,geo,mat,...args)=>add(parent,new T.Mesh(geo,mat),...args);
    const surface=(color,s=28)=>keep(new T.MeshPhongMaterial({color,shininess:s,specular:0x667476}));
    const dark=surface(0x223e43),teal=surface(0x206266),cream=surface(0xf3efde),
      inset=surface(0x142e35),trim=surface(0x94b1ae,65),silver=surface(0xd2ded9,80),
      gold=surface(0xfdac46),amber=surface(0xb15d22),blue=surface(0x2a8b9d);
    const unit=keep(new T.BoxGeometry(1,1,1));
    function box(p,name,m,x,y,z,w,h,d){
      const o=make(p,unit,m,name,x,y,z);o.scale.set(w,h,d);return o;
    }
    function slab(p,name,m,x,y,z,w,h,d,r){
      const a=w/2-r,b=h/2-r,s=new T.Shape();
      s.moveTo(-a,-h/2);s.lineTo(a,-h/2);s.absarc(a,-b,r,-Math.PI/2,0);
      s.lineTo(w/2,b);s.absarc(a,b,r,0,Math.PI/2);
      s.lineTo(-a,h/2);s.absarc(-a,b,r,Math.PI/2,Math.PI);
      s.lineTo(-w/2,-b);s.absarc(-a,-b,r,Math.PI,Math.PI*1.5);
      const bevel=Math.min(.026,d/4,r/3);
      const g=keep(new T.ExtrudeGeometry(s,{depth:d-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:5}));
      return make(p,g,m,name,x,y,z+bevel);
    }
    scene.add(new T.HemisphereLight(0xfffffa,0xe0eef2,1.82));
    add(scene,new T.DirectionalLight(0xfff5dc,1.89),'key',-3,7,6);
    add(scene,new T.DirectionalLight(0xdfefff,.72),'fill',5,-3,2);
    slab(scene,'rubber-base',inset,0,0,-.72,11.78,6.29,.17,.32);
    slab(scene,'enclosure',dark,0,0,-.55,11.96,6.54,.38,.34);
    slab(scene,'edge-band',trim,0,0,-.17,11.83,6.42,.09,.28);
    slab(scene,'porcelain-deck',cream,0,0,-.08,11.70,6.30,.08,.23);
    const screw=keep(new T.CylinderGeometry(.086,.087,.045,20));
    for(const x of [-5.57,5.57])for(const y of [-2.86,2.86]){
      const pin=make(scene,screw,silver,'fastener',x,y,.023);pin.rotation.x=Math.PI/2;
      box(scene,'drive-slot',dark,x,y,.047,.119,.02,.006).rotation.z=.62;
    }
    const left=-3.20,right=5.05,span=right-left,cx=(right+left)/2;
    const labels=document.createElement('canvas');labels.width=2048;labels.height=1104;
    const ctx=labels.getContext('2d'),map=keep(new T.CanvasTexture(labels));
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const plate=keep(new T.MeshBasicMaterial({map}));
    make(scene,keep(new T.PlaneGeometry(11.46,6.16)),plate,'engraved-units',0,0,.004);
    const lanes=[['electrons','电子',1.61,surface(0x168078)],['zinc','锌氧化',.78,surface(0x496f9f)],['copper','铜析出',-.05,surface(0xba5e23)]];
    const adjust=[['load','外载 Ω',-.935,1,30,blue],['time','时长 s',-2.20,0,60,gold]];
    function engrave(limit){
      ctx.setTransform(labels.width/11.46,0,0,labels.height/6.16,labels.width/2,labels.height/2);
      ctx.fillStyle='#f5f3e6';ctx.fillRect(-5.73,-3.08,11.46,6.16);
      ctx.textBaseline='middle';ctx.textAlign='center';
      function print(word,x,y,size,color='#193c43'){
        ctx.font='bold '+(size*100)+'px "Microsoft YaHei",Arial,sans-serif';ctx.fillStyle=color;
        ctx.save();ctx.translate(x,-y);ctx.scale(.01,.01);ctx.fillText(String(word),0,0);ctx.restore();
      }
      function tick(x,y,h){ctx.fillStyle='#2c5056';ctx.fillRect(x-.012,-y-h,.024,h);}
      print('µmol',-4.38,2.53,.54);
      for(let i=0;i<=20;i++){
        const x=left+span*i/20;
        tick(x,1.99,i%5?.12:.24);
        if(i%5===0)print(limit*i/20,x,2.58,.49);
      }
      for(const [,word,y] of lanes)print(word,-4.41,y,.48);
      ctx.fillStyle='#adc4bd';ctx.fillRect(-5.34,.48,10.64,.027);
      for(const [,word,y,min,max] of adjust){
        // Engrave the values below their own ticks, clear of the unit and
        // both end stops even when the traveller covers an extreme setting.
        print(word,-4.55,y,.46);
        for(let i=min;i<=max;i+=max===60?2:1){
          const x=left+span*(i-min)/(max-min),major=i===min||i%(max===60?10:5)===0;
          tick(x,y-.474,major?.14:.075);
          if(major)print(i,x,y-.706,.41);
        }
      }
      map.needsUpdate=true;
    }
    const bars=lanes.map(([key,,y,mat])=>{
      slab(scene,key+'-bezel',trim,cx,y,.01,span+.25,.51,.045,.11);
      slab(scene,key+'-channel',inset,cx,y,.055,span+.13,.40,.044,.07);
      const bar=box(scene,key+'-bar',mat,left,y,.12,1,.29,.044);
      const index=box(scene,key+'-index',cream,left,y,.16,.042,.365,.032);
      const flag=add(scene,new T.Group(),key+'-reference',left,y,.195);
      box(flag,'reference-stem',gold,0,.015,0,.045,.47,.03);
      const arrow=make(flag,keep(new T.ConeGeometry(.123,.156,4)),amber,'reference-tip',0,.283,0);
      arrow.rotation.z=Math.PI;
      return {key,bar,index,flag};
    });
    const handles=adjust.map(([key,,y,min,max,mat])=>{
      slab(scene,key+'-slot',dark,cx,y,.011,span+.54,.31,.052,.13);
      box(scene,key+'-guide',silver,cx,y,.08,span+.38,.072,.042);
      const cap=add(scene,new T.Group(),key+'-slider',left,y,.105);
      slab(cap,key+'-shoe',inset,0,0,0,.78,.635,.12,.105);
      slab(cap,key+'-grip',mat,0,0,.12,.71,.56,.17,.083);
      for(const x of [-.229,-.135,.135,.229])box(cap,'grip-ridge',mat,x,0,.304,.042,.343,.032);
      box(cap,'datum-line',key==='load'?cream:dark,0,0,.298,.052,.525,.018);
      return {cap,key,min,max};
    });
    let width,height,ratio,printed=null,receipt=null;
    function show(model,tilted){
      receipt=null;
      const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,root.devicePixelRatio||1);
      if(w<2||h<2||canvas.hidden)return false;
      if(w!==width||h!==height||ratio!==d){
        width=w;height=h;ratio=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);
      }
      const fr=Math.max(tilted?4:3.49,(tilted?6.34:6.19)*h/w);
      eye.top=fr;eye.bottom=-fr;eye.right=fr*w/h;eye.left=-eye.right;
      eye.position.set(tilted?4:0,tilted?5:1.3,14);eye.lookAt(0,0,0);eye.updateProjectionMatrix();
      if(printed!==model.limit){engrave(model.limit);printed=model.limit;}
      for(const {key,bar,index,flag} of bars){
        const length=span*model.now[key]/model.limit;
        bar.visible=length>0;bar.scale.x=length;bar.position.x=left+length/2;
        index.position.x=left+length;
        flag.visible=!!model.pinned;
        if(flag.visible)flag.position.x=left+span*model.pinned[key]/model.limit;
      }
      for(const {cap,key,min,max} of handles)cap.position.x=left+span*(model.now[key]-min)/(max-min);
      if(!proof.submit(scene,eye,w,h,d))return false;
      receipt=model;return true;
    }
    const ray=new T.Raycaster(),point=new T.Vector3();
    function grip(model,x,y){
      if(receipt!==model||!proof.current())return null;
      const rect=canvas.getBoundingClientRect();
      function aim(u,v){
        ray.setFromCamera({x:(u-rect.left)*2/rect.width-1,y:1-(v-rect.top)*2/rect.height},eye);
      }
      aim(x,y);
      const hit=ray.intersectObjects(scene.children,true).find(h=>h.object.visible&&h.object.parent.visible);
      const arm=handles.find(h=>hit?.object.parent===h.cap);
      if(!arm)return null;
      const plane=new T.Plane(new T.Vector3(0,0,1),-hit.point.z),anchor=hit.point.x;
      const {key,min,max}=arm,origin=model.now[key],source=key==='load'?model.now.q.paramsExact.load:origin;
      return {key,move(current,u,v){
        const b=canvas.getBoundingClientRect();
        if(current!==receipt||!proof.current()||['left','top','width','height'].some(k=>Math.abs(b[k]-rect[k])>.1))return null;
        aim(u,v);if(!ray.ray.intersectPlane(plane,point))return null;
        const dx=point.x-anchor;
        if(Math.abs(dx)<1e-6)return source;
        return Math.min(max,Math.max(min,Math.round(origin+dx*(max-min)/span)));
      }};
    }
    function destroy(){
      proof.destroy();for(const o of parts)o.dispose();parts.clear();scene.clear();renderer.dispose();
    }
    return {show,grip,destroy,revoke(){proof.revoke();receipt=null;}};
  }
  root.GalvanicChargeStage=Object.freeze({create});
})(globalThis);
