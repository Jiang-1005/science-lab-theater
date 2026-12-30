/* Native microscope: three prepared teaching specimens, one unchanged optical model.
 * No micrographs, measured cell dimensions, specimen collection or clinical use.
 * Onion delegates to the original MicroscopeSlide. Cheek outlines and nuclei
 * are a deterministic stained-film illustration, not the bilayer resolved.
 * Blank is the same clear mounting field without tissue.
 * https://www.chess.cornell.edu/sites/default/files/inline-files/Human-Cheek-Cell-Station.pdf
 * https://micro.magnet.fsu.edu/optics/intelplay/advancedgallery/hoffman/cheekcells.html
 */
(function(g){'use strict';
 const specs=Object.freeze([
  Object.freeze({id:'onion',code:'01',label:'洋葱表皮示意',kind:'virtual-onion-ocular-observation',tissue:true}),
  Object.freeze({id:'cheek',code:'02',label:'口腔上皮示意',kind:'virtual-cheek-ocular-observation',tissue:true}),
  Object.freeze({id:'blank',code:'03',label:'空白玻片对照',kind:'virtual-blank-ocular-observation',tissue:false})
 ]);
 const clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>x*x*(3-2*x), num=(n,d)=>Number.isFinite(n)?n:d;
 function hash(i,j,s){
  let n=Math.imul(i,0x1f123bb5)^Math.imul(j,0x5f356495)^Math.imul(s,0x7feb352d);
  n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
 }
 function create(core,onion){
  if(!core?.mount||typeof core.solve!=='function'||typeof onion?.raster!=='function'||typeof onion?.draw!=='function')throw new TypeError('The original microscope core and slide are required');
  const {scenePerUm,widthScene,depthScene,edgeUm}=core.mount,WX=widthScene/scenePerUm/2,WY=depthScene/scenePerUm/2;
  const clear=.012,cellPitch=88;
  function cell(i,j){
   const r=s=>hash(i,j,s),x=(i+(j%2===0?.23:-.23))*cellPitch+(r(11)-.5)*57,
    y=j*cellPitch+(r(17)-.5)*57;
   // Uneven deposited patches, not a confluent tissue grid or a count claim.
   const density=.49+.17*Math.sin(x*.0085+y*.0097)+.15*Math.cos(x*.0138-y*.0048);
   if(r(23)>density&&!(i===0&&j===0))return null;
   const rx=22+10*r(31),ry=16+11*r(41),angle=r(43)*Math.PI,
    cx=(r(47)-.5)*.45,cy=(r(53)-.5)*.44,nrx=3.6+2.3*r(59),nry=3.8+2.6*r(61);
   return {x,y,rx,ry,cos:Math.cos(angle),sin:Math.sin(angle),phase:r(67)*Math.PI*2,phase2:r(71)*Math.PI*2,
    cx,cy,nrx,nry,stain:.40+.24*r(73),diff:.075+.085*r(79)};
  }
  const cells=[];
  for(let j=-Math.ceil((WY+75)/cellPitch);j<=Math.ceil((WY+75)/cellPitch);j++)for(let i=-Math.ceil((WX+75)/cellPitch);i<=Math.ceil((WX+75)/cellPitch);i++){
   const c=cell(i,j);if(c&&Math.abs(c.x)<WX+45&&Math.abs(c.y)<WY+45)cells.push(c);
  }
  const buffers=d=>({d,base:new Float32Array(d*d),temp:new Float32Array(d*d),work:new Float32Array(d*d),data:new Uint8ClampedArray(d*d*4)});
  function field(b,id,span,fx,fy){
   if(b.id===id&&b.span===span&&b.fx===fx&&b.fy===fy)return;
   const d=b.d,p=span/d,h=d/2,f=b.base;
   b.id=id;b.span=span;b.fx=fx;b.fy=fy;b.blur=null;f.fill(clear);
   if(id==='blank')return;
   // Sample the same prepared smear in object coordinates for every FOV,
   // at pixel centers. Anti-alias unresolved cell rims rather than inventing
   // sharply rendered fine structure in the low-objective full field.
   const support=51,edgeSoft=Math.hypot(.8,p*.45),rim=Math.hypot(1.1,p*.39),
    nuclearSoft=Math.hypot(.85,p*.4),detail=1/(1+p*.22);
   for(const c of cells){
    if(Math.abs(c.x-fx)>span/2+support+p||Math.abs(c.y-fy)>span/2+support+p)continue;
    const px=h+(fx-c.x)/p-.5,py=h+(c.y-fy)/p-.5,margin=(support+p)/p,
     x0=Math.max(0,Math.floor(px-margin)),x1=Math.min(d-1,Math.ceil(px+margin)),
     y0=Math.max(0,Math.floor(py-margin)),y1=Math.min(d-1,Math.ceil(py+margin));
    const cellScale=Math.min(1,(2*Math.min(c.rx,c.ry)/p)**2),nuclearScale=Math.min(1,(2*Math.min(c.nrx,c.nry)/p)**2);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const wx=fx-(x+.5-h)*p,wy=fy+(y+.5-h)*p,
      edge=Math.min(WX-Math.abs(wx),WY-Math.abs(wy));
     if(edge<=0)continue;
     const ox=wx-c.x,oy=wy-c.y,u=ox*c.cos+oy*c.sin,v=-ox*c.sin+oy*c.cos,
      a=u/c.rx,z=v/c.ry,theta=Math.atan2(z,a),rad=Math.hypot(a,z),
      shape=1+.13*Math.sin(3*theta+c.phase)+.085*Math.cos(5*theta+c.phase2)+.05*Math.sin(7*theta-c.phase);
     const distance=(shape-rad)*Math.min(c.rx,c.ry),outline=distance/rim,
      body=smooth(clamp(.5+distance/edgeSoft)),grain=(hash(Math.floor(wx*1.3),Math.floor(wy*1.3),91)-.5)*detail;
     const n=Math.hypot((u-c.cx*c.rx)/c.nrx,(v-c.cy*c.ry)/c.nry),nd=(1-n)*Math.min(c.nrx,c.nry);
     const nucleus=smooth(clamp(.5+nd/nuclearSoft))*nuclearScale;
     const stain=cellScale*(body*(c.diff+.044*grain+.017*detail*Math.sin(.47*u+.25*v+c.phase2))+.22/(1+outline*outline))+nucleus*(c.stain+.075*grain);
     const k=y*d+x,w=smooth(clamp(edge/edgeUm));
     f[k]=clamp(f[k]+Math.max(0,stain*w));
    }
   }
  }
  function box(src,dst,d,radius,extra){
   const norm=1/(2*radius+1+2*extra);
   for(let y=0;y<d;y++){
    const row=y*d,end=row+d-1;let sum=src[row]*(radius+1);
    for(let i=1;i<=radius;i++)sum+=src[Math.min(end,row+i)];
    for(let i=row,j=y;i<=end;i++,j+=d){
     const a=src[Math.max(row,i-radius-1)],b=src[Math.min(end,i+radius+1)];
     dst[j]=(sum+extra*(a+b))*norm;sum+=b-src[Math.max(row,i-radius)];
    }
   }
  }
  function render(b,id,q={}){
   const d=b.d,span=Math.max(1,Math.min(9000,num(q.fovUm,4500))),center=n=>Math.max(-10000,Math.min(10000,num(n,0))),
    light=clamp(num(q.light,75)/100),blur=Math.max(0,Math.min(.12,num(q.blurRatio,0))),sigma=blur*d;
   field(b,id,span,center(q.fieldX),center(q.fieldY));
   if(sigma>.045&&b.blur!==blur){
    const v=sigma*sigma,r=Math.floor((Math.sqrt(1+4*v)-1)/2),extra=(2*r+1)*(v-r*(r+1))/(6*(r+1)**2-2*v);
    for(let k=0;k<3;k++){box(k?b.work:b.base,b.temp,d,r,extra);box(b.temp,b.work,d,r,extra);}b.blur=blur;
   }
   const f=sigma>.045?b.work:b.base, gain=(light/.75)**.53;
   for(let y=0,i=0;y<d;y++){
    const yy=(2*y+1)/d-1;
    for(let x=0;x<d;x++,i++){
     const xx=(2*x+1)/d-1,rho=xx*xx+yy*yy,p=i*4;
     if(rho>=1){b.data[p]=b.data[p+1]=b.data[p+2]=b.data[p+3]=0;continue;}
     const v=Math.max(0,f[i]-clear),k=gain*(1-.083*rho-.05*rho*rho-.60*smooth(clamp((rho-.925)/.075)));
     b.data[p]=(247-205*v)*k;b.data[p+1]=(247-163*v)*k;b.data[p+2]=(247-81*v)*k;
     b.data[p+3]=Math.min(255,(1-rho)*d*64);
    }
   }
   // Unlike the original onion annotation system, no new measurement or
   // inferred cell labels are supplied. The blank has no cells by definition.
   return {width:d,height:d,data:b.data,markers:[],readable:light>=.15&&light<.94&&blur<=.00151&&q.sharp!==false,retained:null};
  }
  const sample=id=>specs.find(s=>s.id===id)??null;
  function raster(id,d,q){
   if(!sample(id))throw new RangeError('Unknown prepared specimen');
   if(id==='onion')return onion.raster(d,q);
   if(!Number.isInteger(d)||d<=0||d>4096)throw new RangeError('Invalid ocular diameter');
   return render(buffers(d),id,q);
  }
  // Explicit standalone teaching annotation. The original field and the
  // shared hall's ordinary provider are untouched. A stained nucleus is an
  // authored part of this simulated smear, not a resolved membrane or wall.
  function cheekNucleus(b,q,options,result){
   const css=options?.cssDiameter,d=b.d,enabled=options?.cheekNucleus===true&&options?.labels===true&&
    typeof options?.present==='function'&&Number.isFinite(css)&&css>0;
   if(!enabled){b.cheekMark=null;return null;}
   if(b.cheekMark?.session!==options.session)b.cheekMark={session:options.session,cell:null};
   if(!result.readable||q.objective!==40||q.sharp!==true)return null;
   const mark=b.cheekMark,scale=d/b.span,nativeRadius=.024*d;
   function position(c){
    const u=c.cx*c.rx,v=c.cy*c.ry,X=c.x+u*c.cos-v*c.sin,Y=c.y+u*c.sin+v*c.cos;
    return {X,Y,x:d/2+(b.fx-X)*scale,y:d/2+(Y-b.fy)*scale,r:Math.min(c.nrx,c.nry)*scale};
   }
   function visible(c,initial){
    const p=position(c);
    // Do not label unresolved features, pixels clipped by the pupil or
    // specimen edge, or a stain that cannot be separated from its surround.
    if(2*p.r*css/d<2.2||p.r<2.5||Math.hypot(p.x-d/2,p.y-d/2)>(initial?.32:.40)*d||
      Math.min(WX-Math.abs(p.X),WY-Math.abs(p.Y))<edgeUm+Math.max(c.nrx,c.nry)*2.1)return null;
    const pixel=(x,y)=>b.data[4*(Math.round(y-.5)*d+Math.round(x-.5))+1];
    const center=pixel(p.x,p.y),neighbors=[];
    for(let i=0;i<8;i++)neighbors.push(pixel(p.x+Math.cos(i*Math.PI/4)*p.r*2.1,p.y+Math.sin(i*Math.PI/4)*p.r*2.1));
    neighbors.sort((a,z)=>a-z);
    const contrast=(neighbors[3]+neighbors[4])/2-center;
    if(!(contrast>=25))return null;
    // Other nearby authored nuclei would make this one an ambiguous target.
    for(const o of cells){
     if(o===c||Math.abs(o.x-c.x)>65||Math.abs(o.y-c.y)>65)continue;
     const v=position(o);
     if(Math.hypot(v.x-p.x,v.y-p.y)<=nativeRadius+Math.max(o.nrx,o.nry)*scale)return null;
    }
    return {...p,contrast,c};
   }
   if(mark.cell)return visible(mark.cell,false);
   let best=null;
   for(const c of cells){
    if(Math.abs(c.x-b.fx)>b.span*.35+35||Math.abs(c.y-b.fy)>b.span*.35+35)continue;
    const p=visible(c,true);
    if(p&&(!best||p.contrast>best.contrast))best=p;
   }
   return best;
  }
  // Verify only the small local area used by our opt-in annotation. It
  // also retires the previous ring before a moved/new nucleus is signed.
  function cheekPatch(ctx,b,p,radius){
   if(!p||ctx.isContextLost?.())return null;
   const pad=Math.ceil(radius+b.d*.008+2),l=Math.floor(p.x-pad),t=Math.floor(p.y-pad),w=2*pad+1,h=w;
   if(l<0||t<0||l+w>b.d||t+h>b.d)return null;
   try{
    const pixels=ctx.getImageData(l,t,w,h).data;
    if(pixels.length!==4*w*h)return null;
    for(let y=0,k=0;y<h;y++)for(let x=0;x<4*w;x++,k++)
     if(pixels[k]!==b.data[4*((t+y)*b.d+l)+x])return null;
    return {l,t,w,h,pixels};
   }catch(_){return null;}
  }
  function cheekRingInk(ctx,b,p,radius,patch){
   if(ctx.isContextLost?.())return false;
   try{
    const after=ctx.getImageData(patch.l,patch.t,patch.w,patch.h).data;
    if(after.length!==patch.pixels.length)return false;
    const sectors=Array(8).fill(false);
    for(let k=0;k<after.length;k+=4){
     if(after[k]===patch.pixels[k]&&after[k+1]===patch.pixels[k+1]&&after[k+2]===patch.pixels[k+2]&&after[k+3]===patch.pixels[k+3])continue;
     const j=k/4,dx=patch.l+j%patch.w+.5-p.x,dy=patch.t+Math.floor(j/patch.w)+.5-p.y;
     if(Math.abs(Math.hypot(dx,dy)-radius)>b.d*.0065+1.5)return false;
     // Require actual purple ink around all eight sectors, rather than a
     // callback or one changed pixel after an incomplete stroke.
     if(Math.abs(after[k]-88)<=5&&Math.abs(after[k+1]-38)<=5&&Math.abs(after[k+2]-87)<=5&&after[k+3]===255){
      const angle=(Math.atan2(dy,dx)+2*Math.PI)%(2*Math.PI);
      sectors[Math.floor(angle/(Math.PI/4))]=true;
     }
    }
    return sectors.every(Boolean);
   }catch(_){return false;}
  }
  const canvases=new WeakMap(),last=new WeakMap();
  function draw(id,canvas,q,options){
   if(!sample(id))return false;
   if(id==='onion'){
    // Keep onion annotation state from an earlier slide session from being
    // attributed to a different prepared slide; unlabelled pixels are exact.
    if(last.has(canvas)&&last.get(canvas)!==id&&options?.labels)onion.draw(canvas,q,{...options,labels:false});
    const ok=onion.draw(canvas,q,options);if(ok)last.set(canvas,id);return ok;
   }
   const ctx=canvas?.getContext('2d'),d=Math.min(canvas?.width,canvas?.height);
   if(!ctx||!Number.isInteger(d)||d<=0||d>4096)return false;
   let b=canvases.get(canvas);
   if(!b||b.d!==d){b=buffers(d);b.image=ctx.createImageData(d,d);b.data=b.image.data;canvases.set(canvas,b);}
   const result=render(b,id,q),radius=d*.024,
    nucleus=id==='cheek'&&canvas.width===canvas.height?cheekNucleus(b,q,options,result):null,
    previous=b.cheekPaint;
   if(id!=='cheek')b.cheekMark=null;
   const opted=id==='cheek'&&options?.cheekNucleus===true&&options?.labels===true;
   if((opted||previous)&&ctx.isContextLost?.()){options.present?.([],radius/d);return false;}
   ctx.save();try{ctx.setTransform(1,0,0,1,0,0);if(canvas.width!==canvas.height)ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.putImageData(b.image,Math.floor((canvas.width-d)/2),Math.floor((canvas.height-d)/2));
    if(typeof options?.present==='function'){
     const patch=nucleus?cheekPatch(ctx,b,nucleus,radius):null;
     if((nucleus&&!patch)||(previous&&(!nucleus||previous.x!==nucleus.x||previous.y!==nucleus.y)&&!cheekPatch(ctx,b,previous,radius))){
      options.present([],radius/d);return false;
     }
     b.cheekPaint=null;
     const marks=nucleus?[{kind:'nucleus',x:nucleus.x/d,y:nucleus.y/d}]:[];
     const shown=options.present(marks,radius/d);
     if(nucleus&&shown.includes('nucleus')){
      let ink=false;
      try{
       ctx.beginPath();ctx.arc(nucleus.x,nucleus.y,radius,0,2*Math.PI);
       ctx.strokeStyle='#fff';ctx.lineWidth=d*.013;ctx.stroke();
       ctx.strokeStyle='#582657';ctx.lineWidth=d*.006;ctx.stroke();
       ink=cheekRingInk(ctx,b,nucleus,radius,patch);
      }catch(_){}
      if(ink){
       b.cheekPaint={x:nucleus.x,y:nucleus.y};
       if(b.cheekMark&&!b.cheekMark.cell)b.cheekMark.cell=nucleus.c;
      }else{
       options.present([],radius/d);
       // Never leave an isolated or incomplete new ring on the valid
       // unannotated image. Repaint only this small original region.
       try{ctx.putImageData(b.image,0,0,patch.l,patch.t,patch.w,patch.h);}catch(_){return false;}
       if(!cheekPatch(ctx,b,nucleus,radius))return false;
      }
     }
    }
   }finally{ctx.restore();}
   last.set(canvas,id);return true;
  }
  // Expose the exactly same sample provider for the real mounted texture
  // and ocular; native caller owns active sample identity, not this module.
  const providers=new Map(specs.map(s=>[s.id,Object.freeze({raster:(d,q)=>raster(s.id,d,q),draw:(c,q,o)=>draw(s.id,c,q,o)})]));
  return Object.freeze({specs,sample,provider:id=>providers.get(id)??null,raster,draw});
 }
 const api=Object.freeze({specs,create});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMicroscopeSamples=api;
})(globalThis);
