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
   render(b,id,q);
   ctx.save();try{ctx.setTransform(1,0,0,1,0,0);if(canvas.width!==canvas.height)ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.putImageData(b.image,Math.floor((canvas.width-d)/2),Math.floor((canvas.height-d)/2));
    if(typeof options?.present==='function')options.present([],d*.024/d);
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
