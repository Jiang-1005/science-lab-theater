/* Equal-volume virtual A + B → P reaction windows. Positions are fixed
 * illustration sites, not particle trajectories. The current Core sample
 * determines the number of complete display symbols in both views. */
((root,factory)=>{
  if(typeof module==='object'&&module.exports)module.exports=factory(root,require('./reaction-rate-core.js'));
  else root.ReactionRateStage=factory(root);
})(globalThis,function stageFactory(root,core){
  'use strict';
  const HALF=Math.PI/2,PI=Math.PI,UNIT=.05,PER_MOLAR=20,MAX=30;
  const W=5.70,D=5.18,Y0=.72,HH=6.46,HALF_SPAN=3.73;
  const FLOOR_OUTER=Y0-.082,POST_BOTTOM=-.032,POST_HEIGHT=FLOOR_OUTER-POST_BOTTOM;
  const SIDE_X=(W+.33)*.5,SIDE_Y=.389,SIDE_H=.744,SIDE_W=1.74;
  const defaults=Object.freeze({azimuth:344,elevation:23,zoom:1});
  const variants=Object.freeze({
    alpha:Object.freeze({x:-HALF_SPAN,name:'甲组',number:'甲',ink:'#406f75',pale:'#d2e7e3',notches:1}),
    beta:Object.freeze({x:HALF_SPAN,name:'乙组',number:'乙',ink:'#735b77',pale:'#e7deea',notches:2})
  });
  const species=Object.freeze(['a','b','p']);
  const finite=(x,f)=>Number.isFinite(x)?x:f,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  // A classroom comparison scale, not a physical optical measurement. The original
  // 0.05 mol/L view remains the default. A 10×/100× finer view is safe only when
  // every initial stock in BOTH equal-volume vessels fits all 30 existing sites.
  // Check accepted decimal text (not doubles near 0.15 and 0.015 boundaries).
  const densityCache=new WeakMap();
  function fineDensity(solution){
    if(!solution||typeof solution!=='object'||!solution.ok)return PER_MOLAR;
    const memo=densityCache.get(solution);if(memo!==undefined)return memo;
    let per=PER_MOLAR,positive=false;
    const stocks=[];
    for(const id of ['alpha','beta'])for(const key of ['a0','b0']){
      const value=solution.paramsExact?.[id]?.[key],m=typeof value==='string'&&/^(\d+)(?:\.(\d+))?$/.exec(value);
      if(!m)return PER_MOLAR;
      const f=m[2]||'',n=BigInt(m[1]+f),d=10n**BigInt(f.length);stocks.push([n,d]);positive||=n>0n;
    }
    if(positive)for(const p of [2000,200]){
      if(stocks.every(([n,d])=>n*BigInt(p)<=BigInt(MAX)*d)){per=p;break;}
    }
    if(Object.isFrozen(solution))densityCache.set(solution,per);return per;
  }
  function particleCount(concentration,per=PER_MOLAR){
    return concentration>0&&Number.isFinite(concentration)?Math.min(MAX,Math.floor(concentration*per)):0;
  }
  function exactStockBins(value,strict,per){
    const digits=typeof value==='string'&&/^(\d+)(?:\.(\d+))?$/.exec(value);
    if(!digits)return null;
    const decimals=digits[2]||'', scale=10n**BigInt(decimals.length);
    const units=BigInt(digits[1]+decimals)*BigInt(per);
    // For a strict upper bound, an exactly full stock bin is still unreached.
    return Math.min(MAX,Number((strict&&units>0n?units-1n:units)/scale));
  }
  const symbolCache=new WeakMap();
  function symbolCounts(solution,id,fine=false){
    const group=solution?.groups?.[id];
    if(!group)return null;
    let small=symbolCache.get(solution);
    if(!small){small=Object.create(null);if(Object.isFrozen(solution))symbolCache.set(solution,small);}
    const per=fine?fineDensity(solution):PER_MOLAR,key=id+':'+per;
    if(!small[key]){
      const exact=(core??root.ReactionRateCore)?.equalReferenceSymbolBins?.(solution,id,per);
      const bins=Object.fromEntries(species.map(k=>[k,exact?Math.min(MAX,exact[k]):particleCount(group[k],per)]));
      const input=solution.paramsExact?.[id],time=solution.paramsExact?.t;
      const still=time==='0'||group.status==='empty',settled=group.status==='running'&&Number(time)>0;
      if(!exact&&input&&(still||settled)){
        // The committed stocks are exact at zero/with no partner. Otherwise
        // finite-time kinetics consumes a positive amount without exhausting
        // the limiting stock, even when its floating readout rounds to a bin.
        const ceilings={a:exactStockBins(input.a0,!still,per),b:exactStockBins(input.b0,!still,per),
          p:still?0:exactStockBins(group.pMaxExact,true,per)};
        for(const k of species)if(ceilings[k]!==null)bins[k]=still?ceilings[k]:Math.min(bins[k],ceilings[k]);
      }
      small[key]=Object.freeze(bins);
    }
    return small[key];
  }
  function hzseed(x){ let n=(x+16384)|0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;}; }
  function sites(){
    // A spatially distributed, deterministic pool. Every possible symbol
    // gets a separate, sufficiently distant site. This is never time-based.
    const positions=[],rnd=hzseed(313985);
    for(let y=0;y<6;y++)for(let x=0;x<6;x++)for(let z=0;z<4;z++)
      positions.push([-.04+(x-2.5)*.846+(rnd()-.5)*.142,
        Y0+.64+y*1.035+(rnd()-.5)*.150,(z-1.5)*1.249+(rnd()-.5)*.159]);
    const ready=[],dist=positions.map(()=>Infinity),start=[.09,3.7,1.94];
    const ds=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
    for(let i=0;i<MAX*3;i++){
      let best=-1,score=i===0?Infinity:-1;
      for(let j=0;j<positions.length;j++){
        if(dist[j]===-1)continue;
        const s=i===0?ds(positions[j],start):dist[j]*(.95+rnd()*.10);
        if(i===0?s<score:s>score){score=s;best=j;}
      }
      const pos=positions[best];ready.push(Object.freeze({pos:Object.freeze(pos),
        orient:Object.freeze([rnd()*.58-.28,rnd()*1.63-.78,rnd()*2.72-1.36])}));
      dist[best]=-1;
      for(let j=0;j<positions.length;j++)if(dist[j]>=0)dist[j]=Math.min(dist[j],ds(pos,positions[j]));
    }
    return Object.freeze(ready);
  }
  const samples=sites();

  // One authored twin instrument. A host may supply its own parent and
  // Canvas2D factory; only standalone presentation owns lights, shadow,
  // screen-space caption sprites or stencil masks. No host renderer/scene.
  function buildChambers(T,parent,{document,anisotropy=1,standalone=false,owned=new Set()}={}){
    const keep=x=>{owned.add(x);return x;};
    const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,g,m,x,y,z)=>put(p,new T.Mesh(g,m),x,y,z);
    const basic=(color,o={})=>keep(new T.MeshBasicMaterial({color,...o}));
    const satin=(color,o={})=>keep(new T.MeshPhongMaterial({color,shininess:30,specular:'#a6bbb3',...o}));
    const cj='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function ink(c,s,x,y,h,co,lim,font=cj){
      c.font='700 '+h+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=co;
      c.fillText(s,x,y,lim);
    }
    function tile(w,h,paint){const a=document.createElement('canvas');a.width=w;a.height=h;if(paint)paint(a.getContext('2d'),w,h);return a;}
    function texture(w,h,paint){
      const tx=keep(new T.CanvasTexture(tile(w,h,paint)));
      tx.colorSpace=T.SRGBColorSpace;tx.minFilter=T.LinearFilter;tx.generateMipmaps=false;
      tx.anisotropy=Math.min(8,anisotropy);
      return tx;
    }
    const studioFaces=Array.from({length:6},(_,i)=>tile(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#f9fff4');g.addColorStop(.41,'#dcebe1');g.addColorStop(.72,'#7e9f9b');g.addColorStop(1,'#bdcfc9');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#fffaf0';if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(9+4*i,8,23,75);c.fillRect(70,17,13,56);}
    }));
    // The six original softbox paintings are retained. Reconcile only the
    // shared directional border bands, where independently painted faces
    // otherwise put an abrupt false stripe across the same metal surface.
    // This is appearance-only: material parameters and apparatus are fixed.
    function joinStudioFaces(faces){
      const n=faces[0].width,contexts=faces.map(face=>face.getContext('2d'));
      if(!contexts.every(c=>c?.getImageData&&c?.putImageData&&c?.createImageData))return;
      const floor=Math.floor,min=Math.min,round=Math.round;
      const src=contexts.map(c=>new Uint8ClampedArray(c.getImageData(0,0,n,n).data));
      // Face orientation (normal, column, row), each as axis and sign.
      // On an adjacent face one projected coordinate is outside its square
      // and clamps to the common edge. Thus every border sample is only a
      // one-dimensional interpolation of that real edge, not four texels.
      const axes=[[0,1,2,-1,1,-1],[0,-1,2,1,1,-1],[1,1,0,1,2,1],
        [1,-1,0,1,2,-1],[2,1,0,1,1,-1],[2,-1,0,-1,1,-1]];
      const coord=new Float64Array(n),abs=new Float64Array(n),weight=new Float64Array(n);
      for(let i=0;i<n;i++){
        coord[i]=2*(i+.5)/n-1;abs[i]=Math.abs(coord[i]);
        const t=clamp((abs[i]-.82)/.18,0,1);weight[i]=t*t*(3-2*t);
      }
      const active=[],border=[],denom=[];
      for(let k=0;k<n;k++)if(weight[k])active.push(k);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const w=weight[x]+weight[y];if(w){border.push((y*n+x)*4);denom.push(1+w);}
      }
      // The same projected edge coordinate occurs on every cube face.
      // Compute its two source indices and interpolation weights once.
      const lo=new Uint8Array(2*n*n),hi=new Uint8Array(2*n*n),fraction=new Float64Array(2*n*n);
      for(const k of active)for(let s=0;s<2;s++)for(let j=0;j<n;j++){
        const i=(s*n+k)*n+j,q=clamp((coord[j]*(s?1:-1)/abs[k]+1)*n*.5-.5,0,n-1),a=floor(q);
        lo[i]=a;hi[i]=min(n-1,a+1);fraction[i]=q-a;
      }
      for(let f=0;f<6;f++){
        const out=contexts[f].createImageData(n,n),raw=src[f],pixels=new Uint8ClampedArray(raw),mix=new Float64Array(raw),m=axes[f];
        const order=m[2]<m[4]?[0,1]:[1,0];
        // Visit edge strips rather than every face pixel. At the corners
        // both original neighbor contributions are accumulated in axis order.
        for(const j of order)for(const k of active){
          const w=weight[k];
          const a=2+2*j,other=j===0?4:2,axis=m[a],sign=(coord[k]>0?1:-1)*m[a+1],face=axis*2+(sign<0?1:0),near=axes[face],
            fixedU=near[2]===m[0],fixed=fixedU?2:4,variable=fixedU?4:2,edge=near[fixed+1]*m[1]>0?n-1:0,
            offset=edge*4*(fixedU?1:n),stride=4*(fixedU?n:1),d=src[face],
            base=((near[variable+1]*m[other+1]>0?1:0)*n+k)*n;
          for(let t=0;t<n;t++){
            const i=(j===0?t*n+k:k*n+t)*4,q=base+t,p0=offset+lo[q]*stride,p1=offset+hi[q]*stride,v=fraction[q],u=1-v;
            mix[i]+=w*(d[p0]*u+d[p1]*v);mix[i+1]+=w*(d[p0+1]*u+d[p1+1]*v);mix[i+2]+=w*(d[p0+2]*u+d[p1+2]*v);
          }
        }
        for(let j=0;j<border.length;j++){
          const i=border[j],total=denom[j];
          pixels[i]=round(mix[i]/total);pixels[i+1]=round(mix[i+1]/total);pixels[i+2]=round(mix[i+2]/total);
        }
        out.data.set(pixels);contexts[f].putImageData(out,0,0);
      }
    }
    joinStudioFaces(studioFaces);
    const studio=keep(new T.CubeTexture(studioFaces));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(color,ref=.30,opt={})=>satin(color,{envMap:studio,combine:T.MixOperation,reflectivity:ref,...opt});
    if(standalone){
      parent.add(new T.HemisphereLight(0xf8ffef,0xb8d7cf,1.67));
      put(parent,new T.DirectionalLight(0xffefcf,1.80),-8,13,10);
      put(parent,new T.DirectionalLight(0xcfefff,.76),8,5,-10);
    }
    const transparent={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#b8e0db',.22,{...transparent,opacity:.136,shininess:88}),
      thick=alloy('#b1dfdb',.24,{...transparent,opacity:.173,shininess:72}),
      polished=alloy('#b9ece2',.34,{...transparent,opacity:.49,shininess:100}),
      bright=alloy('#dfeae1',.25),alu=alloy('#adc7c0',.33),dark=satin('#3d6263',{shininess:22}),
      rubber=satin('#526963',{shininess:11}),gasket=satin('#7f9791',{shininess:24}),
      fascia=satin('#e9efdf',{shininess:21});
    const orange=alloy('#bd542d',.09,{shininess:29,specular:'#e4ae6b'}),
      blue=alloy('#28748e',.11,{shininess:25,specular:'#a9d1d3'}),
      join=alloy('#536881',.10,{shininess:27});
    const shadowTex=standalone?texture(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(51,89,73,.35)');g.addColorStop(.62,'rgba(51,89,73,.17)');g.addColorStop(1,'rgba(51,89,73,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }):null;
    const shadowInk=standalone?basic('#fff',{map:shadowTex,transparent:true,depthWrite:false}):null;
    const P=keep(new T.PlaneGeometry()),Q=keep(new T.BoxGeometry()),disk=keep(new T.CylinderGeometry(1,1,1,36)),
      sphere=keep(new T.SphereGeometry(1,12,10)),link=keep(new T.CylinderGeometry(.070,.070,.323,12));
    const rounded=new Map(),tmp=new T.Vector3(),inner=new T.Vector3();
    function box(p,w,h,d,m,x,y,z,r=0){
      let geom=Q;
      if(r){
        const k=[w,h,d,r].join(':');geom=rounded.get(k);
        if(!geom){
          const s=[w,h,d];geom=keep(new T.BoxGeometry(w,h,d,5,5,5));
          const {position:n,normal}=geom.attributes;
          for(let i=0;i<n.count;i++){
            tmp.fromBufferAttribute(n,i);
            for(let j=0;j<3;j++){
              const ix=Math.round((tmp.getComponent(j)/s[j]+.5)*5);
              inner.setComponent(j,(ix<3?-1:1)*(s[j]*.5-r));tmp.setComponent(j,ix<3?ix-2:ix-3);
            }
            tmp.normalize();normal.setXYZ(i,tmp.x,tmp.y,tmp.z);tmp.multiplyScalar(r).add(inner);n.setXYZ(i,tmp.x,tmp.y,tmp.z);
          }
          rounded.set(k,geom);
        }
      }
      const o=mesh(p,geom,m,x,y,z);if(!r)o.scale.set(w,h,d);return o;
    }
    function shape(f,w,d,r){
      const X=w*.5,Z=d*.5;f.moveTo(-X+r,-Z);f.lineTo(X-r,-Z);f.quadraticCurveTo(X,-Z,X,-Z+r);
      f.lineTo(X,Z-r);f.quadraticCurveTo(X,Z,X-r,Z);f.lineTo(-X+r,Z);f.quadraticCurveTo(-X,Z,-X,Z-r);
      f.lineTo(-X,-Z+r);f.quadraticCurveTo(-X,-Z,-X+r,-Z);f.closePath();return f;
    }
    const screwX=W*.5-.139,screwZ=D*.5-.139;
    function tray(w,d,r,t,h,bore=0){
      const f=shape(new T.Shape(),w,d,r);
      if(t)f.holes.push(shape(new T.Path(),w-2*t,d-2*t,r-t));
      if(bore)for(const x of [-screwX,screwX])for(const z of [-screwZ,screwZ]){
        const hole=new T.Path();hole.absarc(x,z,bore,0,2*PI);f.holes.push(hole);
      }
      return keep(new T.ExtrudeGeometry(f,{depth:h,bevelEnabled:false,curveSegments:9}));
    }
    function layer(p,geo,mat,y,order=0){
      const a=mesh(p,geo,mat,0,y,0);a.rotation.x=-HALF;a.renderOrder=order;return a;
    }
    function disc(p,r,h,m,x,y,z){
      const a=mesh(p,disk,m,x,y,z);a.scale.set(r,h,r);return a;
    }
    function plate(p,w,h,m,x,y,z){
      const a=mesh(p,P,m,x,y,z);a.scale.set(w,h,1);return a;
    }
    const chamberGeometry=tray(W,D,.48,.113,HH),windowCap=tray(W-.012,D-.012,.474,0,.090),
      silhouette=standalone?tray(W,D,.48,0,HH):null,
      // The original polished collars are real bands *outside* the wall.
      // Match their inner rounded profile directly to that wall, including
      // every original corner facet. Keep the outer outline/height and
      // material; the old .130 web occupied the same glass volume.
      polishTrim=tray(W+.062,D+.062,.511,.031,.083),baseTrim=tray(W+.33,D+.33,.583,.252,.35),
      gasketTrim=tray(W+.09,D+.09,.510,.164,.098);
    // The pane rises .075 above the bottom of the cap. Relieve the skirt
    // around its edge, then compress the seal on the pane, not inside it.
    const capSkirt=tray(W+.23,D+.23,.542,.114,.075),
      capSeal=tray(W+.198,D+.198,.526,.166,.056),
      capTrim=tray(W+.23,D+.23,.542,.182,.094),
      crown=tray(W+.09,D+.09,.510,.164,.108,.024);
    const head=new T.Shape(),socket=new T.Path();
    head.absarc(0,0,.068,0,2*PI);
    socket.moveTo(.020,0);
    for(let i=1;i<6;i++)socket.lineTo(.020*Math.cos(i*PI/3),.020*Math.sin(i*PI/3));
    socket.closePath();head.holes.push(socket);
    const screwHead=keep(new T.ExtrudeGeometry(head,{depth:.009,curveSegments:12,
      bevelSegments:1,bevelSize:.004,bevelThickness:.004}));
    const tokenDummy=new T.Group(),linkSpin=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),HALF),
      tokenCube=box(new T.Group(),.352,.352,.352,blue,0,0,0,.086).geometry,
      joinedCube=box(new T.Group(),.286,.286,.286,blue,0,0,0,.061).geometry,
      child=new T.Matrix4(),cc=new T.Matrix4(),vec=new T.Vector3(),scale1=new T.Vector3(1,1,1),
      identity=new T.Quaternion(),Z=new T.Vector3();
    const frame=group(parent,'reaction-instrument'),cards=standalone?group(parent,'reaction-chamber-captions'):null;
    function markGeometry(g,geo,material,name,index,off=0,mult=1,isLink=false){
      const obj=keep(put(g,new T.InstancedMesh(geo,material,MAX)));obj.name=name;
      obj.frustumCulled=false;obj.userData={marker:true,component:name};
      for(let i=0;i<MAX;i++){
        const v=samples[i*3+index];
        tokenDummy.position.set(...v.pos);tokenDummy.rotation.set(...v.orient);tokenDummy.updateMatrix();
        vec.set(off,0,0);Z.copy(scale1).multiplyScalar(mult);
        child.compose(vec,isLink?linkSpin:identity,Z);cc.multiplyMatrices(tokenDummy.matrix,child);
        obj.setMatrixAt(i,cc);
      }
      obj.computeBoundingSphere(); // Bound the complete static pool, not the currently exposed prefix.
      obj.count=0;obj.instanceMatrix.needsUpdate=true;return obj;
    }
    // Transparent walls can superimpose two distinct sample stories at
    // glancing angles. Use the actual near chamber silhouette to mask
    // only the far schematic symbols in shared pixels, never the glass.
    const sampleStencil=standalone?basic('#fff',{colorWrite:false,depthWrite:false,depthTest:false,
      stencilWrite:true,stencilWriteMask:1,stencilRef:1,stencilFuncMask:1,
      stencilZPass:T.ReplaceStencilOp}):null;
    function newSpecies(g,id,key,index,inks){
      const [orange,blue,join]=inks;
      const set=group(g,'species-'+key+'-'+id),name=id+'-marker-'+key;
      const components=key==='a'?[markGeometry(set,sphere,orange,name+'-sphere',index,0,.174)]:
        key==='b'?[markGeometry(set,tokenCube,blue,name+'-cube',index)]:
          [markGeometry(set,sphere,orange,name+'-linked-sphere',index,-.161,.153),
            markGeometry(set,joinedCube,blue,name+'-linked-cube',index,.161,1),
            markGeometry(set,link,join,name+'-connection',index,0,1,true)];
      let previous=-1;
      return {update(concentration,count,unit){
        if(count!==previous){
          for(const c of components)c.count=count;
          previous=count;
        }
        set.visible=count>0;
        set.userData={concentration,count,belowUnit:concentration>0&&count===0,unit,species:key,schematic:true};
      }};
    }
    // Frame-mounted set-temperature rail. It indicates the controlled
    // condition, not a measured transient temperature or kinetic energy.
    const thermoWidth=2.64,thermoRun=2.20,thermoH=.66,thermoDrop=(.60-thermoH)*.5,thermoMin=10,thermoMax=50,
      thermoX=t=>thermoRun*((t-thermoMin)/(thermoMax-thermoMin)-.5),
      thermoTac=new Map(),thermoInk=texture(528,132,(c,w,h)=>{
        c.fillStyle='#e2e8d4';c.fillRect(0,0,w,h);
        // Keep the original setting/unit ink in the clear gaps between major digits,
        // below the actual slider hairline, not beneath its moving copper tab.
        ink(c,'设温',99,103,24,'#244d4b',50,cj);
        ink(c,'°C',429,103,24,'#244d4b',37,cj);
        c.fillStyle='#315652';c.fillRect(44,65,440,3);
        for(let n=0;n<=8;n++){
          const x=44+n*55,major=n%2===0;c.fillRect(x-1,major?42:51,3,major?25:16);
          if(major)ink(c,String(10+n*5),x,103,84,'#274748',54,mono);
        }
      }),thermoLacquer=basic('#fff',{map:thermoInk}),thermoBrass=alloy('#b88039',.34);
    // The original small neck matches the index below. Widen only the
    // upper, unprinted end into a moulded finger paddle on the same sled.
    // Its .132 half-span remains inside the original .135 end allowance.
    // The counter-side view and its real engraved numbers are not re-inked.
    let thermoGrip=null;
    if(standalone){
      const p=new T.Shape();p.moveTo(-.062,.133);p.quadraticCurveTo(-.080,.133,-.080,.151);
      p.lineTo(-.080,.269);p.quadraticCurveTo(-.080,.286,-.103,.295);
      p.quadraticCurveTo(-.127,.303,-.127,.324);p.lineTo(-.127,.366);
      p.quadraticCurveTo(-.127,.390,-.104,.390);p.lineTo(.104,.390);
      p.quadraticCurveTo(.127,.390,.127,.366);p.lineTo(.127,.324);
      p.quadraticCurveTo(.127,.303,.103,.295);p.quadraticCurveTo(.080,.286,.080,.269);
      p.lineTo(.080,.151);p.quadraticCurveTo(.080,.133,.062,.133);p.closePath();
      thermoGrip=keep(new T.ExtrudeGeometry(p,{depth:.059,bevelEnabled:true,bevelSize:.005,
        bevelThickness:.006,bevelSegments:2,curveSegments:5,steps:1}));
    }
    function thermostat(structure,id,side){
      const rail=group(structure,'temperature-station-'+id+'-'+side,-side*1.05,.40,side*(D/2+.12));
      rail.rotation.y=side===1?0:PI;
      // The short shoe seats 0.05 units into the metal surround; the
      // inscribed plate stays outside the opening and below the first symbols.
      const body=box(rail,thermoWidth+.10,thermoH+.068,.124,dark,0,thermoDrop,.002,.032);
      body.name='temperature-rail-seat-'+id;
      const enamel=plate(rail,thermoWidth,thermoH,thermoLacquer,0,thermoDrop,.066);
      enamel.name='temperature-engraved-scale-'+id;thermoTac.set(enamel,{id,rail});
      const sled=group(rail,'temperature-slider-'+id);
      // The hairline indexes the engraved tick, while the tactile copper
      // tab stays above the line so it does not obliterate its own reading.
      const pad=thermoGrip?mesh(sled,thermoGrip,thermoBrass,0,0,.0625):
        box(sled,.155,.140,.071,thermoBrass,0,.206,.092,.021);
      pad.name='temperature-slider-thumb-'+id;thermoTac.set(pad,{id,rail,thumb:true});
      const line=box(sled,.083,.175,.018,dark,0,.077,.080,.005);
      line.name='temperature-index-'+id;thermoTac.set(line,{id,rail,thumb:true});
      return sled;
    }
    function makeChamber(id,look){
      const stand=group(frame,'chamber-'+id,look.x),surfaces=group(stand,'glass-'+id),
        symbols=group(stand,'particles-'+id),structure=group(stand,'chamber-frame-'+id);
      const sw=alloy(look.ink,.20),pale=alloy(look.pale,.23);
      let shade=null;
      if(standalone){
        shade=plate(structure,7.13,6.30,shadowInk,0,-.246,0);shade.rotation.x=-HALF;
        shade.renderOrder=-20;shade.name='soft-background-shadow';
      }
      const baseY=.136,baseTop=baseY+.35,capY=Y0+HH+.009,capTop=capY+.225,
        upperTrimTop=Y0+HH+.244+.098;
      layer(structure,baseTrim,bright,baseY);
      // Seat the original open trim on both real bearing faces instead
      // of leaving it floating below the glass. Its horizontal profile,
      // the clear chamber, the corner posts and the opening stay fixed.
      const lowerGasket=layer(structure,gasketTrim,gasket,baseTop);
      lowerGasket.scale.z=(FLOOR_OUTER-baseTop)/.098;
      layer(structure,capSkirt,alu,capY);
      layer(structure,capSeal,dark,capY+.075);
      layer(structure,capTrim,alu,capY+.131);
      layer(structure,crown,bright,capTop);
      for(const s of [-1,1])for(const r of [-1,1]){
        const x=s*(W*.5-.40),z=r*(D*.5-.367),foot=group(structure,id+'-edge-foot',x,0,z);
        box(foot,.78,.213,.668,alu,0,.091,0,.064);
        box(foot,.722,.139,.625,rubber,0,-.085,0,.055);
        // Exterior feet seat on the glass underside; the old posts rose
        // through the sealed window and protruded into the viewing chamber.
        box(foot,.263,POST_HEIGHT,.279,pale,0,POST_BOTTOM+POST_HEIGHT*.5,0,.058);
        // Each shank reaches the cap through a bore. Its end forms the
        // bottom of the socket; the bevel sits entirely on the curved rim.
        disc(structure,.022,upperTrimTop-capTop,fascia,s*screwX,(capTop+upperTrimTop)/2,r*screwZ);
        mesh(structure,screwHead,sw,s*screwX,upperTrimTop+.004,r*screwZ).rotation.x=-HALF;
      }
      const enclosure=layer(surfaces,chamberGeometry,glass,Y0,5);
      enclosure.name='chamber-volume-'+id;
      enclosure.userData={width:W,depth:D,height:HH,thickness:.113,isEqualVolumeModel:true,actualContainer:false};
      const lid=layer(surfaces,windowCap,thick,Y0+HH-.006,4),floor=layer(surfaces,windowCap,thick,FLOOR_OUTER,4);
      lid.name='clear-top-'+id;floor.name='clear-bottom-'+id;
      layer(surfaces,polishTrim,polished,Y0+.064,6);layer(surfaces,polishTrim,polished,Y0+HH-.105,6);
      // The face of each short plaque sits outside the frame. At the
      // rear the number faces outwards, rather than a mirrored sticker.
      const metalMark=texture(128,96,(c,w,h)=>{
        c.fillStyle=look.ink;c.fillRect(0,0,w,h);c.strokeStyle='#f6f6e6bb';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
        ink(c,look.number,w*.5,h*.52,67,'#fff8e5',w*.84);
      });
      // A thin enamel insert overlaps the seat, with the original text at
      // the original depth. The four edges and reverse sample plain enamel.
      const painted=basic('#fff',{map:metalMark}),insert=keep(new T.BoxGeometry(.847,.376,.024));
      const {normal,uv}=insert.attributes;
      for(let i=0;i<uv.count;i++)if(normal.getZ(i)<.99)uv.setXY(i,.08,.09);
      for(const sign of [-1,1]){
        const faceZ=sign*(D*.5+.307);
        box(structure,1.74,.429,.180,sw,sign*1.49,.443,faceZ-sign*.097,.023).name='chamber-badge-seat';
        const inscribed=mesh(structure,insert,painted,sign*1.83,.443,faceZ-sign*.012);
        inscribed.rotation.y=sign===1?0:PI;inscribed.name='chamber-identification-'+id;
        // One raised bar for 甲, two for 乙, left of the text on either side.
        for(let i=0;i<look.notches;i++){
          const offset=.98+(i-(look.notches-1)*.5)*.288;
          box(structure,.126,.270,.058,fascia,sign*offset,.443,faceZ+sign*.004,.019).name='chamber-identifier-ridge';
        }
      }
      // A real side-facing identification panel in each chamber's existing
      // lower aluminum band. Leave the large floating temperature readouts as
      // overview, but don't rely on horizontal slot order to identify glass.
      const sideTexture=texture(144,118,(c,w,h)=>{
        c.fillStyle=look.ink;c.fillRect(0,0,w,h);c.strokeStyle='#f7f9e7bb';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
        ink(c,look.number,w*.5,h*.52,94,'#fffce9',w*.86);
      });
      const sideInk=basic('#fff',{map:sideTexture}),sideInsert=keep(new T.BoxGeometry(.922,.635,.025));
      const {normal:sideNormal,uv:sideUV}=sideInsert.attributes;
      for(let i=0;i<sideUV.count;i++)if(sideNormal.getZ(i)<.99)sideUV.setXY(i,.08,.09);
      const thermoSliders=[thermostat(structure,id,1),thermostat(structure,id,-1)];
      const sideMarks=new Map();
      for(const sign of [-1,1]){
        const side=group(structure,'chamber-side-seat-'+id+'-'+sign,sign*SIDE_X,SIDE_Y,0);side.rotation.y=sign*HALF;
        const seat=box(side,SIDE_W,SIDE_H,.067,alu,0,0,.009,.027);seat.name='chamber-side-backing';
        const marks=group(side,'chamber-side-mark-'+id+'-'+sign);
        marks.userData={id,outward:sign,markCount:look.notches};sideMarks.set(sign,marks);
        mesh(marks,sideInsert,sideInk,.292,.015,.038).name='chamber-side-enamel-'+id;
        for(let i=0;i<look.notches;i++){
          const x=-.457+(i-(look.notches-1)*.5)*.184;
          box(marks,.089,.465,.044,sw,x,0,.038,.015).name='chamber-side-raised-bar';
        }
      }
      const Tmap=standalone?texture(520,149):null;
      const SC=standalone?keep(new T.SpriteMaterial({map:Tmap,transparent:true,depthTest:false,depthWrite:false})):null;
      const card=standalone?put(cards,new T.Sprite(SC)):null;
      if(card){card.name='chamber-card-'+id;card.renderOrder=120;}
      const mask=standalone?layer(stand,silhouette,sampleStencil,Y0,-25):null;
      if(mask){mask.name='chamber-sample-silhouette-'+id;mask.visible=false;}
      const inks=[orange,blue,join].map(o=>keep(o.clone()));
      if(standalone)for(const m of inks){
        m.stencilWriteMask=0;m.stencilFuncMask=1;m.stencilRef=1;m.stencilFunc=T.NotEqualStencilFunc;
      }
      const s={};species.forEach((key,j)=>s[key]=newSpecies(symbols,id,key,j,inks));
      function separateSamples(near,far,clips){
        if(!standalone)return;
        mask.visible=near;
        for(const m of inks){
          m.stencilWrite=far;
          // Clip only the far comparison symbols, not either glass, the
          // near symbols, temperature cards, or the physical supports.
          m.clippingPlanes=clips;
          m.clipIntersection=clips!==null;
        }
      }
      let old=null,lastUnit=null,lastTemperature;
      function apply(q,show,counts,unit){
        symbols.visible=show;
        if(q===old&&unit===lastUnit)return;
        old=q;lastUnit=unit;
        for(const j of species)s[j].update(q[j],counts[j],unit);
        stand.userData={id,equalVolume:true,temperature:q.temperature,concentrations:{a:q.a,b:q.b,p:q.p}};
        if(q.temperature===lastTemperature)return;
        lastTemperature=q.temperature;
        for(const lever of thermoSliders)lever.position.x=thermoX(q.temperature);
        if(!card)return;
        const s0=Tmap.image,c=s0.getContext('2d'),w=s0.width,h=s0.height;
        c.clearRect(0,0,w,h);
        c.fillStyle='#f8faed';c.fillRect(1,1,w-2,h-2);
        c.strokeStyle=look.ink;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=look.ink;
        for(let i=0;i<look.notches;i++)c.fillRect(29+i*13,27,6,h-54);
        c.fillStyle='#a7b9ad';c.fillRect(219,34,2,h-68);
        ink(c,look.name,130,h*.54,70,look.ink,164);
        const temp=String(q.temperature)+' °C';
        ink(c,temp,361,h*.54,61,'#284b4d',235,mono);Tmap.needsUpdate=true;
        card.userData={id,temperature:q.temperature,label:look.name,source:'snapshot'};
      }
      // Move only the paired mechanical tabs during a held preview. The
      // committed Core/card and every particle remain from the last observation.
      function previewTemperature(n){for(const lever of thermoSliders)lever.position.x=thermoX(n??lastTemperature);}
      return {stand,card,shade,apply,previewTemperature,separateSamples,symbolInks:inks,sideMarks,mask,occludingGlass:[enclosure,lid,floor]};
    }
    const nodes=Object.fromEntries(Object.entries(variants).map(([id,q])=>[id,makeChamber(id,q)]));
    return {owned,frame,cards,nodes,silhouette,thermoTac,thermoRun,thermoMin,thermoMax};
  }
  function applySolution(nodes,solution,show,fine,temperatureText){
    const unit=1/(fine?fineDensity(solution):PER_MOLAR);
    for(const [id,node] of Object.entries(nodes)){
      if(temperatureText)temperatureText[id]=solution.paramsExact?.[id]?.temperature??String(solution.groups[id].temperature);
      node.apply(solution.groups[id],show,symbolCounts(solution,id,fine),unit);
    }
    return unit;
  }
  function buildApparatus(T,parent,{document=root.document,anisotropy=1}={}){
    if(!T?.Group||!parent?.isObject3D||!document?.createElement)return null;
    // Build off-tree so an unavailable creation resource cannot leave a
    // partial apparatus or user content behind in the existing scene.
    const staged=new T.Group(),owned=new Set();let built;
    try{built=buildChambers(T,staged,{document,anisotropy,owned});}
    catch(_){owned.forEach(x=>x.dispose());owned.clear();return null;}
    const {frame,nodes}=built;parent.add(frame);
    let disposed=false,current=null;
    // The host obtains the actual authored meshes; its scene and renderer
    // are not touched. A sample is still model data, never a measurement.
    function apply({solution,showParticles=true,fineSymbols=false}={}){
      if(disposed||frame.parent!==parent||solution?.ok!==true||!Number.isFinite(solution.t)||!solution.groups?.alpha||!solution.groups?.beta)return false;
      for(const id of Object.keys(nodes)){
        const q=solution.groups[id];
        if(!q||!['a','b','p','temperature'].every(k=>Number.isFinite(q[k])))return false;
      }
      const unit=applySolution(nodes,solution,showParticles!==false,fineSymbols===true);
      frame.userData={time:solution.t,unit,countsAreIllustrative:true,trajectory:false,physicalSetup:false};
      current=Object.freeze({solution,unit,showParticles:showParticles!==false,fineSymbols:fineSymbols===true});
      return true;
    }
    function dispose(){
      if(disposed)return false;disposed=true;current=null;
      frame.removeFromParent();owned.forEach(x=>x.dispose());owned.clear();return true;
    }
    return Object.freeze({root:frame,apply,getState:()=>!disposed&&frame.parent===parent?current:null,dispose});
  }

  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,stencil:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe9f3ea,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const hasStencil=renderer.getContextAttributes?.()?.stencil!==false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 44% 32%, #fffdf3 0%, #f4f8ef 64%, #e4efe7 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.03,138);
    const {owned,nodes,cards,silhouette,thermoTac,thermoRun,thermoMin,thermoMax}=buildChambers(T,scene,{document:root.document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});
    const aim=[0,3.62,0],recenter=new T.Vector3(),p0=new T.Vector3(),fwd=new T.Vector3(),
      labelRay=new T.Raycaster(),labelPoint=new T.Vector3(),labelProjection=new T.Vector3(),labelHits=[];
    // Physical mounts and glass are static. Resolve their real transforms
    // before testing short, eye-to-letter ray segments inside fit().
    scene.updateMatrixWorld(true);
    for(const g of Object.values(nodes))for(const panel of g.sideMarks.values())
      for(const marker of panel.children)marker.geometry.computeBoundingBox();
    function behindRealGlass(panel,closer){
      return panel.children.some(marker=>{
        const b=marker.geometry.boundingBox;
        for(let i=0;i<5;i++)for(let j=0;j<5;j++){
          // Include actual letter/bar edges, not the larger decorative plate.
          labelPoint.set(b.min.x+(b.max.x-b.min.x)*i*.25,b.min.y+(b.max.y-b.min.y)*j*.25,b.max.z)
            .applyMatrix4(marker.matrixWorld);
          labelRay.setFromCamera(labelProjection.copy(labelPoint).project(camera),camera);
          labelRay.far=labelRay.ray.origin.distanceTo(labelPoint)-.001;
          labelHits.length=0;
          for(const pane of closer){
            labelRay.intersectObject(pane,false,labelHits);
            if(labelHits.length)return true;
          }
        }
        return false;
      });
    }
    // Requesting a stencil does not guarantee one on every context. Use
    // ordinary Three.js intersection clipping in that independent path:
    // the planes extrude the true convex silhouette along the viewing rays.
    // No camera movement, hidden geometry, or alternate sample is involved.
    let fallbackClips=null;
    if(!hasStencil){
      const pos=silhouette.getAttribute('position'),ring=new Map();
      for(let i=0;i<pos.count;i++)if(pos.getZ(i)===0)
        ring.set(pos.getX(i)+','+pos.getY(i),[pos.getX(i),pos.getY(i)]);
      // The projection of the authentic extruded ring is the sum of its
      // projected polygon and an interval; at most two edges are added.
      const n=ring.size+2;
      if(n>4&&(renderer.capabilities?.maxFragmentUniforms??0)>=n+64){
        const vertices=Object.fromEntries(Object.entries(nodes).map(([id,g])=>[id,
          [...ring.values()].flatMap(([x,y])=>[0,HH].map(z=>new T.Vector3(x,y,z).applyMatrix4(g.mask.matrixWorld)))
        ]));
        const planes=Array.from({length:n},()=>new T.Plane()),right=new T.Vector3(),up=new T.Vector3();
        // Keep a single compiled plane count while orbiting. Unused planes
        // repeat a real edge; clipIntersection is not a union of sides.
        let old='';
        const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        renderer.localClippingEnabled=true;
        fallbackClips=id=>{
          right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
          const key=id+right.toArray().join(',')+';'+up.toArray().join(',');
          if(key===old)return planes;
          const points=vertices[id].map(v=>[v.dot(right),v.dot(up)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
          const half=xs=>{
            const out=[];
            for(const p of xs){
              while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=1e-9)out.pop();
              out.push(p);
            }
            return out.slice(0,-1);
          };
          const hull=half(points).concat(half(points.reverse()));
          if(hull.length<3||hull.length>n)return null;
          for(let i=0;i<n;i++){
            const j=i%hull.length,p=hull[j],q=hull[(j+1)%hull.length],dx=q[0]-p[0],dy=q[1]-p[1],
              size=Math.hypot(dx,dy),edge=planes[i];
            edge.normal.copy(right).multiplyScalar(dy/size).addScaledVector(up,-dx/size);
            edge.constant=(dx*p[1]-dy*p[0])/size;
          }
          old=key;
          return planes;
        };
      }else if(n>4){
        // In a stencil-less, low-uniform context 42 clip-plane uniforms need
        // not fit. The chambers are fixed: use their very same authored glass
        // polygon, not a screen rectangle or a different set of particles.
        // Intersect the orthographic eye segment with this convex extrusion.
        // MeshPhong already supplies its view-space fragment, cameraPosition
        // and viewMatrix: no new uniform, varying, texture or render target.
        const ground=[...ring.values()].map(([x,y])=>[x,-y]).sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]));
        const f=n=>(Math.abs(n)<1e-12?0:n).toFixed(9),hX=Math.max(...ground.map(v=>v[0])),hZ=Math.max(...ground.map(v=>v[1]));
        const curved=[];
        for(let i=0;i<ground.length;i++){
          const a=ground[i],b=ground[(i+1)%ground.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
          if(Math.abs(dx)<1e-9||Math.abs(dz)<1e-9)continue; // The actual bounding slabs handle the four straight sides.
          const nx=dz/length,nz=-dx/length,normal=`vec2(${f(nx)},${f(nz)})`;
          curved.push(`if(!rrRetain(${f(nx*a[0]+nz*a[1])}-dot(${normal},q.xz),dot(${normal},ray.xz),t))return false;`);
        }
        const slice=`
// Restrict this finite eye segment to the inside of one actual glass wall.
bool rrRetain(float room,float speed,inout vec2 t){
  float a=room-speed*t.x,b=room-speed*t.y;
  if(a>=0.0&&b>=0.0)return true;
  if(a<0.0&&b<0.0)return false;
  float cut=mix(t.x,t.y,a/(a-b));
  if(a<0.0)t.x=cut;else t.y=cut;
  return true;
}
bool rrPeerOccludes(){
  vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  vec3 q=cameraPosition-vec3(dot(viewMatrix[0].xyz,vViewPosition),dot(viewMatrix[1].xyz,vViewPosition),dot(viewMatrix[2].xyz,vViewPosition));
  if(q.x*ray.x>=0.0)return false; // specimen faces the eye; never mask it
  q-=vec3(sign(ray.x)*${f(HALF_SPAN)},${f(Y0)},0.0);
  vec2 t=vec2(0.0,vViewPosition.z);
  if(!rrRetain(${f(hX)}-q.x,ray.x,t)||!rrRetain(${f(hX)}+q.x,-ray.x,t))return false;
  if(!rrRetain(${f(hZ)}-q.z,ray.z,t)||!rrRetain(${f(hZ)}+q.z,-ray.z,t))return false;
  if(!rrRetain(${f(HH)}-q.y,ray.y,t)||!rrRetain(q.y,-ray.y,t))return false;
  // Most rays enter on a straight face. Only corner fragments need the
  // remaining beveled segments; a central strip is wholly inside the glass.
  vec2 middle=abs(q.xz+((t.x+t.y)*0.5)*ray.xz);
  if(middle.x<=${f(hX-.48)}||middle.y<=${f(hZ-.48)})return true;
  ${curved.join('\n  ')}
  return true;
}
`;
        for(const node of Object.values(nodes))for(const material of node.symbolInks){
          material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('void main() {',slice+'\nvoid main() {')
              .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(rrPeerOccludes())discard;');
          };
          material.customProgramCacheKey=()=> 'reaction-peer-real-glass-v1';
        }
      }
    }
    let w=1,h=1,pixel=0,dead=false;
    const committedTemperatureText=Object.create(null);
    function fit(s,view,showParticles){
      const aspect=w/h,comparison=view==='front'||view==='side';
      if(comparison){camera.position.set(0,aim[1],38);camera.up.set(0,1,0);}
      else{
        const v=orbit.pose({azimuth:finite(s?.azimuth,defaults.azimuth),elevation:finite(s?.elevation,defaults.elevation)},aim,38);
        camera.position.set(...v.position);camera.up.set(...v.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      let m=camera.matrixWorldInverse.elements,L=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
      for(const q of Object.values(variants))for(const x of [q.x-3.08,q.x+3.08])
        for(const y of [-.21,Y0+HH+.36])for(const z of [-2.94,2.94]){
          const sx=m[0]*x+m[4]*y+m[8]*z+m[12],sy=m[1]*x+m[5]*y+m[9]*z+m[13];
          L=Math.min(L,sx);R=Math.max(R,sx);B=Math.min(B,sy);U=Math.max(U,sy);
        }
      const bandW=Math.min(w*(w<500?.408:.31),212),bandH=Math.min(h*.135,bandW*.287);
      const top=w<500?12:17,bottom=Math.max(top,bandH+25);
      const visH=Math.max(h*.60,h-top-bottom),visW=Math.max(w*.86,w-(w<450?26:58)),
        // The locked comparison view must fit both complete chambers. Keep
        // the user's free-orbit close-up unchanged for the return.
        zoom=comparison?1:clamp(finite(s?.zoom,1),.72,2.55),
        requested=Math.max((R-L)*h/(2*visW),(U-B)*h/(2*visH),3.1)/zoom,
        safe=Math.max((R-L)*h/(2*Math.max(w*.92,w-10)),(U-B)*h/(2*(visH+7)),2.55),
        fr=!comparison&&s?.allowCrop===true?requested:Math.max(safe,requested),
        X=(L+R)*.5,Y=(B+U)*.5-(bottom-top)*fr/h;
      recenter.set(m[0]*X+m[1]*Y,m[4]*X+m[5]*Y,m[8]*X+m[9]*Y);
      camera.position.add(recenter);camera.updateMatrixWorld(true);
      camera.left=-fr*aspect;camera.right=fr*aspect;camera.bottom=-fr;camera.top=fr;camera.updateProjectionMatrix();
      m=camera.matrixWorldInverse.elements;
      const px=2*fr/h,sep=(variants.beta.x-variants.alpha.x)*m[0]/px;
      // Use the current projected order even when the two windows are nearly
      // edge-on. At exactly the same x, keep the same slot for the same pose.
      const leftFirst=m[0]>=-1e-7,
        leftId=leftFirst?'alpha':'beta',rightId=leftFirst?'beta':'alpha',
        wanted=Math.max(Math.abs(sep)*.5,bandW*.5+6),
        dx=Math.min(w*.5-bandW*.5-9,Math.max(0,wanted)),
        bodyBottom=(fr-(B-Y))/px,
        anchorY=clamp(bodyBottom+bandH*.5+10,h*.54,h-bandH*.5-8);
      camera.getWorldDirection(fwd);
      const centers=variants.beta.x-variants.alpha.x, ax=i=>Math.abs(m[i]),
        overlap=showParticles&&Math.abs(fwd.x)>1e-6&&
          centers*ax(0)<W*ax(0)+HH*ax(4)+D*ax(8)&&centers*ax(1)<W*ax(1)+HH*ax(5)+D*ax(9),
        nearId=fwd.x<0?'beta':'alpha',clips=overlap&&!hasStencil&&fallbackClips?fallbackClips(nearId):null;
      // Broad-phase overlap is only a fast skip. A far mark is omitted only
      // when a short eye-to-mark ray physically hits the other glass first,
      // not merely because both vessels have the same screen x coordinate.
      // Chamber, readouts and the particle-stencil contract stay unchanged.
      function projectedBox(x,y,z,hx,hy,hz){
        const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],
          rx=ax(0)*hx+ax(4)*hy+ax(8)*hz,ry=ax(1)*hx+ax(5)*hy+ax(9)*hz;
        return [cx-rx,cx+rx,cy-ry,cy+ry];
      }
      // A deliberate close-up must not superpose the floating readouts
      // over either enlarged glass chamber. Use the actual chamber
      // envelope (not its support feet); the existing exact table and
      // physical group marks remain. Restore both captions when clear.
      const captionY=fr-anchorY*px,captionW=bandW*px*.5,captionH=bandH*px*.5,
        captionsClear=!(view==='orbit'&&s?.allowCrop===true&&zoom>1&&
          Object.values(variants).some(q=>{
            const [l,r,b,t]=projectedBox(q.x,Y0+HH*.5,0,W*.5,HH*.5,D*.5);
            return captionY+captionH>b&&captionY-captionH<t&&
              [-dx*px,dx*px].some(x=>x+captionW>l&&x-captionW<r);
          }));
      const sign=fwd.x<0?1:-1,
        frontBounds=projectedBox(variants[nearId].x,Y0+HH*.5,0,W*.5+.044,HH*.5+.065,D*.5+.044);
      for(const [id,g] of Object.entries(nodes)){
        g.separateSamples(hasStencil&&overlap&&id===nearId,hasStencil&&overlap&&id!==nearId,id===nearId?null:clips);
        const facesEye=Math.abs(fwd.x)>1e-6, // no arbitrary angular readability gate: the solid face foreshortens.
          b=projectedBox(variants[id].x+sign*(SIDE_X+.04),SIDE_Y,0,.04,SIDE_H*.5,SIDE_W*.5),
          intersects=facesEye&&id!==nearId&&b[0]<=frontBounds[1]&&b[1]>=frontBounds[0]&&b[2]<=frontBounds[3]&&b[3]>=frontBounds[2],
          behind=intersects&&behindRealGlass(g.sideMarks.get(sign),nodes[nearId].occludingGlass);
        for(const [s,panel] of g.sideMarks)panel.visible=s===sign&&facesEye&&!behind;
        g.shade.visible=fwd.y<-.045;
        g.card.visible=captionsClear;
        g.card.scale.set(bandW*px,bandH*px,1);
        p0.set((id===leftId?-dx:dx)*px,fr-anchorY*px,-9).applyMatrix4(camera.matrixWorld);
        g.card.position.copy(p0);g.card.userData.screenSlot=id===leftId?'left':id===rightId?'right':null;
      }
    }
    // isContextLost becomes true before the queued DOM event. A no-error
    // return from render() does not mean either reaction window was drawn.
    function contextLost(){return renderer.getContext?.()?.isContextLost?.()===true;}
    // A render call alone does not attest a visible current observation.
    // Retain only a genuine default-target draw of this immutable sample.
    let submitted=null,normalSignature=null;
    const retirePresentation=()=>{submitted=null;};
    function surface(){
      const g=renderer.getContext?.(),r=canvas.getBoundingClientRect();
      const expectedW=Math.floor(w*pixel),expectedH=Math.floor(h*pixel);
      if(dead||renderer.domElement!==canvas||canvas.hidden||!g||g.canvas!==canvas||
        g.isContextLost?.()!==false||renderer.getRenderTarget?.()!==null||
        renderer.getScissorTest?.()!==false||canvas.width!==expectedW||canvas.height!==expectedH||
        g.drawingBufferWidth!==expectedW||g.drawingBufferHeight!==expectedH||
        expectedW<2||expectedH<2||!Number.isFinite(r.width+r.height)||r.width<2||r.height<2)return null;
      return {g,rect:[r.left,r.top,r.width,r.height],width:expectedW,height:expectedH};
    }
    function sameSurface(a,b){
      return !!(a&&b&&a.g===b.g&&a.width===b.width&&a.height===b.height&&a.rect.every((v,i)=>v===b.rect[i]));
    }
    function submit(signature,requireDraw=false){
      retirePresentation();
      const before=surface(),frame=renderer.info?.render?.frame;
      renderer.render(scene,camera);
      const after=surface(),info=renderer.info?.render;
      const presented=sameSurface(before,after)&&Number.isSafeInteger(frame)&&info?.frame===frame+1&&
        Number.isFinite(info.triangles)&&info.triangles>0;
      if(signature&&presented)submitted={...signature,surface:after,frame:info.frame};
      // A held physical preview needs its own successful draw, but it is
      // still not the normal observation used by the notebook.
      return requireDraw?presented:!contextLost();
    }
    function hasPresented(o={}){
      const current=!!(submitted&&submitted.solution===o.solution&&submitted.camera===o.camera&&submitted.view===o.view&&
        submitted.showParticles===(o.showParticles!==false)&&submitted.fineSymbols===(o.fineSymbols===true)&&
        renderer.info?.render?.frame===submitted.frame&&sameSurface(submitted.surface,surface()));
      if(!current)retirePresentation();
      return current;
    }
    function render(o={}){
      retirePresentation();normalSignature=null;
      if(dead||contextLost()||o.solution?.ok!==true||!o.solution.groups?.alpha||!o.solution.groups?.beta)return false;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        dpr=Math.min(root.devicePixelRatio||1,W>=870?1.40:1.65);
      if(W!==w||H!==h||pixel!==dpr){
        w=W;h=H;pixel=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      }
      const unit=applySolution(nodes,o.solution,o.showParticles!==false,o.fineSymbols===true,committedTemperatureText);
      scene.userData={time:o.solution.t,unit,countsAreIllustrative:true,trajectory:false,physicalSetup:false};
      fit(o.camera,o.view,o.showParticles!==false);
      normalSignature={solution:o.solution,camera:o.camera,view:o.view,showParticles:o.showParticles!==false,fineSymbols:o.fineSymbols===true};
      return submit(normalSignature);
    }
    const pickRay=new T.Raycaster(),pointerNdc=new T.Vector2(),pickMeshes=[],pickCards=[],pickPoint=new T.Vector3(),thermoSurfaces=[...thermoTac.keys()];
    function temperatureAt(clientX,clientY){
      if(dead||contextLost()||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const rect=canvas.getBoundingClientRect();
      if(!(rect.width>0&&rect.height>0)||clientX<rect.left||clientY<rect.top||clientX>rect.left+rect.width||clientY>rect.top+rect.height)return null;
      pointerNdc.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
      pickRay.setFromCamera(pointerNdc,camera);
      pickRay.far=Infinity;
      const possible=pickRay.intersectObjects(thermoSurfaces,false)[0];if(!possible)return null;
      pickMeshes.length=0;pickCards.length=0;
      scene.traverseVisible(n=>{
        if(n.isSprite&&n.parent===cards)pickCards.push(n);
        else if(n.isMesh&&n.name!=='soft-background-shadow'&&n.material?.colorWrite!==false)pickMeshes.push(n);
      });
      if(pickRay.intersectObjects(pickCards,false).length)return null;
      pickRay.far=possible.distance+.002;
      const first=pickRay.intersectObjects(pickMeshes,false)[0],station=first&&thermoTac.get(first.object);
      if(!station)return null; // no click through the opposite tray, glass or frame
      const flat=station.rail.worldToLocal(pickPoint.copy(first.point)),x=flat.x;
      if(Math.abs(x)>thermoRun*.5+.135)return null;
      // Picking up the actual indicator is not a tap on an engraved tick.
      // Retain the accepted decimal separately from its rendered Double.
      const currentExact=committedTemperatureText[station.id];
      const value=station.thumb?currentExact:thermoMin+5*Math.round(clamp(x/thermoRun+.5,0,1)*8);
      const result={id:station.id,value,rail:station.rail.name};
      if(station.thumb){
        // One metre is unnecessary here: actual projected millimetric rail
        // endpoints yield the CSS-pixel vector in either front/rear pose.
        const a=station.rail.localToWorld(new T.Vector3(0,.206,.128)).project(camera),
          b=station.rail.localToWorld(new T.Vector3(thermoRun,.206,.128)).project(camera),
          dx=(b.x-a.x)*rect.width/2,dy=(a.y-b.y)*rect.height/2,l2=dx*dx+dy*dy;
        if(l2>=18**2){
          const current=nodes[station.id].stand.userData.temperature,pose=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),
            saved=[rect.left,rect.top,rect.width,rect.height],same=()=>{const r=canvas.getBoundingClientRect();return !dead&&!contextLost()&&
              [r.left,r.top,r.width,r.height].every((v,i)=>v===saved[i])&&camera.matrixWorld.equals(pose)&&camera.projectionMatrix.equals(lens)&&
              nodes[station.id].stand.userData.temperature===current&&committedTemperatureText[station.id]===currentExact;};
          let closed=false;
          function show(n){
            retirePresentation();
            if(dead)return false;
            nodes[station.id].previewTemperature(n);scene.updateMatrixWorld(true);
            if(contextLost())return false;
            // A held mechanical thumb is not a committed observation; only
            // the genuine restored normal picture can re-attest the sample.
            try{return submit(n===null?normalSignature:null,n!==null);}catch(_){return false;}
          }
          result.drag={current,currentExact,sample(px,py){
            if(closed||!same()||!Number.isFinite(px+py))return null;
            const u=px-clientX,v=py-clientY;
            if(Math.abs(u*dy-v*dx)>Math.sqrt(l2)*Math.max(12,Math.sqrt(l2)*.34))return null;
            // Returning to the pickup coordinate (even with a slight across-rail
            // movement) must restore its precise original temperature, not
            // the coarse 5°C detent that happens to be nearest.
            const along=(u*dx+v*dy)/Math.sqrt(l2);
            if(Math.abs(along)<3)return currentExact;
            return thermoMin+5*Math.round(clamp((current-thermoMin)/(thermoMax-thermoMin)+along/Math.sqrt(l2),0,1)*8);
          },preview(n){
            if(closed||!same())return false;
            if(n===currentExact)return show(current);
            if(!Number.isInteger(n)||n<thermoMin||n>thermoMax)return false;return show(n);
          },
          close(){if(!closed){closed=true;show(null);}}};
        }
      }
      return result;
    }
    function destroy(){
      if(dead)return;
      dead=true;normalSignature=null;retirePresentation();owned.forEach(x=>x.dispose());owned.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original??'';
    }
    return Object.freeze({render,destroy,contextLost,temperatureAt,hasPresented,retirePresentation});
  }
  return Object.freeze({create,buildApparatus,particleCount,symbolCounts,fineDensity,unit:UNIT,defaults});
});
