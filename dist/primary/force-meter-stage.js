/* 先调零，再测力 · mechanical spring balance.
 * All evidence is read from ForceMeterCore's snapshot, never from animation.
 * The scale is not an electronic answer. Rendering a rejected hook attempt
 * cannot turn it into a physical load; camera/drag state never writes q.
 */
(function attach(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ForceMeterStage=api;
})(globalThis,function make(root){
  'use strict';
  const PI=Math.PI, HALF=PI/2, TAU=PI*2;
  const zeroY=26.7, fullY=15.1, stroke=zeroY-fullY;
  const mountX=-8.04, mountZ=-2.17, deckY=-10.95, trayX=7.91, trayZ=3.35;
  // Keep the curved hook and its wider shoulder below the fixed narrow
  // draw-rod guide even at the highest legal negative zero adjustment.
  // Only the straight rod travels through the bore; the hook-to-pointer
  // distance grows by the clearance, not the calibrated pointer stroke.
  const shellRadius=2.31, shellLo=11.86, shellHi=31.53, rodDrop=18.60, anchorY=29.94;
  const hookPath=Object.freeze([[0,1.54,0],[-.231,.923,0],[-.438,.422,0],[-.444,.01,0],[-.274,-.35,0],
    [.041,-.411,0],[.377,-.255,0],[.505,.11,0],[.389,.382,0]].map(Object.freeze));
  const weightParts=Object.freeze([
    Object.freeze({y:-1.87,r:1.522,h:2.221}),Object.freeze({y:-2.978,r:1.426,h:.233}),
    Object.freeze({y:-.72,r:1.265,h:.192}),Object.freeze({y:-.645,r:.498,h:.100})
  ]);
  const eye=Object.freeze({y:-.2380661,r:.425,t:.111}),joint=Object.freeze({y:-.672,r:.155,h:.158}),
    hookSocket=Object.freeze({y:1.43,r:.256,h:.405}), hookRadius=.144;
  // This virtual weight is hung on the upper *inner* rim of its eye, not
  // suspended above the hook by the lower rim. The small model-space drop
  // is the contact of the existing upward hook/downward eye triangles.
  // It moves only the displayed hanging weight, never the reading or the hook.
  const loadSeatDrop=.348807;
  const frontMechanism=Object.freeze({stroke,rodDrop,shellLo,hookPath,hookRadius,hookSocket,weightParts,eye,joint,loadSeatDrop});

  const CLAMP=(x,a,b)=>Math.max(a,Math.min(x,b));
  const value=(n,f)=>Number.isFinite(n)?n:f;
  function yForReading(needle,max){return Number.isFinite(needle)&&(max===2||max===5)?zeroY-stroke*needle/max:null;}

  // One original assembly and its material/geometry/ink resources. The
  // caller owns mounting, scene, illumination, picking and chronology.
  function buildApparatus({THREE:T=root.THREE,core=root.ForceMeterCore,
    makeCanvas=()=>root.document?.createElement?.('canvas'),maxAnisotropy=1}={}){
    if(!T?.Group||!T?.CanvasTexture||typeof makeCanvas!=='function')return null;
    const anisotropy=Math.min(8,maxAnisotropy||1);
    const owned=new Set(),own=obj=>{owned.add(obj);return obj;};
    let apparatus,dead=false;
    function dispose(){
      if(dead)return;
      dead=true;apparatus?.removeFromParent();
      owned.forEach(o=>o.dispose());owned.clear();
    }
    try{
    const add=(g,o,x=0,y=0,z=0)=>{g.add(o);o.position.set(x,y,z);return o;};
    const group=(g,name,...p)=>{const o=add(g,new T.Group(),...p);o.name=name;return o;};
    const flat=(color,opts={})=>own(new T.MeshBasicMaterial({color,...opts}));
    const gloss=(color,specular='#3e5962',shininess=54,opts={})=>own(new T.MeshPhongMaterial({color,specular,shininess,...opts}));
    const mesh=(g,geo,mat,...p)=>add(g,new T.Mesh(own(geo),mat),...p);
    const cylinder=own(new T.CylinderGeometry(1,1,1,44)),cube=own(new T.BoxGeometry()),plane=own(new T.PlaneGeometry());
    const bevels=new Map(), rings=new Map();
    function box(g,x,y,z,w,h,d,m,r=0){
      if(!r){const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o;}
      const key=[w,h,d,r].join('/');
      if(!bevels.has(key)){
        const n=5,dims=[w,h,d],s=new T.Vector3(),p=new T.Vector3();
        const geo=own(new T.BoxGeometry(w,h,d,n,n,n));
        r=Math.min(.498*w,.498*h,.498*d,r);
        const {position:v,normal:no}=geo.attributes;
        for(let i=0;i<v.count;i++){
          s.fromBufferAttribute(v,i);
          for(let j=0;j<3;j++){
            const k=Math.round((s.getComponent(j)/dims[j]+.5)*n);
            p.setComponent(j,(k<3?-1:1)*(dims[j]/2-r));s.setComponent(j,k<3?k-2:k-3);
          }
          s.normalize();no.setXYZ(i,s.x,s.y,s.z);s.multiplyScalar(r).add(p);v.setXYZ(i,s.x,s.y,s.z);
        }
        bevels.set(key,geo);
      }
      return mesh(g,bevels.get(key),m,x,y,z);
    }
    function rod(g,x,y,z,r,h,m,axis='y'){
      const o=mesh(g,cylinder,m,x,y,z);o.scale.set(r,h,r);
      if(axis==='x')o.rotation.z=-HALF;
      if(axis==='z')o.rotation.x=HALF;
      return o;
    }
    function torus(g,x,y,z,r,t,m,axis='z'){
      const key=r+'/'+t;if(!rings.has(key))rings.set(key,own(new T.TorusGeometry(r,t,9,56)));
      const o=mesh(g,rings.get(key),m,x,y,z);
      if(axis==='x')o.rotation.y=HALF;
      if(axis==='y')o.rotation.x=HALF;
      return o;
    }
    function path(g,pts,r,m,seg=48){
      const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
      return mesh(g,new T.TubeGeometry(curve,seg,r,9,false),m);
    }
    function face(g,x,y,z,w,h,m,order=0,top=false){
      const o=mesh(g,plane,m,x,y,z);o.scale.set(w,h,1);o.renderOrder=order;
      if(top)o.rotation.x=-HALF;
      return o;
    }
    function sheet(w,h,fn){
      const s=makeCanvas();
      if(!s?.getContext)throw new TypeError('Expected a 2D ink surface for the original force meter');
      s.width=w;s.height=h;
      if(fn)fn(s.getContext('2d'),w,h);
      return s;
    }
    function texture(w,h,fn){
      const t=own(new T.CanvasTexture(sheet(w,h,fn)));t.colorSpace=T.SRGBColorSpace;
      t.anisotropy=anisotropy;
      return t;
    }
    const decal=t=>flat('#fff',{map:t}), sticker=t=>flat('#fff',{map:t,transparent:true,depthWrite:false});
    function para(c,txt,x,y,size,color,max=999,align='center',font='Arial,"Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif'){
      c.fillStyle=color;c.font='700 '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';
      c.fillText(txt,x,y,max);
    }
    function gradient(c,w,h,stops,horiz=false){
      const a=c.createLinearGradient(0,0,horiz?w:0,horiz?0:h);
      for(const [k,col] of stops)a.addColorStop(k,col);
      c.fillStyle=a;c.fillRect(0,0,w,h);
    }
    const studio=own(new T.CubeTexture(Array.from({length:6},(_,i)=>sheet(128,128,(c,w,h)=>{
      gradient(c,w,h,[[0,'#f6ffff'],[.22,'#bfdaeb'],[.39,'#6c96af'],[.49,'#192f42'],
        [.53,'#63889b'],[.68,'#e6f6fd'],[1,'#ffffff']]);
      c.fillStyle='#fff';
      if(i===2)c.fillRect(0,0,w,h);
      c.fillRect(6+i*2,11,21,95);c.fillRect(32+i*2,11,4,95);c.fillRect(87,6,35,41);
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const metal=(c,k=.5)=>gloss(c,'#e1f5ff',106,{envMap:studio,combine:T.MixOperation,reflectivity:k});
    const ivory=gloss('#eef6f4'), enamel=gloss('#bfd7df'), silver=metal('#a4bac7',.48),
      bright=metal('#d9eaf3',.65),gunmetal=metal('#36586a',.38),dark=gloss('#15333f'),
      teal=gloss('#0b7e73'), jade=gloss('#2a9a85'), pale=gloss('#b9e4db'),
      cobalt=gloss('#215896'), blue=gloss('#348bc8'), bluePale=gloss('#a5d9fa'),
      apricot=gloss('#f0993d'), warm=gloss('#ab5421'), orange=gloss('#e95516','#ffe9d7',71),
      orangeInk=flat('#df4a12'), cream=flat('#fafff0');
    const altM=new Map([[teal,cobalt],[jade,blue],[pale,bluePale]]);
    const shellColors=[];
    function interchangeable(o){if(altM.has(o.material))shellColors.push([o,o.material,altM.get(o.material)]);return o;}
    function dyed(g,x,y,z,r,h,m,axis='y'){return interchangeable(rod(g,x,y,z,r,h,m,axis));}
    const contact=texture(128,128,c=>{
      const a=c.createRadialGradient(64,64,0,64,64,64);
      for(const [at,alpha] of [[0,.8],[.34,.69],[.65,.25],[.88,.07],[1,0]])a.addColorStop(at,'rgba(23,60,77,'+alpha+')');
      c.fillStyle=a;c.fillRect(0,0,128,128);
    });
    function shadow(g,x,y,z,w,d,alpha){
      return face(g,x,y,z,w,d,flat('#fff',{map:contact,transparent:true,depthWrite:false,opacity:alpha}),-5,true);
    }
    apparatus=new T.Group();apparatus.name='apparatus';
    const deck=group(apparatus,'deck'),stand=group(apparatus,'stand');
    const ds=shadow(deck,0,deckY-1.736,0,37,23,.46);
    // Only the standalone view requests its below-deck backdrop halo.
    ds.visible=false;
    box(deck,.48,deckY-1.15,0,24.53,.43,15.88,dark,.208);
    box(deck,.48,deckY-.944,0,24.58,.137,16.07,teal,.064);
    const worktop=box(deck,.48,deckY-.461,0,24.72,.93,16.15,ivory,.364);
    const workSurface=texture(768,512,(c,w,h)=>{
      gradient(c,w,h,[[0,'#f3f9f8'],[1,'#eaf2f1']]);let seed=115;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let i=0;i<14000;i++){c.fillStyle=['#718f8c0b','#d9f2ed12','#fff4'][i%3];c.fillRect(rand()*w,rand()*h,.6+1.4*rand(),.5+1.1*rand());}
    });
    face(deck,.48,deckY+.009,0,23.96,15.40,decal(workSurface),0,true);
    function screw(g,x,y,z,r,axis='y'){
      const o=rod(g,x,y,z,r,.102,bright,axis);
      if(axis==='y')box(g,x,y+.053,z,r*1.13,.007,r*.167,dark).rotation.y=.57;
      if(axis==='z')box(g,x,y,z+.054,r*1.12,r*.15,.007,dark).rotation.z=.57;
      return o;
    }
    // The same stand is inspectable from underneath. Feet rest on wide
    // pads; the reinforcing ribs and recessed fasteners define the bottom.
    box(deck,.48,deckY-1.375,0,22.33,.122,13.62,gunmetal,.052);
    box(deck,.48,deckY-1.431,0,22.04,.049,13.35,enamel,.021);
    for(const z of [-5.13,0,5.13])box(deck,.48,deckY-1.483,z,21.59,.142,.248,gunmetal,.061);
    for(const x of [-8.72,3.63,9.8])box(deck,x,deckY-1.483,0,.248,.142,12.34,gunmetal,.061);
    for(const x of [-10.98,11.89])for(const z of [-6.97,6.97]){
      rod(deck,x,deckY-1.43,z,1.045,.146,teal);
      rod(deck,x,deckY-1.525,z,.827,.336,dark);
      torus(deck,x,deckY-1.685,z,.637,.041,gunmetal,'y');
      rod(deck,x,deckY-1.70,z,.221,.028,bright);
      screw(deck,x,deckY+.057,z,.172);
    }
    shadow(deck,mountX+.25,deckY+.025,mountZ+.14,8.73,7.2,.63);
    box(stand,mountX,deckY+.312,mountZ,5.05,.642,5.57,teal,.311);
    box(stand,mountX,deckY+.666,mountZ,4.83,.299,5.27,enamel,.143);
    for(const a of [-1,1])for(const b of [-1,1])screw(stand,mountX+a*1.76,deckY+.849,mountZ+b*1.79,.242);
    rod(stand,mountX,deckY+1.0,mountZ,1.103,.481,gunmetal);
    const columnTop=36.49, columnBottom=deckY+1.04;
    rod(stand,mountX,(columnTop+columnBottom)/2,mountZ,.535,columnTop-columnBottom,bright);
    rod(stand,mountX,columnBottom+.27,mountZ,.828,.516,teal);
    torus(stand,mountX,columnBottom+.52,mountZ,.719,.071,bright,'y');
    const mastCrown=rod(stand,mountX,columnTop,mountZ,.568,.23,gunmetal);
    const clamp=group(stand,'cast-clamp',mountX,35.87,mountZ);
    const housing=box(clamp,0,0,0,2.29,2.31,1.963,teal,.293);
    // The fixed post enters a real blind socket. Preserve the old casting's
    // fillets, outer ceiling and lateral clamp hardware. The original post
    // crown actually bears against the closed upper seat rather than passing
    // through solid metal; the tiny bore clearance is outside the crown.
    const wall=own(housing.geometry.clone()),pWall=wall.attributes.position;
    wall.computeBoundingBox();
    const mouthY=wall.boundingBox.min.y,seatY=mastCrown.position.y+mastCrown.scale.y*.5-clamp.position.y,
      boreR=mastCrown.scale.x+.006,boreSteps=56,ext=new T.Box2(),keepFaces=[];
    for(let i=0;i<wall.index.count;i+=3){
      const ids=[0,1,2].map(j=>wall.index.getX(i+j));
      if(ids.every(i=>Math.abs(pWall.getY(i)-mouthY)<1e-6)){
        for(const i of ids)ext.expandByPoint(new T.Vector2(pWall.getX(i),pWall.getZ(i)));
      }else keepFaces.push(...ids);
    }
    wall.setIndex(keepFaces);housing.geometry=wall;
    const {min:lo,max:hi}=ext,mouth=new T.Shape([
      new T.Vector2(lo.x,lo.y),new T.Vector2(hi.x,lo.y),new T.Vector2(hi.x,hi.y),new T.Vector2(lo.x,hi.y)
    ]);
    mouth.holes.push(new T.Path(Array.from({length:boreSteps},(_,i)=>{
      const a=i*TAU/boreSteps;return new T.Vector2(boreR*Math.sin(a),boreR*Math.cos(a));
    })));
    mesh(clamp,new T.ShapeGeometry(mouth),teal,0,mouthY).rotation.x=HALF;
    mesh(clamp,new T.LatheGeometry([new T.Vector2(boreR,seatY),new T.Vector2(boreR,mouthY)],boreSteps),teal);
    mesh(clamp,new T.CircleGeometry(boreR,boreSteps),teal,0,seatY).rotation.x=HALF;
    box(clamp,1.00,0,0,.675,1.711,1.12,jade,.147);
    rod(clamp,0,0,1.0,.54,.336,gunmetal,'z');
    rod(clamp,0,0,1.233,.925,.45,dark,'z');
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      box(clamp,.937*Math.cos(a),.937*Math.sin(a),1.235,.12,.23,.412,teal,.043).rotation.z=a;
    }
    rod(clamp,0,0,1.484,.775,.087,teal,'z');
    screw(clamp,0,0,1.526,.276,'z');
    // One continuous support bent at an elbow, then the fixed hanging eye.
    path(stand,[[mountX+.8,35.87,mountZ],[-2.1,35.87,mountZ],[-.48,35.87,mountZ+.08],
      [-.02,35.87,mountZ+.59],[0,35.87,-.57],[0,35.87,0]],.376,bright,52);
    // The fixed shank stops in the back of its eye, not in its aperture.
    rod(stand,0,35.5825,0,.383,.329,gunmetal);
    torus(stand,0,35.10,0,.374,.096,bright,'x');
    // The top inner surface of the lower eye seats on the fixed eye's
    // lower inner surface. The lower shank joins only below its opening.
    const instrument=group(apparatus,'force-meter');
    rod(instrument,0,34.147,0,.161,.374,silver);
    torus(instrument,0,34.62394,0,.274,.082,gunmetal);
    rod(instrument,0,34.046,0,.711,.173,gunmetal);
    const zero=group(instrument,'zero-grip',0,33.286,0);
    // Pronounced scallops on an otherwise small knob make it visible against
    // the spring cap. The mark remains readable from two sides.
    dyed(zero,0,-.053,0,1.575,1.40,teal);
    dyed(zero,0,.572,0,1.518,.239,jade);
    torus(zero,0,.704,0,1.369,.083,bright,'y');
    for(let i=0;i<32;i++){
      const a=i*TAU/32;
      const rib=box(zero,1.585*Math.cos(a),-.04,1.585*Math.sin(a),.149,.81,.129,pale,.058);
      rib.rotation.y=-a;interchangeable(rib);
    }
    box(zero,0,.719,1.15,.38,.055,.483,ivory,.026);
    const knobPrint=sticker(texture(480,128,(c,w,h)=>{
      para(c,'调零',240,63,108,'#f0ffff',439);
    }));
    for(const sign of [-1,1]){
      const end=group(instrument,'zero-caption-'+sign);end.rotation.y=sign===1?0:PI;
      interchangeable(box(end,0,31.967,2.555,2.16,.65,.22,teal,.106));
      face(end,0,31.97,2.672,1.90,.563,knobPrint,5);
    }
    // The trim drive and its rising spring seat need an open upper
    // housing all the way to the knob. The wide chamber clears the wire
    // at the highest legal negative trim, then necks to the inner guide.
    const trimClearance=1.50;
    function upperSleeve(name,profile,finish){
      const meshPart=mesh(instrument,own(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64)),finish);
      meshPart.name=name;return interchangeable(meshPart);
    }
    for(const [name,lo,hi,r,finish] of [
      ['upper-trim-housing',31.067,32.187,2.526,teal],
      ['upper-trim-lower-band',31.0705,31.3535,2.449,jade],
      ['upper-trim-cap-band',31.898,32.174,2.421,pale],
    ])upperSleeve(name,[[trimClearance,lo],[r,lo],[r,hi],[trimClearance,hi],[trimClearance,lo]],finish);
    torus(instrument,0,31.041,0,2.386,.073,bright,'y');
    upperSleeve('upper-trim-linked-ferrule',[
      [trimClearance,32.155],[2.02,32.155],[2.02,32.188],
      [1.31,32.249],[.64,32.249],[.64,32.220],[trimClearance,32.199],[trimClearance,32.155],
    ],silver);
    // Turn the original stepped endcap around a clearance bore for the
    // draw rod. Adjacent sleeves meet without overlapping their inner faces.
    const bore=.206;
    function guideSleeve(lo,hi,r,finish,entry=0){
      const profile=[[bore+entry,lo],[r,lo],[r,hi],[bore,hi]];
      if(entry)profile.push([bore,lo+entry]);
      profile.push(profile[0]);
      return interchangeable(mesh(instrument,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),44),finish));
    }
    guideSleeve(11.2345,11.9315,2.463,teal);
    guideSleeve(11.135,11.2345,2.29,jade);
    torus(instrument,0,12.015,0,2.369,.078,bright,'y');
    guideSleeve(11.0165,11.135,.815,gunmetal);
    guideSleeve(10.9685,11.0165,.569,bright,.024);
    // The see-through body uses shell normals for soft-box reflections and
    // a gentle cool rim. No permanent artwork masks the spring or ruler.
    const glassGeo=own(new T.CylinderGeometry(shellRadius,shellRadius,shellHi-shellLo,96,1,true,HALF+.242,TAU-.484));
    const glazing={
      transparent:true,depthWrite:false,
      vertexShader:[
        'varying vec2 st;varying vec3 nEye;',
        'void main(){st=uv;nEye=normalMatrix*normal;',
        'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
      ].join('\n'),
      fragmentShader:[
        'varying vec2 st;varying vec3 nEye;',
        'float band(float x,float m,float w){return 1.-smoothstep(.4*w,w,abs(x-m));}',
        'void main(){',
        ' vec3 n=normalize(nEye);float f=pow(max(0.,1.-abs(n.z)),2.2);',
        ' float u=n.x+.047*st.y;float rim=1.-smoothstep(.006,.038,min(st.y,1.-st.y));',
        ' float sky=band(u,-.78,.172)+.84*band(u,-.554,.028)+.64*band(u,.78,.065);',
        ' float edge=band(u,.963,.027)+.53*band(u,-.952,.02);',
        ' float sheen=sky*(.39+.46*sin(st.y*3.1416));',
        ' vec3 c=mix(vec3(.72,.9,.936),vec3(.107,.455,.564),clamp(f+.29*edge+.19*rim,0.,1.));',
        ' c=mix(c,vec3(.966,1.,1.),clamp(.14*abs(n.y)+1.13*sheen+.67*rim,0.,1.));',
        ' float alpha=.043+.45*f+.52*sheen+.18*rim+.13*edge;',
        ' if(!gl_FrontFacing)alpha*=.54;',
        ' gl_FragColor=vec4(c,clamp(alpha,0.,1.));}'
      ].join('\n')
    };
    const layer=(m,order)=>{
      const o=mesh(instrument,glassGeo,own(new T.ShaderMaterial({...glazing,side:m})),0,(shellLo+shellHi)*.5,0);
      o.renderOrder=order;o.name=order===1?'tube-back':'tube-front';
    };
    layer(T.BackSide,1);layer(T.FrontSide,4);
    // The pointer reaches outside through a real, narrow longitudinal slot.
    for(const sign of [-1,1])rod(instrument,shellRadius*Math.cos(.242),
      (shellLo+shellHi)*.5,sign*shellRadius*Math.sin(.242),.042,shellHi-shellLo,enamel);
    // Ruler dark guide and white ceramic scales (real mirrored engraving on
    // the back, not a mirrored decimal point). Reuse a single calibrated y map.
    const scale=group(instrument,'scale'),scaleX=3.76,scaleW=3.22,scaleTop=30.85,scaleLo=12.16;
    const scaleY=(scaleTop+scaleLo)*.5,scaleH=scaleTop-scaleLo,scaleFaces=[];
    interchangeable(box(scale,scaleX,scaleY,.08,3.49,scaleH+.21,.456,teal,.203)).name='scale-casting';
    box(scale,scaleX,scaleY,.082,3.296,scaleH-.15,.476,ivory,.12).name='scale-ceramic';
    for(const [where,y] of [['lower',12.38],['upper',30.63]]){
      // Join the scale to the outside of its end collars. A pin running
      // into the clear bore would cross the coil on high negative trim
      // or the sled at a legal full load with an off-scale zero.
      dyed(instrument,2.5665,y,.08,.435,.753,teal,'x').name='scale-'+where+'-brace';
      screw(scale,scaleX+1.22,y,.36,.133,'z');
    }
    function ruleMeter(max,division,sign){
      return decal(texture(352,2048,(c,w,h)=>{
        gradient(c,w,h,[[0,'#e6f6f4'],[.12,'#fafffe'],[.73,'#f4fbfe'],[1,'#e4f0f6']],true);
        const px=x=>sign===1?x:w-x;
        const py=y=>h*(scaleTop-y)/scaleH;
        const ink='#1b3b46',main='#155451',blueInk='#154978';
        const color=max===2?main:blueInk;
        const mark=(a,b,y,t,m)=>{
          c.fillStyle=m;c.fillRect(Math.min(px(a),px(b)),y-t*.5,Math.abs(px(b)-px(a)),t);
        };
        const n=Math.round(max/division),sweep=5;
        const above=py(zeroY)-14,below=py(fullY)+14;
        mark(13,22,(above+below)*.5,below-above,'#50788494');
        for(let i=0;i<=n;i++){
          const y=py(yForReading(i*division,max)),major=i%sweep===0;
          const col=i===0?'#086256':i===n?'#9d3e1a':major?ink:'#426373';
          mark(17,major?139:83,y,major?8:6,col);
          if(major){
            const label=max===2?(i*division).toFixed(i%10===0?0:1):String(i/5);
            para(c,label,px(246),y,145,col,190);
          }
        }
        const col=max===2?'#e0f5ed':'#e3eef8';
        mark(11,w-11,py(28.74),212,col);
        para(c,max===2?'0–2':'0–5',px(w/2),py(29.06),136,color,302);
        para(c,'N',px(w/2),py(28.02),123,color,189);
        // The graduations describe the instrument, not the answer.
        para(c,division.toFixed(1)+' N',px(w/2),py(13.25),124,color,305);
      }));
    }
    const ruleByMeter={two:{},five:{}};
    for(const sign of [-1,1]){
      ruleByMeter.two[sign]=ruleMeter(2,.1,sign);ruleByMeter.five[sign]=ruleMeter(5,.2,sign);
      const panel=group(scale,'scale-panel-'+sign);panel.rotation.y=sign===1?0:PI;
      const faceZ=sign===1?.325:.158;
      const surface=face(panel,scaleX*sign,scaleY,faceZ,scaleW,scaleH,ruleByMeter.two[sign]);
      scaleFaces.push([surface,sign]);
    }
    // Both the real moving collar and the view's reading tip lie in the same
    // Y plane. The engraved marks do not follow an uncalibrated pointer.
    const needle=group(instrument,'needle');
    const sled=group(instrument,'spring-bottom');
    const guide=rod(sled,0,-.075,0,1.988,.249,silver);
    guide.name='plunger';
    rod(sled,0,.203,0,.53,.374,gunmetal);
    rod(sled,0,.441,0,.318,.183,bright);
    torus(sled,0,.593,0,.261,.089,silver,'x');
    // A short steel end link joins the coil's open terminal to the actual upper inner rim.
    // Preserve the original ring, pitch and all calibrated shaft coordinates.
    path(sled,[[.045,.677,.010],[.010,.707,0],[-.025,.749,-.004],[0,.803,0]],.062,gunmetal,24).name='spring-lower-end-link';
    // The moving index collar must not enter the fixed ceramic scale.
    // File only its ruler-facing extremity; both arms still meet the
    // original collar at x=1.99, before the nearest backing face at x=2.015.
    const indexedCollar=own(new T.TorusGeometry(1.98,.139,9,56));
    const collarVertices=indexedCollar.attributes.position;
    for(let i=0;i<collarVertices.count;i++){
      if(collarVertices.getX(i)>2.0)collarVertices.setX(i,2.0);
    }
    collarVertices.needsUpdate=true;indexedCollar.computeVertexNormals();
    const middle=mesh(needle,indexedCollar,orange);middle.rotation.x=HALF;
    middle.name='ring-index';
    const tipGeometry=own(new T.ShapeGeometry((()=>{
      const s=new T.Shape();s.moveTo(-.331,.259);s.lineTo(.37,0);s.lineTo(-.331,-.259);s.closePath();return s;
    })()));
    const needleTips=[];
    for(const z of [-.372,.392]){
      // The front scale backing is thicker on this side. Its moving arm must
      // clear the backing yet remain inside the slot lip and overlap the collar.
      box(needle,2.174,-.003,z>0?.422:z,.71,.094,z>0?.160:.21,orange,.024);
      const tip=mesh(needle,tipGeometry,z>0?orangeInk:flat('#df4a12',{side:T.DoubleSide}),2.604,0,z+(z>0?.11:-.11));
      tip.name=z>0?'front-needle-tip':'rear-needle-tip';
      needleTips.push([tip,Math.sign(z)]);
    }
    const top=group(instrument,'spring-top'), spring=group(instrument,'spring');
    // The coil terminal sits inside this socket; keep its upper seat fixed.
    rod(top,0,.076,0,.548,.356,silver);
    rod(top,0,.354,0,.372,.447,gunmetal);
    torus(top,0,-.187,0,.274,.089,bright,'x');
    // The fixed upper eye carries the opposite end through its lower inner rim.
    path(top,[[.045,-.249,-.010],[.010,-.295,0],[-.025,-.356,.004],[0,-.414,0]],.062,gunmetal,24).name='spring-upper-end-link';
    const spindle=rod(instrument,0,1,0,.281,1,bright);
    const helix=[];
    const stepCount=220, turns=9, radius=1.334;
    function shapeCoil(len){
      for(let i=0;i<=stepCount;i++){
        const r=radius*CLAMP(Math.min(i,stepCount-i)/6,0,1),t=i/stepCount,a=turns*TAU*t;
        helix.push(new T.Vector3(r*Math.cos(a),t*len,r*Math.sin(a)));
      }
    }
    // Compute one tube topology. Map the helical stations to new pitches so
    // a deflected spring never fattens the wire or breaks either eye mount.
    shapeCoil(5.52);
    const base=own(new T.TubeGeometry(new T.CatmullRomCurve3(helix),220,.118,8)), coil=mesh(spring,base,gunmetal);
    coil.name='coil';coil.frustumCulled=false;
    const attr=base.attributes.position,original=attr.array.slice();
    let stretch=-1;
    function coilLength(len){
      if(len===stretch)return;stretch=len;
      for(let i=0;i<attr.count;i+=9){
        let y=0;
        for(let j=0;j<8;j++)y+=original[3*(i+j)+1];
        const s=CLAMP(y/(8*5.52),0,1);
        for(let j=0;j<9;j++)attr.setY(i+j,original[3*(i+j)+1]+s*(len-5.52));
      }
      attr.needsUpdate=true;coil.geometry.computeVertexNormals();
    }
    const hook=group(instrument,'hook');
    path(hook,hookPath,hookRadius,bright);
    rod(hook,0,hookSocket.y,0,hookSocket.r,hookSocket.h,gunmetal);
    const stem=rod(instrument,0,0,0,.147,1,silver);stem.name='draw-rod';
    const tray=group(apparatus,'tray',trayX,deckY, trayZ);
    shadow(tray,0,.027,0,8.5,8.85,.46);
    box(tray,0,.219,0,6.16,.419,6.91,enamel,.201);
    box(tray,0,.409,0,6.04,.188,6.8,dark,.082);
    box(tray,0,.527,0,5.79,.205,6.48,ivory,.093);
    for(const x of [-2.736,2.736])box(tray,x,.713,0,.364,.392,6.622,ivory,.167);
    for(const z of [-3.132,3.132])box(tray,0,.713,z,5.572,.392,.385,ivory,.167);
    rod(tray,0,.647,0,2.12,.049,gunmetal);rod(tray,0,.682,0,1.985,.047,silver);
    torus(tray,0,.706,0,1.646,.047,bright,'y');
    for(const x of [-1,1])for(const z of [-1,1])screw(tray,2.355*x,.681,2.58*z,.139);
    const loadShadow=shadow(tray,0,.705,0,4.5,4.5,.52);
    const load=group(apparatus,'load'),stash=group(apparatus,'pickup');
    const payload=group(stash,'knurled-weight'); // pivot at the support eye
    const bodies=weightParts.map((p,i)=>rod(payload,0,p.y,0,p.r,p.h,[blue,cobalt,bright,dark][i]));
    // The sleeve and stud join below the eye's opening, never in it. The
    // hung placement below seats its upper inner rim on the rounded hook.
    torus(payload,0,eye.y,0,eye.r,eye.t,bright,'x');
    rod(payload,0,joint.y,0,joint.r,joint.h,gunmetal);
    const knurlMap=texture(512,144,(c,w,h)=>{
      gradient(c,w,h,[[0,'#ffffff26'],[.42,'#18273545'],[1,'#ffffff32']]);
      c.lineWidth=2.4;
      for(let x=-w;x<w*2;x+=12){
        c.strokeStyle='#112b4139';c.beginPath();c.moveTo(x,0);c.lineTo(x+52,h);c.stroke();
        c.strokeStyle='#f2fbff32';c.beginPath();c.moveTo(x+55,0);c.lineTo(x+3,h);c.stroke();
      }
    });
    const knurl=mesh(payload,new T.CylinderGeometry(1.528,1.528,1.524,56,1,true),
      sticker(knurlMap),0,-1.867,0);knurl.renderOrder=2;
    const insignia=texture(320,145);
    const loadTag=sticker(insignia);
    // Back each end of the flat badge with a chamfered saddle. Cut the
    // underside to the barrel, seating just below its faceted knurl.
    const saddle=new T.Shape();
    saddle.moveTo(.34,1.484);
    for(let i=0;i<=12;i++){
      const x=.34+.71*i/12;
      saddle.lineTo(x,Math.sqrt(weightParts[0].r**2-x*x)-.006);
    }
    saddle.lineTo(1.091,1.445);saddle.lineTo(1.079,1.484);saddle.closePath();
    const backing=own(new T.ExtrudeGeometry(saddle,{depth:.784,bevelSegments:3,bevelSize:.008,bevelThickness:.038}));
    backing.translate(0,0,-.392);backing.rotateX(HALF);
    for(let i=0;i<2;i++){
      const c=group(payload,'badge-'+i);c.rotation.y=PI*i;
      box(c,0,-1.814,1.54,1.976,.954,.105,ivory,.082);
      face(c,0,-1.812,1.608,1.83,.849,loadTag,4);
      for(const sign of [-1,1]){
        const seat=mesh(c,backing,gunmetal,0,-1.814,0);
        seat.scale.x=sign;seat.name=sign<0?'badge-anchor-left':'badge-anchor-right';
        rod(c,sign*.99,-1.814,1.539,.083,.133,bright,'z');
      }
    }
    const glosses={matte:gloss('#a5bac5','#b9d1e0',23)};
    const references={force1_2:'A',force2_1:'B',force2:'C',force2_01:'D',force5:'E',force5_01:'F'};
    function describeLoad(id,q){
      return core?.loads?.[id]??{id,mass:q.load===id?q.mass:null};
    }
    function hasLoad(id){return !!id&&id!=='empty'&&(Object.hasOwn(references,id)||/^mass(100|120|200|300)$/.test(id));}
    function styleLoad(item){
      const id=item.id;
      const isMass=Number.isFinite(item.mass);
      const orangeCase=id==='force2_1',silverCase=id==='force2'||id==='force2_01';
      bodies[0].material=isMass?silver:silverCase?glosses.matte:orangeCase?apricot:blue;
      bodies[1].material=isMass?gunmetal:silverCase?silver:orangeCase?warm:cobalt;
      const c=insignia.image.getContext('2d');c.clearRect(0,0,320,145);
      const text=isMass?item.mass+' g':references[id]??'';
      para(c,text,160,74,isMass?125:137,isMass||silverCase?'#234855':orangeCase?'#874412':'#15376c',296);
      insignia.needsUpdate=true;load.userData={id,mass:item.mass};
    }
    // Rigid decorative assemblies are batched by finish. Meshes involved
    // in animation, reading, and pointer testing remain independent.
    function batch(g,skip=[]){
      g.updateMatrixWorld(true);const groups=new Map(),inv=g.matrixWorld.clone().invert();
      function walk(node){
        if(skip.includes(node))return;
        if(node.isMesh&&!node.material.transparent&&node.geometry.index&&!node.name){
          if(!groups.has(node.material))groups.set(node.material,[]);
          groups.get(node.material).push(node);
        }
        node.children.forEach(walk);
      }
      walk(g);
      for(const [material,items] of groups){
        if(items.length<2)continue;
        const count=items.reduce((n,item)=>n+item.geometry.attributes.position.count,0);
        const nIndex=items.reduce((n,item)=>n+item.geometry.index.count,0);
        const xyz=new Float32Array(count*3),normals=new Float32Array(count*3),uv=new Float32Array(count*2);
        const index=count<65536?new Uint16Array(nIndex):new Uint32Array(nIndex);let off=0,pos=0;
        for(const item of items){
          const geo=item.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,item.matrixWorld));
          const a=geo.attributes;xyz.set(a.position.array,3*off);normals.set(a.normal.array,3*off);uv.set(a.uv.array,2*off);
          for(const i of geo.index.array)index[pos++]=off+i;
          off+=a.position.count;geo.dispose();item.parent.remove(item);
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(xyz,3));
        geo.setAttribute('normal',new T.BufferAttribute(normals,3));
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(new T.BufferAttribute(index,1));
        mesh(g,geo,material);
      }
    }
    batch(deck);batch(stand);batch(tray);

    const anchors=Object.freeze({zero,hook,tray,payload,needle,scale});
    const parts=Object.freeze({stand,deck,load,stash});
    let previousMeter=null,lastTrim=null,lastNeedle=null,lastId=null,attached=false,carried=false;
    function accepts(q){
      return !dead&&!!q&&Object.hasOwn(ruleByMeter,q.meter)&&yForReading(0,q.max)!==null&&
        (q.needle===null||Number.isFinite(q.needle))&&[q.trim,q.zeroOffset,q.division].every(Number.isFinite);
    }
    function motor(q){
      // A refused load never reaches the hook. The real, unloaded needle
      // stays at the empty zero offset, but this attempt has no measured value.
      const observed=q.needle??q.zeroOffset;
      const y=yForReading(observed,q.max),ay=anchorY-stroke*q.trim/q.max;
      needle.position.y=sled.position.y=y;
      needle.userData={reading:q.needle,zeroY,fullY,offScale:q.offScale,available:q.needle!==null};
      top.position.y=ay;
      spring.position.y=y+.632;
      coilLength(ay-.192-spring.position.y);
      spindle.position.y=(ay+33.14)*.5;spindle.scale.y=33.14-ay;
      hook.position.y=y-rodDrop;hook.userData.engaged=q.attached;
      const start=hook.position.y+1.512,end=y-.133;
      stem.position.y=(end+start)*.5;stem.scale.y=end-start;
      zero.rotation.y=.39*q.trim/q.division;
      zero.userData={trim:q.trim,editable:!q.loaded};
    }
    function update(q,{selectedLoad,carried:requested=false}={}){
      if(!accepts(q))return false;
      if(previousMeter!==q.meter){
        for(const [o,sign] of scaleFaces)o.material=ruleByMeter[q.meter][sign];
        for(const [piece,smaller,larger] of shellColors)piece.material=q.meter==='two'?smaller:larger;
        const count=Math.round(q.max/q.division);
        scale.userData={max:q.max,division:q.division,zeroY,fullY,
          marks:Array.from({length:count+1},(_,i)=>({value:i*q.division,y:yForReading(i*q.division,q.max)}))};
      }
      if(previousMeter!==q.meter||lastTrim!==q.trim||lastNeedle!==q.needle){
        motor(q);lastTrim=q.trim;lastNeedle=q.needle;
      }
      previousMeter=q.meter;
      hook.userData.engaged=q.attached;zero.userData.editable=!q.loaded;
      const id=q.loaded?q.load:hasLoad(selectedLoad)?selectedLoad:'force1_2';
      attached=q.attached===true;
      if(lastId!==id){lastId=id;styleLoad(describeLoad(id,q));}
      carried=requested===true&&!q.overload;
      const anchor=attached&&!carried?load:stash;
      if(payload.parent!==anchor)anchor.add(payload);
      load.visible=attached&&!carried;stash.visible=!load.visible;
      load.position.set(0,hook.position.y-loadSeatDrop,0);load.rotation.y=0;
      stash.position.set(trayX,deckY+.705+3.0945,trayZ);stash.rotation.y=-.15;
      loadShadow.visible=!attached&&!carried;
      return true;
    }
    // Preview moves the one payload only. This is not a ForceMeterCore load
    // event, permission to read, or a ray hit. Coordinates are shaft-frame
    // model units at the eye pivot; visible occlusion is the host's job.
    function preview({target,position}={}){
      if(dead||!carried)return false;
      if(!attached&&target==='hook'){
        stash.position.copy(load.position);stash.rotation.y=0;return true;
      }
      if(attached&&target==='tray')return true;
      if(![position?.[0],position?.[1],position?.[2]].every(Number.isFinite))return false;
      stash.position.set(position[0],Math.max(position[1],deckY+3.64),position[2]);return true;
    }
    function handlePosition(k){
      if(k==='zero')return [0,zero.position.y,0];
      if(k==='hook')return [0,hook.position.y,0];
      if(k==='tray')return [tray.position.x,tray.position.y+.77,tray.position.z];
      const a=load.visible?load.position:stash.position;
      return [a.x,a.y-1.79,a.z];
    }
    function readingRisk(q,sight,inFrame,underSolid){
      if(dead||!Number.isFinite(q?.readStep)||q.readStep<=0||
         ![sight?.[0],sight?.[1],sight?.[2]].every(Number.isFinite))return null;
      // Absolute projection area of the real engraved plane relative to
      // facing it straight on. At the edge the ruler cannot be read.
      if(Math.abs(sight[2])<1/8)return 'edge';
      const side=Math.sign(sight[2]),face=scaleFaces.find(([,sign])=>sign===side)[0],
        tip=needleTips.find(([,sign])=>sign===side)[0];
      if(inFrame){
        // The visible zero stroke and the real index apex must be in the
        // painted camera before asking a pupil to count from zero.
        const tickY=(zeroY-scaleY)/scaleH;
        for(const px of [17,139]){
          const u=(side===1?px:352-px)/352-.5;
          if(!inFrame(face.localToWorld(new T.Vector3(u,tickY,0))))return 'cropped';
        }
        const p=tip.geometry.attributes.position,apex=new T.Vector3();
        let at=0;for(let i=1;i<p.count;i++)if(p.getX(i)>p.getX(at))at=i;
        if(!inFrame(tip.localToWorld(apex.fromBufferAttribute(p,at))))return 'cropped';
        if(sight[1]<0&&underSolid&&underSolid(worktop,face,tip))return 'occluded';
      }
      // A cropped reading is not an observation. Only a complete scale and
      // pointer can receive the existing (non-blocking) parallax warning.
      // Both parts use one physical y scale, but the actual tip stands in
      // front of its engraved face. Project that offset to the face along
      // the sight line and compare in N, not an angle guessed from elevation.
      const du=(side*face.position.z-tip.position.z)*sight[1]/sight[2];
      if(Math.abs(du*q.max/stroke)>=q.readStep*.5)return 'parallax';
      return null;
    }
    function setBackdropHalo(show){if(!dead)ds.visible=show===true;}
    return Object.freeze({root:apparatus,anchors,parts,accepts,update,preview,handlePosition,readingRisk,
      setBackdropHalo,dispose,get placement(){return Object.freeze({attached,carried});}});
    }catch(e){dispose();throw e;}
  }

  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!canvas||!T||!orbit||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf0f7fa,0);
    const oldBg=canvas.style?.background;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,215);
    let kit;
    try{
      kit=buildApparatus({THREE:T,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
      if(!kit){renderer.dispose();return null;}
    }catch(e){renderer.dispose();throw e;}
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 29%, #fff 2%,#edf7fa 52%,#dcebf1 100%)';
    scene.add(new T.HemisphereLight(0xf9fdff,0xc2d5e3,1.60));
    for(const [c,i,x,y,z] of [[0xfff3e4,1.74,-11,15,12],[0xc2eaff,1.21,10,9,-14]]){
      const light=new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
    }
    scene.add(kit.root);
    const {zero,hook,tray,payload,scale}=kit.anchors,{stand,deck,load,stash}=kit.parts;
    // Free carrying lifts the specimen's actual sole over the tray lip.
    // Measure the existing solids once in this standalone source frame;
    // neither the seated tray pose nor the exact hook pose uses this floor.
    const trayTop=new T.Box3().setFromObject(tray,true).max.y,
      soleDrop=payload.getWorldPosition(new T.Vector3()).y-new T.Box3().setFromObject(payload,true).min.y,
      carryFloor=trayTop+soleDrop+.006;
    // Inspect only an existing front/reverse printed plaque of this single specimen.
    // The casting, eye, hook, tray and both decals remain the original meshes.
    const printedTags=[0,1].map(i=>payload.getObjectByName('badge-'+i)?.children.find(o=>
      o.isMesh&&o.geometry.type==='PlaneGeometry'&&o.material?.map));
    const handlePosition=kit.handlePosition;
    const cursor=new T.Vector2(),ray=new T.Raycaster(),tmp=new T.Vector3(),dragPt=new T.Vector3();
    const dragPlane=new T.Plane(),viewDir=new T.Vector3();
    let width=1,height=1,dpr=0,frameReady=false,dead=false,verticalDot=1,paintedQ=null,paintedRig=null;
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    let shownFrame=null;
    function surfaceStamp(){
      const r=canvas.getBoundingClientRect?.(),density=root.devicePixelRatio||1;
      return !dead&&!canvas.hidden&&r&&[r.left,r.top,r.width,r.height,density].every(Number.isFinite)&&
        r.width>1&&r.height>1?{left:r.left,top:r.top,width:r.width,height:r.height,density}:null;
    }
    function sameSurface(a,b){
      return !!(a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height&&a.density===b.density);
    }
    function bufferStamp(){
      const gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,
        w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight;
      return !dead&&gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
        renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
        Number.isSafeInteger(frame)&&frame>=0&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&
        w>1&&h>1&&w===Math.floor(width*dpr)&&h===Math.floor(height*dpr)&&
        canvas.width===w&&canvas.height===h?{gl,frame,w,h}:null;
    }
    const sameBuffer=(a,b)=>!!(a&&b&&a.gl===b.gl&&a.w===b.w&&a.h===b.h);
    const nonemptyFrame=()=>Number.isSafeInteger(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0;
    // A prepared CPU mesh or a normal return from renderer.render is not
    // evidence that its visible drawing buffer was ever submitted.
    function presented(q,rig){
      const a=shownFrame,b=bufferStamp();
      const valid=!!(a&&a.q===q&&a.rig===rig&&paintedQ===q&&paintedRig===rig&&
        sameSurface(a.surface,surfaceStamp())&&sameBuffer(a.buffer,b)&&b.frame===a.buffer.frame&&
        nonemptyFrame()&&a.eye.equals(camera.matrixWorld)&&a.lens.equals(camera.projectionMatrix));
      // A known-invalid submitted observation cannot revive merely because
      // its canvas metadata later matches the old frame. Only render can
      // issue a new current receipt.
      if(!valid){shownFrame=null;paintedQ=null;paintedRig=null;}
      return valid;
    }
    function project(x,y,z){
      tmp.set(x,y,z).project(camera);return [(tmp.x+1)*width*.5,(1-tmp.y)*height*.5];
    }
    function toNdc(x,y,r){
      cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      return Math.abs(cursor.x)<=1&&Math.abs(cursor.y)<=1;
    }
    function screen(k,r){
      const p=project(...handlePosition(k));
      return [r.left+p[0]*r.width/width,r.top+p[1]*r.height/height];
    }
    function pick(x,y){
      if(!frameReady||dead||![x,y].every(Number.isFinite))return null;
      const r=rect();
      if(!r.width||!r.height||!toNdc(x,y,r))return null;
      ray.setFromCamera(cursor,camera);
      // The detached tray is a possible drop target, not an invisible
      // alternate load. Wider pick targets are capped to avoid accidental grabs.
      if(Math.abs(verticalDot)<.12)return null;
      const {carried:dragging}=kit.placement;
      const kinds=dragging?['hook','tray']:['zero','pickup','hook','tray'];
      const renderers={zero,pickup:payload,hook,tray};
      let score=Infinity,answer=null;
      for(const kind of kinds){
        if(kind==='pickup'&&!payload.parent.visible)continue;
        const p=screen(kind,r);
        const d=Math.hypot(p[0]-x,p[1]-y);
        const tol=kind==='zero'?23:kind==='tray'?19:22;
        const near=d/tol;
        if(near>1&&(!renderers[kind]||!ray.intersectObject(renderers[kind],true).length))continue;
        if(near<score){score=near;answer=kind;}
      }
      const opaque=hit=>{
        const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex??0]:o.material;
        if(!m||m.transparent||m.opacity!==1||m.depthWrite===false||m.colorWrite===false)return false;
        for(let p=o;p;p=p.parent)if(!p.visible)return false;
        return true;
      };
      // Before carrying, an actual exposed weight belongs to the pickup,
      // even when its upper/lower face is nearer the hook or tray's halo.
      // Keep the existing air margins and carried drop targets; do not
      // tunnel through any nearer opaque part of this real apparatus.
      if(!dragging&&payload.parent.visible&&ray.intersectObject(payload,true).some(opaque)){
        const front=ray.intersectObject(kit.root,true).find(opaque);
        for(let part=front?.object;part;part=part.parent){
          if(part===payload){answer='pickup';break;}
        }
      }
      if(answer==='zero'&&zero.userData.editable){
        // A fixed front-facing obstruction owns the gesture. Keep the
        // enlarged knob target in free air and on its genuinely exposed edge.
        const fixed=ray.intersectObjects(ray.ray.direction.y>0?[stand,deck]:[stand],true).find(opaque);
        if(fixed){
          const grip=ray.intersectObject(zero,true).find(opaque),
            depth=grip?.distance??tmp.fromArray(handlePosition('zero')).sub(ray.ray.origin).dot(ray.ray.direction);
          if(fixed.distance<depth-1e-4)return null;
        }
      }
      // All load contacts are above the worktop. On an upward sightline
      // even the enlarged touch target must stop at the opaque deck. Ignore
      // the transparent contact shadow, and keep exposed edges draggable.
      if(answer&&answer!=='zero'&&ray.ray.direction.y>0&&
        ray.intersectObject(deck,true).some(hit=>!hit.object.material.transparent))return null;
      if(answer==='pickup'||answer==='hook'){
        // At steep angles the real ruler or metalwork can cover either
        // end of the gesture. Keep the original free-air margin, but use
        // a clear line to the weight on pickup and to the hook on release.
        const contact=renderers[answer],hit=ray.intersectObject(contact,true).find(opaque);
        const depth=hit?.distance??tmp.fromArray(handlePosition(answer)).sub(ray.ray.origin).dot(ray.ray.direction);
        const far=ray.far,limit=depth-1e-4;
        try{
          ray.far=Math.min(far,limit);
          const covered=ray.intersectObjects([stand,zero.parent],true).some(other=>{
            if(other.distance>=limit||!opaque(other))return false;
            for(let p=other.object;p;p=p.parent)if(p===contact)return false;
            return true;
          });
          if(covered)return null;
        }finally{ray.far=far;}
      }
      return answer;
    }
    function tagAt(x,y,q,rig,requestedLoad){
      if(!frameReady||kit.placement.carried||!printedTags.every(Boolean)||
        !presented(q,rig)||![x,y].every(Number.isFinite))return null;
      // An unladen meter keeps the same scientific state while the selected
      // specimen changes. Do not magnify a newly selected weight from a still
      // submitted image of the previous plaque; wait for that actual frame.
      if(requestedLoad!==undefined&&load.userData.id!==(q.loaded?q.load:requestedLoad))return null;
      const r=rect();if(!toNdc(x,y,r))return null;
      ray.setFromCamera(cursor,camera);
      const hit=ray.intersectObjects(printedTags,false).find(h=>{
        const n=new T.Vector3(0,0,1).transformDirection(h.object.matrixWorld);
        return n.dot(ray.ray.direction)<-.20;
      });
      if(!hit)return null;
      // Only accept the actual print. The back of the weight, the tabletop and
      // the solid stand cannot be clicked through from another side of the scene.
      const far=ray.far;let blocked;
      try{
        ray.far=Math.min(far,hit.distance-1e-4);
        blocked=ray.intersectObject(kit.root,true).some(h=>{
          const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
          if(!m||!m.visible||m.transparent||m.opacity!==1||m.colorWrite===false||m.depthWrite===false)return false;
          for(let t=o;t;t=t.parent)if(!t.visible)return false;
          return true;
        });
      }finally{ray.far=far;}
      if(blocked)return null;
      const n=new T.Vector3(0,0,1).transformDirection(hit.object.matrixWorld);
      const center=payload.localToWorld(new T.Vector3(0,-.79,0));
      return {side:printedTags.indexOf(hit.object),azimuth:Math.atan2(n.x,n.z)*180/PI,center:center.toArray()};
    }
    function visibleTag(q,rig,requestedLoad){
      if(!printedTags.every(Boolean)||!presented(q,rig))return null;
      const r=rect(),p=new T.Vector3();
      for(const f of printedTags){
        f.getWorldPosition(p).project(camera);const v=tagAt(r.left+(1+p.x)*r.width*.5,r.top+(1-p.y)*r.height*.5,q,rig,requestedLoad);
        if(v)return v;
      }
      return null;
    }
    function zeroDelta(x0,y0,x1,y1){
      if(!frameReady||dead||Math.abs(verticalDot)<.12||![x0,y0,x1,y1].every(Number.isFinite))return null;
      // A similarity transfer maps a steady finger distance to detents.
      // This must not vanish when viewing the knob from above.
      const detents=(y1-y0)/14*Math.sign(verticalDot),nearest=Math.round(detents);
      return Math.abs(detents-nearest)<1e-9?nearest:detents;
    }
    function frame(rig,view){
      const side=['side','front'].includes(view),azimuth=side?0:value(rig?.azimuth,329),
        elevation=side?0:value(rig?.elevation,14),zoom=side?1:CLAMP(value(rig?.zoom,1),.72,3.2);
      const center=!side&&rig?.massTag?.center,study=Array.isArray(center)&&center.length===3&&center.every(Number.isFinite);
      const target=study?center:[.74,12.0,.29],ratio=width/height;
      const pose=orbit.pose({azimuth,elevation},target,96);
      camera.position.set(...pose.position);camera.up.set(...pose.up);
      camera.lookAt(...target);camera.updateMatrixWorld(true);
      verticalDot=pose.up[1];
      if(study){
        // The actual eye is at 0, the bottom of the load at -3.095 and
        // the upper bend of the seated hook at +1.54. Keep them in context.
        const half=Math.max(3.45,2.55/ratio)/zoom;
        camera.left=-ratio*half;camera.right=ratio*half;camera.top=half;camera.bottom=-half;
        camera.updateProjectionMatrix();kit.setBackdropHalo(camera.position.y>=target[1]);frameReady=true;return;
      }
      const m=camera.matrixWorldInverse.elements;
      let left=Infinity,right=-Infinity,bottom=Infinity,top= -Infinity;
      function bound(x0,x1,y0,y1,z0,z1){
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
          const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
          left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
        }
      }
      bound(-11.90,12.90,deckY-1.74,deckY+.04,-8.09,8.09);
      bound(-10.58,-5.46,deckY,deckY+1.37,-5.0,.60);bound(-8.62,-7.46,deckY+1,36.62,-2.74,-1.60);
      bound(-9.24,.53,34.4,37.19,-3.19,.70);
      bound(-2.54,5.52,11.0,34.69,-2.68,2.70);
      bound(-1.65,1.65,deckY+1,11.4,-1.65,1.65);
      bound(trayX-3.11,trayX+3.11,deckY,deckY+4.0,trayZ-3.48,trayZ+3.48);
      const span=Math.max((right-left+2.65)/ratio,top-bottom+2.54)*.5/zoom;
      const u=(left+right)*.5,v=(bottom+top)*.5;
      camera.left=u-span*ratio;camera.right=u+span*ratio;camera.top=v+span;camera.bottom=v-span;
      camera.updateProjectionMatrix();
      kit.setBackdropHalo(camera.position.y>=target[1]);
      frameReady=true;
    }
    // The glass is optically clear, not empty space for the held
    // specimen. The cast backing and ceramic scale are equally solid.
    // Keep picking and the in-hall apparatus unchanged; qualify only each
    // free preview against their actual mesh surfaces.
    const casing=kit.root.getObjectByName('tube-front'),solids=[],facets=new WeakMap();
    payload.traverse(n=>{if(n.isMesh&&!n.material.transparent)solids.push(n);});
    const blockers=[{mesh:casing,closed:false},...['scale-casting','scale-ceramic'].map(name=>({mesh:scale.getObjectByName(name),closed:true}))];
    const partBounds=new T.Box3(),faceBounds=new T.Box3(),
      invPart=new T.Matrix4(),sweep=new T.Ray(),end=new T.Vector3();
    let surfaces=null,held=null;
    function facetsOf(mesh,matrix){
      const {position}=mesh.geometry.attributes,index=mesh.geometry.index,
        vertices=Array.from({length:position.count},(_,i)=>{
          const p=new T.Vector3().fromBufferAttribute(position,i);
          return matrix?p.applyMatrix4(matrix):p;
        }),faces=[];
      for(let i=0,n=index?index.count:position.count;i<n;i+=3){
        const tri=[0,1,2].map(j=>vertices[index?index.getX(i+j):i+j]);
        faces.push({tri,bounds:new T.Box3().setFromPoints(tri)});
      }
      return faces;
    }
    function crosses(a,b){
      for(let i=0;i<3;i++){
        const start=a[i];
        sweep.set(start,sweep.direction.subVectors(a[(i+1)%3],start));
        const hit=sweep.intersectTriangle(b[0],b[1],b[2],false,end);
        if(hit&&hit.distanceToSquared(start)<=sweep.direction.lengthSq()+1e-12)return true;
      }
      return false;
    }
    // A detached small part can be wholly inside a closed plate without
    // crossing a surface. Use the actual closed triangles, not its box,
    // for that remaining containment case. The clear sleeve stays open.
    function enclosed(point,target){
      if(!target.closed||!target.bounds.containsPoint(point))return false;
      sweep.set(point,new T.Vector3(.413,.611,.675).normalize());
      const distances=[];
      for(const face of target.faces){
        const at=sweep.intersectTriangle(...face.tri,false,end);
        if(at){const d=at.distanceTo(point);if(d>1e-7)distances.push(d);}
      }
      distances.sort((a,b)=>a-b);
      return distances.filter((d,i)=>!i||d-distances[i-1]>1e-7).length%2===1;
    }
    function caseClear(){
      if(!surfaces){
        surfaces=blockers.filter(b=>b.mesh?.visible).map(b=>{
          b.mesh.updateWorldMatrix(true,false);
          return {...b,faces:facetsOf(b.mesh,b.mesh.matrixWorld),bounds:new T.Box3().setFromObject(b.mesh)};
        });
      }
      stash.updateMatrixWorld(true);
      for(const part of solids){
        if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
        partBounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);
        const inside=part.geometry.boundingBox;
        invPart.copy(part.matrixWorld).invert();
        for(const target of surfaces){
          if(!partBounds.intersectsBox(target.bounds)||!target.mesh.visible)continue;
          for(const wall of target.faces){
            if(!partBounds.intersectsBox(wall.bounds))continue;
            const tri=wall.tri.map(v=>v.clone().applyMatrix4(invPart));
            faceBounds.setFromPoints(tri);
            if(!faceBounds.intersectsBox(inside))continue;
            if(!facets.has(part))facets.set(part,facetsOf(part));
            for(const face of facets.get(part)){
              if(faceBounds.intersectsBox(face.bounds)&&(crosses(tri,face.tri)||crosses(face.tri,tri)))return false;
            }
          }
          if(enclosed(tmp.fromBufferAttribute(part.geometry.attributes.position,0).applyMatrix4(part.matrixWorld),target))return false;
        }
      }
      return true;
    }
    function previewFromPointer(drag){
      if(!kit.placement.carried)return;
      const r=rect();
      if(r.width<=0||r.height<=0)return;
      if(kit.preview({target:pick(drag.clientX,drag.clientY)}))return;
      toNdc(drag.clientX,drag.clientY,r);ray.setFromCamera(cursor,camera);
      const start=kit.placement.attached?load.position:stash.position;
      const anchorStart=tmp.copy(start);anchorStart.y-=1.79;
      camera.getWorldDirection(viewDir);
      dragPlane.setFromNormalAndCoplanarPoint(viewDir,anchorStart);
      if(ray.ray.intersectPlane(dragPlane,dragPt)){
        kit.preview({position:[dragPt.x,Math.max(dragPt.y+1.79,carryFloor),dragPt.z]});
      }
    }
    function render({solution,state,camera:rig,view='orbit',selectedLoad,drag}={}){
      // Revoke the old read authority before changing any part of the model.
      shownFrame=null;paintedQ=null;paintedRig=null;
      if(dead)return false;
      const q=solution||state,surface=surfaceStamp(),gl=renderer.getContext?.();
      if(!kit.accepts(q))throw new TypeError('Expected a ForceMeterCore snapshot');
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>920?1.5:2,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr){
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(width,height,false);
      }
      const before=bufferStamp();
      if(!surface||!before||before.gl!==gl||!sameSurface(surface,surfaceStamp())||
        before.frame===Number.MAX_SAFE_INTEGER)return false;
      const carried=!!(drag&&Number.isFinite(drag.clientX)&&Number.isFinite(drag.clientY)&&!q.overload);
      const specimen=selectedLoad??drag?.load;
      const same=carried&&drag.gesture&&held?.gesture===drag.gesture&&held.q===q&&held.specimen===specimen;
      if(!same)held=null;
      kit.update(q,{selectedLoad:specimen,carried});
      frame(rig,view);
      if(carried){
        const source=kit.placement.attached?load:stash,home=source.position.clone(),angle=source.rotation.y;
        previewFromPointer(drag);
        if(caseClear()){
          if(drag.gesture)held={gesture:drag.gesture,q,specimen,p:stash.position.clone(),y:stash.rotation.y};
        }else{
          // Hold at the last literal clear pose (or its original support
          // on the first move). Releasing still belongs to the existing
          // hook/tray controller and does not become a measured load here.
          stash.position.copy(held?.p??home);stash.rotation.y=held?.y??angle;
        }
      }
      scene.updateMatrixWorld(true);
      const ready=bufferStamp();
      if(!sameBuffer(before,ready)||ready.frame!==before.frame||!sameSurface(surface,surfaceStamp()))return false;
      const eye=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
      renderer.render(scene,camera);
      const after=bufferStamp();
      if(!sameBuffer(ready,after)||after.frame!==ready.frame+1||!sameSurface(surface,surfaceStamp())||
        !nonemptyFrame()||!eye.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix))return false;
      paintedQ=q;paintedRig=rig;shownFrame={q,rig,surface,buffer:after,eye,lens};
      return true;
    }
    const toDeck=new T.Matrix4(),sightLocal=new T.Vector3(),rulerPoint=new T.Vector3();
    let slabGeometry=null,slabPlanes=null;
    function readSlabPlanes(g){
      // The bevel is a real triangle shell, not its larger bounding box or convex hull.
      // Its kernel (the intersection of all inward half-spaces) is INSIDE this closed
      // original solid. For a parallel sightline, the shadow of that kernel is convex.
      // Thus covering every corner covers both whole triangles of the scale and the
      // entire triangular needle head, even beside a rounded table edge.
      if(slabGeometry===g)return slabPlanes;
      slabGeometry=g;slabPlanes=null;
      const v=g.attributes.position,idx=g.index,planes=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      if(!v||!idx)return null;
      for(let i=0;i<idx.count;i+=3){
        a.fromBufferAttribute(v,idx.getX(i));b.fromBufferAttribute(v,idx.getX(i+1)).sub(a);
        c.fromBufferAttribute(v,idx.getX(i+2)).sub(a);b.cross(c);
        if(b.lengthSq()<1e-16)continue;
        b.normalize();const d=-b.dot(a);
        if(d>=0)return null; // the known local centre must be strictly inside every face
        planes.push([b.x,b.y,b.z,d]);
      }
      return slabPlanes=planes.length?planes:null;
    }
    function throughBevel(planes,p,d){
      if(!planes)return false;
      let near=0,far=Infinity;
      for(const [x,y,z,h] of planes){
        const gap=-(x*p.x+y*p.y+z*p.z+h+1e-5),slope=x*d.x+y*d.y+z*d.z;
        if(Math.abs(slope)<1e-10){if(gap<=0)return false;continue;}
        const t=gap/slope;
        if(slope<0)near=Math.max(near,t);else far=Math.min(far,t);
        if(far<=near)return false;
      }
      return far>near+1e-5;
    }
    function behindWorktop(slab,face,tip){
      // A conservative witness for this original OPAQUE convex slab only. No angle
      // cutoff: looking up past its edge remains a legitimate observation.
      const m=slab.material,g=slab.geometry.parameters;
      if(!camera.isOrthographicCamera||!m.visible||m.transparent||m.opacity!==1||
         m.colorWrite===false||m.depthWrite===false)return false;
      for(let o=slab;o;o=o.parent)if(!o.visible)return false;
      toDeck.copy(slab.matrixWorld).invert();
      camera.getWorldDirection(sightLocal).negate().transformDirection(toDeck);
      if(sightLocal.y>=-1e-7)return false;
      // box() limits the bevel to less than half the slab's thickness. Every
      // point inside THIS inset rectangle at local y=0 is inside actual solid,
      // even at its rounded corners. The camera lies below the table and the
      // marks above. Parallel projection and a convex interior prove coverage
      // of each *entire* triangle, not only its centre or its screen bounds.
      const hx=(g.width-g.height)*.5-1e-4,hz=(g.depth-g.height)*.5-1e-4;
      for(const o of [face,tip]){
        const p=o.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          rulerPoint.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(toDeck);
          const travel=-rulerPoint.y/sightLocal.y;
          if(travel<=0)return false;
          const x=Math.abs(rulerPoint.x+travel*sightLocal.x),z=Math.abs(rulerPoint.z+travel*sightLocal.z);
          if(x<=hx&&z<=hz)continue;
          // A ray outside even the full cross section need not scan the bevel triangles.
          if(x>g.width*.5+g.height*.5*Math.abs(sightLocal.x/sightLocal.y)||
             z>g.depth*.5+g.height*.5*Math.abs(sightLocal.z/sightLocal.y)||
             !throughBevel(readSlabPlanes(slab.geometry),rulerPoint,sightLocal))return false;
        }
      }
      return true;
    }
    function readingRisk(q,rig){
      if(!Number.isFinite(q?.readStep)||q.readStep<=0)return null;
      const inFrame=frameReady&&paintedQ===q&&paintedRig===rig?p=>{
        p.project(camera);return [p.x,p.y,p.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=1);
      }:null;
      return kit.readingRisk(q,orbit.pose(rig,[0,0,0],1).position,inFrame,behindWorktop);
    }
    function destroy(){
      if(dead)return;dead=true;kit.dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=oldBg;
    }
    return Object.freeze({render,presented,project,pick,tagAt,visibleTag,handlePosition,zeroDelta,readingRisk,destroy});
  }
  return Object.freeze({create,buildApparatus,yForReading,frontMechanism});
});
