/* Virtual ideal-transformer display. The copper loops represent groups of 25 turns, not wiring instructions. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(root);
  else root.TurnsRatioStage=factory(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT=Object.freeze({azimuth:0,elevation:24,zoom:1});
  const DEFAULT=Object.freeze({azimuth:345,elevation:24,zoom:1});
  const LAYERS=16,MAX_GROUPS=16,TURNS_PER_GROUP=25,COIL_STEPS=64,COIL_SIDES=9;
  const CORE_Y=2.75,LEG_X=2.62,DEFAULT_FONT='"Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
  const finite=(v,f)=>Number.isFinite(v)?v:f;
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const displayVoltage=v=>Number.isFinite(v)?v.toFixed(2):'—';

  // The virtual apparatus owns its original geometry and coordinate system.
  // Only the independent-page wrapper below owns a renderer or canvas.
  function buildApparatus(T,{parent,document:doc,orbit,maxAnisotropy=()=>1,standalone=false}={}){
    if(!T?.OrthographicCamera||!parent?.isObject3D||!orbit?.pose||typeof maxAnisotropy!=='function'||
       standalone&&!parent.isScene)return null;
    const scene=parent;
    const camera=new T.OrthographicCamera(-10,10,6,-6,.1,160);
    camera.name='transformer-orbit-camera';
    const disposed=new Set(),cache=new Map();
    function material(color,alt={}){
      const m=new T.MeshStandardMaterial({color,roughness:.42,metalness:.16,...alt});
      disposed.add(m);return m;
    }
    function at(o,pos){if(pos)o.position.set(...pos);return o;}
    function group(name,parent,pos){
      const g=at(new T.Group(),pos);g.name=name;parent.add(g);return g;
    }
    function mesh(name,parent,geo,mat,p){
      const o=at(new T.Mesh(geo,mat),p);o.name=name;parent.add(o);
      disposed.add(geo);return o;
    }
    function contour(TPath,w,h,r){
      const c=new TPath(),x=w/2,y=h/2;r=Math.min(x*.93,y*.93,r);
      c.moveTo(-x+r,-y);c.lineTo(x-r,-y);c.quadraticCurveTo(x,-y,x,-y+r);
      c.lineTo(x,y-r);c.quadraticCurveTo(x,y,x-r,y);
      c.lineTo(-x+r,y);c.quadraticCurveTo(-x,y,-x,y-r);
      c.lineTo(-x,-y+r);c.quadraticCurveTo(-x,-y,-x+r,-y);
      return c;
    }
    function rounded(w,h,d,r){
      const key=[w,h,d,r].join('|');
      if(cache.has(key))return cache.get(key);
      const b=Math.min(r*.27,d*.22,h*.18);
      const g=new T.ExtrudeGeometry(contour(T.Shape,w-2*b,h-2*b,r-b),{depth:d-2*b,bevelEnabled:true,
        bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:7,steps:1});
      g.translate(0,0,-(d-2*b)/2);cache.set(key,g);return g;
    }
    function hollow(ow,oh,iw,ih,r,innerR,depth){
      const form=contour(T.Shape,ow,oh,r);
      form.holes.push(contour(T.Path,iw,ih,innerR));
      const m=new T.ExtrudeGeometry(form,{depth,bevelEnabled:false,curveSegments:7,steps:1});
      m.translate(0,0,-depth*.5);disposed.add(m);return m;
    }
    const box=(name,par,w,h,d,r,m,...p)=>mesh(name,par,rounded(w,h,d,r),m,p);
    const pin=(name,par,r,h,m,p,seg=24)=>mesh(name,par,new T.CylinderGeometry(r,r,h,seg),m,p);
    // Surface finishes only: the real rolled faces and stamped cut edges
    // use two zones of one deterministic atlas, without extra steel sheets.
    // This subtle material variation is illustrative, not an iron-loss model.
    function sheetFinish(){
      const image=doc?.createElement?.('canvas');if(!image||!T.CanvasTexture)return null;
      image.width=512;image.height=256;
      const ctx=image.getContext?.('2d');if(!ctx?.createImageData||!ctx.putImageData)return null;
      const data=ctx.createImageData(image.width,image.height);
      const byte=x=>Math.round(Math.max(0,Math.min(255,x)));
      const hash=(x,y)=>{let a=Math.imul(x+173,1597334677)^Math.imul(y+97,3812015801);a^=a>>>13;a=Math.imul(a,1274126177);return ((a^a>>>16)>>>0)/4294967295;};
      for(let y=0;y<256;y++)for(let x=0;x<512;x++){
        const edge=x>=384,t=x/384,phase=Math.sin(y*.18+t*.72),row=hash(0,y)-.5;
        // A broad face has fine, low-contrast directionality; the exposed
        // thickness is brighter neutral steel with a quiet cut-edge band.
        const w=(x-384)/127,cut=Math.sin(Math.PI*Math.max(0,Math.min(1,w)));
        const v=edge?3.8*cut+2.8*Math.sin(w*44+y*.014)+1.5*(hash(x,y)-.5):
          1.7*phase+2.4*row+1.2*Math.sin(y*.51+t*.29)+1.3*(hash(x,y)-.5);
        const base=edge?[155,165,165]:[121,130,131],i=(y*512+x)*4;
        for(let k=0;k<3;k++)data.data[i+k]=byte(base[k]+v);
        data.data[i+3]=255;
      }
      ctx.putImageData(data,0,0);
      const t=new T.CanvasTexture(image);t.colorSpace=T.SRGBColorSpace;t.wrapT=T.RepeatWrapping;
      t.anisotropy=Math.min(4,maxAnisotropy());disposed.add(t);return t;
    }
    const sheetMap=sheetFinish(),steelTints=[0xf1f2f2,0xffffff,0xf4f7f6,0xfdfefe];
    const matSteel=[0x75868a,0x849495,0x788b8d,0x839496].map((color,i)=>
      material(sheetMap?steelTints[i]:color,{roughness:.34,metalness:.54,...(sheetMap?{map:sheetMap}:{})}));
    const steelEnd=material(0x9aa7a5,{roughness:.32,metalness:.57});
    const brushed=material(0xaebcaf,{roughness:.37,metalness:.44});
    const brass=material(0xad8050,{roughness:.35,metalness:.37});
    const porcelain=material(0xf3eddb,{roughness:.44,metalness:.08});
    const seat=material(0xd8d6ba,{roughness:.52,metalness:.10});
    const graphite=material(0x586f66,{roughness:.45,metalness:.27});
    const rubber=material(0x52695e,{roughness:.74,metalness:.01});
    const amber=material(0xba612f,{roughness:.33,metalness:.39,emissive:0x291205,emissiveIntensity:.10});
    const turquoise=material(0x448e86,{roughness:.35,metalness:.35,emissive:0x09251f,emissiveIntensity:.08});
    const primaryInsulator=material(0xe3bc91,{roughness:.49,metalness:.07});
    const secondaryInsulator=material(0xaac8b8,{roughness:.45,metalness:.09});
    const insetPrimary=material(0x62786c,{roughness:.39,metalness:.25});
    const insetSecondary=material(0x547876,{roughness:.39,metalness:.25});
    const lampOff=material(0x718c79,{roughness:.56,metalness:.02});
    const lampOn=material(0xafca72,{roughness:.32,metalness:.14,emissive:0x486123,emissiveIntensity:.32});

    if(standalone){
      scene.add(new T.HemisphereLight(0xfffae9,0xb6cfc0,2.06));
      for(const [color,power,x,y,z] of [[0xfff0d5,2.60,-5,10,7],[0xe2f7ff,1.24,7,6,-6],[0xe2fff6,.43,0,-6,3]]){
        const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
      }
    }
    // Shared geometry is measured before mounting, in the exact donor units.
    const model=standalone?group('transformer-instrument',scene):new T.Group();
    model.name='transformer-instrument';
    const base=group('transformer-open-chassis',model);
    // Open base with crossbars: genuine underside of core and meters is examinable.
    for(const z of [-2.22,2.23]){
      box('transformer-chassis-length',base,15.55,.32,.34,.149,porcelain,0,-.14,z);
      box('transformer-chassis-edge-inlay',base,15.10,.049,.045,.021,brass,0,-.05,z+(z<0?-.173:.173));
    }
    for(const x of [-7.66,7.66])box('transformer-chassis-end',base,.35,.32,4.47,.149,porcelain,x,-.14,0);
    const wirewayY=-.11,wirewayHeight=.16,rearWirewayZ=-.94;
    for(const z of [rearWirewayZ,.97])box('transformer-chassis-wireway-rail',base,15.28,wirewayHeight,.23,.076,brushed,0,wirewayY,z);
    for(const x of [-6.30,-3.09,3.09,6.30])box('transformer-chassis-bottom-brace',base,.19,.14,4.22,.063,brushed,x,-.182,0);
    // Each rubber foot is held by a captive stud through a real corner gusset.
    // The opening stays clear: four small diagonal plates, not an opaque deck.
    const footTop=-.405+.23/2,capBottom=.001-.038/2,plateLo=footTop-.003,plateHi=capBottom+.003;
    const ear=new T.Shape();
    ear.moveTo(-.720,-.265);ear.lineTo(.257,-.265);ear.quadraticCurveTo(.302,-.265,.302,-.219);
    ear.lineTo(.302,.790);ear.quadraticCurveTo(.302,.827,.275,.802);
    ear.lineTo(-.741,-.216);ear.quadraticCurveTo(-.777,-.250,-.720,-.265);ear.closePath();
    const bore=new T.Path();bore.absarc(0,0,.038,0,2*Math.PI,true);ear.holes.push(bore);
    const cornerPlate=new T.ExtrudeGeometry(ear,{depth:plateHi-plateLo,bevelEnabled:false,curveSegments:12});
    cornerPlate.rotateX(-Math.PI/2);
    for(const x of [-7.36,7.36])for(const z of [-1.96,1.96]){
      box('transformer-chassis-foot',base,.42,.23,.47,.108,rubber,x,-.405,z);
      mesh('transformer-chassis-corner-plate',base,cornerPlate,brushed,[x,plateLo,z]).scale.set(Math.sign(x),1,Math.sign(z));
      // Short molded-in anchorage to the foot; no metal plug fills the plate bore.
      const studLo=footTop-.034,studHi=capBottom+.006;
      pin('transformer-chassis-foot-stud',base,.032,studHi-studLo,brushed,[x,(studLo+studHi)*.5,z],24);
      pin('transformer-chassis-fastener',base,.058,.038,brass,[x,.001,z],18);
    }
    const core=group('transformer-laminated-core',model,[0,CORE_Y,0]);
    core.userData.laminations=LAYERS;
    core.userData.topology='one-shared-rectangular-window';
    const coreHeight=4.58,plate=hollow(6.38,coreHeight,4.10,2.92,.27,.15,.083);
    if(sheetMap){
      // Existing non-indexed ExtrudeGeometry groups are the exact two face
      // planes and the perimeter joining them. Paint their actual UVs only.
      const p=plate.attributes.position,uv=plate.attributes.uv;
      for(const g of plate.groups)for(let i=g.start;i<g.start+g.count;i+=3){
        const v=[];
        for(let j=i;j<i+3;j++){
          const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
          if(g.materialIndex===0)uv.setXY(j,(6+372*(x/6.38+.5))/512,(6+244*(y/coreHeight+.5))/256);
          else v.push(Math.atan2(y/coreHeight,x/6.38)/(Math.PI*2));
        }
        if(v.length===3)for(let k=0;k<3;k++){
          const a=v[0]+((v[k]-v[0]+1.5)%1)-.5,z=p.getZ(i+k);
          uv.setXY(i+k,(390+116*(z/.083+.5))/512,a);
        }
      }
      uv.needsUpdate=true;
    }
    for(let i=0;i<LAYERS;i++){
      const o=mesh('transformer-core-lamination-'+(i+1),core,plate,matSteel[i%matSteel.length],[0,0,(i-7.5)*.096]);
      o.userData.layer=i+1;
    }
    // Seat the existing core feet and shims without moving the steel,
    // windings or leads. Small overlaps keep the two real joints closed.
    const coreFootLow=.09,coreFootHigh=CORE_Y-coreHeight*.5+.004,
      shimLow=wirewayY+wirewayHeight*.5-.004,shimHigh=.156;
    for(const x of [-LEG_X,LEG_X]){
      box('transformer-laminated-core-foot',model,1.29,coreFootHigh-coreFootLow,1.86,.165,graphite,x,(coreFootHigh+coreFootLow)*.5,0);
      box('transformer-core-foot-shim',model,1.41,shimHigh-shimLow,1.94,.052,brushed,x,(shimHigh+shimLow)*.5,0);
      for(const z of [-.86,.86])pin('transformer-core-hold-down-fastener',model,.077,.045,brass,[x,.471,z],18);
    }
    // End keepers sit on the outer yoke, not across the view through the window.
    for(const x of [-2.55,2.55]){
      box('transformer-yoke-saddle',core,.64,.204,1.59,.097,steelEnd,x,2.305,0);
      for(const z of [-.51,.51])pin('transformer-yoke-fastener',core,.065,.056,brass,[x,2.421,z],18);
    }

    // The meridian is a true rounded rectangle in x-z, closed around one side of the steel core.
    // Compact parametric perimeter: constant section and no interpolation across the central leg.
    function coilCurve(a,b,r){
      const flatX=2*(a-r),flatZ=2*(b-r),quarter=Math.PI*r*.5,L=2*flatX+2*flatZ+4*quarter;
      class RectangularLoop extends T.Curve {
        getPoint(t, out=new T.Vector3()){
          let s=((t%1+1)%1)*L;
          const seg=(width,straight,turn)=>{
            if(s<=width){straight(s);return true;}s-=width;
            if(s<=quarter){turn((s/quarter)*Math.PI*.5);return true;}s-=quarter;
            return false;
          };
          if(seg(flatX,v=>out.set(-a+r+v,0,-b),u=>out.set(a-r+r*Math.sin(u),0,-b+r-r*Math.cos(u))))return out;
          if(seg(flatZ,v=>out.set(a,0,-b+r+v),u=>out.set(a-r+r*Math.cos(u),0,b-r+r*Math.sin(u))))return out;
          if(seg(flatX,v=>out.set(a-r-v,0,b),u=>out.set(-a+r-r*Math.sin(u),0,b-r+r*Math.cos(u))))return out;
          if(seg(flatZ,v=>out.set(-a,0,b-r-v),u=>out.set(-a+r-r*Math.cos(u),0,-b+r-r*Math.sin(u))))return out;
          return out.set(-a+r,0,-b);
        }
      }
      return new RectangularLoop();
    }
    const section=coilCurve(.842,1.048,.294);
    // One long open conductor per bobbin. A group is one compressed visible
    // helical turn representing 25 electrical turns, not a separate shorted loop.
    function windingPath(phase){
      return new class extends T.Curve {
        getPoint(u,out=new T.Vector3()){
          section.getPoint(phase+u*MAX_GROUPS,out);
          out.y=1.642+.142*u*MAX_GROUPS;return out;
        }
        getPointAt(u,out){return this.getPoint(u,out);}
        getTangentAt(u,out){return this.getTangent(u,out);}
      }();
    }
    const flangeY=[1.494,4.047],flangeDepth=.108,foot=flangeY[0]+flangeDepth*.5;
    // The top flange belongs to the insulating sleeve, not to the winding
    // or to the steel floating inside the bore. Keep the lower seat fixed.
    const shoulder=flangeY[1]-flangeDepth*.5+.004;
    // Seat each turn on the front and back flats. The nine-sided wire's
    // inner surface lies at |z| = .992 to .9954. Relieve the corners and
    // retain side clearance for the two lead splices and the original bore.
    const sleeveGeo=hollow(1.53,1.992,1.28,1.62,.296,.096,shoulder-foot);
    const rimGeo=hollow(1.79,2.21,1.28,1.62,.25,.096,flangeDepth);
    function coil(side,x,wire,insulator){
      const support=group('transformer-'+side+'-bobbin',model,[x,0,0]);
      const body=mesh('transformer-'+side+'-insulating-sleeve',support,sleeveGeo,insulator,[0,(foot+shoulder)*.5,0]);
      body.rotation.x=-Math.PI/2;
      for(const y of flangeY){
        const flange=mesh('transformer-'+side+'-flange',support,rimGeo,insulator,[0,y,0]); flange.rotation.x=-Math.PI/2;
      }
      // The free bore has clearance on all four sides: the spool cannot
      // support itself by friction. Two insulating feet bear on the lower
      // yoke (not on the copper). Rear/front pads straddle five steel sheets.
      const toward=x<0?1:-1,lowerBottom=flangeY[0]-flangeDepth*.5,
        footBottom=CORE_Y-2.92/2-.006,seatTop=lowerBottom+.006;
      for(const z of [-.476,.476])box('transformer-'+side+'-bobbin-yoke-seat',support,.27,seatTop-footBottom,.46,.024,insulator,
        toward*.766,(seatTop+footBottom)/2,z);
      // The teaching slider is an INSULATED model controller, not a metal
      // tap or an addition to either electrical circuit. It detents once per
      // 50 actual / two pictured turns. It shares the real spool shoulders.
      const track=group('transformer-'+side+'-turns-guide',support,[toward*1.06,0,.685]);
      const runLow=flangeY[0],runHigh=flangeY[1];
      for(const y of flangeY){
        // The top ear sits above the 400-turn collar, within the actual flange.
        box('transformer-'+side+'-guide-ear',support,.38,.044,.228,.018,insulator,
          toward*.948,y+(y===runHigh?.033:0),.685);
      }
      box('transformer-'+side+'-guide-spine',track,.110,runHigh-runLow+.04,.182,.026,graphite,0,(runLow+runHigh)/2,0);
      // A real guide sleeve surrounds the spine with clearance; an opaque
      // solid block clipping through a rendered guide is not a moving part.
      const handle=group('transformer-'+side+'-turns-carriage',track,[0,0,0]);
      const collar=mesh('transformer-'+side+'-turns-slide-sleeve',handle,
        hollow(.294,.345,.132,.203,.036,.024,.26),insulator);
      collar.rotation.x=-Math.PI/2;
      const paddle=box('transformer-'+side+'-insulated-thumb',handle,.706,.374,.186,.081,insulator,
        toward*.225,0,.228);
      for(const h of [-.075,0,.075])box('transformer-'+side+'-thumb-rib',handle,.399,.021,.023,.008,
        graphite,toward*.225,h,.323);
      // Fixed graduated rail and moving index share the actual helix ordinates.
      // This is the insulated teaching mechanism's scale, not another voltmeter.
      const centreY=(windingPath(0).getPointAt(4/MAX_GROUPS).y+windingPath(0).getPointAt(1).y)*.5;
      const plW=.82,plH=2.015;
      box('transformer-'+side+'-turns-scale-body',track,plW+.022,plH+.04,.091,.035,insulator,toward*.573,centreY,-.092);
      for(const y of [centreY-plH*.503,centreY+plH*.503])
        box('transformer-'+side+'-turns-scale-cleat',track,.381,.027,.106,.010,graphite,toward*.155,y,-.086);
      const scaleFace=face('transformer-'+side+'-turns-scale',track,plW,plH,288,708,[toward*.573,centreY,-.044]);
      if(scaleFace.ctx){
        const c=scaleFace.ctx;c.fillStyle='#e6eddf';c.fillRect(0,0,288,708);
        c.fillStyle='#37584c';
        for(let j=0;j<7;j++){
          const n=100+50*j,yy=708*(.5-(windingPath(0).getPointAt((n/TURNS_PER_GROUP)/MAX_GROUPS).y-centreY)/plH),
            major=j%2===0,tip=toward===1?142:146,len=major?38:21;
          c.fillRect(toward===1?tip:tip-len,yy-2.4,len,4.8);
          if(major)text(c,String(n),toward===1?281:7,yy+26,56,'#274b42',800,toward===1?'right':'left',65);
        }
        scaleFace.tex.needsUpdate=true;
      }
      // The old black mark sat .367 in front of the printed scale.
      // Tilting the same winding made its projected tip read another
      // detent (or even two). Seat the index just in front of the scale
      // and join it to the real insulated thumb with a narrow return.
      // The point projects past the thumb edge; its Y remains the exact
      // helix detent, and the entire arm moves only with this carriage.
      box('transformer-'+side+'-turns-index-return',handle,.036,.032,.185,.008,insulator,
        toward*.535,0,.0675);
      box('transformer-'+side+'-turns-index-link',handle,.105,.026,.018,.005,graphite,
        toward*.5775,0,-.031);
      const point=new T.Shape();
      point.moveTo(-toward*.095,0);point.lineTo(toward*.10,-.028);
      point.lineTo(toward*.10,.028);point.closePath();
      const indexGeo=new T.ExtrudeGeometry(point,{depth:.012,bevelEnabled:false});
      mesh('transformer-'+side+'-turns-index',handle,indexGeo,graphite,[toward*.68,0,-.030]);
      handle.userData.isTurnsGrip=side;
      const g=group('transformer-'+side+'-winding',model,[x,0,0]);
      g.userData.side=side;g.userData.turnsPerGroup=TURNS_PER_GROUP;
      const path=windingPath(x<0?.879:.277);
      const geometry=new T.TubeGeometry(path,COIL_STEPS*MAX_GROUPS,.056,COIL_SIDES,false);
      const winding=mesh('transformer-'+side+'-helical-conductor',g,geometry,wire);
      winding.userData.indicesPerGroup=COIL_STEPS*COIL_SIDES*6;
      return{side,g,path,winding,wire,handle,track,count:0,leads:[],splices:[]};
    }
    const primary=coil('primary',-LEG_X,amber,primaryInsulator);
    const secondary=coil('secondary',LEG_X,turquoise,secondaryInsulator);
    function applyTurns(node,count){
      if(node.count!==count){
        node.winding.geometry.setDrawRange(0,count*node.winding.userData.indicesPerGroup);
        node.count=count;node.handle.position.y=node.path.getPointAt(count/MAX_GROUPS).y;updateLeads(node);
      }
      node.g.userData.groups=count;
      node.g.userData.turns=count*TURNS_PER_GROUP;
    }

    // Keep standard font weights: fixed instrument glyphs must fit in their
    // authored pixel bands, including native Canvas and CJK fallback.
    function text(ctx,s,x,y,sz,c,weight=800,align='left',max){
      ctx.fillStyle=c;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.font=weight+' '+sz+'px '+DEFAULT_FONT;
      if(max)ctx.fillText(s,x,y,max);else ctx.fillText(s,x,y);
    }
    function face(name,p,w,h,px,py,pos){
      let tex,ctx;
      const data=doc?.createElement?.('canvas');
      if(data){
        data.width=px;data.height=py;ctx=data.getContext('2d');
        if(ctx){tex=new T.CanvasTexture(data);tex.colorSpace=T.SRGBColorSpace;
          tex.anisotropy=Math.min(6,maxAnisotropy()||1);disposed.add(tex);}
      }
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0xa4b9a8,toneMapped:false});
      disposed.add(m);
      return {node:mesh(name,p,new T.PlaneGeometry(w,h),m,pos),ctx,tex,last:null};
    }
    // Recess the seven existing rear grille marks into the real tilted
    // enclosure. Preserve every original shell triangle except its flat
    // rear cap; a blind dark seat models depth, not simulated ventilation.
    const ventXs=[-1.22,-.81,-.40,.01,.42,.83,1.24],ventY=-.26,ventDepth=.086;
    const ventShape=contour(T.Shape,.197,.056,.025);
    const ventOutline=ventShape.getPoints(7);
    if(ventOutline[0].equals(ventOutline.at(-1)))ventOutline.pop();
    const ventFloorGeometry=new T.ShapeGeometry(ventShape,7);
    ventFloorGeometry.rotateY(Math.PI);
    let rearGrille=null;
    function recessRear(plain){
      if(rearGrille)return rearGrille;
      plain.computeBoundingBox();
      const back=plain.boundingBox.min.z,base=plain.parameters.shapes.clone(),
        pp=plain.attributes.position,nn=plain.attributes.normal,tt=plain.attributes.uv,pos=[],norm=[],uv=[];
      function vertex(x,y,z,nx,ny,nz,u=x,v=y){
        pos.push(x,y,z);norm.push(nx,ny,nz);uv.push(u,v);
      }
      for(let i=0;i<pp.count;i+=3){
        if([0,1,2].every(j=>Math.abs(pp.getZ(i+j)-back)<1e-7&&nn.getZ(i+j)<-.999))continue;
        for(let j=0;j<3;j++){
          const k=i+j;vertex(pp.getX(k),pp.getY(k),pp.getZ(k),nn.getX(k),nn.getY(k),nn.getZ(k),tt.getX(k),tt.getY(k));
        }
      }
      for(const x of ventXs)base.holes.push(new T.Path(ventOutline.map(p=>new T.Vector2(p.x+x,p.y+ventY))));
      const cap=new T.ShapeGeometry(base,7),capPos=cap.attributes.position,capIndex=cap.index;
      for(let i=0;i<capIndex.count;i+=3)for(const k of [i,i+2,i+1]){
        const j=capIndex.getX(k);vertex(capPos.getX(j),capPos.getY(j),back,0,0,-1);
      }
      cap.dispose();
      for(const x of ventXs)for(let i=0;i<ventOutline.length;i++){
        const a=ventOutline[i],b=ventOutline[(i+1)%ventOutline.length],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        if(d<1e-9)continue;
        const p=[a.x+x,a.y+ventY,back],q=[b.x+x,b.y+ventY,back],
          r=[b.x+x,b.y+ventY,back+ventDepth],s=[a.x+x,a.y+ventY,back+ventDepth];
        for(const v of [p,r,q,p,s,r])vertex(...v,-dy/d,dx/d,0);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.computeBoundingBox();geo.computeBoundingSphere();
      disposed.add(geo);rearGrille=geo;return geo;
    }
    function meter(side,x,shell,accent,caption){
      const g=group('transformer-'+side+'-meter',model,[x,0,.31]);
      g.userData.side=side;
      const shoeY=.131,shoeHeight=.232,shoeBottom=shoeY-shoeHeight*.5,shoeTop=shoeY+shoeHeight*.5;
      box('transformer-meter-shoe',g,3.30,shoeHeight,2.12,.111,porcelain,0,shoeY,-.065);
      // Seat each instrument on both wireway rails. The rear saddles reach
      // back to the rail where the existing shorter porcelain shoe cannot.
      const railTop=wirewayY+wirewayHeight*.5,padLow=railTop-.006,padHigh=shoeBottom+.006;
      const legLow=shoeTop-.008,legHigh=.737+.866*.5;
      for(const x of [-.99,.99]){
        for(const z of [-.85,.97])
          box('transformer-meter-rail-saddle',g,.46,padHigh-padLow,.34,.053,brushed,x,(padLow+padHigh)*.5,z-g.position.z);
        box('transformer-meter-strut',g,.263,legHigh-legLow,.815,.126,graphite,x,(legHigh+legLow)*.5,-.328);
        pin('transformer-meter-foot-pin',g,.06,.032,brass,[x,shoeTop+.010,.682],18);
      }
      const head=group('transformer-meter-tilted-housing',g,[0,1.96,-.11]);
      head.rotation.x=-.175;
      const rear=box('transformer-meter-rear',head,3.36,2.00,.66,.233,shell,0,0,-.192);
      const plainRear=rear.geometry;
      rear.geometry=recessRear(plainRear);
      box('transformer-meter-lacquered-face',head,3.36,2.00,.265,.222,porcelain,0,0,.251);
      box('transformer-meter-black-bezel',head,2.94,1.49,.087,.15,graphite,0,.079,.421);
      box('transformer-meter-display-seat',head,2.77,1.33,.041,.113,shell,0,.079,.473);
      const glass=face('transformer-'+side+'-display',head,2.69,1.25,648,300,[0,.079,.497]);
      const indicator=pin('transformer-meter-indicator',head,.051,.027,lampOff,[1.116,-.762,.395],22);
      indicator.rotation.x=Math.PI/2;
      box('transformer-meter-contact-free-label',head,1.06,.08,.027,.039,accent,-.588,-.757,.398);
      for(const x of ventXs)
        mesh('transformer-meter-rear-vent',head,ventFloorGeometry,rubber,
          [x,ventY,rear.position.z+plainRear.boundingBox.min.z+ventDepth]);
      return{g,head,glass,indicator,side,caption};
    }
    const left=meter('primary',-5.72,insetPrimary,amber,'原线圈');
    const right=meter('secondary',5.72,insetSecondary,turquoise,'副线圈');
    // Leads are visual circuit topology, not terminal-wiring controls.
    // Both meter posts face the back, independently of the front display.
    const primaryShade=material(0x854627,{roughness:.46,metalness:.08});
    const secondaryShade=material(0x23615e,{roughness:.45,metalness:.08});
    function meterNodes(m){
      const primarySide=m.side==='primary',socketY=primarySide?.735:.424;
      box('transformer-meter-rear-terminal-block',m.g,2.12,primarySide?.714:.38,.43,.073,
        porcelain,0,primarySide?.478:.32,-1.29);
      return [-1,1].map((side,i)=>{
        const x=m.g.position.x+.75*side*(primarySide?-1:1);
        const post=pin('transformer-'+m.side+'-meter-node-'+i,m.g,.095,.183,brass,[x-m.g.position.x,socketY,-1.55],20);
        post.rotation.x=Math.PI/2;
        return new T.Vector3(x,socketY,-1.24);
      });
    }
    const primaryMeterNodes=meterNodes(left),secondaryMeterNodes=meterNodes(right);
    const ac=group('transformer-ac-source',model,[-5.72,0,-1.69]);
    const acFootY=.059,acFootHeight=.105,acFootTop=acFootY+acFootHeight*.5;
    box('transformer-ac-source-foot',ac,2.38,acFootHeight,.95,.05,brushed,0,acFootY,-.04);
    // The original outside rail supports only the rear edge of the foot.
    // Two recessed saddles carry its inboard end to the existing wireway
    // rail, with captive fasteners clear of the housing and both AC posts.
    const saddleLo=wirewayY+wirewayHeight*.5-.006,saddleHi=acFootY-acFootHeight*.5+.006,
      saddleBack=ac.position.z+.208,saddleFront=rearWirewayZ+.079,fastenerZ=.366;
    for(const x of [-.56,.56]){
      box('transformer-ac-inboard-saddle',base,.286,saddleHi-saddleLo,saddleFront-saddleBack,.039,brushed,
        ac.position.x+x,(saddleLo+saddleHi)*.5,(saddleBack+saddleFront)*.5);
      pin('transformer-ac-foot-fastener-shank',ac,.033,acFootTop-saddleHi+.008,steelEnd,
        [x,(acFootTop+saddleHi-.008)*.5,fastenerZ],18);
      pin('transformer-ac-foot-fastener-head',ac,.049,.022,brushed,[x,acFootTop+.007,fastenerZ],20);
    }
    box('transformer-ac-source-housing',ac,2.25,.36,.63,.093,insetPrimary,0,.282,0);
    box('transformer-ac-source-top',ac,2.18,.064,.59,.029,porcelain,0,.465,0);
    const acNodes=[.54,-.54].map((x,i)=>{
      pin('transformer-ac-node-seat-'+i,ac,.121,.062,primaryInsulator,[x,.512,0],22);
      pin('transformer-ac-node-'+i,ac,.083,.109,brass,[x,.589,0],22);
      return new T.Vector3(x+ac.position.x,.589,ac.position.z);
    });
    const acMark=new T.CatmullRomCurve3([[-.31,.505,-.017],[-.15,.505,-.103],[0,.505,-.017],
      [.15,.505,.069],[.31,.505,-.017]].map(p=>new T.Vector3(...p)));
    mesh('transformer-ac-wave-plate',ac,new T.TubeGeometry(acMark,24,.029,8,false),graphite);
    // Low-voltage teaching selector, fixed to the end of the *existing* source:
    // the cheek overlaps its die-cast housing. No extra winding or hidden contact.
    box('transformer-voltage-side-cheek',ac,1.18,.27,1.09,.075,insetPrimary,-1.45,.292,-.031);
    const dial=group('transformer-voltage-selector',ac,[-1.52,.437,-.031]);
    pin('transformer-voltage-annulus',dial,.489,.064,brushed,[0,.013,0],64);
    pin('transformer-voltage-porcelain',dial,.458,.032,porcelain,[0,.047,0],64);
    for(const z of [-.414,.414])pin('transformer-voltage-retaining-screw',dial,.028,.013,brass,[-.153,.063,z],12);
    const step=55*Math.PI/180, selectorAngles=[-step,0,step],dialInk=[];
    function ink(x0,z0,x1,z1,w){
      const len=Math.hypot(x1-x0,z1-z0),nx=-(z1-z0)/len*w/2,nz=(x1-x0)/len*w/2;
      const a=[x0+nx,z0+nz],b=[x1+nx,z1+nz],c=[x1-nx,z1-nz],d=[x0-nx,z0-nz];
      for(const p of [a,b,c,a,c,d])dialInk.push(p[0],.0637,p[1]);
    }
    // Fixed ceramic dial carries three real 2/4/6 marks, not a second display.
    const seg=[[-1,-1,1,-1],[1,-1,1,0],[1,0,1,1],[-1,1,1,1],[-1,0,-1,1],[-1,-1,-1,0],[-1,0,1,0]];
    for(const [i,t] of selectorAngles.entries()){
      const dx=Math.sin(t),dz=-Math.cos(t),x=.405*dx,z=.405*dz;
      ink(dx*.272,dz*.272,dx*.327,dz*.327,.012);
      // In the actual 69° connection view the raised selector fin eclipses
      // the lower right of its central 4. Move only that fired numeral
      // beside its own fixed graduation; the true radial ticks, rotor,
      // stroke sizes and ceramic surface remain where they were.
      const labelX=x+(i===1?.10:0),labelZ=z+(i===1?.025:0);
      for(const j of [[0,1,6,4,3],[5,6,1,2],[0,5,6,4,3,2]][i]){
        const [a,b,c,d]=seg[j];ink(labelX+a*.027,labelZ+b*.044,labelX+c*.027,labelZ+d*.044,.011);
      }
    }
    const inscription=new T.BufferGeometry();inscription.setAttribute('position',new T.Float32BufferAttribute(dialInk,3));inscription.computeVertexNormals();
    mesh('transformer-voltage-fired-graduation',dial,inscription,graphite);
    pin('transformer-voltage-bushing-flange',dial,.151,.054,brass,[0,.088,0],40);
    // Shaft runs inside the closed bore with 0.006 nominal radial clearance;
    // the lower skirt rests on its flange, the cover seats on its upper rim.
    pin('transformer-voltage-fixed-shaft',dial,.079,.162,brass,[0,.117,0],32);
    const rotor=group('transformer-voltage-rotor',dial,[0,.165,0]),prof=[
      [.090,-.056],[.202,-.054],[.235,-.032],[.245,-.015],[.243,.059],[.212,.083],[.186,.091],[.085,.091],[.085,-.056],[.090,-.056]];
    const gripGeo=new T.LatheGeometry(prof.map(p=>new T.Vector2(...p)),96),attr=gripGeo.attributes.position;
    for(let i=0;i<attr.count;i++){const x=attr.getX(i),z=attr.getZ(i),r=Math.hypot(x,z);
      if(r>.22){const k=1-.064*(.5+.5*Math.cos(24*Math.atan2(x,z)))**2;attr.setXYZ(i,x*k,attr.getY(i),z*k);}}
    gripGeo.computeVertexNormals();mesh('transformer-voltage-knurled-skirt',rotor,gripGeo,rubber);
    pin('transformer-voltage-top-cap',rotor,.179,.020,insetPrimary,[0,.091,0],48);
    box('transformer-voltage-thumb-fin',rotor,.128,.119,.443,.033,graphite,0,.148,-.060);
    box('transformer-voltage-pointer-inlay',rotor,.026,.010,.184,.005,porcelain,0,.207,-.167);
    // The source's isolated model-power rocker is mounted on its opposite
    // cheek, away from the two posts and the voltage-selector sweep.
    // It represents the existing virtual on/off setting, not a mains circuit.
    box('transformer-ac-power-cheek',ac,.65,.27,.60,.075,insetPrimary,1.02,.292,-.18);
    const powerMount=group('transformer-ac-power-switch',ac,[1.02,.119,-.18]);
    powerMount.rotation.y=Math.PI/2;powerMount.scale.setScalar(.72);
    box('transformer-ac-power-fixed-seat',powerMount,.72,.084,.82,.065,insetPrimary,0,.466,0);
    const recess=mesh('transformer-ac-power-recess',powerMount,
      hollow(.72,.82,.54,.64,.095,.065,.060),porcelain,[0,.535,0]);
    recess.rotation.x=-Math.PI/2;
    const powerAxisY=.610, axle=pin('transformer-ac-power-axle',powerMount,.034,.69,brass,[0,powerAxisY,0],32);
    axle.rotation.z=Math.PI/2;
    const powerBearingGeo=new T.LatheGeometry([[.039,-.04],[.068,-.04],[.068,.04],[.039,.04],[.039,-.04]]
      .map(([r,y])=>new T.Vector2(r,y)),40);
    for(const x of [-.305,.305]){
      const bearing=mesh('transformer-ac-power-bearing',powerMount,powerBearingGeo,brushed,[x,powerAxisY,0]);
      bearing.rotation.z=Math.PI/2;
    }
    const rocker=group('transformer-ac-power-rocker',powerMount,[0,powerAxisY,0]);
    box('transformer-ac-power-rocker-shell',rocker,.490,.075,.570,.030,graphite,0,0,0);
    // Matte I/O inscriptions are attached to the actual moving rocker.
    box('transformer-ac-power-symbol-I',rocker,.025,.004,.112,.004,porcelain,0,.039,-.151);
    const offMark=mesh('transformer-ac-power-symbol-O',rocker,new T.RingGeometry(.044,.057,32),porcelain,[0,.039,.151]);
    offMark.rotation.x=-Math.PI/2;
    const normal=new T.Vector3(),plane=new T.Plane(),hit=new T.Vector3();
    const leadDeck=group('transformer-rear-insulated-leads',model);
    const vector=(p)=>new T.Vector3(...p);
    function leadGeometry(points){
      return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>Array.isArray(p)?vector(p):p.clone())),45,.048,10,false);
    }
    for(let i=0;i<2;i++){
      const source=acNodes[i],end=primaryMeterNodes[i],x=source.x;
      mesh('transformer-primary-meter-lead-'+i,leadDeck,leadGeometry([source,
        [x,.698,-1.63],[x,.759,-1.43],[end.x,.753,-1.331],end]),i?primaryShade:amber);
    }
    const ferrule=new T.SphereGeometry(.069,14,8);
    function updateLeads(node){
      const leftSide=node.side==='primary',sgn=leftSide?-1:1;
      const ends=leftSide?acNodes:secondaryMeterNodes;
      for(let i=0;i<2;i++){
        const t=i*node.count/MAX_GROUPS,a=node.path.getPointAt(t).add(node.g.position),b=ends[i];
        if(node.splices[i])node.splices[i].position.copy(a);
        else node.splices[i]=mesh('transformer-'+node.side+'-winding-splice-'+i,leadDeck,ferrule,node.wire,a.toArray());
        const ys=i?.98:.83;
        const tail=leftSide?
          [[b.x+sgn*(i?.04:-.14),.714,i?-2.082:-1.831],[b.x,.684,-1.812],b]:
          [[b.x-sgn*.22,.554,i?-1.951:-1.48],[b.x,.437,-1.39],b];
        // Route out of the exposed winding end before turning back into
        // the wireway. Otherwise the first segment overlaps the same wire
        // outside the metal splice where the two should visibly separate.
        const first=new T.Vector3(sgn*3.641,a.y+(i?.034:-.014),a.z-.10),
          outward=node.path.getTangentAt(t).multiplyScalar(i?1:-1),via=[a];
        if(outward.dot(first.clone().sub(a))<0){
          // Leave enough bend radius for the inside of the tube, not just its centreline.
          const exit=a.clone().addScaledVector(outward,.085);exit.x+=sgn*.14;
          first.x=sgn*3.84;via.push(exit);
        }
        const geo=leadGeometry([...via,first,[sgn*(i?3.776:3.901),ys,i?-1.793:-1.29],...tail]);
        const old=node.leads[i];
        if(old){disposed.delete(old.geometry);old.geometry.dispose();old.geometry=geo;disposed.add(geo);}
        else node.leads[i]=mesh('transformer-'+node.side+'-coil-lead-'+i,leadDeck,geo,
          leftSide?(i?primaryShade:amber):(i?secondaryShade:turquoise));
      }
    }
    function applyMeter(m,volts,exact,powered,n){
      const d=m.glass;Object.assign(d.node.userData,{volts,voltsExact:exact??null,powered,side:m.side,turns:n});
      m.g.userData.volts=volts;m.g.userData.powered=powered;
      m.indicator.material=powered?lampOn:lampOff;
      const key=[volts,exact,powered,n].join('|');
      if(key===d.last)return;d.last=key;
      if(!d.ctx)return;
      const c=d.ctx;c.fillStyle='#132c28';c.fillRect(0,0,648,300);
      c.fillStyle=powered?'#25483d':'#354841';c.fillRect(9,9,630,282);
      c.fillStyle='#628e77';c.fillRect(26,34,596,3);
      text(c,m.caption,40,88,43,'#cfe3d4',800);
      text(c,'有效值',613,84,34,'#b7d0c2',700,'right');
      const reading=displayVoltage(volts),rounded=Number(reading)!==volts;
      // Match the live and recorded readouts: a repeating ideal RMS result
      // does not become exact when pictured on the instrument's own display.
      if(rounded)text(c,'≈',39,212,150,'#f4fff3',900,'left',116);
      text(c,reading,rounded?165:40,212,127,'#f4fff3',900,'left',rounded?389:473);
      text(c,'V',603,211,82,'#d3edbd',800,'right');
      c.fillStyle='#527e69';c.fillRect(28,238,592,3);
      text(c,n+' 匝',41,276,34,'#cce2cf',700);
      text(c,powered?'交流空载':'已断电',603,276,34,'#cce2cf',700,'right');
      d.tex.needsUpdate=true;
    }

    let shadow;
    const paper=standalone?doc?.createElement?.('canvas'):null;
    if(paper){
      paper.width=paper.height=128;
      const c=paper.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,7,64,64,63);
        g.addColorStop(0,'rgba(46,76,54,.21)');g.addColorStop(.69,'rgba(55,76,59,.10)');g.addColorStop(1,'rgba(49,70,61,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const t=new T.CanvasTexture(paper);t.colorSpace=T.SRGBColorSpace;disposed.add(t);
        const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});disposed.add(m);
        shadow=mesh('transformer-soft-shadow',scene,new T.PlaneGeometry(17.3,6.1),m,[0,-.539,0]);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;
      }
    }
    model.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(model),target=bounds.getCenter(new T.Vector3()),corners=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      corners.push(new T.Vector3(x,y,z));
    }
    // Fit the selected winding and its actual insulated adjuster throughout
    // a close orbit, without breathing when a legal turn count changes.
    // The full helix and the two end detents bound every intermediate pose.
    const closeFramePoints=new Map();
    for(const node of [primary,secondary]){
      const points=[],oldY=node.handle.position.y;
      const collect=o=>{
        if(!o.isMesh)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        const b=o.geometry.boundingBox;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
          points.push(new T.Vector3(x,y,z).applyMatrix4(o.matrixWorld));
      };
      node.winding.updateMatrixWorld(true);collect(node.winding);
      for(const n of [4,MAX_GROUPS]){
        node.handle.position.y=node.path.getPointAt(n/MAX_GROUPS).y;
        node.track.parent.updateMatrixWorld(true);node.track.parent.traverse(collect);
      }
      node.handle.position.y=oldY;node.track.parent.updateMatrixWorld(true);
      closeFramePoints.set(node,points);
    }
    // Sample the two actual glass planes in apparatus space before the
    // optional hall parent applies its transform. Include the bezel margin.
    const glassCenters=new Map();
    for(const meter of [left,right]){
      const frame=meter.glass.node.matrixWorld,points=[];
      glassCenters.set(meter,new T.Vector3().setFromMatrixPosition(frame));
      for(const x of [-1.58,1.58])for(const y of [-.86,.86])
        points.push(new T.Vector3(x,y,0).applyMatrix4(frame));
      closeFramePoints.set(meter,points);
    }
    // Only the independent page offers this close view. Bound the existing
    // physical dial and its actual rotor at all three legal detents, without
    // duplicating geometry or changing any apparatus part.
    let selectorCentre=null,selectorFramePoints=null;
    if(standalone){
      const b=new T.Box3(),angle=rotor.rotation.y;
      for(const t of selectorAngles){
        rotor.rotation.y=-t;dial.updateWorldMatrix(true,true);
        b.union(new T.Box3().setFromObject(dial));
      }
      rotor.rotation.y=angle;dial.updateWorldMatrix(true,true);
      selectorCentre=b.getCenter(new T.Vector3());selectorFramePoints=[];
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
        selectorFramePoints.push(new T.Vector3(x,y,z));
    }
    const closePoint=new T.Vector3(),identity=new T.Matrix4(),modelMatrix=new T.Matrix4(),
      modelPosition=new T.Vector3(),modelQuaternion=new T.Quaternion(),modelScale=new T.Vector3(),
      sharedEye=new T.OrthographicCamera();
    let alive=true,prepared=null,transformed=false;
    if(!standalone)parent.add(model);
    function frameSpace(){
      if(model.parent!==parent)return false;
      parent.updateWorldMatrix(true,false);model.updateMatrix();
      if(!model.matrix.equals(identity))return false;
      modelMatrix.copy(parent.matrixWorld);transformed=!modelMatrix.equals(identity);
      if(!transformed)return true;
      modelMatrix.decompose(modelPosition,modelQuaternion,modelScale);
      const {x,y,z}=modelScale,scale=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));
      if(!(scale>0&&x>0&&y>0&&z>0&&Math.abs(x-y)<scale*1e-10&&Math.abs(x-z)<scale*1e-10))return false;
      const rebuilt=new T.Matrix4().compose(modelPosition,modelQuaternion,modelScale);
      return rebuilt.elements.every((v,i)=>Math.abs(v-modelMatrix.elements[i])<=1e-9*Math.max(1,Math.abs(v)));
    }
    function worldCamera(){
      if(!transformed)return camera;
      sharedEye.copy(camera,false);sharedEye.position.copy(camera.position).applyMatrix4(modelMatrix);
      sharedEye.quaternion.copy(modelQuaternion).multiply(camera.quaternion);
      sharedEye.up.copy(camera.up).transformDirection(modelMatrix);sharedEye.scale.setScalar(1);
      for(const k of ['left','right','top','bottom','near','far'])sharedEye[k]=camera[k]*modelScale.x;
      sharedEye.updateMatrixWorld(true);sharedEye.updateProjectionMatrix();return sharedEye;
    }
    function current(p){
      if(!alive||!p||prepared!==p)return false;
      if(standalone)return true;
      if(model.parent!==parent)return false;
      for(let node=model;node;node=node.parent)if(!node.visible)return false;
      parent.updateWorldMatrix(true,false);model.updateMatrix();
      return model.matrix.equals(identity)&&parent.matrixWorld.equals(modelMatrix);
    }
    function fit(rect,o){
      const req=o.camera||DEFAULT;
      if(standalone&&o.view==='selector'){
        const aim=selectorCentre,pose=orbit.pose({azimuth:finite(req.azimuth,0),
          elevation:finite(req.elevation,90)},aim.toArray(),54);
        camera.position.set(...pose.position);camera.up.set(...pose.up);camera.lookAt(aim);
        camera.updateMatrixWorld(true);
        if(shadow)shadow.visible=camera.position.y>aim.y-.18;
        const ar=rect.width/rect.height,z=clamp(finite(req.zoom,1),.75,1.5);
        let base=.50;
        for(const p of selectorFramePoints){
          closePoint.copy(p).applyMatrix4(camera.matrixWorldInverse);
          base=Math.max(base,(Math.abs(closePoint.x)+.11)/ar,Math.abs(closePoint.y)+.11);
        }
        // Keep the dial and its surrounding real panel in frame even at the
        // strongest original zoom; the other instruments remain in the scene.
        const span=base*1.5/z;
        camera.left=-span*ar;camera.right=span*ar;camera.bottom=-span;camera.top=span;
        camera.updateProjectionMatrix();return;
      }
      const meter=o.view==='meter-primary'?left:o.view==='meter-secondary'?right:null;
      const closeSide=meter||(o.view==='coil-primary'?primary:o.view==='coil-secondary'?secondary:null);
      if(closeSide){
        const sign=closeSide===primary?1:-1;
        const aim=meter?glassCenters.get(meter):new T.Vector3(closeSide.g.position.x+sign*.39,2.72,.05),
          pos=orbit.pose({azimuth:finite(req.azimuth,meter?0:sign*9),
            elevation:finite(req.elevation,meter?-meter.head.rotation.x*180/Math.PI:6)},aim.toArray(),54);
        camera.position.set(...pos.position);camera.up.set(...pos.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
        if(shadow)shadow.visible=camera.position.y>aim.y-.18;
        const ar=rect.width/rect.height,z=clamp(finite(req.zoom,1),.75,1.5);
        let base=meter?Math.max(.96,1.72/ar):Math.max(1.735,1.72/ar);
        for(const p of closeFramePoints.get(closeSide)){
          closePoint.copy(p).applyMatrix4(camera.matrixWorldInverse);
          base=Math.max(base,(Math.abs(closePoint.x)+.065)/ar,Math.abs(closePoint.y)+.065);
        }
        const span=base/z;
        camera.left=-span*ar;camera.right=span*ar;camera.bottom=-span;camera.top=span;camera.updateProjectionMatrix();
        return;
      }
      const s=o.view==='front'?FRONT:o.view==='top'?{azimuth:0,elevation:90}:
        {azimuth:finite(req.azimuth,DEFAULT.azimuth),elevation:finite(req.elevation,DEFAULT.elevation)};
      const p=orbit.pose(s,target.toArray(),54);
      camera.position.set(...p.position);camera.up.set(...p.up);camera.lookAt(target);camera.updateMatrixWorld(true);
      if(shadow)shadow.visible=camera.position.y>target.y-.18;
      let x=0,y=0;
      for(const q of corners){const c=q.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(c.x));y=Math.max(y,Math.abs(c.y));}
      const ratio=rect.width/rect.height,zoom=clamp(finite(req.zoom,1),.71,req.allowCrop===true?2.55:1),
        h=Math.max((x+.43)/ratio,y+.39)*1.031/zoom;
      camera.left=-h*ratio;camera.right=h*ratio;camera.bottom=-h;camera.top=h;camera.updateProjectionMatrix();
    }
    function prepare(o={},rect){
      prepared=null;
      const q=o.solution;
      if(!alive||!validSolution(q)||!rect||!Number.isFinite(rect.width)||!Number.isFinite(rect.height)||
         rect.width<30||rect.height<30||!frameSpace())return null;
      applyTurns(primary,q.turns.primaryGroups);applyTurns(secondary,q.turns.secondaryGroups);
      applyMeter(left,q.primaryRms,q.primaryRmsExact,q.params.powered===true,q.params.n1);
      applyMeter(right,q.secondaryRms,q.secondaryRmsExact,q.params.powered===true,q.params.n2);
      model.userData.powered=q.params.powered===true;
      rocker.rotation.x=q.params.powered===true?-.130:.130;
      rocker.userData.powered=q.params.powered===true;
      rotor.rotation.y=-selectorAngles[[2,4,6].indexOf(q.params.u1)];
      rotor.userData.inputSetpointV=q.params.u1;
      fit(rect,o);model.updateWorldMatrix(true,true);
      prepared=Object.freeze({owner:parent,root:model,camera:worldCamera(),solution:q});
      return prepared;
    }
    // These are geometric observations, not authorization to edit. A host
    // supplies the ray/camera of its own actually presented observation.
    function selectorCoords(ray,p){
      if(!current(p)||!ray?.ray||!standalone&&!ray.camera?.isCamera)return null;
      normal.set(0,1,0).transformDirection(dial.matrixWorld);
      if(ray.ray.direction.dot(normal)>-.16)return null;
      plane.setFromNormalAndCoplanarPoint(normal,dial.localToWorld(hit.set(0,.372,0)));
      if(!ray.ray.intersectPlane(plane,hit))return null;
      dial.worldToLocal(hit);if(Math.hypot(hit.x,hit.z)<.08)return null;
      return Math.atan2(hit.x,-hit.z);
    }
    function pickSelector(ray,p){
      const angle=selectorCoords(ray,p);if(angle==null)return null;
      const h=ray.intersectObject(model,true).find(a=>{
        for(let o=a.object;o;o=o.parent)if(!o.visible)return false;
        return a.object.isMesh&&!a.object.material?.transparent;
      });
      return h?.object?.parent===rotor?angle:null;
    }
    function pickPower(ray,p){
      if(!current(p)||!ray?.ray||!standalone&&!ray.camera?.isCamera)return false;
      const h=ray.intersectObject(model,true).find(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
        return h.object.isMesh&&!h.object.material?.transparent&&h.object.material?.depthWrite!==false;
      });
      for(let o=h?.object;o;o=o.parent)if(o===rocker){
        // The original virtual two-position rocker and its inert seam.
        const z=rocker.worldToLocal(h.point.clone()).z;
        return {powered:z<-.04?true:z>.04?false:null};
      }
      return false;
    }
    function pickTurnsGrip(ray,p,eye,rect){
      if(!current(p)||!ray?.ray||!eye?.isCamera||!rect||!(rect.width>=30&&rect.height>=30)||
         !standalone&&ray.camera!==eye)return null;
      const hit=ray.intersectObject(model,true).find(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
        return h.object.isMesh&&!h.object.material?.transparent&&h.object.material?.depthWrite!==false;
      });
      let o=hit?.object;while(o&&!o.userData?.isTurnsGrip)o=o.parent;
      if(!o)return null;
      const node=o===primary.handle?primary:o===secondary.handle?secondary:null;if(!node)return null;
      const key=node===primary?'n1':'n2',wp=o.getWorldPosition(new T.Vector3()),project=p=>{
        const t=p.clone().project(eye);return new T.Vector2((t.x+1)*rect.width/2,(1-t.y)*rect.height/2);};
      // One original teaching-model axis unit, not one host-world metre.
      // The original independent identity arithmetic stays exactly the same.
      const axis=transformed?new T.Vector3(0,1,0).transformDirection(modelMatrix).multiplyScalar(modelScale.x):new T.Vector3(0,1,0);
      const direction=project(wp.clone().add(axis)).sub(project(wp)),length=direction.length();
      const pitch=node.path.getPointAt(6/MAX_GROUPS).y-node.path.getPointAt(4/MAX_GROUPS).y;
      if(length*pitch<3.0)return null;
      direction.divideScalar(length);
      return Object.freeze({key,locked:p.solution.params.powered,deltaPixels(dx,dy){
        return Number.isFinite(dx)&&Number.isFinite(dy)?(dx*direction.x+dy*direction.y)/(length*pitch):null;
      }});
    }
    const anchors={primary:left.glass.node,secondary:right.glass.node,core,
      'primary-winding':primary.g,'secondary-winding':secondary.g};
    anchors['transformer-primary-display']=anchors.primary;anchors['transformer-secondary-display']=anchors.secondary;
    anchors['transformer-laminated-core']=anchors.core;
    function project(label,p,eye,rect){
      if(!current(p)||!eye?.isCamera||!rect||rect.width<30||rect.height<30||!Object.hasOwn(anchors,label))return null;
      const n=anchors[label],
        point=(n===primary.g||n===secondary.g)?new T.Vector3(0,2.57,0):new T.Vector3();
      n.localToWorld(point).project(eye);
      return {x:rect.left+rect.width*(point.x+1)*.5,y:rect.top+rect.height*(1-point.y)*.5,
        visible:Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=1};
    }
    function destroy(){
      if(!alive)return;alive=false;prepared=null;
      for(const asset of disposed)asset.dispose?.();disposed.clear();cache.clear();
      if(!standalone)model.removeFromParent();
    }
    return Object.freeze({root:model,prepare,current,selectorCoords,pickSelector,pickPower,pickTurnsGrip,project,destroy,
      get prepared(){return prepared;},get disposed(){return !alive;}});
  }
  function validSolution(q){
    if(!q?.ok||!q.params||!q.turns)return false;
    const nc=q.turns.primaryGroups,ns=q.turns.secondaryGroups;
    return [nc,ns].every(n=>Number.isInteger(n)&&n>=4&&n<=MAX_GROUPS)&&[q.primaryRms,q.secondaryRms].every(Number.isFinite);
  }
  function create(canvas,opts={}){
    const T=opts.THREE||root.THREE,orbit=opts.orbit||root.BuoyancyOrbit;
    if(!T?.WebGLRenderer||!orbit?.pose||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}catch(_){return null;}
    const doc=canvas.ownerDocument||root.document;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
    const scene=new T.Scene();scene.name='transformer-scene';scene.background=new T.Color(0xf5f9ef);
    const apparatus=buildApparatus(T,{parent:scene,document:doc,orbit,standalone:true,
      maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1});
    if(!apparatus){renderer.dispose?.();return null;}
    let alive=true,lost=false,ready=false,oldSize,certified=null,lastPrepared=null;
    const selectorRay=new T.Raycaster();
    // Standalone view navigation uses only the visible real winding or
    // insulating bobbin. It is never a turn-count or meter-record receipt.
    const focusParts=new Map();
    apparatus.root.traverse(o=>{
      const m=/^transformer-(primary|secondary)-(helical-conductor|flange|insulating-sleeve)$/.exec(o.name);
      if(o.isMesh&&m)focusParts.set(o,'coil-'+m[1]);
    });
    let focusAttempt=null;
    for(const mesh of focusParts.keys()){
      let start=null;
      const valid=(r,s,c,g,m)=>focusAttempt&&r===renderer&&s===scene&&c===focusAttempt.eye&&
        r.getRenderTarget?.()===null&&r.getScissorTest?.()===false&&
        g===mesh.geometry&&m===mesh.material&&m.visible&&!m.transparent&&m.depthWrite!==false&&
        r.info.render.frame===focusAttempt.sequence&&focusAttempt.world.equals(c.matrixWorld)&&
        focusAttempt.lens.equals(c.projectionMatrix);
      mesh.onBeforeRender=(...args)=>{
        const info=renderer.info.render;
        start=valid(...args)?{attempt:focusAttempt,calls:info.calls,triangles:info.triangles,
          matrix:mesh.matrixWorld.clone()}:null;
      };
      mesh.onAfterRender=(...args)=>{
        const info=renderer.info.render,g=mesh.geometry,total=g.index?.count??g.attributes.position.count,
          count=Math.min(total-g.drawRange.start,g.drawRange.count);
        if(start&&start.attempt===focusAttempt&&valid(...args)&&count>0&&
          info.calls===start.calls+1&&info.triangles===start.triangles+count/3&&
          start.matrix.equals(mesh.matrixWorld)&&mesh.modelViewMatrix.equals(
            new T.Matrix4().multiplyMatrices(focusAttempt.eye.matrixWorldInverse,start.matrix))){
          focusAttempt.parts.set(mesh,{matrix:start.matrix,geometry:g,material:mesh.material,
            start:g.drawRange.start,count:g.drawRange.count});
        }
        start=null;
      };
    }
    const sameRect=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>a[k]===b[k]);
    const hasPresented=q=>{
      const p=certified,gl=renderer.getContext?.(),info=renderer.info?.render,rect=canvas.getBoundingClientRect();
      return !!(alive&&!lost&&ready&&p&&p.solution===q&&p.frame===lastPrepared&&p.gl===gl&&gl?.canvas===canvas&&
        gl.isContextLost?.()===false&&gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&info?.frame===p.sequence&&
        !canvas.hidden&&!doc.hidden&&rect.width>=30&&rect.height>=30&&sameRect(rect,p)&&
        p.dpi===clamp(finite(root.devicePixelRatio,1),1,1.75)&&
        p.world.equals(p.frame.camera.matrixWorld)&&p.lens.equals(p.frame.camera.projectionMatrix));
    };
    function render(o={}){
      // Preparing geometry or labels is not itself a submitted observation.
      // Revoke the previous pick/record ticket before any new attempt.
      ready=false;certified=null;
      if(!alive||lost||renderer.getContext?.()?.isContextLost?.())return false;
      const q=o.solution;if(!validSolution(q))return false;
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30){certified=null;return true;}
      const frame=apparatus.prepare(o,r);if(!frame)return false;
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!oldSize||oldSize[0]!==r.width||oldSize[1]!==r.height||oldSize[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(r.width,r.height,false);oldSize=[r.width,r.height,dpi];}
      const gl=renderer.getContext?.(),info=renderer.info?.render,before=info?.frame;
      scene.updateMatrixWorld(true);
      const focusShot={eye:frame.camera,sequence:before+1,world:frame.camera.matrixWorld.clone(),
        lens:frame.camera.projectionMatrix.clone(),parts:new Map()};
      focusAttempt=focusShot;
      try{renderer.render(scene,frame.camera);}finally{focusAttempt=null;}
      const after=renderer.info?.render;
      if(gl&&gl===renderer.getContext?.()&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
        gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&Number.isFinite(before)&&
        Number.isFinite(after?.frame)&&after.frame>before&&after.triangles>0&&
        !canvas.hidden&&!doc.hidden&&sameRect(r,canvas.getBoundingClientRect())&&
        dpi===clamp(finite(root.devicePixelRatio,1),1,1.75)){
        ready=true;lastPrepared=frame;
        certified={left:r.left,top:r.top,width:r.width,height:r.height,setpoint:q.params.u1,solution:q,frame,
          gl,sequence:after.frame,dpi,world:frame.camera.matrixWorld.clone(),lens:frame.camera.projectionMatrix.clone(),
          focusParts:after.frame===focusShot.sequence&&focusShot.world.equals(frame.camera.matrixWorld)&&
            focusShot.lens.equals(frame.camera.projectionMatrix)?focusShot.parts:null};
      }
      // An ordinary omitted frame must not tear down the genuine 3D apparatus.
      // It simply cannot certify any physical contact or recording until a new frame.
      return true;
    }
    const cameraNow=()=>lastPrepared?.camera;
    function coords(x,y,setpoint){
      if(!certified||!hasPresented(certified.solution)||certified.setpoint!==setpoint||
        !Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=canvas.getBoundingClientRect();
      if(!['left','top','width','height'].every(k=>r[k]===certified[k])||r.width<30||r.height<30||
        x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      selectorRay.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},cameraNow());return r;
    }
    function selectorCoords(x,y,setpoint){
      return coords(x,y,setpoint)?apparatus.selectorCoords(selectorRay,certified.frame):null;
    }
    function pickSelector(x,y,setpoint){
      return coords(x,y,setpoint)?apparatus.pickSelector(selectorRay,certified.frame):null;
    }
    function pointerRect(x,y,q){
      if(!hasPresented(q)||![x,y].every(Number.isFinite))return null;
      const r=canvas.getBoundingClientRect();
      if(!['left','top','width','height'].every(k=>r[k]===certified[k])||r.width<30||r.height<30||
        x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      selectorRay.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},cameraNow());return r;
    }
    function pickCoilView(x,y,q){
      if(!pointerRect(x,y,q)||!certified?.focusParts)return null;
      const hit=selectorRay.intersectObject(apparatus.root,true).find(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
        const m=h.object.material;return h.object.isMesh&&h.object.layers.test(cameraNow().layers)&&
          m?.visible&&!m.transparent&&m.depthWrite!==false;
      }),mesh=hit?.object,p=certified.focusParts.get(mesh);
      return p&&p.matrix.equals(mesh.matrixWorld)&&p.geometry===mesh.geometry&&p.material===mesh.material&&
        p.start===mesh.geometry.drawRange.start&&p.count===mesh.geometry.drawRange.count?focusParts.get(mesh):null;
    }
    function pickPower(x,y,q){
      return pointerRect(x,y,q)?apparatus.pickPower(selectorRay,certified.frame):false;
    }
    function pickTurnsGrip(x,y,q){
      const r=pointerRect(x,y,q);if(!r)return null;
      const camera=cameraNow(),grip=apparatus.pickTurnsGrip(selectorRay,certified.frame,camera,r);
      if(!grip)return null;
      const same=()=>{const b=canvas.getBoundingClientRect();
        return certified&&['left','top','width','height'].every(k=>b[k]===r[k]&&certified[k]===b[k]);};
      const eye=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
      return {key:grip.key,locked:grip.locked,delta(cx,cy,state){
        // A legitimate continuous drag may have drawn a new turn-count
        // solution at the same-size, same-camera physical grip.
        if(!hasPresented(state)||!same()||!Number.isFinite(cx)||!Number.isFinite(cy)||state.params.powered||
          !eye.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix)||
          cx<r.left||cx>r.left+r.width||cy<r.top||cy>r.top+r.height)return null;
        return grip.deltaPixels(cx-x,cy-y);
      }};
    }
    function project(label){
      if(!certified||!hasPresented(certified.solution))return null;
      const r=canvas.getBoundingClientRect();return apparatus.project(label,lastPrepared,cameraNow(),r);
    }
    const lose=e=>{e.preventDefault?.();lost=true;ready=false;certified=null;};
    const recover=()=>{lost=false;oldSize=null;};
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',recover);
    function destroy(){
      if(!alive)return;alive=false;ready=false;oldSize=null;
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',recover);
      apparatus.destroy();renderer.dispose?.();
    }
    return Object.freeze({render,hasPresented,project,pickSelector,selectorCoords,pickTurnsGrip,pickPower,pickCoilView,destroy});
  }
  return Object.freeze({create,buildApparatus,FRONT,DEFAULT});
});
