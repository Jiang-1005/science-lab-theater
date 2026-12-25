/* An observational prism station. No optical simulation, projected rays, text or asset requests. */
(function(global){
'use strict';
function build(THREE,parent,{exteriorFrontWindow=false}={}){
  const T=THREE,root=new T.Group();root.name='light-lab-prism-display';parent.add(root);
  const alloy=(c,r=.5,metalness=.25)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness});
  const oak=alloy('#a58766',.66,.04),dark=alloy('#2d3940',.61,.26),stone=alloy('#c1b6a1',.71,.06);
  const steel=alloy('#6d7e82',.44,.52),silver=alloy('#b5bab2',.49,.43),rubber=alloy('#3a4241',.89,.04);
  const zircon=alloy('#789c9a',.37,.16);
  const glass=new T.MeshPhysicalMaterial({color:'#d3eeeb',roughness:.09,metalness:0,opacity:.21,transparent:true,side:T.FrontSide,depthWrite:false,clearcoat:.66,clearcoatRoughness:.095});
  const glassRim=new T.MeshPhysicalMaterial({color:'#a5c9c9',roughness:.17,metalness:0,opacity:.46,transparent:true,depthWrite:false,side:T.FrontSide});
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  function put(name,geo,material,x=0,y=0,z=0,p=root){
    const m=new T.Mesh(geo,material);m.name=name;m.position.set(x,y,z);p.add(m);m.castShadow=!material.transparent;m.receiveShadow=!material.transparent;return m;
  }
  const block=(n,x,y,z,w,h,d,m)=>put(n,new T.BoxGeometry(w,h,d),m,x,y,z);
  const cy=(n,x,y,z,r,R,h,m,N=40)=>put(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
  function rail(n,a,b,r,m,N=14){
    const va=V(...a),vb=V(...b),p=va.clone().lerp(vb,.5),d=vb.sub(va);
    const o=cy(n,p.x,p.y,p.z,r,r,d.length(),m,N);
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    return o;
  }
  // Footprint: 1.56 wide × 1.01 deep; eye-level optical glass above plinth.
  for(const x of [-.55,.55])for(const z of [-.302,.302]){
    block('stand foot',x,.025,z,.153,.05,.126,rubber);
    block('stand leg',x,.42,z,.098,.75,.093,dark);
  }
  for(const z of [-.31,.31])block('lower stretcher',0,.24,z,1.17,.095,.070,dark);
  block('beveled-equivalent edge apron',0,.787,0,1.52,.045,.965,oak);
  block('stone bench work surface',0,.842,0,1.56,.065,1.01,stone);
  // Pads and rails actually contact, keeping the stage bolt-down readable from below.
  for(const x of [-.34,.34])for(const z of [-.235,.235])cy('optical mounting pad',x,.8855,z,.071,.078,.022,dark,24);
  block('isolated optical base',0,.918,0,.86,.056,.61,dark);
  for(const x of [-.302,.302])rail('satin stage guide', [x,.962,-.268],[x,.962,.268],.020,steel);
  block('stage slide plate',0,.992,0,.66,.045,.555,dark);
  rail('adjuster shaft',[0,.974,.232],[0,.974,.407],.023,steel);
  rail('front lead-screw adjustment knob',[0,.974,.392],[0,.974,.470],.046,dark,24);
  rail('small satin knob endcap',[0,.974,.469],[0,.974,.476],.035,silver,24);
  const fluteGeo=new T.CylinderGeometry(.0035,.0035,.066,5);
  const flutes=new T.InstancedMesh(fluteGeo,steel,12);
  flutes.name='machined knob flute bank';flutes.castShadow=true;flutes.receiveShadow=true;root.add(flutes);
  const fluteAngle=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(0,0,1));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a)*.045,y=.974+Math.sin(a)*.045;
    flutes.setMatrixAt(i,new T.Matrix4().compose(V(x,y,.433),fluteAngle,V(1,1,1)));
  }
  cy('stage rotation lower disk',0,1.033,0,.284,.286,.039,steel,64);
  cy('stage rotation satin platter',0,1.068,0,.256,.261,.034,dark,64);
  cy('thin platter top',0,1.0865,0,.252,.252,.003,silver,64);
  // Thin segmented angle index is an actual shallow inlay, not a ray/beam.
  const tickPos=[],tickIdx=[];
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,u=Math.cos(a),v=Math.sin(a),dr=i%4===0?.020:.010,h=i%4===0?.0023:.0013,k=tickPos.length/3;
    for(const [r,s] of [[.249,-h],[.249,h],[.249-dr,h],[.249-dr,-h]])tickPos.push(r*u-v*s,1.0881,r*v+u*s);
    tickIdx.push(k,k+2,k+1,k,k+3,k+2);
  }
  const scaleGeo=new T.BufferGeometry();scaleGeo.setAttribute('position',new T.Float32BufferAttribute(tickPos,3));scaleGeo.setIndex(tickIdx);scaleGeo.computeVertexNormals();
  put('machined setting dial inlays',scaleGeo,dark);
  // The prism lies on an optical face, not on a sharp edge. Its closed
  // triangular ends are upright and face the display glazing. This is a
  // passive, supported display orientation, not claimed optical alignment.
  const side=.294,height=side*Math.sqrt(3)/2;
  const path=new T.Shape();path.moveTo(-side/2,0);path.lineTo(side/2,0);path.lineTo(0,height);path.closePath();
  const prismGeo=new T.ExtrudeGeometry(path,{depth:.321,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:1,steps:1});
  prismGeo.translate(0,0,-.1605);
  const prism=put('solid beveled optical prism',prismGeo,[glass,glassRim],0,1.106,0);
  // Exterior-only: any visible front window over the prism is nearer.
  prism.renderOrder=exteriorFrontWindow?-1:3;
  // Two transverse elastomer bearings keep optical glass off the hard dial.
  for(const z of [-.104,.104])block('elastomer seat spanning the prism face',0,1.0955,z,.260,.01675736,.037,rubber);
  for(const s of [-1,1]){
    const x=s*.181,z=.026;
    cy('low-profile lateral stop socket',x,1.093,z,.028,.030,.013,zircon,20);
    rail('platter stop screw',[x,1.097,z],[x,1.126,z],.009,silver,12);
    // Protective pads engage the lower corners. Only the rubber may meet glass.
    block('rubber stop tab',x-.023*s,1.117,z,.026,.016,.022,rubber);
  }
  return {root};
}
global.SciencePrismBench=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
