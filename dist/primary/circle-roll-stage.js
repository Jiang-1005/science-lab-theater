/* One real wheel, a fixed centimeter rule, and a view that never supplies distance. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.CircleRollStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT_VIEW=Object.freeze({yaw:-.12,pitch:.22,zoom:1});
  const RULER_END=115, RULE_FROM=-.66, RULE_TO=115.72, RULE_HEIGHT=1.17, START_RAIL=-11.04, END_RAIL=118.1;
  const FONT='"Noto Sans CJK SC",system-ui,sans-serif';
  const finite=(v,f)=>Number.isFinite(v)?v:f;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const phase=v=>((v+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  const DEG=Math.PI/180, TAU=2*Math.PI;
  const TREAD_SEGMENTS=128, FACE_MARK_RADIUS=.963, FACE_MARK_Z=.181;
  const BEARING_Z=Object.freeze([-.182,.182]), BEARING_Y=0;
  function validSnapshot(q){
      if(!q?.ok||![q.radiusCm,q.travelCm,q.centerCm?.x,q.centerCm?.y,q.rimMarkCm?.x,q.rimMarkCm?.y,
        q.contactCm?.x,q.contactCm?.y,q.angleDeg].every(Number.isFinite))return false;
      return true;
  }
  // One shared physical apparatus, in centimeters. No private renderer or camera.
  // A host owns its scene, actual presentation receipt and input transaction.
  function createApparatus(T,parent,{doc=root.document,getMaxAnisotropy=()=>1,shadowParent=null}={}){
    if(!T?.Box3||!parent?.isObject3D)return null;
    const bag=new Set(),boxes=new Map();
    const place=(o,v)=>{if(v)o.position.set(...v);return o;};
    function G(n,p,v){const o=place(new T.Group(),v);o.name=n;p.add(o);return o;}
    function mesh(n,p,g,m,v){const o=place(new T.Mesh(g,m),v);o.name=n;p.add(o);bag.add(g);return o;}
    function mat(color,alt={}){
      const m=new T.MeshStandardMaterial({color,roughness:.45,metalness:.16,...alt});bag.add(m);return m;
    }
    function roundGeom(w,h,d,r){
      const key=[w,h,d,r].join('|');if(boxes.has(key))return boxes.get(key);
      const b=Math.min(d*.21,r*.25,h*.17),x=w/2-b,y=h/2-b,rr=Math.min(r-b,x*.92,y*.92),s=new T.Shape();
      s.moveTo(-x+rr,-y);s.lineTo(x-rr,-y);s.quadraticCurveTo(x,-y,x,-y+rr);
      s.lineTo(x,y-rr);s.quadraticCurveTo(x,y,x-rr,y);s.lineTo(-x+rr,y);s.quadraticCurveTo(-x,y,-x,y-rr);
      s.lineTo(-x,-y+rr);s.quadraticCurveTo(-x,-y,-x+rr,-y);
      const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,
        bevelSegments:2,curveSegments:7,steps:1});
      g.translate(0,0,-(d-2*b)/2);boxes.set(key,g);return g;
    }
    const B=(n,p,w,h,d,r,m,...v)=>mesh(n,p,roundGeom(w,h,d,r),m,v);
    const C=(n,p,r,h,m,v,seg=32)=>mesh(n,p,new T.CylinderGeometry(r,r,h,seg),m,v);
    const bright=mat(0xf5ecd5,{roughness:.52,metalness:.10}),
      hardwood=mat(0xd9bf97,{roughness:.61,metalness:.07}),
      brass=mat(0xb28955,{roughness:.36,metalness:.42}),
      silver=mat(0xaabdb3,{roughness:.35,metalness:.50}),
      satin=mat(0x789d91,{roughness:.38,metalness:.41}),
      mid=mat(0x647d71,{roughness:.55,metalness:.26}),
      tyreMat=mat(0xffffff,{roughness:.66,metalness:.03}),
      shoulder=mat(0x77897c,{roughness:.57,metalness:.07}),
      warm=mat(0xc79b67,{roughness:.37,metalness:.36}),
      contrast=mat(0xbf693f,{roughness:.38,metalness:.17}),
      black=mat(0x3e5d55,{roughness:.51,metalness:.10}),
      traceMat=mat(0x648e71,{roughness:.44,metalness:.18});
    const bench=G('circle-roll-apparatus',parent);
    const track=G('circle-roll-fixed-rails',bench);
    const len=END_RAIL-START_RAIL, midX=(END_RAIL+START_RAIL)/2;
    // Two narrow bearing rails support the tire at y=0. Their open middle lets a pupil
    // see the actual point from beneath rather than stare at an opaque slab.
    for(const z of BEARING_Z){
      B('circle-roll-actual-rail-surface',track,len,.225,.133,.064,silver,midX,BEARING_Y-.1125,z);
      B('circle-roll-rail-side-inlay',track,len-.31,.048,.057,.021,brass,midX,-.108,z+(z<0?-.071:.071));
    }
    for(const z of [-2.64,2.70]){
      B('circle-roll-long-wood-rail',track,len,.296,.584,.132,hardwood,midX,-.564,z);
      B('circle-roll-wood-rail-metal-trim',track,len-.43,.066,.072,.031,silver,midX,-.48,z+(z<0?-.292:.292));
    }
    for(let x=-9.2;x<117;x+=6.96){
      B('circle-roll-open-rail-support',track,.412,.198,5.44,.091,bright,x,-.624,.04);
      for(const z of [-.182,.182])B('circle-roll-bearing-rail-stand-off',track,.24,.350,.122,.053,silver,x,-.370,z);
      for(const z of [-2.31,2.40]){
        B('circle-roll-track-foot',track,.807,.244,.817,.116,mid,x,-.837,z);
        // Fasteners sit in the actual wooden rail, directly above each transverse support.
        C('circle-roll-track-rivet',track,.075,.033,brass,[x,-.3995,z<0?-2.50:2.56],20);
      }
    }
    // Seat the engraved assembly lower and just outside the trim. Otherwise
    // the ruler masks the tread witness on larger wheels at the reading view.
    // Mounts, both saddles and the engraved X datum still share one stock;
    // the bearing rails, wheel and all camera angles remain unchanged.
    const rule=G('circle-roll-ruler',bench,[(RULE_FROM+RULE_TO)/2,-.367,3.29]);
    rule.rotation.x=-.52;rule.userData.unit='cm';rule.userData.startCm=0;rule.userData.endCm=RULER_END;
    const ruleWidth=RULE_TO-RULE_FROM;
    B('circle-roll-ruler-angled-stock',rule,ruleWidth,RULE_HEIGHT,.193,.091,bright,0,0,-.104);
    // Tie the sloped rule's back to the outer wooden rail at existing bench
    // braces. The two moving saddles still have their own upper/lower lips.
    const ruleSeats=G('circle-roll-ruler-back-supports',track);
    let supportIndex=0;
    for(const brace of track.children){
      const x=brace.position.x;
      if(brace.name!=='circle-roll-open-rail-support'||x<RULE_FROM+.5||x>RULE_TO-.5||supportIndex++%3!==0)continue;
      // The support is defined in this apparatus' own centimeter coordinates.
      rule.updateMatrix();
      const foot=new T.Vector3(x,-.491,2.790),back=new T.Vector3(x-rule.position.x,-.125,-.154).applyMatrix4(rule.matrix);
      const d=back.clone().sub(foot),middle=foot.clone().addScaledVector(d,.5);
      const seat=B('circle-roll-ruler-back-seat',ruleSeats,.554,d.length(),.136,.056,satin,...middle.toArray());
      seat.rotation.x=Math.atan2(d.z,d.y);
    }
    // The original cm register and its pointer stay put. Each tenth of a
    // centimetre is now a short, world-space engraving on that same face.
    // The native printed map and the physical marks share one calibration.
    const artW=3450,artH=68,precisionEnd=33.5;
    // A narrow precision edge at the ends of the existing graduations:
    // at the pointer's unchanged close-view scale a tenth-centimetre
    // mark beside a broad 5-cm head would otherwise merge with its ink.
    // Hairline tails at whole cm register the two parts of the same scale.
    function eachStamp(visit){
      for(let mm=0;mm<=10*RULER_END;mm++){
        const cm=mm/10,whole=mm%10===0,half=!whole&&mm%5===0;
        const start=whole?(cm%5===0?30:cm%2===0?20:14):half?22.5:27;
        visit(cm,whole?1.38:half?1.40:1.10,start,whole,half);
      }
    }
    const rulerCard=doc?.createElement?.('canvas');let ruleTex;
    if(rulerCard){
      rulerCard.width=3450;rulerCard.height=68;const c=rulerCard.getContext('2d');
      if(c){
        c.fillStyle='#e4ecdc';c.fillRect(0,0,3450,68);
        c.fillStyle='#718a7a';c.fillRect(0,0,3450,3);
        const xx=i=>(i-RULE_FROM)*3450/ruleWidth;
        for(let i=0;i<=RULER_END;i++){
          const major=i%5===0, x=xx(i);
          c.fillStyle=major?'#37574b':'#647e71';c.fillRect(x-(major?2.25:1.4),2,major?4.5:2.8,major?28:i%2===0?18:12);
          if(major){
            // Keep fixed Canvas weights so the engraved numeral stays
            // below its exact tick even on non-variable-font renderers.
            c.fillStyle='#25483d';c.font=(i===0?'800':'700')+' 33px '+FONT;
            c.textAlign=i===RULER_END?'right':i===0?'left':'center';
            c.fillText(i===RULER_END?'115 cm':String(i),x+(i===0?1:0),60,112);
          }
        }
        eachStamp((cm,w,top,whole,half)=>{
          const x=xx(cm),left=x-w*.5,right=x+w*.5;
          c.fillStyle=whole?'#405d50':half?'#456456':'#587568';
          if(whole){c.fillRect(left,top,w,precisionEnd-top);return;}
          // Existing broad cm heads retain their exact antialiased
          // footprint. Beyond y=30 all of the original face is unprinted.
          const k=Math.floor(cm),lo=Math.max(left,Math.ceil(xx(k)+(k%5===0?2.25:1.4))),
            hi=Math.min(right,Math.floor(xx(k+1)-((k+1)%5===0?2.25:1.4)));
          if(hi>lo&&top<30)c.fillRect(lo,top,hi-lo,30-top);
          c.fillRect(left,30,w,precisionEnd-30);
        });
        ruleTex=new T.CanvasTexture(rulerCard); ruleTex.colorSpace=T.SRGBColorSpace;
        ruleTex.anisotropy=Math.min(6,getMaxAnisotropy()||1);bag.add(ruleTex);
      }
    }
    const ruleMat=new T.MeshBasicMaterial({map:ruleTex||null,color:ruleTex?0xffffff:0xd6dbc1,toneMapped:false});bag.add(ruleMat);
    const ruleFace=mesh('circle-roll-ruler-face',rule,new T.PlaneGeometry(ruleWidth,RULE_HEIGHT),ruleMat,[0,0,0]);
    ruleFace.userData.unit='cm';ruleFace.userData.tickCount=116;
    const tickPositions=[];
    for(let i=0;i<=RULER_END;i++){
      const x=i-(RULE_FROM+RULE_TO)*.5;
      tickPositions.push(x,.554,.006,x,.554-(i%5===0?.45:.237),.006);
    }
    const ticks=new T.BufferGeometry();ticks.setAttribute('position',new T.Float32BufferAttribute(tickPositions,3));bag.add(ticks);
    const tm=new T.LineBasicMaterial({color:0x638579,transparent:true,opacity:.35,toneMapped:false});bag.add(tm);
    const tickLines=new T.LineSegments(ticks,tm);tickLines.name='circle-roll-physical-ticks';rule.add(tickLines);
    // A single small batch, not 1,035 line primitives of a constant
    // screen width. Real fractional-width strokes shrink with the ruler;
    // the original full centimetre hairlines and their source stay intact.
    const finePos=[],fineIdx=[],toY=pixel=>RULE_HEIGHT*(.5-pixel/artH);
    eachStamp((cm,w,start)=>{
      const x=cm-rule.position.x,hw=w*ruleWidth/artW*.5,top=toY(start),bottom=toY(precisionEnd),
        n=finePos.length/3,z=.003;
      finePos.push(x-hw,top,z,x-hw,bottom,z,x+hw,bottom,z,x+hw,top,z);
      fineIdx.push(n,n+1,n+2,n,n+2,n+3);
    });
    const fineGeometry=new T.BufferGeometry();
    fineGeometry.setAttribute('position',new T.Float32BufferAttribute(finePos,3));fineGeometry.setIndex(fineIdx);
    const fineMaterial=new T.MeshBasicMaterial({color:0x577165,transparent:true,opacity:.70,depthWrite:false,toneMapped:false});bag.add(fineMaterial);
    const fine=mesh('circle-roll-millimetre-engraving',rule,fineGeometry,fineMaterial);
    fine.userData={unit:'mm',minorEveryCm:.1,halfEveryCm:.5,alignedWholeCmTails:116,stamp:'same-fixed-centimetre-face'};
    const gauge=G('circle-roll-travel-scale-register',bench,[0,.006,2.15]);
    const registerBase=B('circle-roll-travel-baseline',gauge,115,.083,.237,.040,mid,57.5,-.22,0);
    const registerSeats=G('circle-roll-travel-register-mounts',track);
    // The distance strip rides on its original scale register. Seat that
    // register on existing crossbars; no panel closes the open wheel pit.
    registerBase.geometry.computeBoundingBox();
    const shoulderSeat=gauge.position.y+registerBase.position.y+registerBase.geometry.boundingBox.min.y+.022;
    let seatIndex=0;
    for(const brace of track.children){
      const x=brace.position.x;
      if(brace.name!=='circle-roll-open-rail-support'||x<.5||x>RULER_END-.5||seatIndex++%3!==0)continue;
      brace.geometry.computeBoundingBox();
      const footSeat=brace.position.y+brace.geometry.boundingBox.max.y-.021;
      B('circle-roll-travel-register-seat',registerSeats,.274,shoulderSeat-footSeat,.160,.030,satin,
        x,(footSeat+shoulderSeat)*.5,gauge.position.z);
    }
    const travel=mesh('circle-roll-travel-strip',gauge,new T.BoxGeometry(1,.087,.265),traceMat,[0,-.157,0]);
    travel.userData.unit='cm';travel.visible=false;
    const begin=G('circle-roll-ruler-zero',bench,[0,0,0]);
    // The fixed zero is a machined arrow on the wooden side member, not
    // a crossbar through the moving register or the tilted printed ruler.
    // Its tip is exactly x=0, just outside the register's real side edge.
    const zeroShape=new T.Shape();zeroShape.moveTo(0,-2.294);
    for(const [x,z] of [[.105,2.49],[.068,2.49],[.068,2.84],[-.068,2.84],[-.068,2.49],[-.105,2.49]])zeroShape.lineTo(x,-z);
    zeroShape.closePath();
    const zeroTab=mesh('circle-roll-zero-tab',begin,new T.ExtrudeGeometry(zeroShape,{depth:.079,bevelEnabled:false}),brass,[0,-.1475,0]);
    zeroTab.rotation.x=-Math.PI/2;
    for(const z of [2.60,2.78])B('circle-roll-zero-seat',begin,.108,.302,.130,.021,satin,0,-.283,z);
    // Slide a saddle over the actual ruler, not a free arrow in front of
    // it. The tip terminates at the engraved row and at the ruler's angle,
    // so an orbit cannot move the apparent reading to the next division.
    const finger=G('circle-roll-distance-pointer',bench,[0,rule.position.y,rule.position.z]);
    finger.rotation.x=rule.rotation.x;
    B('circle-roll-ruler-cursor-bridge',finger,.432,.074,.226,.021,brass,0,.620,-.101);
    B('circle-roll-ruler-cursor-back-jaw',finger,.345,.183,.036,.017,brass,0,.621,-.209);
    B('circle-roll-ruler-cursor-front-jaw',finger,.327,.210,.025,.016,brass,0,.717,-.0105);
    const indexShape=new T.Shape();indexShape.moveTo(-.22,.850);indexShape.lineTo(.22,.850);indexShape.lineTo(0,.554);indexShape.closePath();
    mesh('circle-roll-reading-needle',finger,new T.ExtrudeGeometry(indexShape,{depth:.009,bevelEnabled:false}),contrast,[0,0,.002]);

    // A passive blue clip holds the one-turn reference on this physical rule.
    // It straddles the lower lip; it never replaces the live tip on the upper row.
    const referenceClip=G('circle-roll-reference-clip',rule);
    referenceClip.visible=false;
    const cyanBlue=mat(0x187a98,{roughness:.54,metalness:.08,emissive:0x174851,emissiveIntensity:.16}),deepBlue=mat(0x234e62,{roughness:.42,metalness:.28});
    B('circle-roll-reference-front-jaw',referenceClip,1.38,.874,.072,.048,cyanBlue,0,-1.014,.026);
    B('circle-roll-reference-heel',referenceClip,1.38,.099,.264,.024,deepBlue,0,-.656,-.090);
    B('circle-roll-reference-back-jaw',referenceClip,1.08,.203,.053,.030,deepBlue,0,-.633,-.205);
    const witness=new T.Shape();witness.moveTo(-.59,-.640);witness.lineTo(.59,-.640);witness.lineTo(0,-.497);witness.closePath();
    mesh('circle-roll-reference-tip',referenceClip,new T.ExtrudeGeometry(witness,{depth:.009,bevelEnabled:false}),cyanBlue,[0,0,.032]);

    const wheel=G('circle-roll-wheel',bench);
    const contact=G('circle-roll-contact-pad',bench,[0,0,0]);contact.userData.onBearingRails=true;
    // Mark the two actual bearing surfaces; do not bridge the open channel
    // or draw a zero-height witness floating outboard of the rails.
    const contactInk=new T.MeshBasicMaterial({color:0xb9915b,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    bag.add(contactInk);
    const contactShape=new T.PlaneGeometry(.176,.066);
    for(const z of BEARING_Z)mesh('circle-roll-contact-tick',contact,contactShape,contactInk,[0,BEARING_Y,z]).rotation.x=-Math.PI/2;
    function lathe(n,p,v,m,segments=96){
      const v2=v.map(a=>new T.Vector2(...a)),g=new T.LatheGeometry(v2,segments);
      g.rotateX(Math.PI/2);return mesh(n,p,g,m,[0,0,0]);
    }
    // A painted datum follows the material around the true tread and both
    // shoulders. A raised decal would have no support near its tangent tip.
    const sw=1024,sh=128,ink=new Uint8Array(sw*sh*4),rubberRGB=[84,103,94],markRGB=[224,143,83],datumRGB=[252,232,92];
    for(let j=0;j<sh;j++){
      const v=(j+.5)/sh, taper=clamp(Math.min(v-.09,.88-v)*28,0,1);
      for(let i=0;i<sw;i++){
        const phaseOffset=Math.abs((i+.5)/sw-.5),edge=clamp((.019-phaseOffset)*260,0,1)*taper,k=(j*sw+i)*4;
        // The original broad orange stripe identifies the marked material.
        // Its high-contrast, narrow central datum makes the actual lowest
        // point easier to compare at a few degrees short of a full turn.
        // Same UV phase, same taper and no new surface, texture or solver.
        const datum=clamp((.005-phaseOffset)*sw,0,1)*edge;
        for(let c=0;c<3;c++)ink[k+c]=Math.round(rubberRGB[c]+edge*(markRGB[c]-rubberRGB[c])+datum*(datumRGB[c]-markRGB[c]));
        ink[k+3]=255;
      }
    }
    const treadInk=new T.DataTexture(ink,sw,sh,T.RGBAFormat,T.UnsignedByteType);
    treadInk.colorSpace=T.SRGBColorSpace;treadInk.wrapS=T.RepeatWrapping;
    treadInk.magFilter=T.LinearFilter;treadInk.minFilter=T.LinearMipmapLinearFilter;treadInk.generateMipmaps=true;
    treadInk.anisotropy=Math.min(6,getMaxAnisotropy()||1);treadInk.needsUpdate=true;
    tyreMat.map=treadInk;bag.add(treadInk);
    lathe('circle-roll-tire',wheel,[[.777,-.149],[.815,-.182],[.907,-.186],[.963,-.181],[.991,-.154],[1,-.107],
      [1,.107],[.991,.154],[.963,.181],[.907,.186],[.815,.182],[.777,.149],[.777,-.149]],tyreMat,TREAD_SEGMENTS);
    for(const sign of [-1,1]){
      const orientProfile=p=> sign<0 ? p.reverse() : p;
      lathe('circle-roll-shoulder-ring',wheel,orientProfile([[.941,sign*.183],[.951,sign*.183],[.951,sign*.189],[.941,sign*.189],[.941,sign*.183]]),shoulder,96);
    }
    // One turned barrel joins all six spokes. Its outer seat uses the
    // tire's exact beads and angular facets, not two floating side lips.
    lathe('circle-roll-machined-rim',wheel,[[.777,-.149],[.777,.149],[.815,.182],[.768,.187],
      [.758,.157],[.716,.138],[.710,.091],[.710,-.091],[.716,-.138],[.758,-.157],
      [.768,-.187],[.815,-.182],[.777,-.149]],silver,TREAD_SEGMENTS);
    const rotor=G('circle-roll-rotor',wheel,[0,0,0]);
    const spokesShape=new T.Shape();spokesShape.moveTo(-.077,.180);spokesShape.lineTo(.077,.180);
    spokesShape.quadraticCurveTo(.108,.394,.120,.659);spokesShape.quadraticCurveTo(.120,.718,.094,.742);
    spokesShape.lineTo(-.094,.742);spokesShape.quadraticCurveTo(-.121,.720,-.121,.660);
    spokesShape.quadraticCurveTo(-.101,.42,-.077,.180);
    const sg=new T.ExtrudeGeometry(spokesShape,{depth:.135,bevelEnabled:true,bevelSegments:2,bevelThickness:.015,bevelSize:.012,curveSegments:12});sg.translate(0,0,-.0675);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3;
      const s=mesh('circle-roll-real-spoke',rotor,sg,i%3===0?warm:satin,[0,0,0]);s.rotation.z=angle;
      for(const z of [-.102,.102]){
        const b=C('circle-roll-rim-spoke-fastener',rotor,.0205,.041,brass,[-.67*Math.sin(angle),.67*Math.cos(angle),z],16);
        b.rotation.x=Math.PI/2;
      }
    }
    // Turn one continuous axle through the hub and its two actual bearing
    // rings. Identical angular facets on shaft and bore share their contact
    // surface; no blind decorative caps or metal occupying the bore.
    const shaftRadius=.071,shaftSegments=54;
    const hub=lathe('circle-roll-center-hub',rotor,[[shaftRadius,-.173],[.225,-.173],
      [.225,.173],[shaftRadius,.173],[shaftRadius,-.173]],warm,shaftSegments);
    for(const sign of [-1,1]){
      const bore=lathe('circle-roll-center-hub-ring',rotor,[[shaftRadius,-.022],[.159,-.022],
        [.159,.022],[shaftRadius,.022],[shaftRadius,-.022]],silver,shaftSegments);
      bore.position.z=sign*.195;
    }
    const shaft=C('circle-roll-center-axle-pin',rotor,shaftRadius,.574,black,[0,0,0],shaftSegments);
    shaft.rotation.x=Math.PI/2;
    wheel.userData.unit='cm';
    // This group is only the exact model anchor; all visible pigment is on the tire mesh.
    const mark=G('circle-roll-rim-marker',wheel,[0,-1,0]);mark.userData.tangentPoint=true;
    let faceMarkWitness=1-FACE_MARK_RADIUS;

    // Spin mode locks the centre, not the rotating tread. Two detachable
    // journal stands bear the exposed original spindle ends. The existing
    // tread still touches the rails at y=0; it slips there in this comparison.
    // No bracket exists in the initial rolling draw or constrains a rolling trial.
    let stand=null,standPicks=null;
    function makeSpinStand(){
      const group=G('circle-roll-spin-stand',bench),legs=[],seats=[],up=new T.Vector3(0,1,0);
      const steel=mat(0x52756f,{roughness:.47,metalness:.48}),linerMat=mat(0xc39352,{roughness:.44,metalness:.35});
      const seg=shaftSegments,inner=shaftRadius,outer=.106,half=.024,phi=TAU/seg;
      // One hollow liner, not a silver cap in front of the axle. Its fixed
      // outer tessellation seats in the housing. At the bore only, choose
      // the shaft's nearest equivalent facet phase (period 360°/54). This
      // keeps coincident real contact surfaces at every spin angle without
      // making the housing/brackets rotate, or introducing a faceting gap.
      const arr=[],norm=[],index=[],activeBore=[],spec=[[outer,-half,'outer'],[outer,half,'outer'],
        [inner,-half,'inner'],[inner,half,'inner'],[outer,-half,'back'],[inner,-half,'back'],
        [outer,half,'face'],[inner,half,'face']];
      spec.forEach(([radius,z,type],row)=>{
        for(let i=0;i<seg;i++){
          const a=i*phi,x=Math.sin(a),y=-Math.cos(a);
          arr.push(radius*x,radius*y,z);
          norm.push(...(type==='outer'?[x,y,0]:type==='inner'?[-x,-y,0]:[0,0,type==='face'?1:-1]));
          if(radius===inner)activeBore.push({k:row*seg+i,a,wall:type==='inner'});
        }
      });
      for(let i=0;i<seg;i++){
        const j=(i+1)%seg,V=(row,k)=>row*seg+k,tr=(a,b,c)=>index.push(a,b,c);
        tr(V(0,i),V(0,j),V(1,j));tr(V(0,i),V(1,j),V(1,i));
        tr(V(2,i),V(3,i),V(3,j));tr(V(2,i),V(3,j),V(2,j));
        tr(V(4,i),V(5,i),V(5,j));tr(V(4,i),V(5,j),V(4,j));
        tr(V(6,i),V(6,j),V(7,j));tr(V(6,i),V(7,j),V(7,i));
      }
      const linerGeom=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(arr,3),normal=new T.Float32BufferAttribute(norm,3);
      pos.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
      linerGeom.setAttribute('position',pos);linerGeom.setAttribute('normal',normal);linerGeom.setIndex(index);linerGeom.computeBoundingSphere();
      function vertical(points,count=24){return new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),count);}
      const L=3, tube=(outer,bore)=>vertical([[bore,-L/2],[outer,-L/2],[outer,L/2-.11],
        [outer+.009,L/2-.085],[outer+.009,L/2-.025],[outer,L/2],[bore,L/2],[bore,-L/2]],24);
      const gOuter=tube(.106,.086),gMiddle=tube(.080,.058);
      const gRod=new T.CylinderGeometry(.051,.051,L,24),br=.111;
      // A short turned joint joins the actual sphere to the hollow tube.
      // Its upper disk shares the tube's lower end face and its stem seats
      // inside the ball; it does not alter extension or bearing geometry.
      const gJoint=vertical([[0,.061],[.048,.061],[.052,.075],[.058,.092],
        [.090,.098],[.106,.103],[0,.103],[0,.061]],24);
      const profile=Array.from({length:17},(_,i)=>[br*Math.sin(i*Math.PI/16),-br*Math.cos(i*Math.PI/16)]);
      const ball=vertical(profile),socket=vertical([[0,-.145],[.152,-.145],[.152,-.046],[.136,0],
        ...profile.slice(0,9).reverse(),[0,-.145]]);
      for(const sign of [-1,1]){
        const face=G('circle-roll-spin-bearing',group);face.userData.side=sign;seats.push(face);
        lathe('circle-roll-spin-housing',face,[[outer,-.020],[.147,-.020],[.154,-.014],
          [.154,.014],[.147,.020],[outer,.020],[outer,-.020]],steel,seg);
        mesh('circle-roll-spin-bronze-liner',face,linerGeom,linerMat);
        for(const side of [-1,1]){
          // Both feet really sit on the original side rails, not on the
          // distance register or the zero tab. Matched ball/socket profiles
          // let the fixed-length nested struts accommodate all wheel sizes.
          const x=side*1.10,z=sign<0?-2.64:2.70,root=new T.Vector3(x,-.205,z);
          B('circle-roll-spin-rail-foot',group,.54,.096,.430,.046,steel,x,-.378,z);
          mesh('circle-roll-spin-foot-socket',group,socket,steel,root.toArray());
          mesh('circle-roll-spin-foot-ball',group,ball,silver,root.toArray());
          const joint=mesh('circle-roll-spin-ball-strut-joint',group,gJoint,steel,root.toArray());
          const rods=[mesh('circle-roll-spin-outer-strut',group,gOuter,steel),
            mesh('circle-roll-spin-middle-strut',group,gMiddle,silver),mesh('circle-roll-spin-inner-strut',group,gRod,brass)];
          legs.push({sign,side,root,joint,rods});
        }
      }
      let lastR=-1,lastPhase=null;
      function update(r,rad){
        if(r!==lastR){
          for(const face of seats){face.position.set(0,r,face.userData.side*.253*r);face.scale.setScalar(r);}
          for(const {sign,side,root,joint,rods} of legs){
            const end=new T.Vector3(side*.085*r,r*(1-.095),sign*.253*r),
              dir=end.clone().sub(root).normalize(),start=root.clone().addScaledVector(dir,.103),
              stride=(start.distanceTo(end)-L)/2;
            joint.quaternion.setFromUnitVectors(up,dir);
            for(let i=0;i<3;i++){
              rods[i].position.copy(start).addScaledVector(dir,L/2+i*stride);
              rods[i].quaternion.setFromUnitVectors(up,dir);
            }
          }
          lastR=r;
        }
        const phase=-rad-Math.round(-rad/phi)*phi;
        if(phase!==lastPhase){
          for(const {k,a,wall} of activeBore){
            const x=Math.sin(a+phase),y=-Math.cos(a+phase);
            pos.setXY(k,inner*x,inner*y);if(wall)normal.setXY(k,-x,-y);
          }
          pos.needsUpdate=true;normal.needsUpdate=true;lastPhase=phase;
        }
      }
      standPicks=pickables.slice();group.traverse(o=>{if(o.isMesh)standPicks.push(o);});
      return {group,update};
    }

    let shadow;
    const bitmap=shadowParent&&doc?.createElement?.('canvas');
    if(bitmap){
      bitmap.width=bitmap.height=128;const c=bitmap.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,3,64,64,62);
        g.addColorStop(0,'rgba(45,55,42,.21)');g.addColorStop(.58,'rgba(49,72,53,.11)');g.addColorStop(1,'rgba(51,68,47,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const t=new T.CanvasTexture(bitmap);t.colorSpace=T.SRGBColorSpace;bag.add(t);
        const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});bag.add(m);
        shadow=mesh('circle-roll-wheel-soft-shadow',shadowParent,new T.PlaneGeometry(2.8,1.55),m,[0,-.252,0]);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;
      }
    }
    const pickables=[];
    bench.traverse(n=>{if(n.isMesh)pickables.push(n);});
    let disposed=false,current=null;
    function update(q,reference=null){
      if(disposed||!validSnapshot(q))return false;
      const r=q.radiusCm,θ=q.angleDeg*DEG;
      wheel.position.set(q.centerCm.x,q.centerCm.y,0);wheel.scale.setScalar(r);
      wheel.userData.radiusCm=r;wheel.userData.centerCm={...q.centerCm};
      rotor.rotation.z=-θ;
      if(q.params.mode==='spin'){
        if(!stand)stand=makeSpinStand();
        stand.group.visible=true;stand.update(r,θ);
      }else if(stand)stand.group.visible=false;
      mark.position.set((q.rimMarkCm.x-q.centerCm.x)/r,(q.rimMarkCm.y-q.centerCm.y)/r,0);
      const materialAngle=Math.atan2(mark.position.x,-mark.position.y),facet=TAU/TREAD_SEGMENTS,
        sideNormal=(Math.floor(materialAngle/facet)+.5)*facet;
      // Shift pigment phase, not the faceted tire: the true lower bearing
      // remains exactly at rail height even between marked rotations.
      treadInk.offset.x=.5-materialAngle/TAU;treadInk.updateMatrix();
      mark.rotation.z=materialAngle;mark.userData.positionCm={...q.rimMarkCm};
      faceMarkWitness=1-FACE_MARK_RADIUS*Math.cos(facet*.5)/Math.cos(materialAngle-sideNormal);
      contact.position.set(q.contactCm.x,q.contactCm.y,0);
      contact.userData.positionCm={...q.contactCm};
      finger.position.x=q.travelCm;
      const pinned=reference?.reportCm;
      referenceClip.visible=Number.isFinite(pinned)&&pinned>0&&pinned<=RULER_END;
      if(referenceClip.visible){
        referenceClip.position.x=pinned-rule.position.x;
        referenceClip.userData.distanceCm=pinned;
      }else delete referenceClip.userData.distanceCm;
      travel.visible=q.travelCm>0;travel.position.x=q.travelCm*.5;
      travel.scale.x=q.travelCm>0?q.travelCm:1;travel.userData.travelCm=q.travelCm;
      current=q;return true;
    }
    function dispose({detach=true}={}){
      if(disposed)return;disposed=true;current=null;
      for(const a of bag)a.dispose?.();bag.clear();boxes.clear();
      if(detach){bench.removeFromParent();shadow?.removeFromParent();}
    }
    return Object.freeze({root:bench,wheel,mark,contact,rule,zero:begin,pointer:finger,referenceClip,travel,shadow,
      update,dispose,pickables:()=>stand?.group.visible?standPicks:pickables,
      get snapshot(){return current;},get faceMarkWitness(){return faceMarkWitness;}});
  }
  function createStage(canvas,opts={}){
    const T=opts.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(e){opts.onError?.(e);return null;}
    const doc=canvas.ownerDocument||root.document;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    const scene=new T.Scene();scene.name='circle-roll-scene';scene.background=new T.Color(0xf5faef);
    const camera=new T.OrthographicCamera(-10,10,7,-7,.1,440);camera.name='circle-roll-orbit-camera';
    scene.add(new T.HemisphereLight(0xfff8e7,0xb7cfbd,2.00));
    for(const [c,q,x,y,z] of [[0xfff1d7,2.62,-10,19,12],[0xe2f8ff,1.26,13,11,-10],[0xe5faee,.48,0,-9,7]]){
      const l=new T.DirectionalLight(c,q);l.position.set(x,y,z);scene.add(l);
    }
    const apparatus=createApparatus(T,scene,{doc,getMaxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1,shadowParent:scene});
    const {wheel,mark,contact,rule,zero:begin,pointer:finger,referenceClip,shadow}=apparatus;
    const state={ready:false,contextLost:false,mode:null,travelCm:null};
    const referenceBounds=new T.Box3();
    let dead=false,lost=false,drawn=false,priorSize=null,framing=null;
    let surface=null,receipt=null;
    const bufferLive=()=>{
      const gl=renderer.getContext?.();
      return !!gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
        Number.isFinite(gl.drawingBufferWidth)&&Number.isFinite(gl.drawingBufferHeight)&&gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0;
    };
    // A mathematical full turn alone is not an observed model frame.
    function observation(q){
      if(!receipt||receipt.q!==q)return false;
      const r=canvas.getBoundingClientRect();
      if(dead||lost||canvas.hidden||doc?.hidden||!bufferLive()||
         r.width!==receipt.w||r.height!==receipt.h||r.width<30||r.height<30){
        receipt=null;return false;
      }
      return true;
    }
    const ray=new T.Raycaster();
    const outline=new Set(['circle-roll-tire','circle-roll-shoulder-ring','circle-roll-machined-rim']);
    const axle=new Set(['circle-roll-center-axle-pin','circle-roll-center-hub-ring','circle-roll-center-hub']);
    function rectNow(){const b=canvas.getBoundingClientRect();return [b.left,b.top,b.width,b.height];}
    const sameRect=(a,b)=>a&&b&&a.every((v,i)=>v===b[i]);
    function available(bounds){return drawn&&!dead&&!lost&&!renderer.getContext?.()?.isContextLost?.()&&
      !canvas.hidden&&!doc?.hidden&&bounds[2]>=30&&bounds[3]>=30&&sameRect(bounds,rectNow());}
    function shoot(x,y,b,cam){
      ray.setFromCamera(new T.Vector2((x-b[0])*2/b[2]-1,1-(y-b[1])*2/b[3]),cam);
      const block=ray.intersectObjects(apparatus.pickables(),false).find(h=>{
        for(let n=h.object;n;n=n.parent)if(!n.visible)return false;
        return h.object.material?.visible!==false;
      });return block;
    }
    // Spin retains a physical grip, not an unlimited screen-space dial. Compute the
    // rubber's silhouette from the submitted mesh once per stationary grip. The
    // rounded shoulders, camera angle and CSS size all matter, especially on touch.
    function rimEnvelope(cam,box){
      const tire=wheel.getObjectByName('circle-roll-tire'),v=new T.Vector3(),points=[];
      const map=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(tire.matrixWorld);
      const pos=tire.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(map);
        points.push([box[0]+(v.x+1)*box[2]/2,box[1]+(1-v.y)*box[3]/2]);
      }
      points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      function chain(start,end,step){
        const h=[];for(let i=start;i!==end;i+=step){
          const p=points[i];while(h.length>1){
            const a=h[h.length-2],b=h[h.length-1];
            if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
            h.pop();
          }h.push(p);
        }h.pop();return h;
      }
      const hull=chain(0,points.length,1).concat(chain(points.length-1,-1,-1));
      return hull.map((p,i)=>{
        const q=hull[(i+1)%hull.length],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),nx=dy/len,ny=-dx/len;
        return [nx,ny,nx*p[0]+ny*p[1]];
      });
    }
    function planeSector(x,y,g){
      if(g.rimEdges){
        // Hysteresis in CSS pixels: a finger can drift, yet an empty-air stroke
        // cannot spin the wheel. First contact after a miss only re-anchors.
        const margin=g.away?g.reentry:g.grace;
        g.away=g.rimEdges.some(e=>e[0]*x+e[1]*y-e[2]>margin);
        if(g.away)return null;
      }
      ray.setFromCamera(new T.Vector2((x-g.bounds[0])*2/g.bounds[2]-1,1-(y-g.bounds[1])*2/g.bounds[3]),g.cam);
      const d=ray.ray.direction;if(Math.abs(d.z)<.22)return null;
      const p=ray.ray.at((g.z-ray.ray.origin.z)/d.z,new T.Vector3());
      const dx=p.x-g.cx,dy=p.y-g.r;
      return Math.hypot(dx,dy)<.30*g.r?null:{x:dx,y:dy,phi:Math.atan2(dy,dx)};
    }
    function beginWheel(x,y,q,touch){
      if(!surface||surface.q!==q||!available(surface.bounds))return null;
      const b=surface.bounds;
      if(x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])return null;
      const spin=q.params.mode==='spin',allowed=spin?outline:axle;let hit=shoot(x,y,b,camera);
      if(!allowed.has(hit?.object.name)&&touch&&!spin){
        let foreign=false;if(hit){let n=hit.object;while(n&&n!==wheel)n=n.parent;foreign=!n;}
        if(!foreign)for(const [ox,oy] of [[4,0],[-4,0],[0,4],[0,-4]]){
          const h=shoot(x+ox,y+oy,b,camera);if(allowed.has(h?.object.name)){hit=h;break;}
        }
      }
      if(!allowed.has(hit?.object.name))return null;
      const cam=camera.clone();cam.updateMatrixWorld(true);
      const g={bounds:b.slice(),cam,spin,x,y,cx:q.centerCm.x,r:q.radiusCm,z:hit.point.z,base:q.angleDeg,deg:q.angleDeg,trackDeg:0};
      if(spin){
        g.sector=planeSector(x,y,g);if(g.sector===null)return null;
        g.rimEdges=rimEnvelope(cam,b);g.grace=touch?12:6;g.reentry=touch?7:3;g.away=false;
      }
      else{
        const u=new T.Vector3(0,0,0).project(cam),v=new T.Vector3(1,0,0).project(cam);
        g.dx=(v.x-u.x)*b[2]/2;g.dy=(u.y-v.y)*b[3]/2;g.d2=g.dx*g.dx+g.dy*g.dy;
        if(Math.sqrt(g.d2)*q.radiusCm<10)return null;
      }
      return g;
    }
    function wheelAngle(g,x,y){
      const b=g.bounds;
      if(!available(b)||x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])return null;
      if(g.spin){
        const next=planeSector(x,y,g),prev=g.sector;
        if(next!==null&&prev!==null){
          // Pointer events may skip the middle of a fast stroke. A chord
          // through the blind axle is not a measured sweep of the rim:
          // reject that unobserved angular arc just as an explicit sample
          // at the hub is rejected. Re-anchor on the far side, so a fresh
          // genuine tangential movement can still turn the same wheel.
          const dx=next.x-prev.x,dy=next.y-prev.y,d2=dx*dx+dy*dy,
            f=d2?clamp(-(prev.x*dx+prev.y*dy)/d2,0,1):0;
          if((prev.x+f*dx)**2+(prev.y+f*dy)**2>=(.30*g.r)**2)
            g.deg=clamp(g.deg-phase(next.phi-prev.phi)/DEG,0,720);
        }
        g.sector=next;
      }else g.deg=clamp(g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG),0,720);
      return Math.abs(g.deg-g.base)<.5?g.base:Math.round(g.deg);
    }
    // Follow a hand held toward the visible end of the rail. All distances
    // here are screen distances along the REAL projected rail, so rear/oblique
    // views reverse or tilt the gesture naturally. Never turn an orbit or a
    // stationary spin into rolling, and do not start from a mere tap.
    function edgePressure(g,x,y){
      if(g.spin||!available(g.bounds))return 0;
      const [l,t,w,h]=g.bounds,len=Math.sqrt(g.d2),ux=g.dx/len,uy=g.dy/len;
      const advance=(x-g.x)*ux+(y-g.y)*uy;
      if(Math.abs(advance)<5||x<l||x>l+w||y<t||y>t+h)return 0;
      const dir=Math.sign(advance),a=dir*ux,b=dir*uy;
      const span=Math.min(Math.abs(a)>1e-6?w/Math.abs(a):Infinity,Math.abs(b)>1e-6?h/Math.abs(b):Infinity);
      const remaining=Math.min(a>1e-6?(l+w-x)/a:a< -1e-6?(l-x)/a:Infinity,
        b>1e-6?(t+h-y)/b:b< -1e-6?(t-y)/b:Infinity);
      const band=Math.min(.4*span,Math.max(48,g.r*len*1.4+22));
      return dir*clamp((band-remaining)/band,0,1);
    }
    function followWheel(g,x,y,pressure,dt,stop){
      if(!pressure||g.spin||!available(g.bounds))return null;
      const a=g.base+g.trackDeg+((x-g.x)*g.dx+(y-g.y)*g.dy)/(g.d2*g.r*DEG);
      const gap=stop-a,step=pressure*150*clamp(dt,0,48)/1000;
      if(gap*pressure<=0)return {deg:wheelAngle(g,x,y),done:true};
      const done=Math.abs(step)>=Math.abs(gap);
      g.trackDeg+=done?gap:step;
      return {deg:wheelAngle(g,x,y),done};
    }
    function orient(rect,s,q){
      // A large saved circumference can be beyond the new smaller wheel's
      // entire run. Keep the physical blue clip on the same visible ruler.
      let comparison=null;
      if(referenceClip.visible){
        referenceClip.updateWorldMatrix(true,false);
        const {min,max}=referenceBounds.setFromObject(referenceClip);
        comparison=[[min.x,max.x],[min.y,max.y],[min.z,max.z]];
      }
      const r=q.radiusCm,x0=Math.min(-r-1.09,-3.6),
        x1=Math.max(r*1.52+3.5,q.centerCm.x+r+2.12,comparison?comparison[0][1]+.45:-Infinity);
      const target=new T.Vector3((x0+x1)*.5,r*.965,.39);
      framing=[x0,x1];
      const a=phase(finite(s.yaw,FRONT_VIEW.yaw)),v=phase(finite(s.pitch,FRONT_VIEW.pitch));
      camera.position.copy(target).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(v),Math.sin(v),Math.cos(a)*Math.cos(v)),175);
      camera.up.set(-Math.sin(a)*Math.sin(v),Math.cos(v),-Math.cos(a)*Math.sin(v));camera.lookAt(target);camera.updateMatrixWorld(true);
      const aspect=rect.width/rect.height;
      let xm=0,ym=0;
      const frames=[[[x0,x1],[-.98,r*2+.62],[-3.0,3.81]]];
      if(comparison)frames.push(comparison);
      for(const [xs,ys,zs] of frames)for(const x of xs)for(const y of ys)for(const z of zs){
        const p=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
        xm=Math.max(xm,Math.abs(p.x));ym=Math.max(ym,Math.abs(p.y));
      }
      const zoom=clamp(finite(s.zoom,1),.75,s.allowCrop===true?1.8:1);
      const shadowAbove=camera.position.y>target.y-.30;
      let h=Math.max((xm+.19)/aspect,ym+.18)*1.024/zoom;
      if(zoom>1){
        // Magnification may crop empty track, never the wheel, current
        // reading, ruler zero or the saved reference clip.
        const x=q.centerCm.x,p=new T.Vector3(),safe=.96;
        let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
        const evidence=[
          [[x-r-.06,x+r+.06],[-.06,r*2+.06],[-r*.30,r*.30]],
          [[x-.25,x+.25],[-.018,.65],[0,3.49]],
          [[-.16,.72],[-.24,.55],[-.045,3.55]]
        ];
        if(comparison)evidence.push(comparison);
        for(const [xx,yy,zz] of evidence)for(const a of xx)for(const b of yy)for(const c of zz){
          p.set(a,b,c).applyMatrix4(camera.matrixWorldInverse);
          left=Math.min(left,p.x);right=Math.max(right,p.x);
          bottom=Math.min(bottom,p.y);top=Math.max(top,p.y);
        }
        // In the fixed-axis comparison the journal stand is teaching
        // apparatus, not empty track. Protect its actual individual fitted
        // components from crop as well, without reframing the rolling model.
        if(q.params.mode==='spin'){
          const stand=apparatus.root.getObjectByName('circle-roll-spin-stand');
          if(stand?.visible){
            stand.updateWorldMatrix(true,true);
            stand.traverseVisible(o=>{
              if(!o.isMesh)return;
              const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
              const {min,max}=g.boundingBox;
              for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
                p.set(x,y,z).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
                left=Math.min(left,p.x);right=Math.max(right,p.x);
                bottom=Math.min(bottom,p.y);top=Math.max(top,p.y);
              }
            });
          }
        }
        h=Math.max(h,(right-left)/(2*aspect*safe),(top-bottom)/(2*safe));
        camera.translateX(clamp(0,right-h*aspect*safe,left+h*aspect*safe));
        camera.translateY(clamp(0,top-h*safe,bottom+h*safe));camera.updateMatrixWorld(true);
      }
      camera.left=-h*aspect;camera.right=h*aspect;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();
      if(shadow){shadow.visible=shadowAbove;shadow.position.x=q.centerCm.x;shadow.scale.set(r,r,1);}
      sizeRenderer(rect);
    }
    function sizeRenderer(rect){
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!priorSize||priorSize[0]!==rect.width||priorSize[1]!==rect.height||priorSize[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(rect.width,rect.height,false);priorSize=[rect.width,rect.height,dpi];
      }
    }
    // An optical inspection of the original engraved scale; never enlarge
    // the wheel, pointer, saved clip or graduations independently.
    function orientRule(rect,x){
      rule.updateWorldMatrix(true,false);
      const pixelsPerCm=Math.min(28,rect.width/10.7),halfW=rect.width/(2*pixelsPerCm),halfH=rect.height/(2*pixelsPerCm),
        along=x-rule.position.x,raise=halfH*.45;
      const target=rule.localToWorld(new T.Vector3(along,raise,0)),
        eye=rule.localToWorld(new T.Vector3(along,raise,175));
      camera.up.set(0,1,0).transformDirection(rule.matrixWorld);
      camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld(true);
      camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;camera.updateProjectionMatrix();
      framing=[x-halfW,x+halfW];
      // This decorative transparent shadow can lie in front of the low ruler.
      // Only its presentation is suppressed during the close optical reading.
      if(shadow)shadow.visible=false;
      sizeRenderer(rect);
    }
    // The spare wheels are the authored wheel's actual solid components
    // at three known diameters, all on the same centimeter scale. The
    // sizing bench is independent of the measuring rail and saved clip.
    let stock=null,stockMode=false,stockReceipt=null,stockTx=null;
    const stockAssets=new Set(),stockTickets=new WeakMap(),stockRay=new T.Raycaster(),
      stockGL=renderer.getContext?.(),stockNative=new Map(['drawElements','drawArrays'].map(k=>[k,stockGL?.[k]])),
      currentWheelParts=[],mountedIdentity=new Map();
    wheel.traverseVisible(n=>{if(n.isMesh){currentWheelParts.push(n);mountedIdentity.set(n,{g:n.geometry,m:n.material,map:n.material.map});}});
    const ownStock=x=>{stockAssets.add(x);return x;};
    function buildStock(){
      if(stock)return stock;
      const root=new T.Group();root.name='circle-roll-prepared-wheel-bench';root.position.set(-44,0,0);scene.add(root);
      const wood=ownStock(new T.MeshStandardMaterial({color:0xd6c4a5,roughness:.65})),
        satin=ownStock(new T.MeshStandardMaterial({color:0x81998f,roughness:.50,metalness:.20})),
        silver=ownStock(new T.MeshStandardMaterial({color:0x98b5aa,roughness:.40,metalness:.35})),
        deep=ownStock(new T.MeshStandardMaterial({color:0x577d73,roughness:.70})),
        plaqueMat=ownStock(new T.MeshStandardMaterial({color:0xe9e5ce,roughness:.63}));
      const put=(n,g,m,x,y,z)=>{const o=new T.Mesh(ownStock(g),m);o.name=n;o.position.set(x,y,z);root.add(o);return o;};
      const block=(n,w,h,d,m,x,y,z)=>put(n,new T.BoxGeometry(w,h,d),m,x,y,z);
      block('stock-wheel-deck',50,.30,7.8,wood,0,3.20,0);
      for(const x of [-23,23])for(const z of [-3.45,3.45])
        block('stock-wheel-grounded-leg',.65,4.009,.65,satin,x,1.0455,z);
      block('stock-wheel-front-fascia',49,2.75,.26,wood,0,1.675,3.77);
      for(const z of BEARING_Z)block('stock-wheel-actual-bearing-rail',48,.65,.133,silver,0,3.675,z);
      // A real shared height rule in the original 3 cm gap between the
      // 10 and 18 cm wheels. Its zero is the bearing surface at y=4, not
      // the deck or the printed SKU plate. No part of this rule selects a wheel.
      const scaleX=3.5,scaleZ=-.88,scaleBottom=3.58,scaleTop=23.08,scaleW=2.24,scaleH=scaleTop-scaleBottom;
      block('stock-diameter-rule-foot',2.02,.23,.52,deep,scaleX,3.465,scaleZ);
      block('stock-diameter-rule-body',scaleW,scaleH,.12,satin,scaleX,(scaleTop+scaleBottom)/2,scaleZ);
      const scaleCanvas=doc.createElement('canvas');scaleCanvas.width=256;scaleCanvas.height=1950;
      const scaleInk=scaleCanvas.getContext('2d');if(!scaleInk)return null;
      scaleInk.fillStyle='#f4edd8';scaleInk.fillRect(0,0,256,1950);
      const scaleY=cm=>(scaleTop-4-cm)*100;
      for(let cm=0;cm<=18;cm++){
        const main=[0,6,10,18].includes(cm),y=scaleY(cm),width=main?57:33,h=main?22:16;
        scaleInk.fillStyle=main?'#85522f':'#365c50';scaleInk.fillRect(0,y-h/2,width,h);
        if(main){scaleInk.font='800 '+(cm===0?114:230)+'px Arial,sans-serif';scaleInk.textAlign='center';scaleInk.textBaseline='middle';
          scaleInk.fillText(String(cm),155,y-(cm===0?11:0),193);}
      }
      scaleInk.font='700 92px Arial,sans-serif';scaleInk.fillStyle='#365c50';scaleInk.textAlign='center';scaleInk.textBaseline='middle';
      scaleInk.fillText('cm',155,scaleY(16),160);
      const scaleMap=ownStock(new T.CanvasTexture(scaleCanvas));scaleMap.colorSpace=T.SRGBColorSpace;
      const scaleFace=put('stock-diameter-rule-face',new T.PlaneGeometry(scaleW,scaleH),
        ownStock(new T.MeshBasicMaterial({map:scaleMap,toneMapped:false})),scaleX,(scaleTop+scaleBottom)/2,scaleZ+.061);
      scaleFace.userData={unit:'cm',zeroY:4,maxCm:18,minorCm:1,notSelectable:true};
      const slots=[],parts=new Map(),identity=new Map();
      for(const [i,d] of [6,10,18].entries()){
        const r=d/2,x=[-15,-3,14][i],w=d===6?6:7.5,clone=wheel.clone(true);
        clone.name='stock-wheel-'+d;clone.position.set(x,4+r,0);clone.scale.setScalar(r);
        clone.userData={stockDiameterCm:d};root.add(clone);
        const local=[];
        clone.traverseVisible(n=>{
          if(n.isMesh){n.name='stock-wheel-'+d+'-'+local.length+'-'+n.name;local.push(n);}
        });
        // The two low stops meet the actual raised bearing rails and do not
        // penetrate the tire, whose lower tangent remains at support height.
        const y=.19,offset=Math.sqrt(Math.max(0,r*r-(r-2*y)**2))+.22;
        for(const s of [-1,1])block('stock-wheel-retaining-stop-'+d,.36,.38,1.8,deep,x+s*offset,4+y,0);
        const plaque=block('stock-wheel-plaque-'+d,w,2.6,.10,plaqueMat,x,1.675,3.95);
        const c=doc.createElement('canvas');c.width=384;c.height=176;const ctx=c.getContext('2d');
        if(!ctx)return null;
        ctx.fillStyle='#f5f1df';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#88a698';ctx.lineWidth=4;ctx.strokeRect(7,7,c.width-14,c.height-14);
        ctx.font='700 150px '+FONT;ctx.fillStyle='#254b47';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(d+' cm',192,88,352);
        const map=ownStock(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;
        const printed=put('stock-wheel-printed-size-'+d,new T.PlaneGeometry(w,2.6),
          ownStock(new T.MeshBasicMaterial({map,toneMapped:false})),x,1.675,4.002);
        const slot=Object.freeze({diameterCm:d,pieces:Object.freeze([...local,plaque,printed]),wheel:clone,plaque,printed});
        slots.push(slot);
        for(const n of slot.pieces){parts.set(n,slot);identity.set(n,{g:n.geometry,m:n.material,map:n.material.map});}
      }
      root.visible=false;
      stock={root,slots,parts,identity};return stock;
    }
    function orientStock(rect){
      stock.root.updateMatrixWorld(true);
      const target=new T.Vector3(-44,11.5,0),dir=new T.Vector3(.015,.14,1).normalize();
      camera.position.copy(target).addScaledVector(dir,80);camera.up.set(0,1,0);camera.lookAt(target);camera.updateMatrixWorld(true);
      let ex=0,ey=0;
      for(const s of stock.slots)for(const n of [s.wheel,s.plaque,s.printed]){
        const b=new T.Box3().setFromObject(n);
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
          const v=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);ex=Math.max(ex,Math.abs(v.x));ey=Math.max(ey,Math.abs(v.y));
        }
      }
      const aspect=rect.width/rect.height,h=Math.max(ey,ex/aspect)*1.08;
      camera.left=-h*aspect;camera.right=h*aspect;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();
      if(shadow)shadow.visible=false;sizeRenderer(rect);
    }
    function stockStamp(n){
      const identity=(stockMode?stock.identity:mountedIdentity).get(n),g=n?.geometry,m=n?.material,
        a=g?.attributes,total=g?.index?.count??a?.position?.count;
      if(!identity||identity.g!==g||identity.m!==m||identity.map!==m?.map||!g?.isBufferGeometry||
        !m?.visible||!m.colorWrite||m.transparent||m.opacity!==1||m.wireframe||!m.depthWrite||!m.depthTest||
        !Number.isSafeInteger(total)||total<=0||total%3||g.drawRange.start!==0||g.drawRange.count<total||
        !n.layers.test(camera.layers))return null;
      for(let x=n;x;x=x.parent)if(!x.visible)return null;
      return {n,g,m,total,index:g.index,iv:g.index?.version,ia:g.index?.array,parent:n.parent,world:n.matrixWorld.clone(),
        attrs:Object.entries(a).map(([k,v])=>[k,v,v.version,v.array,v.count]),ink:[m.version,m.map,m.map?.version,m.map?.offset?.x,m.side,m.color?.getHex()]};
    }
    function sameStock(a){
      const b=a&&stockStamp(a.n);return !!b&&a.g===b.g&&a.m===b.m&&a.total===b.total&&a.index===b.index&&a.iv===b.iv&&a.ia===b.ia&&a.parent===b.parent&&
        a.world.equals(b.world)&&a.ink.every((v,i)=>v===b.ink[i])&&a.attrs.length===b.attrs.length&&a.attrs.every((v,i)=>v.every((x,j)=>x===b.attrs[i][j]));
    }
    function borrowStock(owner,key,make,expected=null){
      const old=owner[key],d=Object.getOwnPropertyDescriptor(owner,key);
      if(typeof old!=='function'||expected&&old!==expected)return null;
      const token={active:true},fn=make(old,token);
      try{Object.defineProperty(owner,key,d&&Object.hasOwn(d,'value')?{...d,value:fn}:{value:fn,writable:true,configurable:true,enumerable:d?.enumerable??false});}
      catch(_){return null;}
      if(owner[key]!==fn)return null;
      return ()=>{token.active=false;if(owner[key]!==fn)return false;
        try{if(d)Object.defineProperty(owner,key,d);else if(!Reflect.deleteProperty(owner,key))return false;return owner[key]===old;}catch(_){return false;}};
    }
    function nativeStock(p,invoke,gl,w,h){
      const restores=[];let valid=gl===stockGL&&!!gl,calls=0,done=0,out;
      const read=(name,self,args)=>{
        try{
          const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[p.ia?.BYTES_PER_ELEMENT],
            full=p.index?name==='drawElements'&&args.length===4&&args[1]===p.total&&args[2]===type&&args[3]===0:
              name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total,
            vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
          return self===gl&&full&&args[0]===gl.TRIANGLES&&sameStock(p)&&renderer.getContext()===gl&&!gl.isContextLost()&&renderer.getRenderTarget()===null&&
            gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST)&&gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)===true&&
            vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===w&&vp[3]===h&&mask?.length===4&&Array.from(mask).every(x=>x===true);
        }catch(_){return false;}
      };
      try{
        if(valid)for(const k of ['drawElements','drawArrays']){
          const restore=borrowStock(gl,k,(old,token)=>function(...a){
            if(!token.active)return old.apply(this,a);calls++;const ok=read(k,this,a),result=old.apply(this,a);if(ok)done++;return result;
          },stockNative.get(k));if(!restore){valid=false;break;}restores.push(restore);
        }out=invoke();
      }finally{for(const restore of restores.reverse())if(!restore())valid=false;}
      return {out,ok:valid&&calls===1&&done===1&&sameStock(p)};
    }
    function drawStock(q,gl,rect){
      stockReceipt=null;const selected=stockMode?[...stock.parts.keys()]:currentWheelParts,
        target=new Map(selected.map(n=>[n,stockStamp(n)])),drawn=new Map(),world=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),
        w=canvas.width,h=canvas.height,frame=renderer.info.render.frame;
      if(gl!==stockGL||!gl){renderer.render(scene,camera);return;}
      const give=borrowStock(renderer,'renderBufferDirect',(old,token)=>function(c,s,g,m,n,part){
        const p=target.get(n),invoke=()=>old.apply(this,arguments);
        if(!token.active||!p||c!==camera||s!==scene||this!==renderer||g!==p.g||m!==p.m||part||!sameStock(p))return invoke();
        const before=renderer.info.render.calls,a=nativeStock(p,invoke,gl,w,h);
        if(a.ok&&renderer.info.render.calls===before+1)drawn.set(n,p);
        return a.out;
      });
      let restored=false;try{renderer.render(scene,camera);}finally{restored=give?.()===true;}
      if(!restored||gl!==renderer.getContext()||gl.isContextLost()||renderer.getRenderTarget()!==null||renderer.info.render.frame<=frame||
        canvas.width!==w||canvas.height!==h||!sameRect([rect.left,rect.top,rect.width,rect.height],rectNow())||
        !world.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix))return;
      stockReceipt={q,gl,w,h,frame:renderer.info.render.frame,box:rectNow(),world,lens,drawn,stockMode,
        buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }
    function stockCurrent(q){
      const r=stockReceipt;
      return !!r&&r.q===q&&apparatus.snapshot===q&&r.stockMode===stockMode&&!dead&&!lost&&!canvas.hidden&&!doc?.hidden&&
        r.gl===renderer.getContext()&&!r.gl.isContextLost()&&renderer.getRenderTarget()===null&&renderer.info.render.frame===r.frame&&
        r.w===canvas.width&&r.h===canvas.height&&r.buffer[0]===r.gl.drawingBufferWidth&&r.buffer[1]===r.gl.drawingBufferHeight&&
        sameRect(r.box,rectNow())&&r.world.equals(camera.matrixWorld)&&r.lens.equals(camera.projectionMatrix);
    }
    const completeStock=slot=>slot.pieces.every(n=>stockReceipt?.drawn.has(n)&&sameStock(stockReceipt.drawn.get(n)));
    function stockReady(q){return stockMode&&stockCurrent(q)&&stock.slots.some(completeStock);}
    function stockPick(q,x,y){
      if(!stockReady(q)||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const [l,t,w,h]=stockReceipt.box;if(x<l||x>l+w||y<t||y>t+h)return null;
      stockRay.setFromCamera(new T.Vector2((x-l)*2/w-1,1-(y-t)*2/h),camera);
      const solids=[];scene.traverseVisible(n=>{if(n.isMesh&&n.material?.visible!==false)solids.push(n);});
      const part=stockRay.intersectObjects(solids,false)[0]?.object,slot=stock.parts.get(part);
      if(!slot||!completeStock(slot))return null;
      const ticket=Object.freeze({diameterCm:slot.diameterCm});stockTickets.set(ticket,{slot,receipt:stockReceipt});return ticket;
    }
    function stockBegin(ticket,before,after){
      const t=stockTickets.get(ticket);
      if(stockTx||!t||!stockReady(before)||t.receipt!==stockReceipt||!completeStock(t.slot)||before.angleDeg!==0||!validSnapshot(after)||
        after.params.diameterCm!==t.slot.diameterCm||after.angleDeg!==0||after.params.mode!==before.params.mode)return null;
      const tx={before,after};stockTx=tx;stockReceipt=null;
      const verified=()=>stockTx===tx&&!stockMode&&stockCurrent(after)&&wheel.userData.radiusCm===after.radiusCm&&wheel.scale.x===after.radiusCm&&
        currentWheelParts.every(n=>stockReceipt.drawn.has(n)&&sameStock(stockReceipt.drawn.get(n)));
      return Object.freeze({verified,commit(){if(!verified())return false;stockTx=null;stockReceipt=null;return true;},
        rollback(){if(stockTx!==tx)return false;stockTx=null;stockReceipt=null;return true;}});
    }
    function render(q,c=FRONT_VIEW,reference=null){
      receipt=null;
      if(dead||lost||renderer.getContext?.()?.isContextLost?.())return false;
      if(!validSnapshot(q))return false;
      const rect=canvas.getBoundingClientRect();if(rect.width<30||rect.height<30)return true;
      if(!apparatus.update(q,reference))return false;
      const r=q.radiusCm,pinned=reference?.reportCm;
      const readRule=(c.readRule==='live'||c.readRule==='saved')&&rect.width>=270&&rect.height>=200,
        fixed=c.wheelGesture;
      stockMode=c.stockMode===true&&q.angleDeg===0&&!readRule&&!fixed;
      if(stockMode){if(!buildStock())return false;if(stock.root.parent!==scene)scene.add(stock.root);stock.root.visible=true;orientStock(rect);}
      else if(stock){stock.root.visible=false;stock.root.removeFromParent();}
      if(!stockMode&&readRule)orientRule(rect,c.readRule==='saved'&&referenceClip.visible?pinned:q.travelCm);
      else if(!stockMode&&(!fixed||!sameRect(fixed.bounds,rectNow())))orient(rect,c,q);
      else if(!stockMode){
        if(!fixed.spin){
          camera.position.copy(fixed.cam.position);
          camera.position.x+=fixed.trackDeg*r*DEG;camera.updateMatrixWorld(true);
        }
        if(shadow){shadow.position.x=q.centerCm.x;shadow.scale.set(r,r,1);}
      }
      scene.updateMatrixWorld(true);
      const before=renderer.info?.render?.frame,gl=renderer.getContext?.();
      if(stockMode||stockTx)drawStock(q,gl,rect);else{stockReceipt=null;renderer.render(scene,camera);}
      if(stockMode){surface=null;drawn=state.ready=false;return !!stockReceipt;}
      const after=canvas.getBoundingClientRect(),report=renderer.info?.render;
      if(lost||renderer.getContext?.()?.isContextLost?.())return false;
      // The computed wheel at a full turn is not proof that its real scene
      // was submitted. Retire the previous pick / recording lease otherwise.
      if(!gl||gl.canvas!==canvas||gl!==renderer.getContext?.()||gl.isContextLost?.()!==false||
         !Number.isFinite(before)||!(report?.frame>before)||!(report?.triangles>0)){
        surface=null;drawn=state.ready=false;return null;
      }
      if(bufferLive()&&!canvas.hidden&&!doc?.hidden&&after.width===rect.width&&after.height===rect.height)
        receipt={q,w:rect.width,h:rect.height};
      // Retain the existing no-record layout/buffer guard. The transient
      // absent drawing above is distinct from a resized visible surface.
      surface=receipt&&!readRule?{q,bounds:[rect.left,rect.top,rect.width,rect.height]}:null;
      drawn=state.ready=!!receipt;state.contextLost=false;state.mode=q.params.mode;state.travelCm=q.travelCm;
      return true;
    }
    const anchors={wheel,mark,contact,zero:begin,pointer:finger};
    function project(key){
      if(!drawn||dead||lost||!Object.hasOwn(anchors,key))return null;
      const rect=canvas.getBoundingClientRect();if(rect.width<30||rect.height<30)return null;
      const n=anchors[key],point=new T.Vector3();
      if(key==='mark')point.set(0,apparatus.faceMarkWitness,camera.position.z<0?-FACE_MARK_Z:FACE_MARK_Z);
      n.localToWorld(point).project(camera);
      return {x:rect.left+(1+point.x)*rect.width*.5,y:rect.top+(1-point.y)*rect.height*.5,
        visible:Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=1};
    }
    function lose(e){e.preventDefault?.();receipt=null;stockReceipt=null;lost=true;state.contextLost=true;drawn=state.ready=false;}
    function restore(){receipt=null;lost=false;state.contextLost=false;priorSize=null;}
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',restore);
    function dispose(){
      if(dead)return;receipt=null;dead=true;drawn=state.ready=false;
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',restore);
      for(const a of stockAssets)a.dispose?.();stockAssets.clear();stock?.root.removeFromParent();stockReceipt=null;stockTx=null;
      apparatus.dispose({detach:false});renderer.dispose?.();
    }
    return Object.freeze({render,project,observation,beginWheel,wheelAngle,edgePressure,followWheel,gripReady:g=>available(g.bounds),stockReady,stockPick,stockBegin,dispose,get stageState(){return Object.freeze({...state,framing:framing?.slice()||null});}});
  }
  return Object.freeze({createStage,createApparatus,FRONT_VIEW,CM_PER_WORLD:1});
});
