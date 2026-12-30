/* Virtual model of a coil and an axially moving magnetic source.
 * The source datum and the coil's reference midplane are exactly d cm apart.
 * Field lines are a qualitative overlay. The dial compresses the sign and
 * relative magnitude; it is not a voltmeter, ammeter, or wiring diagram. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.InductionStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=2*PI;
  const AXIS=8.15,BAR=5.72,START=-1.25,END=31.55,METER_X=-5.15,TERMINAL_X=3.23,PORT_Y=1.73,PORT_Z=.49,DEFAULT={azimuth:344,elevation:24,zoom:1};
  const GUIDE_R=.137,GUIDE_Y=.85,GUIDE_Z=2.69;
  const SHOE_CENTRE=3.43,SHOE_LENGTH=2.70,NEAR_D=1,FAR_D=25;
  const TURNS_PER_GROUP=10,GROUP_PITCH=.090,LEAD_END=.325;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const finite=(n,d=0)=>Number.isFinite(n)?n:d;
  // The two adjustable holders travel BETWEEN the fixed guide-rail feet.
  // A stand foot is 1.60 wide; the rail foot is 1.17 wide. Leave a genuine
  // 0.04 gap to each rail foot, or between the two feet at the small stop.
  const standHalfWidth=.80,railFootHalfWidth=.585,standClearance=.04;
  const standOffset=radius=>clamp((radius+.055)*.47,standHalfWidth+standClearance/2,
    GUIDE_Z-railFootHalfWidth-standHalfWidth-standClearance);
  function gaugeValue(r){return r===0?0:r/(Math.abs(r)+2);}
  const coilSpanFor=radius=>Math.hypot(radius+.275,.62)+.90;
  const coilEnvelopeFor=radius=>{
    const grow=clamp((radius-1)/5,0,1);
    return Math.max(Math.hypot(radius+.275,.62),
      Math.hypot(radius+.44*(1+.25*grow),.96+.115*grow+.235*(1+.42*grow)));
  };
  function windingGrouping(turns){
    return {full:Math.floor(turns/TURNS_PER_GROUP),perGroup:TURNS_PER_GROUP,remainder:turns%TURNS_PER_GROUP};
  }
  // One original geometry donor. It neither creates nor owns a renderer or
  // a scene; an existing host provides its own parent and submits the draw.
  // Its camera is in donor-local centimetres.
  function buildApparatus(T,{parent,document:doc=root.document,orbit=root.BuoyancyOrbit,maxAnisotropy=()=>1,standalone=false}={}){
    if(!T||!orbit||!parent?.add||!doc?.createElement)return null;
    const camera=new T.OrthographicCamera(-1,1,1,-1,.01,135);
    const own=new Set(),keep=x=>{own.add(x);return x;};
    const place=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,name,x=0,y=0,z=0)=>{const o=place(p,new T.Group(),x,y,z);o.name=name;return o;};
    const mesh=(p,g,m,x,y,z)=>place(p,new T.Mesh(g,m),x,y,z);
    const flat=(color,opt={})=>keep(new T.MeshBasicMaterial({color,...opt}));
    const mat=(color,opt={})=>keep(new T.MeshPhongMaterial({color,shininess:65,specular:'#a7bcbf',...opt}));
    function texture(w,h,painter){
      const c=doc.createElement('canvas');c.width=w;c.height=h;
      if(painter)painter(c.getContext('2d'),w,h);return c;
    }
    function tex(w,h,painter){
      const m=keep(new T.CanvasTexture(texture(w,h,painter)));
      m.colorSpace=T.SRGBColorSpace;m.minFilter=T.LinearFilter;m.generateMipmaps=false;
      m.anisotropy=Math.min(8,maxAnisotropy()||1);return m;
    }
    const fonts='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function writ(c,text,x,y,h,fill,w=Infinity,font=fonts){
      c.font='700 '+h+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;
      if(Number.isFinite(w))c.fillText(text,x,y,w);else c.fillText(text,x,y);
    }
    const reflections=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>texture(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fcfffa');g.addColorStop(.44,'#d9eade');g.addColorStop(.73,'#789b94');g.addColorStop(1,'#b5d6cc');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffdf1';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(10+i,6,18,83);c.fillRect(67,4+i*3,13,72);}
    }))));
    reflections.colorSpace=T.SRGBColorSpace;reflections.needsUpdate=true;
    const metal=(c,r=.42)=>mat(c,{reflectivity:r,envMap:reflections,combine:T.MixOperation});
    const steel=metal('#aebec0'),alloy=metal('#b5c8c6'),graphite=mat('#3a5558',{shininess:20}),
      ivory=mat('#ebefdf'),white=mat('#f7f7e9'),jade=metal('#96b7ad',.16),black=mat('#293e44',{shininess:11}),
      blue=metal('#3486a5',.22),red=metal('#cf6043',.20),copper=metal('#c77d44',.38),brass=metal('#ccb077',.30),
      amber=metal('#e89349',.17),fieldBlue=flat('#106970',{transparent:true,opacity:.94,depthWrite:false});
    // Adjacent enamel bands stay distinguishable at the original zoom.
    // These are symbolic packs, not individually resolved layers of wire.
    const copperBundle=mat('#ffffff',{vertexColors:true,reflectivity:.25,envMap:reflections,combine:T.MixOperation}),
      bundlePalette=['#9f4b27','#e2a674','#bd7f54'].map(c=>new T.Color(c)),
      formerMaterial=mat('#456264',{shininess:19}), saddleMaterial=mat('#adc6b9',{shininess:27});
    if(standalone){
      parent.add(new T.HemisphereLight(0xfafffc,0xc7dcd7,1.64));
      place(parent,new T.DirectionalLight(0xfff5dc,1.72),-8,20,10);
      place(parent,new T.DirectionalLight(0xc9f6ff,.85),13,8,-9);
    }
    const cube=keep(new T.BoxGeometry(1,1,1)),sheet=keep(new T.PlaneGeometry(1,1)),rod=keep(new T.CylinderGeometry(1,1,1,38)),rounds=new Map();
    function block(p,w,h,d,m,x=0,y=0,z=0,r=0){
      let geom=cube;
      if(r){
        const key=[w,h,d,r].join(',');
        if(!rounds.has(key)){
          geom=keep(new T.BoxGeometry(w,h,d,5,5,5));
          const {position:v,normal:n}=geom.attributes,xyz=new T.Vector3(),centre=new T.Vector3(),dim=[w,h,d];
          for(let i=0;i<v.count;i++){
            xyz.fromBufferAttribute(v,i);
            for(let k=0;k<3;k++){
              const j=Math.round((xyz.getComponent(k)/dim[k]+.5)*5);
              centre.setComponent(k,(j<3?-1:1)*(dim[k]*.5-r));xyz.setComponent(k,j<3?j-2:j-3);
            }
            xyz.normalize();n.setXYZ(i,xyz.x,xyz.y,xyz.z);xyz.multiplyScalar(r).add(centre);v.setXYZ(i,xyz.x,xyz.y,xyz.z);
          }
          rounds.set(key,geom);
        }else geom=rounds.get(key);
      }
      const o=mesh(p,geom,m,x,y,z);if(!r)o.scale.set(w,h,d);return o;
    }
    function plane(p,w,h,m,x,y,z){const o=mesh(p,sheet,m,x,y,z);o.scale.set(w,h,1);return o;}
    function cy(p,r,h,m,x,y,z,axis='y'){
      const o=mesh(p,rod,m,x,y,z);o.scale.set(r,h,r);if(axis==='x')o.rotation.z=-HALF;if(axis==='z')o.rotation.x=HALF;return o;
    }
    function bolt(p,x,y,z,m=steel){cy(p,.148,.059,black,x,y,z);cy(p,.120,.059,m,x,y+.024,z);block(p,.118,.010,.022,graphite,x,y+.052,z).rotation.y=.38;}
    const sceneObjects=group(standalone?parent:new T.Group(),'induction-workbench'),rail=group(sceneObjects,'reference-rail'),anchors=group(sceneObjects,'coil-holder'),
      loop=group(sceneObjects,'physical-coil',0,AXIS,0),sled=group(sceneObjects,'magnet-carriage'),meter=group(sceneObjects,'signed-meter'),
      leads=group(sceneObjects,'coil-to-instrument-leads');
    leads.userData={completeVirtualInputLoop:true,notAmmeterCalibration:true};
    const decalCommon=new T.Color('#fff');
    const glow=tex(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);g.addColorStop(0,'rgba(33,71,68,0.47)');g.addColorStop(.42,'rgba(33,71,68,0.24)');g.addColorStop(1,'rgba(33,71,68,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadow=baseShadow(45,11,(START+END)/2,-.37,0);
    function baseShadow(w,h,x,y,z){
      const p=plane(sceneObjects,w,h,flat('#fff',{map:glow,transparent:true,depthWrite:false}),x,y,z);p.rotation.x=-HALF;p.renderOrder=-10;return p;
    }
    // Each existing foot supports its own rod through a short machined
    // saddle. The inboard face follows the underside of the round guide;
    // the lower outboard lip clears the moving distance index's old upright.
    const bearingProfile=new T.Shape(),bearingRim=z=>GUIDE_Y-Math.sqrt(GUIDE_R**2-z**2)+.009;
    bearingProfile.moveTo(-.138,.540);bearingProfile.lineTo(.124,.540);
    bearingProfile.quadraticCurveTo(.138,.545,.137,.560);
    bearingProfile.lineTo(.124,.636);bearingProfile.quadraticCurveTo(.108,.680,.094,.704);
    bearingProfile.quadraticCurveTo(.087,.7155,.073,.7155);bearingProfile.lineTo(-.006,.7155);
    for(let i=0;i<=12;i++){
      const z=-.021-.084*i/12;
      bearingProfile.lineTo(z,bearingRim(z));
    }
    bearingProfile.lineTo(-.125,.695);bearingProfile.lineTo(-.138,.540);bearingProfile.closePath();
    const guideBearing=keep(new T.ExtrudeGeometry(bearingProfile,{depth:.426,bevelEnabled:false,curveSegments:8}));
    guideBearing.translate(0,0,-.213);
    // Two open side beams and discrete workholding pads leave an optical
    // path underneath the coil and the magnet instead of a false tabletop.
    for(const s of [-1,1]){
      const z=s*GUIDE_Z,l=END-START,x=(END+START)*.5;
      cy(rail,GUIDE_R,l,steel,x,GUIDE_Y,z,'x');
      block(rail,l,.325,.338,alloy,x,.402,z,.08);
      block(rail,l,.084,.360,jade,x,.225,z,.027);
      // The far detector is the calibrated source datum, not the end of
      // the beam. This external bracket leaves the round rod unobstructed
      // and stops the real leading shoulder of each shoe at that datum.
      const stopFace=FAR_D+SHOE_CENTRE+SHOE_LENGTH*.5;
      const stop=group(rail,'far-rail-stop',stopFace,0,s*2.66);
      block(stop,.52,.755,.13,alloy,.286,.700,s*.25,.016).name='far-stop-pedestal';
      block(stop,.56,.23,.49,amber,.28,1.152,s*.115,.020).name='far-stop-pad';
      // At the near limit the trailing shoe shoulder, not the magnet face,
      // meets the stop. Anchor on the inboard wall to leave the outboard
      // scale and the moving distance index clear throughout their sweep.
      const near=group(rail,'near-rail-stop',NEAR_D+SHOE_CENTRE-SHOE_LENGTH*.5,0,z);
      block(near,.51,.15,.26,alloy,-.271,.478,-s*.142,.021).name='near-stop-foot';
      block(near,.376,.647,.154,alloy,-.293,.787,-s*.235,.016).name='near-stop-pedestal';
      block(near,.54,.24,.22,amber,-.27,1.146,-s*.162,.017).name='near-stop-pad';
      for(const xx of [-.9,5.9,14.6,23.2,30.9]){
        block(rail,1.16,.247,railFootHalfWidth*2,graphite,xx,-.101,z,.09);
        block(rail,.986,.211,.891,ivory,xx,.122,z,.067);
        const bearing=mesh(rail,guideBearing,alloy,xx,0,z);
        bearing.name='guide-bearing-saddle';bearing.rotation.y=-s*HALF;
        bolt(rail,xx,.263,z+s*.27);
      }
    }
    function tapeMap(back){
      return tex(1500,128,(c,w,h)=>{
        c.fillStyle='#eaf2e7';c.fillRect(0,0,w,h);c.strokeStyle='#7caba3';c.lineWidth=5;c.strokeRect(2,2,w-4,h-4);
        for(let x=0;x<=25;x++){
          const t=(x+.41)/25.82,X=w*(back?1-t:t),major=x%5===0;
          c.fillStyle=major?'#284f54':'#658584';c.fillRect(X-(major?2.6:1.25),4,major?5.2:2.5,major?h*.37:h*.22);
          if(major)writ(c,String(x),X,h*.713,86,'#2e5256',98,mono);
        }
      });
    }
    for(const s of [-1,1]){
      const tape=plane(rail,25.82,.573,flat(decalCommon,{map:tapeMap(s<0)}),12.5,.456,2.872*s);
      tape.rotation.y=s<0?PI:0;tape.rotation.x=-s*.105;tape.name=s>0?'metric-tape-front':'metric-tape-back';
    }
    // Upstanding fixed reference lug on each side, aligned with x = 0.
    for(const s of [-1,1]){
      block(rail,.138,.84,.325,brass,0,1.026,2.71*s,.032).name='coil-zero-datum';
      block(rail,.140,.27,.024,amber,0,1.284,2.891*s,.007);
    }
    const aPosts=[];
    for(const s of [-1,1]){
      const p=group(anchors,'stator-jaw',-1.05,0,s*.64);
      block(p,1.38,.286,standHalfWidth*2,graphite,0,-.071,0,.084);block(p,1.30,.239,1.42,ivory,0,.164,0,.073);
      bolt(p,-.42,.321,s*.29);bolt(p,.42,.321,s*.29);
      cy(p,.20,1,steel,0,.65,0).name='stator-inner-slide';
      // A hollow telescopic tube: its lower guide land is a real annular
      // bearing around the existing inner shaft. Keep the original outside
      // diameter, full height, jaw and anchors, and the genuinely open bore.
      const sleeve=keep(new T.LatheGeometry([
        [.202,-.5],[.269,-.5],[.269,.5],[.216,.5],[.216,-.45],[.202,-.457],[.202,-.5]
      ].map(([r,y])=>new T.Vector2(r,y)),40));
      const post=mesh(p,sleeve,alloy,0,1,0),jaw=block(p,.69,.323,.625,jade,.52,1,0,.092);
      post.name='stator-outer-sleeve';
      jaw.name='stator-saddle-jaw';aPosts.push({p,post,jaw});
    }
    const coilDatum=group(loop,'coil-centre-datum');
    // One matte measurement flag; its tip indicates the radius along
    // the upper datum. It is separate from the copper and hardware.
    const radiusPointer=mesh(sceneObjects,keep(new T.ConeGeometry(.235,.44,4)),flat('#275c67'),-.96,AXIS,0);
    radiusPointer.name='coil-radius-extent-marker';radiusPointer.rotation.z=PI;
    radiusPointer.renderOrder=-2;radiusPointer.visible=false;
    const datumGeo=keep(new T.CircleGeometry(.056,19));
    const center=mesh(coilDatum,datumGeo,flat('#e98c44',{side:T.DoubleSide}),0,0,0);center.rotation.y=HALF;
    const labelTexture=tex(318,190);
    const loopBand=flat('#fff',{map:labelTexture});
    for(const s of [-1,1]){
      // Mount each face just outboard of the adjustable stator and between
      // the two lead paths. Keep the full 1–25 cm index travel and ruler clear.
      block(anchors,.11,.09,.365,brass,0,1.30,s*3.018,.015).name='coil-plate-bracket';
      block(anchors,2.10,1.29,.062,jade,-.4125,1.816,s*3.212,.025).name='coil-plate-back';
      const l=plane(anchors,2.04,1.23,loopBand,-.4125,1.816,s*3.245);l.rotation.y=s>0?0:PI;l.name='coil-physical-plate';
    }
    let bending=[],liveLeads=[],lastR=null,lastN=null;
    const leadCoats={A:mat('#be5035',{shininess:28}),B:mat('#2a60a6',{shininess:26})};
    const leadStyle=[
      {port:'A',side:-1,front:1,end:0,coat:leadCoats.A},
      {port:'B',side:1,front:-1,end:1,coat:leadCoats.B}
    ];
    const unit=(x,y,z)=>new T.Vector3(x,y,z);
    const curve=(a,b,c,d)=>new T.CubicBezierCurve3(a,b,c,d);
    const tangentOut=(at,previous,n)=>at.clone().addScaledVector(at.clone().sub(previous),n);
    function path(...sections){const q=new T.CurvePath();sections.forEach(x=>q.add(x));return q;}
    function cable(group,name,route,radius,m,segments){
      const o=mesh(group,keep(new T.TubeGeometry(route,segments,radius,12,false)),m);
      o.name=name;o.userData={representsVirtualConductor:true,dimensionsIllustrative:true};return o;
    }
    function facingContact(parent,label,material,length,radius,P,v){
      const metal=cy(parent,radius,length,material,P.x,P.y,P.z);
      metal.name=label;metal.quaternion.setFromUnitVectors(unit(0,1,0),v.clone().normalize());
      return metal;
    }
    function releaseLoop(){
      for(const o of bending){o.geometry.dispose();own.delete(o.geometry);o.removeFromParent();}
      for(const port of liveLeads){
        port.traverse(o=>{if(o.geometry?.type==='TubeGeometry'){o.geometry.dispose();own.delete(o.geometry);}});
        port.removeFromParent();
      }
      bending=[];liveLeads=[];
    }
    class Winding extends T.Curve{
      constructor(radius,turns){
        super();this.radius=radius;
        const {full,perGroup,remainder}=windingGrouping(turns);
        this.groupTurns=Array(full).fill(perGroup);
        if(remainder)this.groupTurns.push(remainder);
        this.loops=this.groupTurns.length;
      }
      getPoint(t,out=new T.Vector3()){
        const lap=t*this.loops,a=lap*TAU+PI,rr=this.radius;
        // The same continuous helical conductor stays on its radial datum.
        // Allow open axial space between adjacent packs, retaining a
        // minimum physical tail separation even for one illustrative pack.
        const relief=Math.max(0,LEAD_END-this.loops*GROUP_PITCH*.5);
        const exit=v=>{const q=clamp(1-6*v,0,1);return q*q*(3-2*q);};
        return out.set((lap-this.loops*.5)*GROUP_PITCH+
          relief*(exit(this.loops-lap)-exit(lap)),rr*Math.cos(a),rr*Math.sin(a));
      }
    }
    function groupedWire(winding,radius){
      const count=winding.loops,steps=count*96,around=12;
      const geometry=keep(new T.TubeGeometry(winding,steps,radius,around,false));
      const positions=geometry.attributes.position,colors=[],center=new T.Vector3(),edge=new T.Vector3();
      for(let i=0;i<=steps;i++){
        const t=winding.getUtoTmapping(i/steps),lap=t*count,
          pack=Math.min(count-1,Math.floor(lap)),turns=winding.groupTurns[pack],
          tint=bundlePalette[turns<TURNS_PER_GROUP?2:pack%2];
        // A partially filled pack looks lighter and slightly slimmer, yet
        // tapers back to the same gauge at each real connection or seam.
        const phase=lap-pack,part=turns/TURNS_PER_GROUP,
          taper=1-(1-part)*.27*Math.sin(PI*phase)**2;
        if(taper!==1)winding.getPoint(t,center);
        for(let j=0;j<=around;j++){
          const n=i*(around+1)+j;
          colors.push(tint.r,tint.g,tint.b);
          if(taper!==1){
            edge.fromBufferAttribute(positions,n).sub(center).multiplyScalar(taper).add(center);
            positions.setXYZ(n,edge.x,edge.y,edge.z);
          }
        }
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      return geometry;
    }
    function joinWinding(winding,wireRadius){
      const y=AXIS-winding.radius,up=y+.52;
      for(const {port,side,front,end,coat} of leadStyle){
        const g=group(leads,'coil-lead-'+port);liveLeads.push(g);
        const tail=winding.getPoint(end).add(unit(0,AXIS,0)),
          tangent=winding.getTangent(end).multiplyScalar(end===0?-1:1),
          throat=Math.max(.338,Math.abs(tail.x)+.036),
          inner=unit(side*throat,y+.49,front*.37),join=unit(side*.83,up,front*.47);
        // Curve back out of the open end without crossing a winding or
        // the supporting ribs. Both accessible contacts stay in place.
        const short=path(
          curve(tail,tail.clone().addScaledVector(tangent,.17),unit(side*throat,y+.27,front*.31),inner),
          curve(inner,unit(side*throat,y+.65,front*.414),unit(side*(throat+.081),up,join.z),join));
        const receive=unit(METER_X+TERMINAL_X,PORT_Y,front*PORT_Z);
        let via;
        if(port==='A'){
          const out=unit(-1.55,up-.023,.68),outGuide=unit(-1.51,up,.46),
            sweep=unit(-1.74,.77,3.37),sweepGuide=unit(-1.65,.89,3.32),
            bend=unit(-1.76,.99,1.84),bendGuide=unit(-1.89,.83,2.50);
          via=path(
            curve(join,unit(-1.18,up,.47),outGuide,out),
            curve(out,tangentOut(out,outGuide,1.24),sweepGuide,sweep),
            curve(sweep,tangentOut(sweep,sweepGuide,1.11),bendGuide,bend),
            curve(bend,tangentOut(bend,bendGuide,1.06),unit(-1.54,PORT_Y,receive.z),receive));
        }else{
          const exit=unit(.873,up-.021,-.86),exitGuide=unit(.883,up-.007,-.635),
            over=unit(.86,1.49,-3.52),overGuide=unit(.86,1.85,-2.72),
            edge=unit(.66,.73,-3.70),edgeGuide=unit(.80,.807,-3.696),
            sweep=unit(-1.73,.79,-3.58),sweepGuide=unit(-1.15,.62,-3.70),
            bend=unit(-1.79,1.03,-1.81),bendGuide=unit(-1.97,.96,-2.53);
          via=path(
            curve(join,unit(.947,up,join.z),exitGuide,exit),
            curve(exit,tangentOut(exit,exitGuide,1.55),overGuide,over),
            curve(over,tangentOut(over,overGuide,.34),edgeGuide,edge),
            curve(edge,tangentOut(edge,edgeGuide,2.79),sweepGuide,sweep),
            curve(sweep,tangentOut(sweep,sweepGuide,.32),bendGuide,bend),
            curve(bend,tangentOut(bend,bendGuide,.83),unit(-1.57,PORT_Y,receive.z),receive));
        }
        cable(g,'winding-tail-'+port,short,wireRadius,copper,56);
        const joinAxis=short.getTangentAt(1);
        facingContact(g,'coil-contact-'+port,brass,.225,.087,join,joinAxis);
        const sleeve=join.clone().addScaledVector(joinAxis,.036);
        facingContact(g,'coil-terminal-'+port,coat,.175,.127,sleeve,joinAxis);
        cable(g,'flexible-lead-'+port,via,.077,coat,port==='A'?93:132);
        g.userData={port,windingEnd:end,windingContact:tail.toArray(),outerContact:join.toArray(),
          instrumentContact:receive.toArray(),routeIsStationary:true};
      }
    }
    function carrierSector(name,lo,hi,left,right,from,to,material,steps){
      // Closed annular profile around the existing bore (world x-axis).
      // Material stays behind the conductor except at the insulated lower
      // supports, which seat over the existing two adjustable clamp jaws.
      const vertices=[],indices=[];
      for(let j=0;j<=steps;j++){
        const angle=from+(to-from)*j/steps,cy=Math.cos(angle),sz=Math.sin(angle);
        for(const [x,r] of [[left,lo],[right,lo],[right,hi],[left,hi]])vertices.push(x,r*cy,r*sz);
      }
      for(let j=0;j<steps;j++)for(let i=0;i<4;i++){
        const a=j*4+i,b=j*4+(i+1)%4;
        indices.push(a,b,a+4,b,b+4,a+4);
      }
      const last=steps*4;indices.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3);
      // The turned rib has four genuine faces and two flat ends. Separate
      // their shading vertices so a small radial face cannot bend the
      // lighting normals of a much larger perpendicular face. The exact
      // triangle positions and angular tessellation stay as authored.
      const p=[],n=[],faces=[],seen=new Map();
      for(let i=0;i<indices.length;i++){
        const side=i<steps*24?Math.floor(i%24/6):i<steps*24+6?4:5,k=indices[i],key=k*6+side;
        if(!seen.has(key)){
          const j=Math.floor(k/4),a=from+(to-from)*j/steps,cy=Math.cos(a),sz=Math.sin(a);
          seen.set(key,p.length/3);p.push(vertices[k*3],vertices[k*3+1],vertices[k*3+2]);
          if(side===0)n.push(0,-cy,-sz);
          else if(side===1)n.push(1,0,0);
          else if(side===2)n.push(0,cy,sz);
          else if(side===3)n.push(-1,0,0);
          else if(side===4)n.push(0,Math.sin(from),-Math.cos(from));
          else n.push(0,-Math.sin(to),Math.cos(to));
        }
        faces.push(seen.get(key));
      }
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));geometry.setIndex(faces);
      const o=mesh(loop,geometry,material);o.name=name;bending.push(o);return o;
    }
    // Machine the real unloaded top of each jaw to seat the annular
    // insulating saddle instead of letting both closed solids occupy
    // the same volume. Use the same stored 13-segment lower outline as
    // carrierSector; preserve a rigid bottom and the original outer stock.
    function seatJaw(post,radius,off,seat,side,footY){
      if(post.seatRadius===radius)return;
      const zHalf=.3125,top=.1615,bottom=-top,round=.063,baseRound=.035,land=.00025,capClear=.001,
        stations=(r)=>Array.from({length:14},(_,j)=>{
          const a=side*seat-.085+.17*j/13;
          return [Math.fround(r*Math.sin(a))-side*off,AXIS+Math.fround(r*Math.cos(a))-footY];
        });
      const polygon=[...stations(radius+.190),...stations(radius-.128).reverse()],
        edges=polygon.map((a,i)=>[a,polygon[(i+1)%polygon.length]]);
      // Let the angular end caps slide into the slot without pinching
      // at a Float32 edge. Only the two extreme z walls gain clearance.
      const byZ=polygon.slice().sort((a,b)=>a[0]-b[0]),first=byZ[0],last=byZ.at(-1),
        left=[first[0]-capClear,first[1]],right=[last[0]+capClear,last[1]];
      edges.push([left,first],[last,right]);
      // Piecewise linear upper outline of the outer rounded stock.
      const outer=[];
      for(const sign of [-1,1])for(let j=0;j<=6;j++){
        const a=j*HALF/6;
        outer.push([sign*(zHalf-round+round*Math.sin(a)),top-round+round*Math.cos(a)]);
      }
      outer.sort((a,b)=>a[0]-b[0]);
      const stock=outer,
        stockEdges=stock.slice(0,-1).map((a,i)=>[a,stock[i+1]]);
      const lineAt=([a,b],z)=>a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]),
        spans=([a,b],z)=>Math.abs(b[0]-a[0])>1e-12&&z>Math.min(a[0],b[0])&&z<Math.max(a[0],b[0]);
      const zs=[-zHalf,zHalf,left[0],right[0],...polygon.map(p=>p[0]),...stock.map(p=>p[0])]
        .filter(z=>z>=-zHalf&&z<=zHalf).sort((a,b)=>a-b)
        .filter((z,i,a)=>!i||z-a[i-1]>1e-9);
      const profile=[],push=(z,y)=>{
        const prior=profile.at(-1);
        if(prior&&Math.abs(z-prior[0])+Math.abs(y-prior[1])<=1e-9)return;
        profile.push([z,y]);
        // Collinear subdivision stations are not a physical edge. Keep
        // the end caps and walls on one identical closed polygon.
        while(profile.length>=3){
          const [a,b,c]=profile.slice(-3),u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]];
          if(Math.abs(u[0]*v[1]-u[1]*v[0])>1e-10||u[0]*v[0]+u[1]*v[1]<0)break;
          profile.splice(profile.length-2,1);
        }
      };
      for(let i=1;i<zs.length;i++){
        const lo=zs[i-1],hi=zs[i],mid=(lo+hi)*.5,stockEdge=stockEdges.find(e=>spans(e,mid));
        const low=edges.filter(e=>spans(e,mid)).sort((a,b)=>lineAt(a,mid)-lineAt(b,mid))[0];
        const sy=z=>lineAt(stockEdge,z),cut=z=>low?lineAt(low,z)+land:Infinity,
          d0=cut(lo)-sy(lo),d1=cut(hi)-sy(hi);
        push(lo,Math.min(sy(lo),cut(lo)));
        if(d0*d1<0){const z=lo+(hi-lo)*d0/(d0-d1);push(z,sy(z));}
        push(hi,Math.min(sy(hi),cut(hi)));
      }
      const shape=new T.Shape(),p=([z,y])=>new T.Vector2(-z,y);
      shape.moveTo(...p(profile[0]).toArray());
      for(const q of profile.slice(1))shape.lineTo(...p(q).toArray());
      // Only the unused bottom corners are rounded. The through-going,
      // open saddle seat is a machined profile, not a concealed clipping mask.
      shape.lineTo(-zHalf,bottom+baseRound);
      shape.quadraticCurveTo(-zHalf,bottom,-zHalf+baseRound,bottom);
      shape.lineTo(zHalf-baseRound,bottom);
      shape.quadraticCurveTo(zHalf,bottom,zHalf,bottom+baseRound);shape.closePath();
      const g=keep(new T.ExtrudeGeometry(shape,{depth:.69,bevelEnabled:false,steps:1,curveSegments:6}));
      g.translate(0,0,-.345);g.rotateY(HALF);
      if(post.seatGeometry){post.seatGeometry.dispose();own.delete(post.seatGeometry);}
      post.jaw.geometry=g;post.seatGeometry=g;post.seatRadius=radius;
    }
    function replaceLoop(radius,turns){
      if(radius===lastR&&turns===lastN)return;
      lastR=radius;lastN=turns;releaseLoop();
      const torus=(r,t,m,x,id)=>{
        const o=mesh(loop,keep(new T.TorusGeometry(r,t,12,112)),m,x,0,0);o.rotation.y=HALF;o.name=id;bending.push(o);return o;
      };
      const winding=new Winding(radius,turns),half=Math.max(LEAD_END,winding.loops*GROUP_PITCH*.5),
        wireRadius=winding.loops===1?.028:.025;
      const off=standOffset(radius),seat=PI-Math.asin(off/(radius+.18));
      // A load-bearing cage, exposed between five insulating crossbars.
      // Two recessed structural rails run through the rib ends; the only
      // outer keepers are the two feet that engage the original jaws.
      for(const side of [-1,1]){
        const angle=seat*side;
        torus(radius-.150,.044,formerMaterial,side*.270,'coil-inner-cage-rail');
        const saddle=carrierSector('coil-mount-saddle',radius-.128,radius+.190,-.606,-.176,
          angle-.085,angle+.085,saddleMaterial,13);
        saddle.userData={side,angle,insulating:true};
      }
      for(const angle of [-seat,-1.29,0,1.29,seat]){
        const spread=Math.min(.076,.121/radius);
        const rib=carrierSector('coil-cage-rib',radius-.191,radius-.013,-half-.008,half+.008,
          angle-spread,angle+spread,saddleMaterial,9);
        rib.userData={angle,insulating:true};
      }
      // The close camera fits the larger coil farther away. Give the
      // flag more face and height as radius rises, not at the small end
      // where the old close framing already gave ample display space.
      const markerGrow=clamp((radius-1)/5,0,1),markerX=-.96-.115*markerGrow;
      radiusPointer.scale.set(1+.42*markerGrow,1+.25*markerGrow,1+.42*markerGrow);
      radiusPointer.position.set(markerX,AXIS+radius+.22*radiusPointer.scale.y,0);
      radiusPointer.userData={radius,axis:'y',radiusTip:[markerX,AXIS+radius,0],schematic:true,nonConductive:true};
      const wire=mesh(loop,groupedWire(winding,wireRadius),copperBundle);
      wire.name='symbolic-winding';wire.userData={displayedLoops:winding.loops,turns,
        groupTurns:[...winding.groupTurns],turnsPerFullGroup:TURNS_PER_GROUP,
        individualTurnsShown:false,notResistance:true};bending.push(wire);
      joinWinding(winding,wireRadius);
      for(let i=0;i<aPosts.length;i++){
        const sign=i===0?-1:1,p=aPosts[i],footY=AXIS-Math.sqrt((radius+.18)**2-off**2);
        p.p.position.z=sign*off;
        // Retire the top of the tube into the uncut jaw foot. Its
        // previous end penetrated the newly open saddle recess.
        const sleeveTop=footY-.13;
        p.post.scale.y=sleeveTop-.35;p.post.position.y=(sleeveTop+.35)*.5;p.jaw.position.y=footY;
        seatJaw(p,radius,off,seat,sign,footY);
      }
      const c=labelTexture.image.getContext('2d'),w=labelTexture.image.width,h=labelTexture.image.height;
      c.fillStyle='#edf4ea';c.fillRect(0,0,w,h);c.strokeStyle='#97b3a8';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
      // The small physical plate is compact; the close view and record keep
      // the more precise reading. Mark a rounded plate value as approximate.
      const plateRadius=Number(radius.toFixed(3));
      writ(c,'半径 '+(radius===plateRadius?'':'≈')+plateRadius+' cm',w*.5,h*.197,42,'#345653',w*.945);
      c.fillStyle='#a5bcb0';c.fillRect(w*.12,h*.387,w*.76,2);
      writ(c,turns+' 匝',w*.5,h*.577,45,'#345653',w*.90);
      writ(c,'按 '+TURNS_PER_GROUP+' 匝一组示意',w*.5,h*.843,28,'#465f59',w*.95);labelTexture.needsUpdate=true;
      loop.userData={radius,turns,datum:[0,AXIS,0],windingIsIllustrative:true};
    }
    const qMag=group(sled,'bar-magnet',0,AXIS,0),field=group(qMag,'qualitative-field');
    field.userData={qualitativeOnly:true,doesNotEncodeRateOrStrength:true};
    const magEnd=[];
    const letterMats={N:flat('#fff',{map:polePaint('N','#b9573e')}),S:flat('#fff',{map:polePaint('S','#2d758e')})};
    function polePaint(L,color){return tex(280,190,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,color);g.addColorStop(1,'#364f54');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.strokeStyle='#ffffff90';c.lineWidth=4;c.strokeRect(4,4,w-8,h-8);
      writ(c,L,w*.5,h*.50,151,'#fffbeb',w*.76,mono);
    });}
    const bottomLetterMaterial=flat('#fff2ce'),bottomLetters={};
    for(const key of ['N','S']){
      const p=new T.Shape();
      if(key==='N'){
        for(const [i,[x,y]] of [[-.54,-.71],[-.31,-.71],[-.31,.306],[.333,-.71],[.54,-.71],
          [.54,.71],[.31,.71],[.31,-.306],[-.334,.71],[-.54,.71]].entries()){
          if(i)p.lineTo(x,y);else p.moveTo(x,y);
        }
      }else{
        p.moveTo(.545,.516);p.bezierCurveTo(.328,.722,-.132,.812,-.401,.620);
        p.bezierCurveTo(-.644,.448,-.579,.099,-.357,-.037);
        p.bezierCurveTo(-.111,-.182,.259,-.149,.331,-.329);
        p.bezierCurveTo(.407,-.515,.149,-.567,.006,-.553);
        p.bezierCurveTo(-.204,-.553,-.381,-.464,-.461,-.344);p.lineTo(-.602,-.495);
        p.bezierCurveTo(-.391,-.752,.168,-.822,.435,-.633);
        p.bezierCurveTo(.649,-.482,.619,-.151,.413,-.015);
        p.bezierCurveTo(.189,.132,-.169,.105,-.306,.252);
        p.bezierCurveTo(-.424,.379,-.317,.500,-.157,.530);
        p.bezierCurveTo(.025,.563,.246,.466,.411,.348);p.lineTo(.545,.516);
      }
      p.closePath();
      const geometry=keep(new T.ExtrudeGeometry(p,{depth:.017,bevelEnabled:false,curveSegments:12}));
      geometry.scale(.88,.90,1);geometry.userData.poleLetter=key;bottomLetters[key]=geometry;
    }
    const BARD=2.19,BARH=2.00;
    for(const i of [0,1]){
      const col=group(qMag,i?'far-pole':'reference-pole',i*BAR/2+BAR*.25,0,0),type=i?'S':'N';
      const body=block(col,BAR*.5-.019,BARH,BARD,i?blue:red,0,0,0,.158),labels=[];
      for(const s of [-1,1]){
        const l=plane(col,2.35,1.62,letterMats[type],0,0,s*BARD*.502);l.rotation.y=s>0?0:PI;labels.push(l);
      }
      const top=plane(col,2.35,1.80,letterMats[type],0,BARH*.501,0);top.rotation.x=-HALF;labels.push(top);
      const end=plane(col,1.80,1.62,letterMats[type],(i?1:-1)*(BAR*.25-.002),0,0);end.rotation.y=(i?1:-1)*HALF;labels.push(end);
      // The inscription is bonded to the actually visible lower face,
      // not attached to the camera or the magnet's sliding support.
      const bottom=mesh(col,bottomLetters[type],bottomLetterMaterial,(i?1:-1)*.58,-BARH*.5+.005,0);
      bottom.rotation.x=HALF;bottom.name='magnet-pole-bottom-letter';
      magEnd.push({body,labels,bottom,group:col});
    }
    block(qMag,.035,1.95,2.13,brass,BAR*.5,0,0,.012);
    // Reference indicator sits on the coil-facing face. The fitting points
    // toward that face; the physical magnet always lies to its far side.
    const ref=group(qMag,'magnet-source-datum');
    const refMark=mesh(ref,keep(new T.RingGeometry(.13,.184,26)),flat('#fff2bf',{side:T.DoubleSide}),0,0,0);refMark.rotation.y=HALF;
    function guideShoe(side){
      const y=1.129,z=2.66,bevel=.020,end=.060,length=SHOE_LENGTH-2*end,
        w=.57*.5-bevel,h=.614*.5-bevel,lower=.060,upper=.107,
        cx=side*(GUIDE_Z-z),boreY=GUIDE_Y-y,cut=GUIDE_R+bevel+.011,
        angle=Math.asin((-h-boreY)/cut),dx=cut*Math.cos(angle);
      // A swept U-profile carries the old seat's load around the solid
      // guide, not through it. Both ends remain open as the shoe slides.
      const profile=new T.Shape();
      profile.moveTo(-w+lower,-h);profile.lineTo(cx-dx,-h);
      profile.absarc(cx,boreY,cut,PI-angle,angle,true);
      profile.lineTo(w-lower,-h);profile.quadraticCurveTo(w,-h,w,-h+lower);
      profile.lineTo(w,h-upper);profile.quadraticCurveTo(w,h,w-upper,h);
      profile.lineTo(-w+upper,h);profile.quadraticCurveTo(-w,h,-w,h-upper);
      profile.lineTo(-w,-h+lower);profile.quadraticCurveTo(-w,-h,-w+lower,-h);
      const geometry=keep(new T.ExtrudeGeometry(profile,{depth:length,bevelEnabled:true,
        bevelThickness:end,bevelSize:bevel,bevelSegments:3,curveSegments:10}));
      geometry.translate(0,0,-length*.5);
      const shoe=mesh(sled,geometry,alloy,SHOE_CENTRE,y,side*z);
      shoe.rotation.y=-HALF;shoe.name='open-guide-shoe';
    }
    // Carry the scale index on a stiff, raised outer bracket from its own
    // moving shoe cover. The lower toe stays behind the original orange
    // triangle; the bend and short fixing flange stay outside the round guide.
    const indexProfile=new T.Shape();
    indexProfile.moveTo(-.044,.913);
    indexProfile.quadraticCurveTo(-.061,.943,-.039,.980);
    indexProfile.lineTo(.217,1.461);
    indexProfile.quadraticCurveTo(.274,1.558,.407,1.566);
    indexProfile.lineTo(2.194,1.566);
    indexProfile.quadraticCurveTo(2.237,1.562,2.236,1.520);
    indexProfile.quadraticCurveTo(2.235,1.464,2.189,1.463);
    indexProfile.lineTo(.404,1.463);
    indexProfile.quadraticCurveTo(.346,1.463,.310,1.405);
    indexProfile.lineTo(.076,.977);
    indexProfile.quadraticCurveTo(.060,.936,.040,.913);indexProfile.closePath();
    const indexArm=keep(new T.ExtrudeGeometry(indexProfile,{depth:.053,bevelEnabled:true,
      bevelSize:.005,bevelThickness:.006,bevelSegments:2,curveSegments:9}));
    indexArm.translate(0,0,-.0265);
    // A hand can push the actual moving sled without pushing on its
    // magnetic poles. Both faces have a molded through-grip; the opening
    // remains empty, with no hit proxy over it or over the center of the rig.
    const gripProfile=new T.Shape();
    gripProfile.moveTo(-1.05,.17);gripProfile.lineTo(1.05,.17);
    gripProfile.quadraticCurveTo(1.33,.17,1.335,-.15);gripProfile.lineTo(1.26,-.87);
    gripProfile.quadraticCurveTo(1.18,-1.415,.73,-1.46);gripProfile.quadraticCurveTo(0,-1.54,-.73,-1.46);
    gripProfile.quadraticCurveTo(-1.18,-1.415,-1.26,-.87);gripProfile.lineTo(-1.335,-.15);
    gripProfile.quadraticCurveTo(-1.33,.17,-1.05,.17);gripProfile.closePath();
    const gripHole=new T.Path();
    gripHole.moveTo(-.86,-.178);gripHole.quadraticCurveTo(-.978,-.178,-.970,-.350);
    gripHole.lineTo(-.89,-.812);gripHole.quadraticCurveTo(-.85,-.992,-.64,-1.01);
    gripHole.quadraticCurveTo(0,-1.065,.64,-1.01);gripHole.quadraticCurveTo(.85,-.992,.89,-.812);
    gripHole.lineTo(.970,-.350);gripHole.quadraticCurveTo(.978,-.178,.86,-.178);gripHole.closePath();
    gripProfile.holes.push(gripHole);
    const moldedGrip=keep(new T.ExtrudeGeometry(gripProfile,{depth:.302,bevelEnabled:true,
      bevelThickness:.043,bevelSize:.045,bevelSegments:3,curveSegments:12}));
    moldedGrip.translate(0,0,-.151);
    const gripRubber=mat('#44766e',{shininess:16,specular:'#6b8c81'});
    for(const s of [-1,1]){
      const z=s*2.66;
      guideShoe(s);
      const gripPad=block(sled,2.60,.167,.53,ivory,3.43,1.405,z,.045);
      gripPad.name='magnet-carriage-grip-pad';gripPad.userData.rulerGrip=true;
      for(const x of [2.41,4.47])bolt(sled,x,1.535,z);
      const bracket=group(sled,'open-magnet-support',3.42,0,s*1.13);
      cy(bracket,.202,5.61,steel,0,4.217,0);
      // The pair of low cross-struts physically tie the uprights to their
      // respective guide shoes and leave the central underside open.
      block(sled,.43,.211,1.70,alloy,3.42,1.409,s*1.90,.054).name='magnet-carriage-cross-strut';
      cy(bracket,.256,3.1,jade,0,2.96,0);
      // The original shaft and lower bearer carry the bar through a
      // replaceable sole underneath it, not through a block inside the pole.
      block(bracket,1.62,.29,.68,graphite,0,6.96,0,.064).name='magnet-saddle-foot';
      block(bracket,1.44,.068,.484,ivory,0,7.126,-s*.115,.022).name='magnet-saddle-sole';
      const cheek=block(bracket,1.42,.782,.175,jade,0,7.477,s*.1375,.035);
      cheek.name='magnet-saddle-cheek';cheek.userData.movingGrip=true;
      // The compliant pad seats against the side of the bar. The rigid
      // cheek has positive clearance and is fixed into the existing bearer.
      block(bracket,1.27,.398,.098,ivory,0,7.535,s*.008,.024).name='magnet-saddle-side-liner';
      const handle=mesh(bracket,moldedGrip,gripRubber,0,6.86,s*.708);
      handle.name='magnet-carriage-handgrip';handle.userData.movingGrip=true;
      for(const x of [-.54,.54]){
        const lug=block(bracket,.238,.136,.482,alloy,x,6.932,s*.437,.035);
        lug.name='magnet-handgrip-standoff';
      }
      mesh(sled,indexArm,brass,0,0,s*2.8995).name='rail-index-cantilever';
      block(sled,.116,.056,.224,alloy,2.195,1.469,s*2.885,.016).name='rail-index-mount-flange';
      const tr=new T.Shape();tr.moveTo(0,-.231);tr.lineTo(.134,.102);tr.lineTo(-.134,.102);tr.closePath();
      const cue=mesh(sled,keep(new T.ExtrudeGeometry(tr,{depth:.026,bevelEnabled:false})),amber,0,.825,s*2.909);cue.name='rail-distance-index';
      if(s<0)cue.rotation.y=PI;
    }
    const FArrows=[],fieldStrokes=[],headRadius=.35,headHeight=1.72;
    // Keep the original guide framing. Each cone lies within .55 of its
    // stroke, inside the existing .90 view margin at normal zoom.
    const frameT=.53,framePad=Math.hypot(.113,.147);
    // Place the two near markers clear of the handle in the teaching view.
    for(const [ang,extent,t=frameT] of [[.17,3.5],[.17+PI,3.5,.425],[HALF+.22,3.1,.69],[3*HALF+.22,3.1]]){
      const rad=(x,r)=>new T.Vector3(x,Math.cos(ang)*r,Math.sin(ang)*r);
      const curve=new T.CubicBezierCurve3(rad(.02,.16),rad(-5.9,extent*1.58),rad(BAR+5.9,extent*1.58),rad(BAR-.02,.16));
      const points=curve.getPoints(80);fieldStrokes.push(points);
      const geo=keep(new T.BufferGeometry().setFromPoints(points));
      const line=place(field,new T.Line(geo,keep(new T.LineDashedMaterial({color:'#438990',transparent:true,opacity:.58,depthWrite:false,dashSize:.15,gapSize:.14}))));
      line.computeLineDistances();line.name='schematic-field-line';
      const head=mesh(field,keep(new T.ConeGeometry(headRadius,headHeight,16)),fieldBlue);head.name='field-direction';
      head.position.copy(curve.getPoint(t));
      FArrows.push({head,tangent:curve.getTangent(t),framePoint:curve.getPoint(frameT)});
    }
    // The four return loops are local sketches around the bar. At most rail
    // positions none goes through the demonstrator's coil; show one additional
    // on-axis segment, through the ACTUAL aperture, out to the moving datum.
    // On the coil side of a facing N pole B points away from N (world -x).
    // Its direction is not the sign of -d(flux linkage)/dt. No magnitude,
    // density, or finite-bar calibration is inferred from this drawing.
    const through=group(standalone?parent:sceneObjects,'coil-axis-field-observation',loop.position.x,loop.position.y,loop.position.z);
    through.visible=false;
    const axisLeft=-1.64,axisPositions=keep(new T.BufferGeometry().setFromPoints([
      unit(axisLeft,0,0),unit(FAR_D,0,0)
    ]));
    // The end moves inside this original full-travel bound. Both attributes
    // are edited in place; motion needn't allocate a new line or buffer.
    axisPositions.computeBoundingSphere();
    const axialInk=keep(new T.LineDashedMaterial({color:'#226b70',transparent:true,opacity:.80,
      depthWrite:false,dashSize:.30,gapSize:.14}));
    const axialLine=place(through,new T.Line(axisPositions,axialInk));
    axialLine.name='coil-axis-field-line';axialLine.renderOrder=-3;axialLine.computeLineDistances();
    const mark=group(through,'coil-axis-field-direction',-.64,0,0),
      headHalf=.43,tipRadius=.085,tailRadius=.31;
    const headInk=flat('#127077',{transparent:true,opacity:.95,depthWrite:false}),
      printInk=flat('#fff7dc',{transparent:true,opacity:.98,depthWrite:false});
    const cone=mesh(mark,keep(new T.CylinderGeometry(tipRadius,tailRadius,headHalf*2,32)),headInk);
    cone.name='axis-field-direction-head';cone.renderOrder=-2;
    // A dot on the leading end and a cross on the trailing end distinguish
    // the two end views WITHOUT a camera-facing sprite or drawing through
    // the actual magnet. They turn WITH the directional head.
    const dot=mesh(mark,keep(new T.CircleGeometry(tipRadius*.91,24)),printInk,0,headHalf+.002,0);
    dot.rotation.x=-HALF;dot.name='axis-field-tip-dot';dot.renderOrder=-1;
    const glyph=new T.Shape(),a=.16,b=.034;
    glyph.moveTo(-b,-a);glyph.lineTo(b,-a);glyph.lineTo(b,-b);glyph.lineTo(a,-b);
    glyph.lineTo(a,b);glyph.lineTo(b,b);glyph.lineTo(b,a);glyph.lineTo(-b,a);
    glyph.lineTo(-b,b);glyph.lineTo(-a,b);glyph.lineTo(-a,-b);glyph.lineTo(-b,-b);glyph.closePath();
    const cross=mesh(mark,keep(new T.ShapeGeometry(glyph)),printInk,0,-headHalf-.002,0);
    cross.rotation.order='YXZ';cross.rotation.x=HALF;cross.rotation.y=PI/4;
    cross.name='axis-field-tail-cross';cross.renderOrder=-1;
    function updateAxisEnd(x){
      const pos=axisPositions.attributes.position,dist=axisPositions.attributes.lineDistance;
      pos.setX(1,x);dist.setX(1,x-axisLeft);pos.needsUpdate=true;dist.needsUpdate=true;
    }
    let lastPole=null;
    function setPole(p){
      if(lastPole===p)return;lastPole=p;
      mark.rotation.z=p*HALF;
      for(const [i,x] of magEnd.entries()){
        const N=(i===0)===(p>0),L=N?'N':'S';x.body.material=N?red:blue;
        x.labels.forEach(label=>{label.material=letterMats[L];});
        x.bottom.geometry=bottomLetters[L];x.group.userData={pole:L};
      }
      const up=new T.Vector3(0,1,0);
      for(const {head,tangent} of FArrows){
        head.quaternion.setFromUnitVectors(up,tangent.clone().multiplyScalar(p));
      }
      field.userData.direction=p>0?'front-N-to-back-S':'back-N-to-front-S';
    }
    meter.position.set(METER_X,0,0);
    // Three physical pieces per endpoint: a real annular receiver, a
    // conductive plug and its wire. No cap is substituted for a drilled hole.
    // The dimensions are illustrative; this is not a standard connector type.
    function receiver(outer,inner,len,bevel){
      const h=len*.5;
      return keep(new T.LatheGeometry([[inner+bevel,-h],[outer-bevel,-h],[outer,-h+bevel],
        [outer,h-bevel],[outer-bevel,h],[inner+bevel,h],[inner,h-bevel],
        [inner,-h+bevel],[inner+bevel,-h]].map(p=>new T.Vector2(...p)),48));
    }
    const flangeRing=receiver(.195,.110,.234,.009),socketRing=receiver(.161,.111,.208,.007),
      contactLiner=receiver(.112,.089,.188,.003);
    function receiverAt(parent,g,m,x,name){
      const o=mesh(parent,g,m,x,0,0);o.rotation.z=-HALF;o.name=name;
      return o;
    }
    for(const {port,front,coat} of leadStyle){
      const socket=group(meter,'meter-terminal-'+port,0,PORT_Y,front*PORT_Z);
      socket.userData={port,notAStandardizedConnector:true,plugRemainsConnected:true};
      receiverAt(socket,flangeRing,coat,3.019,'terminal-flange-'+port);
      receiverAt(socket,socketRing,graphite,3.087,'terminal-insulator-'+port);
      receiverAt(socket,contactLiner,brass,3.087,'terminal-bore-'+port);
      cy(socket,.091,.245,brass,3.167,0,0,'x').name='meter-contact-'+port;
      cy(socket,.139,.111,coat,3.274,0,0,'x').name='terminal-grip-'+port;
    }
    for(const s of [-1,1]){
      block(meter,5.61,.317,1.27,graphite,0,-.095,s*.98,.09);
      block(meter,5.47,.237,1.22,ivory,0,.159,s*.98,.085);
      // Join the original footing to the rounded instrument shell with
      // four fitted rubber-metal isolation saddles. Keep the center
      // clearance, bolts, terminal axes and calibrated dial unchanged.
      // At z=.48 the old foot ends at y=.2775; the shell starts at .425.
      // The shallow seats bridge this real gap without moving the gauge.
      for(const x of [-1.33,1.33])
        block(meter,.86,.255,.255,alloy,x,.3665,s*.515,.026).name='meter-footing-saddle';
      bolt(meter,2.12,.29,s*1.25);bolt(meter,-2.12,.29,s*1.25);
    }
    const panel=group(meter,'instrument-casing',0,2.87,0);
    block(panel,5.89,4.89,1.49,jade,0,0,0,.26);
    block(panel,5.66,4.64,1.56,graphite,0,0,0,.197);
    const maxAngle=1.13, dialW=5.27,dialH=4.14, dialPivot=-.865,arcRadius=1.618;
    const dial=flat('#fff',{map:tex(812,638,(c,w,h)=>{
      const sx=x=>w*(.5+x/dialW),sy=y=>h*(.5-y/dialH);
      const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fffbed');g.addColorStop(1,'#e2eee1');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.strokeStyle='#a4b7ab';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
      writ(c,'相对方向示意',w*.50,h*.114,45,'#274952',w*.80);
      const cy=sy(dialPivot);
      for(const sign of [-1,1]){
        c.beginPath();c.strokeStyle=sign<0?'#7199a6':'#be8564';c.lineWidth=6;
        const aa=-HALF+(sign<0?-maxAngle:0),ab=aa+maxAngle;
        c.arc(w*.50,cy,arcRadius*w/dialW,aa,ab);c.stroke();
      }
      for(let i=-5;i<=5;i++){
        const a=maxAngle*i/5,major=i===0||Math.abs(i)===5;
        const inn=arcRadius-(major?.132:.09),out=arcRadius+(major?.11:.064);
        c.strokeStyle=major?'#3c5960':'#839e9e';c.lineWidth=major?4:2.5;c.beginPath();
        c.moveTo(sx(Math.sin(a)*inn),sy(dialPivot+Math.cos(a)*inn));c.lineTo(sx(Math.sin(a)*out),sy(dialPivot+Math.cos(a)*out));c.stroke();
        if(major){const R=arcRadius+.27;
          writ(c,i===0?'0':i<0?'−':'+',sx(Math.sin(a)*R),sy(dialPivot+Math.cos(a)*R),58,'#274952',w*.14,mono);
        }
      }
      c.fillStyle='#c0d2c8';c.fillRect(w*.135,h*.853,w*.73,3);
      writ(c,'非伏安刻度',w*.50,h*.924,38,'#476665',w*.78);
    })});
    const needles=[],directionMarks=[];
    // A direction annunciator on each face remains readable when genuine
    // small deflections are sub-pixel. The same mark is used at every
    // magnitude of this sign: the scale, needle and numerical model stay true.
    const stamp=new T.Shape();
    stamp.moveTo(-.588,-.112);stamp.lineTo(-.120,-.112);stamp.lineTo(-.120,-.342);
    stamp.lineTo(.598,0);stamp.lineTo(-.120,.342);stamp.lineTo(-.120,.112);
    stamp.lineTo(-.588,.112);stamp.closePath();
    const signMark=keep(new T.ShapeGeometry(stamp)),inkSign=flat('#1b5d69');
    const pin=mat('#ae3820',{shininess:26,specular:'#c99f80'}),needleBlack=mat('#394c4c',{shininess:8});
    const needlePivotSleeve=receiver(.143,.072,.055,.004);
    for(const s of [-1,1]){
      const station=group(panel,'meter-face',0,0,s*.821);station.rotation.y=s>0?0:PI;
      // Seat the printed card directly on the existing casing. The old
      // card was floating .041 units above it, and its protective plane
      // cut through the raised needle bearing on both sides.
      block(station,5.31,4.18,.058,ivory,0,0,-.030,.012).name='meter-dial-backing';
      const face=plane(station,dialW,dialH,dial,0,0,0);face.name='meter-dial';
      // A real open bezel joins the shell to the glass edge. Keep every
      // tick and direction mark inside the opening; no opaque panel is
      // placed between the pointer and the viewer.
      for(const side of [-1,1]){
        block(station,.20,4.60,.301,graphite,side*2.72,0,.0545,.012).name='meter-glass-side-seat';
        block(station,5.24,.24,.301,graphite,0,side*2.18,.0545,.012).name='meter-glass-end-seat';
      }
      for(const sign of [-1,1]){
        const mark=mesh(station,signMark,inkSign,1.62*sign,-1.41,.026);
        mark.name='meter-direction-annunciator';
        mark.rotation.z=sign<0?PI:0;mark.visible=false;mark.userData={sign,signOnly:true};
        directionMarks.push(mark);
      }
      for(const ax of [-1,1])for(const ay of [-1,1]){
        cy(station,.106,.027,steel,ax*2.647,ay*2.114,.215,'z').name='meter-bezel-screw';
      }
      const n=group(station,'signed-needle',0,dialPivot,.060);
      // A formed metal pointer slopes from its original bearing toward the
      // printed scale. The tip clears the dial at every angle, without the
      // sign-reversing parallax of a thick pointer held high above the zero.
      // x/y, pivot, visible length and the true angle are unchanged.
      const blade=group(n,'formed-meter-blade');
      blade.matrixAutoUpdate=false;blade.matrix.makeShear(0,0,0,-.0375,0,0);
      block(blade,.118,1.453,.018,pin,0,.527,0,.007);
      const pp=new T.Shape();pp.moveTo(0,1.455);pp.lineTo(.114,1.217);pp.lineTo(-.114,1.217);pp.closePath();
      const head=mesh(blade,keep(new T.ExtrudeGeometry(pp,{depth:.006,bevelEnabled:false})),pin,0,0,-.003);head.name='needle-tip';
      block(n,.129,.379,.040,needleBlack,0,-.235,0,.017);
      cy(station,.196,.038,graphite,0,dialPivot,.099,'z');cy(station,.125,.046,alloy,0,dialPivot,.133,'z');
      // The glass is a thin seated solid, with its inner face .179
      // beyond the bearing's .156 maximum. Original transparency and
      // signed-pointer geometry are retained.
      const protect=block(station,dialW,dialH,.024,flat('#f9fff5',{transparent:true,opacity:.060,depthWrite:false}),0,0,.191);
      protect.name='meter-protective-glass';protect.renderOrder=23;
      // Carry the original raised needle and its separate caps on a real
      // bored, seated bearing and coaxial rotating arbor. The small sleeve
      // ends behind the formed blade; the shaft is within the lower cap,
      // not the protective glass. Preserve blade shape and calibrated angle.
      const pivotSeat=mesh(station,needlePivotSleeve,graphite,0,dialPivot,.0115);
      pivotSeat.rotation.x=HALF;pivotSeat.name='meter-needle-pivot-sleeve';
      cy(n,.061,.123,steel,0,0,-.0135,'z').name='meter-needle-rotating-arbor';
      needles.push(n);
    }
    let prior=null,width=1,height=1,dead=false,lastView='orbit',metadata=null;
    const aim=[11.8,6.04,0],front=new T.Vector3(),centre=new T.Vector3();
    function fit(rig,view){
      const ratio=width/height,inspect=view==='coil',target=inspect?[0,AXIS,0]:aim;
      const zoom=clamp(finite(rig?.zoom,1),.76,2.6);
      if(view==='meter'){
        // Observe the original two-faced instrument at a real face-on eye.
        // Frame the engraved card and controls, not a duplicate or enlarged
        // instrument mesh. The surrounding apparatus and all model state stay put.
        const side=rig?.meterSide===-1?-1:1,y=2.87;
        const fr=Math.max(2.885/ratio,2.32);
        camera.position.set(METER_X,y,side*82);camera.up.set(0,1,0);
        camera.lookAt(METER_X,y,0);camera.updateMatrixWorld(true);
        camera.top=fr;camera.bottom=-fr;camera.left=-fr*ratio;camera.right=fr*ratio;camera.updateProjectionMatrix();
        shadow.visible=false;return;
      }
      if(view==='ruler'){
        // The same physical shoe stays on screen with its pointer and scale.
        // During a hand gesture the controller holds this camera anchor.
        const d=finite(rig?.rulerAnchor,finite(prior?.params.distance,9)),y=1.10;
        let fr=Math.max(1.40,2.90/ratio),half=fr*ratio;
        const ideal=d+2.08;
        // Keep at least one whole neighbouring numbered mark beside the real pointer.
        const lower=Math.floor(d/5)*5,upper=Math.ceil(d/5)*5;
        const a=clamp(ideal,lower+1-half,lower-1+half),b=clamp(ideal,upper+1-half,upper-1+half);
        const useLower=Math.abs(a-ideal)<=Math.abs(b-ideal);
        let x=useLower?a:b;
        // A fractional read requires both bracketing centimetre strokes, not
        // just the numbered mark further to the right. Retain the existing
        // numeral and the real guide shoe; expand only when that existing
        // close-up would otherwise clip an adjacent stroke. The captured
        // ruler anchor still fixes this projection throughout a hand drag.
        const lo=Math.floor(d)-.06,hi=Math.ceil(d)+.06;
        if(lo<x-half||hi>x+half){
          const mark=useLower?lower:upper;
          const left=Math.min(lo,mark-1,d+SHOE_CENTRE-SHOE_LENGTH*.5-.04);
          const right=Math.max(hi,mark+1,d+SHOE_CENTRE+SHOE_LENGTH*.5+.04);
          half=Math.max(half,(right-left)*.5+.025);
          x=clamp(x,right-half,left+half);
          fr=half/ratio;
        }
        camera.position.set(x,y,82);camera.up.set(0,1,0);camera.lookAt(x,y,0);camera.updateMatrixWorld(true);
        camera.top=fr;camera.bottom=-fr;camera.left=-fr*ratio;camera.right=fr*ratio;camera.updateProjectionMatrix();
        shadow.visible=false;return;
      }
      if(view==='side'||view==='front'){camera.position.set(aim[0],aim[1],82);camera.up.set(0,1,0);}
      else{
        const q=orbit.pose({azimuth:finite(rig?.azimuth,DEFAULT.azimuth),elevation:finite(rig?.elevation,DEFAULT.elevation)},target,82);
        camera.position.set(...q.position);camera.up.set(...q.up);
      }
      camera.lookAt(...target);camera.updateMatrixWorld(true);
      if(inspect){
        // Manual optical close-up of the exact same geometry. Fit its
        // whole measured radius/axial housing in either screen orientation.
        const nominal=coilSpanFor(finite(lastR,3)),span=rig?.coilSpan;
        // Only the independent teacher's explicit close session may retain
        // a physical centimetre field. The native hall remains bit-for-bit
        // on its existing per-radius fit when it prepares this donor.
        const retain=standalone&&Number.isFinite(span)&&span>=coilSpanFor(1)/2.45&&span<=coilSpanFor(6)/.76;
        const fr=retain?span*Math.max(1,1/ratio):nominal*Math.max(1,1/ratio)/zoom;
        camera.top=fr;camera.bottom=-fr;camera.left=-fr*ratio;camera.right=fr*ratio;camera.updateProjectionMatrix();
        camera.getWorldDirection(front);shadow.visible=front.y<-.038;return;
      }
      const m=camera.matrixWorldInverse.elements;
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      function span(a,b,c,d,e,f){
        for(const x of [a,b])for(const y of [c,d])for(const z of [e,f]){
          const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
          minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
        }
      }
      span(START,END,-.26,1.50,-3.41,3.41);
      span(-8.14,-2.19,-.26,5.32,-1.65,1.65);
      span(-2.28,.99,.48,AXIS-finite(lastR,3)+.68,-3.91,3.57);
      const R=finite(lastR,3)+.25;
      span(-.61,.61,AXIS-R,AXIS+R,-R,R);span(-1.72,-.07,-.25,AXIS,-R*.58-.73,R*.58+.73);
      // Fit the whole travel once. A fixed camera projection makes a hand
      // displacement on the rail meaningful while the apparatus moves.
      span(.853,25+BAR+.065,.76,9.21,-3.00,3.00);

      // Reserve the same tight frame with and without the field overlay.
      // The magnet and its symbols translate only along x (1–25 cm), so
      // every projected extreme is at one of those two positions. Using
      // the rendered strokes avoids the empty corners of a large 3D box.
      const sx=24*m[0],sy=24*m[1];
      const x0=Math.min(0,sx),x1=Math.max(0,sx),y0=Math.min(0,sy),y1=Math.max(0,sy);
      function fieldPoint(p,pad=0){
        const x=1+p.x,y=AXIS+p.y;
        const u=m[0]*x+m[4]*y+m[8]*p.z+m[12],v=m[1]*x+m[5]*y+m[9]*p.z+m[13];
        minX=Math.min(minX,u+x0-pad);maxX=Math.max(maxX,u+x1+pad);
        minY=Math.min(minY,v+y0-pad);maxY=Math.max(maxY,v+y1+pad);
      }
      for(const stroke of fieldStrokes)for(const p of stroke)fieldPoint(p);
      for(const {framePoint} of FArrows)fieldPoint(framePoint,framePad);
      const x=(minX+maxX)*.5,y=(minY+maxY)*.5;
      centre.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);camera.position.add(centre);
      camera.updateMatrixWorld(true);camera.getWorldDirection(front);shadow.visible=front.y<-.038;
      const fr=Math.max(((maxX-minX)*.5+.90)/ratio,(maxY-minY)*.5+.94,5.8)/zoom;
      camera.top=fr;camera.bottom=-fr;camera.left=-fr*ratio;camera.right=fr*ratio;camera.updateProjectionMatrix();
    }
    function prepare(o={},size={}){
      if(dead||!o.result?.ok||!Number.isFinite(size.width)||!Number.isFinite(size.height)||size.width<=0||size.height<=0)return false;
      width=size.width;height=size.height;
      const q=o.result;
      if(q!==prior){
        const {distance,radius,turns,polarity}=q.params;
        replaceLoop(radius,turns);setPole(polarity);
        if(sled.position.x!==distance)updateAxisEnd(distance);
        sled.position.x=distance;sled.userData={distance,sourceDatum:[distance,AXIS,0],hasDynamics:false};
        const real=finite(q.reading),value=gaugeValue(real);
        const sign=Math.sign(real);
        for(const n of needles){n.rotation.z=-value*maxAngle;n.userData={reading:real,normalized:value,sign};}
        for(const mark of directionMarks)mark.visible=mark.userData.sign===sign;
        meter.userData={reading:real,normalized:value,nonlinear:true,signedDirectionOnly:true};
        metadata={distance,radius,turns,polarity,reading:real,status:q.status,perTurnFlux:q.perTurnFlux,linkedFlux:q.linkedFlux,referenceUnits:'cm'};
        prior=q;
      }
      through.visible=field.visible=!!o.showField;
      radiusPointer.visible=o.view==='coil';
      fit(o.camera,o.view);
      if(!standalone)shadow.visible=false; // the real host table provides contact, not the floating standalone glow
      return true;
    }
    function presentView(view){if(!dead)lastView=view;
    }
    const cursor=new T.Vector2(),ray=new T.Raycaster(),origin=new T.Vector3(),next=new T.Vector3();
    function grip(x,y,b){
      if(dead||!prior||!Number.isFinite(x)||!Number.isFinite(y))return null;
      if(!b||b.width<=0||b.height<=0)return null;
      cursor.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      origin.set(0,AXIS,0).project(camera);next.set(1,AXIS,0).project(camera);
      // Projected cm are signed, so grabbing from behind flips screen motion
      // correctly. With an end-on view use the directional buttons instead.
      const ax=(next.x-origin.x)*b.width/2,ay=(origin.y-next.y)*b.height/2;
      if(Math.hypot(ax,ay)<b.height/(camera.top-camera.bottom)*.23)return null;
      ray.setFromCamera(cursor,camera);
      const surfaces=[];
      sceneObjects.traverseVisible(n=>{if(n.isMesh&&!n.material.transparent&&n.renderOrder>=0)surfaces.push(n);});
      const hit=ray.intersectObjects(surfaces,false)[0]?.object;
      return isGripTarget(hit,lastView)?{ax,ay}:null;
    }
    // Standalone direct observation: only a first-hit opaque part of an
    // original meter face counts (glass is optically transparent). Do not
    // treat the housing's unrelated base, wires or a projected rectangle as a button.
    function meterFace(x,y,b){
      if(dead||!prior||!Number.isFinite(x)||!Number.isFinite(y)||!b||b.width<=0||b.height<=0)return null;
      cursor.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      ray.setFromCamera(cursor,camera);
      const surfaces=[];sceneObjects.traverseVisible(n=>{if(n.isMesh&&!n.material.transparent&&n.renderOrder>=0)surfaces.push(n);});
      const hit=ray.intersectObjects(surfaces,false)[0]?.object;
      for(let n=hit;n&&n!==sceneObjects;n=n.parent)if(n.name==='meter-face'){
        const normal=new T.Vector3(0,0,1).transformDirection(n.matrixWorld);
        if(normal.dot(camera.getWorldDirection(new T.Vector3()).negate())>.12)return n.position.z<0?-1:1;
        return null;
      }
      return null;
    }
    // Shared host must first raycast its complete scene; these are the same
    // original physical grip surfaces, never a replacement hit region.
    function isGripTarget(hit,view=lastView){
      let belongs=false;for(let n=hit;n;n=n.parent)if(n===sceneObjects){belongs=true;break;}
      if(!belongs)return false;
      for(let n=hit;n;n=n.parent){
        if(n===field)return false;
        if(n===qMag||n.userData?.movingGrip===true||view==='ruler'&&
          (n.userData?.rulerGrip===true||n.name==='open-guide-shoe'))return true;
        if(n===sceneObjects)break;
      }
      return false;
    }
    function destroy(){
      if(dead)return;dead=true;own.forEach(o=>o.dispose());own.clear();through.removeFromParent();sceneObjects.removeFromParent();
    }
    if(!standalone)parent.add(sceneObjects);
    return Object.freeze({root:sceneObjects,camera,prepare,presentView,grip,meterFace,isGripTarget,
      axis:Object.freeze([[0,AXIS,0],[1,AXIS,0]].map(Object.freeze)),get metadata(){return metadata;},destroy});
  }
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe9f6f2,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 34%,#fffff8 0%,#f1f9f4 52%,#e0eeea 100%)';
    const scene=new T.Scene(),model=buildApparatus(T,{parent:scene,document:root.document,orbit,
      maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});
    if(!model){renderer.dispose();if(canvas.style)canvas.style.background=original||'';return null;}
    let dead=false,width=1,height=1,pixelRatio=0,meterReceipt=null,observationReceipt=null;
    function contextAvailable(){return !dead&&!renderer.getContext?.()?.isContextLost?.();}
    // This receipt is only the physical dial-click authority. Continuous
    // live readings do not invalidate its static instrument, but an old or
    // offscreen submission may not authorise a new direct view.
    function meterSurface(){
      if(!contextAvailable()||canvas.hidden||root.document?.hidden||renderer.getRenderTarget?.()||renderer.getScissorTest?.())return null;
      const gl=renderer.getContext?.();
      if((typeof renderer.getContext==='function'&&!gl)||(gl?.canvas&&gl.canvas!==canvas)||[gl?.drawingBufferWidth,gl?.drawingBufferHeight].some(n=>n!==undefined&&!(Number.isFinite(n)&&n>1)))return null;
      const b=canvas.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0?{b,rect:[b.left,b.top,b.width,b.height]}:null;
    }
    function hasPresented(result){
      const p=observationReceipt,current=meterSurface(),gl=renderer.getContext?.(),info=renderer.info?.render;
      return !!(p&&p.result===result&&current&&p.gl===gl&&gl?.canvas===canvas&&gl.isContextLost?.()===false&&
        gl.drawingBufferWidth===p.buffer[0]&&gl.drawingBufferHeight===p.buffer[1]&&
        current.rect.every((x,i)=>x===p.rect[i])&&info?.frame===p.sequence&&info.triangles>0&&
        p.dpr===Math.min(root.devicePixelRatio||1,width>=880?1.35:1.6)&&
        p.world.equals(model.camera.matrixWorld)&&p.projection.equals(model.camera.projectionMatrix));
    }
    function render(o={}){
      meterReceipt=null;observationReceipt=null;
      if(!contextAvailable()||!o.result?.ok)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const dpr=Math.min(root.devicePixelRatio||1,w>=880?1.35:1.6);
      if(w!==width||h!==height||pixelRatio!==dpr){width=w;height=h;pixelRatio=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      if(!model.prepare(o,{width,height}))return false;
      scene.userData=model.metadata;const before=renderer.info?.render?.frame,gl=renderer.getContext?.(),host=meterSurface();
      renderer.render(scene,model.camera);model.presentView(o.view);
      const after=renderer.info?.render?.frame,actual=meterSurface();
      // Standard Three exposes a monotonically advancing render counter.
      // Older embedders without that optional counter retain their normal
      // submission contract; the production WebGL renderer has it.
      if(actual&&(!Number.isFinite(before)||(Number.isFinite(after)&&after>before)))meterReceipt=actual.rect;
      // A live induction sample can advance even if the drawing buffer
      // receives nothing. Preserve its scientific clock and graph, but grant
      // a record/grip only to the exact physically submitted sample.
      if(host&&actual&&actual.rect.every((x,i)=>x===host.rect[i])&&gl&&gl===renderer.getContext?.()&&
        gl.canvas===canvas&&gl.isContextLost?.()===false&&gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&
        Number.isFinite(before)&&Number.isFinite(after)&&after>before&&renderer.info.render.triangles>0){
        observationReceipt={result:o.result,sequence:after,gl,rect:actual.rect,dpr,
          buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],world:model.camera.matrixWorld.clone(),projection:model.camera.projectionMatrix.clone()};
      }
      return contextAvailable();
    }
    function grip(x,y){return hasPresented(observationReceipt?.result)&&canvas.style?.visibility!=='hidden'?model.grip(x,y,canvas.getBoundingClientRect?.()):null;}
    function meterFace(x,y){
      const current=meterSurface();
      if(!meterReceipt||!current||!current.rect.every((x,i)=>Math.abs(x-meterReceipt[i])<.5)){meterReceipt=null;return null;}
      return model.meterFace(x,y,current.b);
    }
    function destroy(){
      if(dead)return;dead=true;model.destroy();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,grip,meterFace,destroy,contextAvailable,hasPresented});
  }
  return Object.freeze({create,buildApparatus,windingGrouping,coilSpanFor,coilEnvelopeFor});
});
