/* Virtual typical terrestrial dicot cross-section; not a species or measurement model. */
(function(root,factory){
  if(typeof module==='object'&&module&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.LeafSectionCore=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults=freeze({section:32,aperture:60,humidity:40,highlight:'none'});
  const bounds=freeze(Object.fromEntries(['section','aperture','humidity'].map(k=>[k,freeze([0,100])])));
  const constants=freeze({crossSection:freeze([-1,1]),windowHalfWidth:.14,veinHalfWidth:.10,
    xylemHalfWidth:.07,phloemHalfWidth:.06,maxStomaGap:.08,guardWidth:237/4750});
  const scope=freeze({specimen:'典型陆生双子叶的示意横剖面',lowerStomataOnlyInModel:true,
    temperature:'fixed',waterSupply:'adequate',relativeOnly:true,fineVeins:'not-resolved',
    note:'数值是固定温度、充分供水下的相对模型；未纳入角质层失水、风、叶温或边界层。'});
  const labels=freeze({none:'不高亮',cuticle:'上侧角质层','upper-epidermis':'上表皮',palisade:'栅栏组织',spongy:'海绵组织',
    'air-spaces':'气隙','lower-epidermis':'下表皮','lower-cuticle':'下侧角质层',stoma:'气孔','guard-cells':'保卫细胞',
    midrib:'主脉',xylem:'木质部',phloem:'韧皮部'});
  const highlights=freeze(Object.keys(labels));
  const fields=Object.keys(bounds),names={section:'剖面视野',aperture:'模型气孔开度',humidity:'相对湿度'};
  const layer=(id,yMin,yMax)=>freeze({id,label:labels[id],yMin,yMax});
  const layers=freeze([layer('cuticle',.90,1),layer('upper-epidermis',.67,.90),layer('palisade',.02,.67),
    layer('spongy',-.73,.02),layer('lower-epidermis',-.94,-.73),layer('lower-cuticle',-1,-.94)]);
  const abs=n=>n<0n?-n:n,ten=n=>10n**BigInt(n);
  function r(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;while(b)[a,b]=[b,a%b];
    return {n:n/a,d:d/a};
  }
  const ZERO=r(0n),ONE=r(1n),LOW=r(-1n),PCT=r(100n),HALF=r(14n,100n),VEIN=r(1n,10n),
    MIN_VEIN=r(-1n,10n),GAP=r(8n,100n),TWO=r(2n),XYLEM=r(7n,100n),PHLOEM=r(6n,100n),GUARD=r(237n,4750n);
  const plus=(a,b)=>r(a.n*b.d+b.n*a.d,a.d*b.d),minus=(a,b)=>r(a.n*b.d-b.n*a.d,a.d*b.d);
  const mul=(a,b)=>r(a.n*b.n,a.d*b.d),over=(a,b)=>r(a.n*b.d,a.d*b.n);
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const min=(a,b)=>cmp(a,b)<0n?a:b,max=(a,b)=>cmp(a,b)>0n?a:b;
  const bad=(field,code,message)=>freeze({ok:false,field,code,message});
  function parse(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const t=String(raw).trim();if(t.length>75)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(t);
    if(!m)return null;
    const a=m[2]||'0',b=m[3]||m[4]||'',e=+(m[5]||0);
    if(a.length+b.length>65||Math.abs(e)>60)return null;
    let n=BigInt(a+b)*(m[1]==='-'?-1n:1n),p=b.length-e;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>60)return null;
    return p>=0?r(n,ten(p)):r(n*ten(-p));
  }
  function exact({n,d}){
    if(d===1n)return String(n);
    let rest=d,twos=0,fives=0;
    while(rest%2n===0n){rest/=2n;twos++;}
    while(rest%5n===0n){rest/=5n;fives++;}
    if(rest!==1n)return n+'/'+d;
    const p=Math.max(twos,fives),s=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  function num(a){
    if(a.n===0n)return 0;
    const n=abs(a.n),p=22+String(a.d).length-String(n).length;
    const x=p>=0?n*ten(p):n,y=p>=0?a.d:a.d*ten(-p);
    return Number((a.n<0n?'-':'')+((x+y/2n)/y)+'e'+(-p));
  }
  const poreX=[-.92,-.82,-.6,-.34,.34,.6,.82,.92];
  const all=freeze(poreX.map((x,i)=>freeze({id:'s'+(i+1),x,y:-.86,side:'lower'})));
  const porePositions=poreX.map(parse);
  const band=(a,b)=>freeze({min:num(a),max:num(b),minExact:exact(a),maxExact:exact(b)});
  function vascular(lo,hi,half,y){
    const left=minus(ZERO,half),L=max(lo,left),H=min(hi,half);
    const visible=cmp(H,L)>0n,width=visible?minus(H,L):ZERO;
    return freeze({visible,y,bounds:freeze([num(left),num(half)]),clip:visible?band(L,H):null,
      width:num(width),widthExact:exact(width)});
  }
  function anatomyFor(section,opening){
    const focus=subPercent(section),lo=max(LOW,minus(focus,HALF)),hi=min(ONE,plus(focus,HALF));
    const fLo=max(lo,MIN_VEIN),fHi=min(hi,VEIN),veinVisible=cmp(fHi,fLo)>0n;
    const veinWhole=veinVisible&&cmp(fLo,MIN_VEIN)===0n&&cmp(fHi,VEIN)===0n;
    const strips=[];
    const leftBlade=min(hi,MIN_VEIN),rightBlade=max(lo,VEIN);
    if(cmp(leftBlade,lo)>0n)strips.push(band(lo,leftBlade));
    if(cmp(hi,rightBlade)>0n)strips.push(band(rightBlade,hi));
    const visible=freeze(all.filter((_,i)=>cmp(porePositions[i],lo)>0n&&cmp(porePositions[i],hi)<0n));
    const proportion=over(opening,PCT),gap=mul(GAP,proportion),halfGap=over(gap,TWO);
    const clip=(left,right)=>{
      const a=max(lo,left),b=min(hi,right);return cmp(b,a)>0n?band(a,b):null;
    };
    // Center-in-window is useful for picking a canonical demonstration point,
    // but the same pore is not suddenly sealed when a cutting plane crosses
    // its center. Intersect the physical aperture and guard lips separately.
    const sections=freeze(all.flatMap((p,i)=>{
      const x=porePositions[i],a=minus(x,halfGap),b=plus(x,halfGap),
        openingClip=gap.n>0n?clip(a,b):null,
        centerInside=cmp(x,lo)>0n&&cmp(x,hi)<0n,
        guardClips=freeze([[-1,clip(minus(a,GUARD),a)],[1,clip(b,plus(b,GUARD))]]
          .filter(([,c])=>c).map(([side,clip])=>freeze({side,clip})));
      return centerInside||openingClip||guardClips.length?[freeze({...p,centerInside,openingClip,guardClips})]:[];
    }));
    const focusX=num(focus);
    const anatomy=freeze({layers,bladeVisible:strips.length>0,lowerStomataOnly:true,
      upperSurface:'adaxial',lowerSurface:'abaxial',midribOrder:freeze(['xylem','phloem'])});
    const geometry=freeze({focusX,focusXExact:exact(focus),window:freeze({...band(lo,hi),center:focusX,halfWidth:constants.windowHalfWidth}),
      midrib:freeze({visible:veinVisible,visibility:veinWhole?'full':veinVisible?'partial':'none',
        bounds:freeze([-constants.veinHalfWidth,constants.veinHalfWidth]),clip:veinVisible?band(fLo,fHi):null,
        width:veinVisible?num(minus(fHi,fLo)):0,widthExact:veinVisible?exact(minus(fHi,fLo)):'0',
        xylemY:.27,phloemY:-.27,xylem:vascular(lo,hi,XYLEM,.27),phloem:vascular(lo,hi,PHLOEM,-.27)}),
      stomata:freeze({all,visible,sections,openingFraction:num(proportion),gap:num(gap),gapExact:exact(gap),halfGap:num(halfGap),open:gap.n>0n}),
      layers,bladeIntervals:freeze(strips)});
    return {geometry,anatomy};
  }
  function subPercent(p){return over(minus(PCT,p),PCT);}
  function solve(input=defaults){
    if(input===null||typeof input!=='object'||Object.prototype.toString.call(input)!=='[object Object]')
      return bad('params','invalid-params','请填写虚拟剖片的视野、开度与湿度。');
    for(const k of Object.keys(input))if(!fields.includes(k)&&k!=='highlight')
      return bad(k,'unknown-param','这个条件不属于本虚拟剖面模型。');
    const raw={},params={},paramsExact={};
    for(const k of fields){
      const q=parse(own(input,k)?input[k]:defaults[k]);
      if(!q)return bad(k,'invalid-number','请输入有效的'+names[k]+'。');
      if(cmp(q,ZERO)<0n||cmp(q,PCT)>0n)return bad(k,'out-of-range',names[k]+'应是 0 到 100，不自动收窄。');
      raw[k]=q;params[k]=num(q);paramsExact[k]=exact(q);
    }
    const id=own(input,'highlight')?input.highlight:defaults.highlight;
    if(typeof id!=='string'||!own(labels,id))return bad('highlight','unknown-structure','请选择图示叶片中标出的结构。');
    params.highlight=id;paramsExact.highlight=id;
    const {geometry,anatomy}=anatomyFor(raw.section,raw.aperture);
    const deficit=minus(PCT,raw.humidity),value=over(mul(raw.aperture,deficit),PCT);
    const closed=raw.aperture.n===0n,saturated=deficit.n===0n,positive=value.n>0n;
    const flux=freeze({value:num(value),exact:exact(value),positive,direction:positive?'out':'none',
      trueZero:!positive,zeroReason:positive?null:closed&&saturated?'closed-and-saturated':closed?'closed':'saturated',
      deficit:num(deficit),deficitExact:exact(deficit),relativeOnly:true,
      visibleAtWindow:positive&&geometry.stomata.sections.some(p=>!!p.openingClip)});
    const stoma=id==='stoma'?geometry.stomata.sections.some(p=>p.centerInside||p.openingClip):id==='guard-cells'?geometry.stomata.sections.some(p=>p.guardClips.length):null;
    const vein=id==='midrib'||id==='xylem'||id==='phloem';
    const vascularVisible=id==='midrib'?geometry.midrib.visible:
      id==='xylem'?geometry.midrib.xylem.visible:geometry.midrib.phloem.visible;
    const visible=id==='none'?true:stoma!==null?stoma:vein?vascularVisible:anatomy.bladeVisible;
    const highlight=freeze({id,label:labels[id],visible,selected:id!=='none',
      reason:visible?null:'这一结构不在当前剖面视野，请移动观察位置。'});
    return freeze({ok:true,params:freeze(params),paramsExact:freeze(paramsExact),constants,scope,geometry,anatomy,flux,
      relativeFlux:flux.value,highlight});
  }
  return freeze({defaults,limits:bounds,constants,scope,highlights,solve});
});
