/* A paired optical volume instrument for an ideal weak-acid model.
 * No real reagent preparation. Each identical cylinder is 100 V₀ full-scale.
 * Optional magnifiers partition the same fixed set of acid-derived tokens.
 * They do not encode concentration, individual ions, flux, or reaction rate.
 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WeakAcidStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=2*PI;
  const R=2.10,HEIGHT=8.80,BASE=.63,CAP=100,HALFSPAN=4.14,VESSEL_FACETS=96;
  const TOKENS=40;
  const initialView={azimuth:346,elevation:24,zoom:1};
  const variants={stock:{x:-HALFSPAN,side:-1,name:'原液',accent:'#aa6037',ice:'#f2ddc3',ridges:1},
    diluted:{x:HALFSPAN,side:1,name:'稀释后',accent:'#227b85',ice:'#d9eeeb',ridges:2}};
  const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
  const valid=(v,d)=>Number.isFinite(v)?v:d;
  const number=v=>String(Number(v.toFixed(5)));
  // A single renderer-free owner of the original virtual classroom model.
  // The caller supplies a parent and owns every camera, light, frame and
  // submission. The two camera-positioned sprite groups are separate; only
  // the standalone wrapper enables them before it lays them out.
  function build(T,parent,options={}){
    const doc=options.document??root.document,anisotropy=options.anisotropy||1,overlay=options.overlay===true;
    if(!T?.Group||!parent?.add||!doc?.createElement)return null;
    const own=new Set(),keep=o=>{own.add(o);return o;};
    const put=(p,o,x=0,y=0,z=0)=>{o.position.set(x,y,z);p.add(o);return o;};
    const group=(p,id,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=id;return o;};
    const mesh=(p,g,m,x=0,y=0,z=0)=>put(p,new T.Mesh(g,m),x,y,z);
    const base=(color,opt={})=>keep(new T.MeshBasicMaterial({color,...opt}));
    const phong=(color,opt={})=>keep(new T.MeshPhongMaterial({color,shininess:63,specular:'#a5c0bc',...opt}));
    const cjk='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    const digits='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function text(c,v,x,y,h,s,lim=Infinity,font=cjk,w='700'){
      c.font=w+' '+h+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillStyle=s;
      if(Number.isFinite(lim))c.fillText(v,x,y,lim);else c.fillText(v,x,y);
    }
    function drawTile(w,h,draw){
      const im=doc.createElement('canvas');im.width=w;im.height=h;
      if(draw)draw(im.getContext('2d'),w,h);
      return im;
    }
    function inkMap(w,h,draw){
      const map=keep(new T.CanvasTexture(drawTile(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
      map.minFilter=T.LinearFilter;map.generateMipmaps=false;return map;
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>drawTile(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);
      for(const [at,color] of [[0,'#f8fffb'],[.27,'#e3eee8'],[.54,'#b8cdc9'],[.7,'#739993'],[1,'#bfd6ce']])g.addColorStop(at,color);
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffffd';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(i*10%43,8,21,78);c.fillRect(72,13,12,50);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const metal=(c,r=.39,opt={})=>phong(c,{envMap:studio,reflectivity:r,combine:T.MixOperation,...opt});
    const steel=metal('#aabdbb'),warm=metal('#dce4df',.41),dark=phong('#3c595b',{shininess:22}),
      glass=metal('#b5e1dc',.2,{transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
      lip=metal('#c3f1e9',.46,{transparent:true,opacity:.67,depthWrite:false}),
      thickGlass=metal('#a8dcd4',.28,{transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide}),
      lipShade=metal('#74b7b0',.26,{transparent:true,opacity:.48,depthWrite:false}),
      fluid=phong('#86cbc4',{transparent:true,opacity:.38,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,specular:'#c3f8ed',shininess:114}),
      skin=phong('#97d8d0',{transparent:true,opacity:.58,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,specular:'#e0fff9',shininess:143}),
      wetEdge=metal('#74b7b0',.26,{transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
      inkNotch=base('#375e60',{transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    // The middle heel accent belongs to the existing solid glass. Its old
    // closed torus mostly lay inside that wall, adding an overlapping
    // translucent volume. Retain its original height, finish and color on
    // the actual exterior surface below the calibrated wet floor.
    glass.customProgramCacheKey=()=> overlay?'weak-acid-heel-mouth-surface-polish-v2':'weak-acid-heel-surface-polish-v1';
    glass.onBeforeCompile=shader=>{
      shader.uniforms.weakHeelY={value:BASE-.17};
      shader.uniforms.weakHeelAlpha={value:lipShade.opacity};
      shader.uniforms.weakHeelTint={value:lipShade.color};
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nvarying float vWeakHeelY;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvWeakHeelY = position.y;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float vWeakHeelY;\nuniform float weakHeelY;\nuniform float weakHeelAlpha;\nuniform vec3 weakHeelTint;')
        .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'
          +'float heelPolish = 1.0-smoothstep(0.010,0.028,abs(vWeakHeelY-weakHeelY));\n'
          +'diffuseColor.a = mix(diffuseColor.a,weakHeelAlpha,heelPolish);\n'
          +'diffuseColor.rgb = mix(diffuseColor.rgb,weakHeelTint,heelPolish);');
      if(overlay){
        // Polish the real rolled glass surfaces instead of adding another
        // closed translucent torus inside the existing wall. The sample
        // height, inner contour and independent ruler are unchanged.
        shader.uniforms.weakMouthY={value:BASE+HEIGHT+.330};
        shader.uniforms.weakMouthR={value:R+.101};
        shader.uniforms.weakMouthAlpha={value:lip.opacity};
        shader.uniforms.weakMouthTint={value:lip.color};
        shader.vertexShader=shader.vertexShader
          .replace('#include <common>','#include <common>\nvarying vec3 vWeakMouthPoint;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvWeakMouthPoint = position;');
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <common>','#include <common>\nvarying vec3 vWeakMouthPoint;\nuniform float weakMouthY;\nuniform float weakMouthR;\nuniform float weakMouthAlpha;\nuniform vec3 weakMouthTint;')
          .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'
            +'float mouthDist = length(vec2(length(vWeakMouthPoint.xz)-weakMouthR,vWeakMouthPoint.y-weakMouthY));\n'
            +'float mouthCoat = weakMouthAlpha*(1.0-smoothstep(0.060,0.105,mouthDist));\n'
            +'if (mouthCoat > 0.0) {\n'
            +'  float mouthCombined = diffuseColor.a + mouthCoat*(1.0-diffuseColor.a);\n'
            +'  diffuseColor.rgb = mix(diffuseColor.rgb,weakMouthTint,mouthCoat/max(mouthCombined,0.000001));\n'
            +'  diffuseColor.a = mouthCombined;\n'
            +'}\n');
      }
    };
    // The wetted glass interface uses the same neutral solution tint.
    // Keep it faint and under-facing so it cannot become a second surface line.
    const wetBaseInk=keep(fluid.clone());
    wetBaseInk.side=T.FrontSide;wetBaseInk.opacity=.18;
    const unitBox=keep(new T.BoxGeometry(1,1,1)),unitPlane=keep(new T.PlaneGeometry(1,1)),
      radial=keep(new T.CylinderGeometry(1,1,1,72)),
      // Match both real liquid surfaces to the same angular facets as
      // the cylindrical glass, not a crossing second polygon.
      fluidSide=keep(new T.CylinderGeometry(R,R,1,VESSEL_FACETS,1,true)),
      fluidCap=keep(new T.CircleGeometry(R,VESSEL_FACETS)),rings=new Map();
    function box(p,w,h,d,m,x,y,z){const o=mesh(p,unitBox,m,x,y,z);o.scale.set(w,h,d);return o;}
    function plane(p,w,h,m,x,y,z){const o=mesh(p,unitPlane,m,x,y,z);o.scale.set(w,h,1);return o;}
    function disc(p,r,h,m,x,y,z){const o=mesh(p,radial,m,x,y,z);o.scale.set(r,h,r);return o;}
    function ring(p,r,th,m,x,y,z){
      const k=r+':'+th;
      if(!rings.has(k))rings.set(k,keep(new T.TorusGeometry(r,th,10,88)));
      const o=mesh(p,rings.get(k),m,x,y,z);o.rotation.x=-HALF;return o;
    }
    function tube(p,points,r,m){
      const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
      return mesh(p,keep(new T.TubeGeometry(path,32,r,8,false)),m);
    }
    const rim=BASE+HEIGHT+.395;
    function lathed(profile){return keep(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),VESSEL_FACETS));}
    // The wet line is part of the calibrated surface, not a raised torus
    // through the glass. A short submerged skirt preserves the side read
    // at eye level without implying liquid above the actual top.
    const wetEdgeGeo=lathed([[R-.046,0],[R,0],[R,-.013]]);
    // The wall and thick foot are two material regions of one continuous
    // glass vessel. Share both real boundary rings; no internal return
    // wall, duplicated translucent annulus, or gap below the heel.
    const heel=[R+.015,BASE-.29],wetFloor=[R,BASE];
    const wallGeo=lathed([heel,[R+.099,BASE-.24],[R+.127,BASE-.12],[R+.131,rim-.19],
      [R+.174,rim-.073],[R+.164,rim-.022],[R+.101,rim],[R+.042,rim-.022],
      [R+.006,rim-.075],[R,BASE+HEIGHT+.18],[R,BASE+.14],wetFloor]);
    const diskGeo=lathed([wetFloor,[0,BASE],[0,BASE-.28],[R-.016,BASE-.28],heel]);
    // Keep the original planar, calibrated inner floor and the pressed
    // outer contour. Match the outer heel normals at the material seam,
    // while leaving the lower inner ninety-degree wet corner sharp.
    const wn=wallGeo.getAttribute('normal'),dn=diskGeo.getAttribute('normal'),
      wStride=wallGeo.parameters.points.length,dStride=diskGeo.parameters.points.length,
      heelNormal=new T.Vector3(),footNormal=new T.Vector3();
    for(let i=0;i<=VESSEL_FACETS;i++){
      const a=i*wStride,b=i*dStride+dStride-1;
      heelNormal.fromBufferAttribute(wn,a).add(footNormal.fromBufferAttribute(dn,b)).normalize();
      wn.setXYZ(a,heelNormal.x,heelNormal.y,heelNormal.z);dn.setXYZ(b,heelNormal.x,heelNormal.y,heelNormal.z);
    }
    // Etch the supplementary marks on the actual outer glass facets.
    // The old constant-radius, flat boxes alternated between sunk ends and
    // floating corners on this tapered wall. Preserve the old angle, nominal
    // width and calibrated height without adding a second volume of glass.
    function vesselGraduations(){
      const lower=wallGeo.parameters.points[2],upper=wallGeo.parameters.points[3],
        step=TAU/wallGeo.parameters.segments,ps=[],indices=[];
      const radius=y=>lower.x+(upper.x-lower.x)*(y-lower.y)/(upper.y-lower.y);
      for(const centre of [-.59,PI+.60])for(let value=0;value<=100;value+=10){
        const width=value%50===0?.26:.145,dy=.009,y=BASE+HEIGHT*value/100,
          side=Math.atan(width*.5/(R+.133)),lo=centre-side,hi=centre+side,cuts=[lo];
        for(let i=Math.floor(lo/step)+1;i*step<hi-1e-10;i++)cuts.push(i*step);
        cuts.push(hi);
        const first=ps.length/3;
        for(const theta of cuts){
          const mid=(Math.floor(theta/step)+.5)*step;
          // The chord is the true 96-sided skin. The small optical offset
          // avoids coincident fragments; it is not raised plastic hardware.
          const factor=Math.cos(step*.5)/Math.cos(theta-mid);
          for(const height of [y-dy,y+dy]){
            const r=radius(height)*factor+.0012;
            ps.push(r*Math.sin(theta),height,r*Math.cos(theta));
          }
        }
        for(let i=1;i<cuts.length;i++){
          const a=first+2*(i-1),b=a+2;
          indices.push(a,b,a+1,b,b+1,a+1);
        }
      }
      const g=keep(new T.BufferGeometry());
      g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(indices);g.computeVertexNormals();
      return g;
    }
    const vesselMarkGeometry=vesselGraduations();
    const frame=group(parent,'weak-acid-instrument'),apparatus=group(frame,'paired-common-scale');
    const panel=group(parent,'comparison-plaques'),samples=group(parent,'acid-derived-sample-plaques');
    const mountCount=3;
    const massPad=inkMap(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      g.addColorStop(0,'rgba(51,99,101,.30)');g.addColorStop(.57,'rgba(51,99,101,.17)');g.addColorStop(1,'rgba(51,99,101,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const contact=base('#fff',{map:massPad,transparent:true,depthWrite:false});
    function rulerCanvas(c,w,h,rear,mode){
      c.fillStyle='#edf6f1';c.fillRect(0,0,w,h);c.strokeStyle='#9dbdb7';c.lineWidth=3;c.strokeRect(2,2,w-4,h-4);
      const centre=rear?w*.47:w*.54;
      const fullClose=mode==='read-all',close=mode==='read'||fullClose,compact=mode!==false;
      for(let i=0;i<=100;i+=(fullClose||close&&i<10?1:5)){
        const low=close&&(fullClose||i<=10),y=h*(.937-.869*i/100),major=i%25===0||(low&&i%5===0),mid=i%10===0;
        const a=rear?centre-(major?1.0:mid?.72:.47)*w*.39:centre+(major?1.0:mid?.72:.47)*w*.39;
        c.strokeStyle=major?'#416468':'#658285';
        c.lineWidth=low?(major?5:3.3):compact?(major?8:7):(major?4:2.5);c.beginPath();c.moveTo(centre,y);c.lineTo(a,y);c.stroke();
        if(major)text(c,String(i),rear?w*.743:w*.27,y,34,'#294d50',w*.42,digits);
      }
      text(c,'V₀',w*.50,h*.024,38,'#386466',w*.7,digits);
    }
    const rulerInk=[false,true].map(()=>base('#fff',{map:inkMap(156,1150)}));
    // The full-size fine strokes can fall between all samples of a narrow
    // viewport. Re-ink the two existing textures only on a size-class change.
    let compactPrint=null;
    function printScales(compact){
      if(compactPrint===compact)return;
      rulerInk.forEach(({map},side)=>{
        const im=map.image;
        rulerCanvas(im.getContext('2d'),im.width,im.height,side===1,compact);
        map.needsUpdate=true;
      });
      compactPrint=compact;
    }
    // Both printed faces place the graduations on the same physical (+x)
    // edge. One sliding shoe wraps it; the two tips sit just off the print.
    // Keep y = 0 at the nose, i.e. exactly at the level of the liquid.
    function pointerPart(outline,depth){
      const s=new T.Shape();
      outline.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
      return keep(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false}));
    }
    const shoe=pointerPart([[.328,-.014],[.496,-.120],[.546,-.120],[.546,.120],[.496,.120],[.328,.014]],.242),
      pointer=pointerPart([[.304,0],[.492,-.128],[.552,-.128],[.552,.128],[.492,.128]],.026);
    function sprite(g,map,name){
      const o=put(g,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}))));
      o.name=name;o.renderOrder=120;return o;
    }
    function makeCup(key,look){
      const body=group(apparatus,key+'-column',look.x),structure=group(body,key+'-cradle'),glassObject=group(body,key+'-vessel'),contents=group(body,key+'-contents');
      const color=metal(look.accent,.25),pale=metal(look.ice,.18);
      body.userData={cup:key,capacity:CAP,radius:R,usableHeight:HEIGHT,zero:BASE};
      const shadow=plane(structure,6.85,5.92,contact,0,-.435,0);shadow.rotation.x=-HALF;shadow.renderOrder=-20;
      for(const [r,th,y,m] of [[2.290,.095,.265,steel],[2.333,.052,.369,color],[2.468,.083,-.018,warm],[2.493,.034,-.099,dark]])ring(structure,r,th,m,0,y,0);
      for(let n=0;n<mountCount;n++){
        const a=(n/3)*TAU+TAU/12,X=Math.cos(a),Z=Math.sin(a);
        const foot=group(structure,key+'-radial-foot',X*2.92,0,Z*2.92);foot.rotation.y=-a;
        box(foot,1.16,.278,.544,warm,-.034,-.098,0);
        box(foot,.842,.108,.438,dark,.069,-.273,0);
        box(foot,1.082,.10,.522,pale,-.042,.087,0);
        disc(foot,.123,.031,dark,.233,.154,0);disc(foot,.086,.019,steel,.233,.174,0);
        box(foot,.135,.005,.017,dark,.233,.186,0).rotation.y=.5;
        // Seat the flat end of each cradle against the exterior glass
        // below the volume datum; the arm never enters the liquid cavity.
        const seatR=R+.1245,seatY=BASE-.052;
        tube(structure,[[X*2.748,-.087,Z*2.748],[X*2.50,.206,Z*2.50],[X*2.405,seatY,Z*2.405],[X*seatR,seatY,Z*seatR]],.062,color);
      }
      for(let i=0;i<look.ridges;i++)ring(structure,2.37,.029,color,0,.09+.07*i,0);
      const sheath=mesh(glassObject,wallGeo,glass);sheath.name=key+'-glass-wall';sheath.renderOrder=9;
      const bottom=mesh(glassObject,diskGeo,thickGlass);bottom.name=key+'-glass-bottom';bottom.renderOrder=7;
      if(!overlay)ring(glassObject,R+.101,.075,lip,0,rim-.065,0).renderOrder=10;
      ring(glassObject,R+.137,.018,lip,0,BASE-.07,0).renderOrder=10;
      // Small surface marks do not replace the independent common scale.
      const ticks=mesh(glassObject,vesselMarkGeometry,inkNotch);ticks.name=key+'-glass-etched-graduations';ticks.renderOrder=12;
      const volume=mesh(contents,fluidSide,fluid);volume.name=key+'-liquid-volume';volume.renderOrder=3;
      const surface=mesh(contents,fluidCap,skin);surface.rotation.x=-HALF;surface.name=key+'-liquid-surface';surface.renderOrder=5;
      const meniscus=mesh(contents,wetEdgeGeo,wetEdge,0,BASE,0);meniscus.name=key+'-meniscus';meniscus.renderOrder=6;
      // Close the original water envelope against the actual inner glass
      // floor. From below it is nearer than the free surface but still behind
      // the glass; from above it must not add a second layer of color.
      const wetBase=mesh(contents,fluidCap,wetBaseInk,0,BASE,0);
      wetBase.rotation.x=HALF;wetBase.name=key+'-liquid-wet-base';wetBase.renderOrder=6.5;
      const rule=group(body,key+'-ruler',look.side*2.92,0,0);
      box(rule,.164,9.60,.204,steel,0,4.901,0);
      const ruleHeight=HEIGHT/.869,ruleBottom=BASE-.063*ruleHeight,ruleCenter=ruleBottom+ruleHeight/2;
      // Back both unchanged printed faces with solid stock and a .002 graphic offset.
      box(rule,.66,ruleHeight,.222,warm,0,ruleCenter,0);
      // The rule is its own instrument on the same ground as the cup feet.
      // Seat its original backing without raising the engraved zero.
      const pedestal=group(rule,key+'-ruler-pedestal');
      box(pedestal,.610,.087,.528,dark,0,-.2835,0).name=key+'-ruler-ground-pad';
      box(pedestal,.574,.202,.464,warm,0,-.144,0).name=key+'-ruler-foot-body';
      box(pedestal,.470,.088,.258,pale,0,-.013,0).name=key+'-ruler-foot-seat';
      const printedFaces=new Set();
      for(const s of [-1,1]){
        const decal=plane(rule,.638,ruleHeight,rulerInk[s>0?0:1],0,ruleCenter,s*.113);
        decal.rotation.y=s>0?0:PI;printedFaces.add(decal);
        box(rule,.354,.264,.198,pale,0,.126,s*.221);
      }
      const cursor=group(rule,key+'-volume-cursor');
      mesh(cursor,shoe,steel,0,0,-.121).name=key+'-cursor-shoe';
      for(const z of [-.141,.115])mesh(cursor,pointer,color,0,0,z).name=key+'-cursor-tip';
      const labelMap=inkMap(672,151),pMap=inkMap(660,350);
      const label=sprite(panel,labelMap,key+'-title'),pict=sprite(samples,pMap,key+'-acid-sample');
      let cacheVolume=-1,lastAlpha=undefined;
      function advance(relative,alpha){
        const liquidHeight=HEIGHT*relative/CAP;
        if(cacheVolume!==relative){
          cacheVolume=relative;
          volume.scale.set(1,liquidHeight,1);volume.position.y=BASE+liquidHeight*.50;
          surface.position.y=meniscus.position.y=cursor.position.y=BASE+liquidHeight;
          contents.userData={volume:relative,capacity:CAP,fraction:relative/CAP};
          surface.userData={relativeVolume:relative,height:BASE+liquidHeight};
          const c=labelMap.image.getContext('2d'),W=labelMap.image.width,H=labelMap.image.height;
          c.fillStyle='#f6faf4';c.fillRect(0,0,W,H);c.strokeStyle=look.accent;c.lineWidth=5;c.strokeRect(3,3,W-6,H-6);
          c.fillStyle=look.accent;
          for(let i=0;i<look.ridges;i++)c.fillRect(31+14*i,27,7,94);
          text(c,look.name,W*.280,H*.525,66,look.accent,W*.31);
          c.fillStyle='#c4d4cc';c.fillRect(W*.485,H*.25,2,H*.50);
          const reading=relative===1?'V₀':(Number(relative.toFixed(5))===relative?'':'≈')+number(relative)+' V₀';
          text(c,reading,W*.725,H*.53,60,'#23494a',W*.40,digits);
          labelMap.needsUpdate=true;
        }
        if(lastAlpha===alpha)return;
        lastAlpha=alpha;
        const c=pMap.image.getContext('2d'),w=pMap.image.width,h=pMap.image.height;
        c.fillStyle='#f6faf3';c.fillRect(0,0,w,h);c.strokeStyle=look.accent;c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        text(c,'粒子示意 · 比例',w*.51,h*.115,46,look.accent,w*.91);
        if(alpha===null){
          text(c,'无酸样本',w*.50,h*.53,71,'#456867',w*.83);
          pict.userData={illustration:true,tokens:0,dissociated:null,undissociated:null,represents:'acid-origin-fraction-only'};
        }else{
          const shares=clamp(alpha)*TOKENS;
          for(let j=0;j<TOKENS;j++){
            const x=57+(j%10)*60.7,y=113+Math.floor(j/10)*46,part=clamp(shares-j),r=14.4;
            c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle='#d8e7df';c.fill();
            if(part>0){
              c.beginPath();
              if(part===1)c.arc(x,y,r,0,TAU);
              else{c.moveTo(x,y);c.arc(x,y,r,-HALF,-HALF+part*TAU);c.closePath();}
              c.fillStyle='#285e84';c.fill();
            }
            c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle='#65847f';c.lineWidth=1.65;c.stroke();
          }
          function key(x,cn,mark,fill){
            c.beginPath();c.arc(x,h*.899,9,0,TAU);c.fillStyle=fill;c.fill();
            c.strokeStyle='#65847f';c.lineWidth=1.4;c.stroke();
            // The available classroom/offline font may omit U+207B. Keep
            // the original letter size and paint its charge as real ink.
            if(mark==='A⁻'){
              text(c,'A',x+69,h*.907,31,cn,145,digits);
              c.fillStyle=cn;c.fillRect(x+83,h*.907-11.5,15,5);
            }else text(c,mark,x+78,h*.907,31,cn,145,digits);
          }
          key(152,'#244d54','HA','#d8e7df');key(412,'#244d54','A⁻','#285e84');
          pict.userData={illustration:true,tokens:TOKENS,dissociated:shares,undissociated:TOKENS-shares,represents:'acid-origin-fraction-only'};
        }
        pMap.needsUpdate=true;
      }
      return {advance,label,pict,shadow,rule,printedFaces,cursor};
    }
    // An external paired calculation ruler, not an electrode. The colour and
    // identity of either liquid are untouched. Its two carriages use the
    // exact same 25 °C equilibrium results as the table and journal.
    const phY=p=>1.15+(p-2)*1.24,phTrack=group(apparatus,'model-ph-comparator'),
      phIvory=phong('#e9eee3',{shininess:24}),phMark={stock:phong('#ac6339',{shininess:37}),diluted:phong('#287780',{shininess:37})};
    function plate(w,h,r,d,b=.016){
      const l=-w/2,t=h/2,s=new T.Shape();
      s.moveTo(l+r,-t);s.lineTo(-l-r,-t);s.quadraticCurveTo(-l,-t,-l,-t+r);
      s.lineTo(-l,t-r);s.quadraticCurveTo(-l,t,-l-r,t);s.lineTo(l+r,t);
      s.quadraticCurveTo(l,t,l,t-r);s.lineTo(l,-t+r);s.quadraticCurveTo(l,-t,l+r,-t);s.closePath();
      const g=keep(new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:7}));
      g.translate(0,0,-d/2);return g;
    }
    // The carrier and instrument stand share the existing foot datum, -0.327.
    // Keep the centre between the original cups; no plate under either bottom.
    box(phTrack,2.53,.18,1.10,dark,0,-.237,0).name='ph-comparator-ground';
    const plinth=mesh(phTrack,plate(2.29,.34,.09,.83,.025),steel,0,-.004,0);plinth.name='ph-comparator-plinth';
    const casing=mesh(phTrack,plate(2.01,8.62,.13,.300,.020),phIvory,0,4.425,0);casing.name='ph-comparator-case';
    for(const side of [-1,1])box(phTrack,.101,7.73,.266,steel,side*1.029,4.13,0).name='ph-guide-rail';
    const faceW=1.86,faceH=8.27,faceY=4.432,faceZ=.174;
    function scaleInk(rear){return inkMap(440,1780,(c,w,h)=>{
      c.fillStyle='#edf0e4';c.fillRect(0,0,w,h);const y=q=>h*(.5-(q-faceY)/faceH);
      c.strokeStyle='#b2c0b6';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
      text(c,'计算 pH',w*.5,y(8.31),82,'#294442',w*.93);
      text(c,rear?'稀       原':'原       稀',w*.5,y(7.95),54,'#4b645f',w*.76);
      for(let n=0;n<=20;n++){
        const p=2+n*.25,v=y(phY(p)),major=n%4===0,half=n%2===0;
        const inner=major?.19:half?.265:.322,outer=.395;
        c.strokeStyle=major?'#345352':'#778e84';c.lineWidth=major?9:half?6:4;c.beginPath();
        for(const sign of [-1,1]){c.moveTo(w*(.5+sign*inner),v);c.lineTo(w*(.5+sign*outer),v);}
        c.stroke();if(major)text(c,String(p),w*.5,v,79,'#294442',w*.20,digits);
      }
      text(c,'单位格：0.25',w*.5,y(.65),42,'#49655b',w*.86);
    });}
    for(const z of [-1,1]){
      const face=plane(phTrack,faceW,faceH,base('#fff',{map:scaleInk(z<0)}),0,faceY,z*faceZ);
      face.rotation.y=z<0?PI:0;face.name='ph-comparator-scale-print';
    }
    // Independent mirrored runners stay separate even at exactly equal pH.
    // The thin centre tips meet the *same* calibrated horizontal ordinate.
    const vane=new T.Shape(),sight=new T.Path();
    vane.moveTo(.404,0).lineTo(.657,-.108).lineTo(.708,-.108).lineTo(.708,-.154)
      .lineTo(1.38,-.154).lineTo(1.427,-.097).lineTo(1.427,.097).lineTo(1.38,.154)
      .lineTo(.708,.154).lineTo(.708,.108).lineTo(.657,.108).closePath();
    // A through sight reveals the actual graduation at coincidence on either face.
    sight.absarc(.534,0,.025,HALF,-HALF,false);
    sight.absarc(.662,0,.025,-HALF,HALF,false).closePath();vane.holes.push(sight);
    const arrow=keep(new T.ExtrudeGeometry(vane,{depth:.051,bevelEnabled:false,curveSegments:6}));

    // The old block occupied the outer .0185 of the rail. Only the two
    // rolling surfaces meet that edge. Their pins run through both cheeks.
    const bridge=plate(.290,.231,.034,.352,.008),rollerR=.082,axleX=1.029+.101/2+rollerR;
    const cheek=new T.Shape(),stations=[-.304,.304];
    cheek.absarc(0,stations[0],.048,PI,TAU,false);
    cheek.absarc(0,stations[1],.048,0,PI,false).closePath();
    for(const y of stations){
      const seat=new T.Path();seat.absarc(0,y,.024,0,TAU,false);cheek.holes.push(seat);
    }
    const jaw=keep(new T.ExtrudeGeometry(cheek,{depth:.024,bevelThickness:.003,
      bevelSize:.003,bevelSegments:1,curveSegments:6}));jaw.translate(0,0,-.012);
    const turn=profile=>keep(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),16).rotateX(HALF));
    const wheel=turn([[.021,-.14],[.069,-.14],[rollerR,-.128],[rollerR,.128],
      [.069,.14],[.021,.14],[.021,-.14]]);
    const pin=turn([[0,-.19],[.023,-.19],[.031,-.184],[.031,-.175],[.019,-.175],
      [.019,.175],[.031,.175],[.031,.184],[.023,.19],[0,.19]]);
    const bronze=metal('#b58c55',.22);
    const carriages={};
    function markFor(p){return p===7?'=7':p<7&&Math.round(p*100)===700?'<7':p.toFixed(2);}
    for(const [key,sign] of [['stock',-1],['diluted',1]]){
      const c=group(phTrack,key+'-model-ph-index'),tint=phMark[key],label=inkMap(340,94);
      // A single U-shaped carriage bridges the faces outside the *solid*
      // guide rail. Both tapered tips and their reading windows move together.
      mesh(c,bridge,tint,sign*1.241,0,0).name='ph-runner-crosspiece';
      for(const z of [-.160,.160])mesh(c,jaw,steel,sign*axleX,0,z).name='ph-bearing-cheek';
      for(const y of stations){
        const bearing=mesh(c,wheel,dark,sign*axleX,y,0);
        bearing.name='ph-track-roller';
        const axle=mesh(c,pin,bronze,sign*axleX,y,0);
        axle.name='ph-roller-pin';
      }
      for(const side of [-1,1]){
        const n=mesh(c,arrow,tint,0,0,side>0?.181:-.232);n.scale.x=sign;n.name='ph-index-tip';
        const face=plane(c,.656,.211,base('#fff',{map:label}),sign*1.065,0,side*.235);
        face.rotation.y=side<0?PI:0;face.name='ph-index-value';
      }
      const n=key==='stock'?1:2;
      for(let j=0;j<n;j++)box(c,.060,.104,.408,warm,sign*(1.353-j*.106),.160,0).name='ph-index-notch';
      carriages[key]={c,label,last:''};
    }
    function setPH(q){
      for(const [key,{c,label}]of Object.entries(carriages)){
        const sample=q[key],ph=sample.pH,mark=markFor(ph);
        c.position.y=phY(ph);
        c.userData={sample:key,pH:ph,display:mark,pureWater:sample.formal===0,source:'calculated-equilibrium',resolution:0.01};
        if(carriages[key].last===mark)continue;carriages[key].last=mark;
        const cc=label.image.getContext('2d'),w=label.image.width,h=label.image.height;
        cc.fillStyle=key==='stock'?'#794126':'#185a61';cc.fillRect(0,0,w,h);
        text(cc,(key==='stock'?'原 ':'稀 ')+mark,w*.5,h*.5,65,'#fffbeb',w*.95,digits);
        label.needsUpdate=true;
      }
    }
    // Optional physical teaching comparator. The original forty-place
    // symbol cards have the same denominator (acid-origin species only);
    // here both strips represent A− in equal virtual sample volumes,
    // normalized to *the same stock A− amount*. No liquid is dispensed
    // and neither its colour nor these solid strips is an instrument reading.
    const aliquot=group(apparatus,'equal-aliquot-anion-comparator',0,0,2.11),
      rack=group(aliquot,'equal-aliquot-hinged-frame',0,.74,0),
      panelWidth=3.68,panelHeight=1.63,startX=-1.08,trackSpan=2.61,
      laneY={stock:.112,diluted:-.248},fractionRunners={};
    rack.rotation.x=-.30;
    // The board bears on two proper feet, with a metal axle through its rear.
    for(const side of [-1,1]){
      const x=side*1.47;
      box(aliquot,.36,.10,.65,dark,x,-.277,0).name='aliquot-rubber-foot';
      box(aliquot,.26,.49,.35,warm,x,.005,-.075).name='aliquot-leg';
      const axle=disc(aliquot,.105,.32,steel,x,.18,.076);
      axle.rotation.z=HALF;axle.name='aliquot-hinge-pin';
    }
    const shell=mesh(rack,plate(panelWidth+.075,panelHeight+.07,.095,.15,.017),dark,0,0,0);
    shell.name='aliquot-board-case';
    const pW=736,pH=326,xInk=x=>pW*(x/panelWidth+.5),yInk=y=>pH*(.5-y/panelHeight);
    function paintBoard(ctx,w,h,water){
      ctx.fillStyle='#f3f0dc';ctx.fillRect(0,0,w,h);
      if(water){
        text(ctx,'纯水参照',w*.5,h*.28,50,'#31524c',w*.86);
        text(ctx,'两份等体积水样都没有酸根',w*.5,h*.54,36,'#31524c',w*.91);
        text(ctx,'原液为零，不作相对比较',w*.5,h*.77,28,'#53665e',w*.89);
        return;
      }
      // Draw the superscript charge as a stroke: many classroom or offline
      // CJK fonts lack U+207B and otherwise print A followed by a tofu box.
      const hy=yInk(.56);
      text(ctx,'等体积',w*.31,hy,46,'#234b47',w*.26);
      text(ctx,'A',w*.492,hy,48,'#234b47',w*.075,digits);
      ctx.fillStyle='#234b47';ctx.fillRect(w*.514,hy-18,w*.024,5.8);
      text(ctx,'相对量',w*.69,hy,46,'#234b47',w*.26);
      text(ctx,'原液',xInk(-1.50),yInk(laneY.stock),35,'#824b2d',92);
      text(ctx,'稀释后',xInk(-1.50),yInk(laneY.diluted),31,'#18676d',100);
      const y=yInk(-.434),x0=xInk(startX),x1=xInk(startX+trackSpan);
      ctx.strokeStyle='#466158';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();
      for(let i=0;i<=10;i++){
        const x=x0+(x1-x0)*i/10;
        ctx.lineWidth=i%5===0?3:2;ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(x,y+(i%5===0?14:8));ctx.stroke();
        if(i%5===0)text(ctx,i===0?'0':i===5?'0.5':'1',x,yInk(-.641),40,'#395d52',84,digits);
      }
    }
    // Allocate exactly one engraved texture, and only when a teacher first
    // opens this optional particle model. Re-ink only across the water boundary.
    const faceInk=base('#fff'),face=plane(rack,panelWidth,panelHeight,faceInk,0,0,.098);
    let boardPrint='',aliquotFor=null,shownBoard='';
    // A selectable view of the *same* published equilibrium. Each charge
    // track uses one sample's [H3O+] as its common full scale. Mobile negative
    // charge is split by measured model concentrations, never magnified or
    // forced to one visible pixel. These are teaching bars, not individual ions.
    const choices=['aliquot','stock','diluted'],boardControls=new Map(),boardCaps=new Map();
    function ensureSelector(){
    if(boardCaps.size)return;
    const support=mesh(rack,plate(3.55,.69,.065,.135,.016),steel,0,1.111,.031);
    support.name='aliquot-three-detent-selector-housing';
    const bezelGeo=plate(1.07,.61,.055,.053,.010),capGeo=plate(1.018,.565,.052,.045,.006);
    for(const [i,key] of choices.entries()){
      const x=(i-1)*1.132,bed=mesh(rack,bezelGeo,dark,x,1.124,.115);
      bed.name='board-selector-seat-'+key;
      const runner=group(rack,'board-control-'+key,x,1.124,.166);
      const cap=mesh(runner,capGeo,phIvory,0,0,0);cap.name='board-key-'+key;
      const im=inkMap(310,115,(ct,W,H)=>{
        ct.fillStyle='#f1f2de';ct.fillRect(0,0,W,H);text(ct,['等体积','原液','稀释液'][i],W*.5,H*.53,75,'#264840',W*.83);
      });
      const label=plane(runner,.951,.355,base('#fff',{map:im}),0,0,.030);
      label.name='board-key-print-'+key;
      boardControls.set(cap,key);boardControls.set(label,key);
      const witness=box(runner,.34,.027,.036,steel,0,-.232,.024);
      witness.name='board-key-latch-'+key;boardControls.set(witness,key);
      boardCaps.set(key,{runner,label,witness});
    }
    }
    function paintCharge(ct,w,h,key){
      ct.fillStyle='#f3f0dc';ct.fillRect(0,0,w,h);
      const X=x=>xInk(x),Y=y=>yInk(y),label=(s,x,y,px,fg,limit)=>text(ct,s,X(x),Y(y),px,fg,limit);
      label(key==='stock'?'原液 · 电荷对账':'稀释液 · 电荷对账',0,.665,39,'#244640',w*.91);
      // This sample's positive charge defines its own full scale; the
      // comparator does not share an absolute concentration ruler across samples.
      label('本样本正电荷 = 100%',0,.438,29,'#37554b',w*.90);
      label('正',-1.52,laneY.stock,37,'#276260',w*.12);label('负',-1.52,laneY.diluted,37,'#314e60',w*.12);
      // Use ordinary digits/letters and actual charge strokes rather than
      // relying on offline fonts having superscript and subscript glyphs.
      function formula(x,kind,tint){
        const y=Y(-.614),chip=x-(kind==='H'?84:kind==='OH'?68:55);
        ct.fillStyle=tint;ct.fillRect(chip,y-10,20,20);
        if(kind==='H'){text(ct,'H',x-37,y,44,'#26483e',30,digits);text(ct,'3',x-9,y+11,29,'#26483e',20,digits);text(ct,'O',x+19,y,44,'#26483e',30,digits);}
        else text(ct,kind,x+(kind==='A'?-4:0),y,44,'#26483e',kind==='A'?30:68,digits);
        const pos=kind==='H'?x+39:kind==='OH'?x+33:x+15;ct.fillStyle='#26483e';ct.fillRect(pos,y-18,18,5.8);
        if(kind==='H')ct.fillRect(pos+6.1,y-24.1,5.8,18);
        if(kind==='OH'){ct.strokeStyle='#f7dfb2';ct.lineWidth=3.4;ct.beginPath();ct.moveTo(chip+3,y+7);ct.lineTo(chip+17,y-7);ct.stroke();}
      }
      formula(w*.204,'H','#276b69');formula(w*.490,'A','#285e84');formula(w*.769,'OH','#af7b39');
      const lo=X(startX),hi=X(startX+trackSpan);
      ct.strokeStyle='#64776a';ct.lineWidth=2;
      for(const u of [0,.5,1]){const px=lo+u*(hi-lo);ct.beginPath();ct.moveTo(px,Y(.278));ct.lineTo(px,Y(.34));ct.stroke();
        ct.beginPath();ct.moveTo(px,Y(-.359));ct.lineTo(px,Y(-.423));ct.stroke();}
    }
    face.name='equal-aliquot-engraved-scale';
    const slideRails=group(rack,'equal-aliquot-sliding-solids'),neutral=phong('#c5d2c7',{shininess:23}),
      ion=phong('#2b6792',{shininess:24}),brass=metal('#a87a45',.24),
      nib=pointerPart([[-.041,.084],[.041,.084],[.041,.022],[0,-.039],[-.041,.022]],.041);
    for(const [key,y]of Object.entries(laneY)){
      const lane=group(slideRails,'equal-aliquot-'+key+'-lane',0,y,.102);
      box(lane,trackSpan+.11,.174,.053,neutral,startX+trackSpan/2,0,.014).name=key+'-aliquot-channel';
      const bar=box(lane,1,.100,.048,ion,0,0,.057);
      bar.name=key+'-equal-volume-anion-strip';
      const carriage=group(lane,key+'-aliquot-end-shoe',startX,0,0);
      box(carriage,.094,.105,.076,brass,0,.064,.059).name=key+'-aliquot-shoe-block';
      const marker=mesh(carriage,nib,brass,0,.092,.076);
      marker.name=key+'-equal-volume-anion-index';
      fractionRunners[key]={bar,carriage};
    }
    let chargeGroup=null,posBar,negA,negOH;
    function ensureCharge(){
    if(chargeGroup)return;
    chargeGroup=group(rack,'sample-charge-balance');
    const positiveMat=phong('#276b69',{shininess:18}),acidInk=phong('#285e84',{shininess:20});
    const waterPattern=inkMap(176,32,(ct,w,h)=>{
      ct.fillStyle='#b9894e';ct.fillRect(0,0,w,h);ct.strokeStyle='#f4dcaa';ct.lineWidth=3.5;
      for(let i=-h;i<w+h;i+=19){ct.beginPath();ct.moveTo(i,h);ct.lineTo(i+h,0);ct.stroke();}
    });
    const ohStrip=phong('#fff',{map:waterPattern,shininess:13});
    // The two narrow recesses are identical; all three actual inserts use the
    // same 0–100% geometry. A zero-width segment is hidden, not assigned a
    // fake minimum. A small cast border frames the reference ordinate.
    for(const y of Object.values(laneY)){
      box(chargeGroup,trackSpan+.086,.200,.041,neutral,startX+trackSpan/2,y,.116).name='charge-balance-channel';
      for(const x of [startX-.016,startX+trackSpan+.016])
        box(chargeGroup,.025,.176,.067,steel,x,y,.152).name='charge-scale-datum';
    }
    const loadSegment=(name,m,y)=>{const n=box(chargeGroup,1,.138,.043,m,0,y,.153);n.name=name;return n;};
    posBar=loadSegment('charge-positive-hydronium',positiveMat,laneY.stock);
    negA=loadSegment('charge-negative-acid',acidInk,laneY.diluted);negOH=loadSegment('charge-negative-water',ohStrip,laneY.diluted);
    }
    function setEqualAliquots(q,mode){
      if(!choices.includes(mode))mode='aliquot';
      const charging=mode!=='aliquot';ensureSelector();if(charging)ensureCharge();
      const print=charging?mode:(q.stock.anion>0?'aliquot-acid':'aliquot-water');
      for(const [k,{runner,label,witness}] of boardCaps){
        const active=k===mode;runner.position.z=active?.155:.181;witness.visible=active;
        label.material.color.setHex(active?0xd0e7d4:0xffffff);
      }
      if(boardPrint!==print){
        const paint=(c,w,h)=>charging?paintCharge(c,w,h,mode):paintBoard(c,w,h,q.stock.anion<=0);
        if(faceInk.map){const im=faceInk.map.image;paint(im.getContext('2d'),pW,pH);faceInk.map.needsUpdate=true;}
        else{faceInk.map=inkMap(pW,pH,paint);faceInk.needsUpdate=true;}
        boardPrint=print;
      }
      if(chargeGroup)chargeGroup.visible=charging;
      if(charging){
        slideRails.visible=false;
        const {h,anion,oh}=q[mode],norm=trackSpan/h;
        const set=(n,x,len)=>{n.visible=len>0;n.scale.x=len;n.position.x=startX+x+len*.5;};
        set(posBar,0,h*norm);set(negA,0,anion*norm);set(negOH,anion*norm,oh*norm);
        return;
      }
      // Both bars are proportional to n(A−) = [A−]·Vsample with equal V.
      // For water the reference is 0, NOT a valid 0/0 bar.
      const reference=q.stock.anion,defined=reference>0;
      slideRails.visible=defined;
      for(const key of ['stock','diluted']){
        const {bar,carriage}=fractionRunners[key],r=defined?clamp(q[key].anion/reference):0;
        bar.scale.x=trackSpan*r;bar.position.x=startX+bar.scale.x/2;carriage.position.x=startX+trackSpan*r;
      }
    }
    const cups={stock:makeCup('stock',variants.stock),diluted:makeCup('diluted',variants.diluted)};
    let prior=null,data=null,dead=false;panel.visible=samples.visible=false;
    function apply(input={},compact=false,close=false){
      if(dead||!input.result?.ok)return false;
      const q=input.result,drawSamples=!!input.showParticles;
      printScales(compact);
      if(q!==prior){
        const D=clamp(valid(q.params?.factor,1),1,CAP),
          av=q.stock?.alpha===null?null:clamp(valid(q.stock?.alpha,0)),bv=q.diluted?.alpha===null?null:clamp(valid(q.diluted?.alpha,0));
        cups.stock.advance(1,av);cups.diluted.advance(D,bv);setPH(q);
        prior=q;
        data={relativeVolumes:{stock:1,diluted:D,capacity:CAP},liquidHeightPerV0:HEIGHT/CAP,
          volumeReference:BASE,sampleTokens:TOKENS,usesModel:'weak-acid-equilibrium',noTimeBasis:true};
      }
      const phClose=input.view==='ph-read',aliquotClose=drawSamples&&input.view==='aliquot-read';
      panel.visible=overlay&&!phClose&&!aliquotClose;samples.visible=overlay&&drawSamples&&!close&&!phClose&&!aliquotClose;
      aliquot.visible=drawSamples&&!close&&!phClose;
      const boardMode=choices.includes(input.boardMode)?input.boardMode:'aliquot';
      if(aliquot.visible&&(q!==aliquotFor||boardMode!==shownBoard)){setEqualAliquots(q,boardMode);aliquotFor=q;shownBoard=boardMode;}
      return true;
    }
    function dispose(){
      if(dead)return false;dead=true;
      frame.removeFromParent();panel.removeFromParent();samples.removeFromParent();
      own.forEach(a=>a.dispose());own.clear();return true;
    }
    return Object.freeze({root:frame,apparatus,panel,samples,cups:Object.freeze(cups),phTrack,aliquot,rack,carriages:Object.freeze(carriages),
      boardKeyFor:object=>boardControls.get(object)??null,apply,dispose,get data(){return data;}});
  }
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe9f6f4,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 45% 34%, #fffffa 0%, #f4f9f4 55%, #dfeeea 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,90);
    scene.add(new T.HemisphereLight(0xf8ffff,0xc5dcd3,1.62));
    const keyLight=new T.DirectionalLight(0xfff5de,1.69);keyLight.position.set(-7,13,5);scene.add(keyLight);
    const fillLight=new T.DirectionalLight(0xd8f9ff,.71);fillLight.position.set(8,5,-8);scene.add(fillLight);
    const model=build(T,scene,{document:root.document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,overlay:true});
    if(!model){renderer.dispose();if(canvas.style)canvas.style.background=original||'';return null;}
    const {apparatus,panel,samples,cups,phTrack,aliquot,rack,carriages}=model;
    let w=1,h=1,dpr=0,dead=false;
    const supportsVolumeRead=['setViewport','setScissor','setScissorTest','clear'].every(k=>typeof renderer[k]==='function');
    const rim=BASE+HEIGHT+.395;
    const vec=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),lookAt=new T.Vector3(0,4.65,0);
    function fit(rig,view,drawSamples){
      const aspect=w/h;
      if(view==='front'||view==='side'){camera.position.set(0,4.65,28);camera.up.set(0,1,0);}
      else{
        const now={azimuth:valid(rig?.azimuth,initialView.azimuth),elevation:valid(rig?.elevation,initialView.elevation)};
        const q=orbit.pose(now,lookAt.toArray(),28);camera.position.set(...q.position);camera.up.set(...q.up);
      }
      camera.lookAt(lookAt);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const q of Object.values(variants)){
        for(const [xA,xB,yA,yB,zA,zB] of [[-3.50,3.50,-.420,.67,-3.52,3.52],[-2.29,2.29,.33,rim+.043,-2.29,2.29],
          [q.side*2.92-.405,q.side*2.92+.405,.01,10.23,-.43,.43]]){
          for(const x of [xA+q.x,xB+q.x])for(const y of [yA,yB])for(const z of [zA,zB]){
            const a=m[0]*x+m[4]*y+m[8]*z+m[12],d=m[1]*x+m[5]*y+m[9]*z+m[13];
            l=Math.min(l,a);r=Math.max(r,a);b=Math.min(b,d);t=Math.max(t,d);
          }
        }
      }
      const zoom=clamp(valid(rig?.zoom,1),.78,2.4),small=w<540;
      const rows=Math.min(w*.425,small?186:222),samplePixels=Math.min(rows*.53,h*.241),labelPixels=Math.min(49,rows*.28,h*.14),
        topPad=drawSamples?samplePixels+16:16,
        lowPad=labelPixels+19,usableH=Math.max(h*.46,h-topPad-lowPad-10),usableW=Math.max(w*.7,w-(small?20:34));
      const ySpan=t-b,xSpan=r-l;
      const fr=Math.max(ySpan*h/(2*usableH),xSpan*w/(2*usableW*aspect),3.65)/zoom;
      const centreX=(l+r)*.5,centreY=(b+t)*.5-(lowPad-topPad)*fr/h;
      side.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
      camera.position.addScaledVector(side,centreX).addScaledVector(up,centreY);camera.updateMatrixWorld(true);
      camera.top=fr;camera.bottom=-fr;camera.right=fr*aspect;camera.left=-fr*aspect;camera.updateProjectionMatrix();
      camera.getWorldDirection(forward);
      const modelY=p=>fr*(1-2*p/h),worldX=p=>fr*aspect*(2*p/w-1),unit=2*fr/h;
      // Both captions follow the current projected pair. Retaining an old
      // left/right decision can exchange the two specimens at the same pole.
      vec.set(variants.stock.x,lookAt.y,0).project(camera);
      const stockX=vec.x,stockY=vec.y;
      vec.set(variants.diluted.x,lookAt.y,0).project(camera);
      const separation=(stockX-vec.x)*w*.5;
      // A true sub-pixel horizontal tie uses the projected upper cup first.
      const stockOnLeft=Math.abs(separation)>.25?separation<0:stockY>=vec.y;
      const ordered=stockOnLeft?[cups.stock,cups.diluted]:[cups.diluted,cups.stock];
      for(const [i,c] of ordered.entries()){
        const x=worldX(w*(i===0?.264:.736));
        c.label.scale.set(rows*unit,labelPixels*unit,1);
        vec.set(x,modelY(h-labelPixels*.5-12),-9).applyMatrix4(camera.matrixWorld);c.label.position.copy(vec);
        c.pict.scale.set(rows*unit,samplePixels*unit,1);
        vec.set(x,modelY(samplePixels*.5+10),-9).applyMatrix4(camera.matrixWorld);c.pict.position.copy(vec);
        c.shadow.visible=forward.y<-.05;
      }
    }
    function readLowVolume(gl){
      // Two actual front/equal-scale crops of this one scene. The chart is
      // not stretched and nothing from the cylinders or rulers is copied.
      const gap=3,l=Math.floor((w-gap)/2),r=w-gap-l,
        scale=Math.min((Math.min(l,r)-12)/2.16,(h-55)/1.48,107),
        fr=h/(2*scale),baseCentre=BASE+5*HEIGHT/CAP;
      const tiles=[['stock',0,l],['diluted',l+gap,r]];
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,w,h);
      renderer.clear();
      renderer.setScissorTest(true);
      try{
        for(const [key,left,width] of tiles){
          const cup=cups[key],v=variants[key],cx=v.x+v.side*2.45,
            labelW=Math.min(width-15,222),labelH=Math.min(41,h*.181),
            volume=model.data.relativeVolumes[key];
          // Preserve both low-volume crops at their common original datum.
          // Above that range, shift only the right crop if its real liquid
          // level and adjacent absolute graduations would otherwise clip.
          const margin=Math.min(fr*.7,8*HEIGHT/CAP),
            cy=key==='diluted'&&volume>10?Math.max(baseCentre,BASE+HEIGHT*volume/CAP+margin-fr):baseCentre;
          camera.position.set(cx,cy,28);camera.up.set(0,1,0);camera.lookAt(cx,cy,0);camera.updateMatrixWorld(true);
          camera.left=-width/(2*scale);camera.right=-camera.left;camera.top=fr;camera.bottom=-fr;
          camera.updateProjectionMatrix();
          for(const c of Object.values(cups)){c.label.visible=c===cup;c.shadow.visible=false;}
          cup.label.scale.set(labelW/scale,labelH/scale,1);
          vec.set(0,fr-(h-labelH*.5-7)/scale,-9).applyMatrix4(camera.matrixWorld);cup.label.position.copy(vec);
          renderer.setViewport(left,0,width,h);
          renderer.setScissor(left,0,width,h);
          // Both actual crops must submit; a cleared but blank half is
          // not an observed comparison even if the other half drew.
          if(!submit(gl)||!(renderer.info?.render?.triangles>0))return false;
        }
      }finally{
        for(const c of Object.values(cups))c.label.visible=true;
        renderer.setScissorTest(false);
        renderer.setViewport(0,0,w,h);
      }
      return true;
    }
    // Use the ray through the last displayed, full 3D scene. The right
    // ruler is a virtual set point, not a simulation of dispensing reagent.
    // Its original 100 V₀ interval supplies both the direction and scale.
    let fullPresentation=false,boardPresentation=false,submitted=null;
    const buffer=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    const contextLive=gl=>(!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.();
    const contextReady=gl=>contextLive(gl)&&buffer(gl).every(v=>v===undefined||Number.isFinite(v)&&v>1);
    const identified=gl=>!!gl&&(!!gl.canvas||buffer(gl).some(n=>n!==undefined));
    const sameContext=(a,b)=>a===b||!identified(a)&&!identified(b);
    const surface=()=>canvas.getBoundingClientRect?canvas.getBoundingClientRect():{width:w,height:h};
    const hasLostContext=()=>renderer.getContext?.()?.isContextLost?.()===true;
    function invalidate(){fullPresentation=boardPresentation=false;submitted=null;}
    function refuse(){invalidate();dpr=0;return false;}
    function hasPresented(){
      const gl=renderer.getContext?.(),box=surface();
      if(dead||canvas.hidden||!submitted||!sameContext(gl,submitted.gl)||!contextReady(gl)||
        !box||box.width!==submitted.width||box.height!==submitted.height||
        buffer(gl).some((n,i)=>n!==submitted.buffer[i])||
        Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){
        invalidate();return false;
      }
      return true;
    }
    function submit(gl){
      if(!sameContext(renderer.getContext?.(),gl)||!contextReady(gl))return false;
      const before=renderer.info?.render?.frame;renderer.render(scene,camera);
      const after=renderer.info?.render?.frame;
      return sameContext(renderer.getContext?.(),gl)&&contextReady(gl)&&
        (!Number.isFinite(before)||Number.isFinite(after)&&after>before);
    }
    const ray=new T.Raycaster(),mouse=new T.Vector2(),axis0=new T.Vector3(),axis1=new T.Vector3();
    function surfaceAt(clientX,clientY){
      if(!hasPresented()||!(fullPresentation||boardPresentation)||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const rect=canvas.getBoundingClientRect?.();
      if(!rect||canvas.clientWidth!==w||canvas.clientHeight!==h||
        Math.abs(rect.width-w)>1||Math.abs(rect.height-h)>1||rect.width<1||rect.height<1)return null;
      const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
      if(x<0||x>1||y<0||y>1)return null;
      camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
      ray.setFromCamera(mouse.set(x*2-1,1-y*2),camera);
      // Front-layer sample/title cards and the solid holder (including the
      // uneditable stock side) must never grant a through-object drag.
      if((panel.visible&&ray.intersectObjects(panel.children,false).some(e=>e.object.visible))||
         (samples.visible&&ray.intersectObjects(samples.children,false).some(e=>e.object.visible)))return null;
      const hit=ray.intersectObject(apparatus,true).find(({object})=>{
        if(!object.isMesh||object.material?.visible===false||object.material?.opacity<.12)return false;
        for(let o=object;o;o=o.parent)if(!o.visible)return false;
        return true;
      });
      return hit?{hit,rect}:null;
    }
    function inspectionAt(clientX,clientY){
      const target=surfaceAt(clientX,clientY),key=target&&model.boardKeyFor(target.hit.object);
      if(key&&aliquot.visible)return 'board:'+key;
      if(!fullPresentation)return null;
      for(let n=target?.hit.object;n;n=n.parent){
        if(n===phTrack)return 'ph-read';
        if(n===rack&&aliquot.visible)return 'aliquot-read';
      }
      return null;
    }
    function onPHRuler(x,y){return inspectionAt(x,y)==='ph-read';}
    function dilutionGrip(clientX,clientY){
      const target=surfaceAt(clientX,clientY);if(!target)return null;
      const {hit,rect}=target,c=cups.diluted,isShoe=hit.object.parent===c.cursor;
      if(!hit||(!isShoe&&!c.printedFaces.has(hit.object)))return null;
      const local=hit.point.clone();c.rule.worldToLocal(local);
      const hitFactor=(local.y-BASE)/HEIGHT*CAP;
      if(!isShoe&&(hitFactor<-.4||hitFactor>CAP+.4))return null;
      c.rule.localToWorld(axis0.set(local.x,BASE,local.z)).project(camera);
      c.rule.localToWorld(axis1.set(local.x,BASE+HEIGHT,local.z)).project(camera);
      const dx=(axis1.x-axis0.x)*rect.width*.5,dy=(axis0.y-axis1.y)*rect.height*.5,ss=dx*dx+dy*dy;
      // End-on, the graduations cannot be resolved. Keep normal orbit.
      if(ss<96*96)return null;
      return {kind:isShoe?'cursor':'engraving',factor:hitFactor,
        xSlope:CAP*dx/ss,ySlope:CAP*dy/ss,left:rect.left,top:rect.top,width:rect.width,height:rect.height};
    }
    function render(input={}){
      invalidate();
      const gl=renderer.getContext?.();
      if(dead||!input.result?.ok)return false;
      if(!contextLive(gl))return refuse();
      const ww=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,hh=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const d=Math.min(root.devicePixelRatio||1,ww>=880?1.4:1.65);
      if(ww!==w||hh!==h||d!==dpr){w=ww;h=hh;dpr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      const initial=surface();if(!(initial?.width>1&&initial.height>1)||!contextReady(gl)||!sameContext(renderer.getContext?.(),gl))return refuse();
      const q=input.result,drawSamples=!!input.showParticles,
        close=input.view==='volume-read'&&supportsVolumeRead&&w>=270&&h>=145;
      if(!model.apply(input,close?(q.params?.factor>10?'read-all':'read'):w<540||h<400,close))return refuse();
      scene.userData=model.data;
      const phClose=input.view==='ph-read',aliquotClose=drawSamples&&input.view==='aliquot-read';
      if(aliquotClose){
        // Same tilted face and same meshes as the bench; use its normal
        // for an undistorted read, then restore the original orbit on exit.
        rack.updateWorldMatrix(true,false);
        const target=rack.localToWorld(new T.Vector3(0,.303,.10)),
          eye=rack.localToWorld(new T.Vector3(0,.303,24)),aspect=w/h,fr=Math.max(1.22,2.09/aspect);
        camera.position.copy(eye);camera.up.set(0,1,0);camera.lookAt(target);camera.updateMatrixWorld(true);
        camera.left=-fr*aspect;camera.right=fr*aspect;camera.top=fr;camera.bottom=-fr;camera.updateProjectionMatrix();
        for(const cup of Object.values(cups))cup.shadow.visible=false;
        if(!submit(gl))return refuse();boardPresentation=true;
      }else if(phClose){
        // Inspect the two true fingers against the actual front scale in this
        // same bench. Keep the user's free-orbit camera parameters in the app.
        const a=carriages.stock.c.position.y,b=carriages.diluted.c.position.y,c=(a+b)/2,
          aspect=w/h,fr=Math.max(1.38,Math.abs(b-a)/2+.84,1.65/aspect);
        camera.position.set(0,c,28);camera.up.set(0,1,0);camera.lookAt(0,c,0);camera.updateMatrixWorld(true);
        camera.left=-fr*aspect;camera.right=fr*aspect;camera.top=fr;camera.bottom=-fr;camera.updateProjectionMatrix();
        for(const cup of Object.values(cups))cup.shadow.visible=false;
        if(!submit(gl))return refuse();
      }else if(close){if(!readLowVolume(gl))return refuse();}
      else {fit(input.camera,input.view,drawSamples);if(!submit(gl))return refuse();fullPresentation=input.view==='orbit';}
      const box=surface();
      if(!box||box.width!==initial.width||box.height!==initial.height||
        !contextReady(gl)||!sameContext(renderer.getContext?.(),gl))return refuse();
      submitted={gl,frame:renderer.info?.render?.frame,buffer:buffer(gl),width:box.width,height:box.height};
      return true;
    }
    function destroy(){
      if(dead)return;dead=true;invalidate();model.dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,destroy,hasPresented,hasLostContext,supportsVolumeRead,supportsPHRead:true,supportsAliquotRead:true,onPHRuler,inspectionAt,dilutionGrip});
  }
  return Object.freeze({create,build});
});
