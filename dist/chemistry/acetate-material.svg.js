/* Reusable teacher evidence for the existing AcetateLab worksheet.
 * It consumes solved snapshots only. No added acid/base simulation or fit. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.AcetateMaterialEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const WIDTH=350, HEIGHT=313, X0=97, X1=329;
  const PALETTE={ink:'#244851',muted:'#3d6268',line:'#8ba9ab',bg:'#f5faf9',ha:'#f8d18f',ac:'#71afad'};
  const INPUTS=['acidV','acidC','saltV','saltC','waterV'];
  let uid=0;
  const ids=new WeakMap();
  const nf=Number.isFinite;
  const pos=x=>nf(x)&&x>=0;
  const between=(x,low,high)=>nf(x)&&x>=low&&x<=high;
  const near=(a,b)=>Math.abs(a-b)<=Math.max(Number.MIN_VALUE*16,Math.max(Math.abs(a),Math.abs(b))*2e-11);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const round=n=>+(n.toFixed(7));
  function num(n,sig=4){
    if(!nf(n))return '—';
    if(!n)return '0';
    const x=Math.abs(n);
    if (x<1e-4||x>1e4){const [m,p]=n.toExponential(sig-1).split('e');return (+m)+'×10'+p.replace(/[+-]/g,x=>x==='-'?'⁻':'').replace(/\d/g,i=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+i]);}
    return String(+n.toPrecision(sig));
  }
  function signed(x){ return !nf(x)?'—':x>0?'＋'+num(x):x<0?'−'+num(-x):'0（模型显示精度内）'; }

  // Old solver bisection returns real concentration values, not particle counts.
  // mol/L × mL = mmol. Do not multiply fractions, use the actual solved species.
  function read(q){
    if(!q||q.ok!==true||!between(q.pH,0,14)||!nf(q.v)||q.v<=0||
      !['H','OH','Na','A','HA','Ct','acidMol','saltMol'].every(k=>pos(q[k])))return null;
    const amount={ha:q.HA*q.v,ac:q.A*q.v,total:q.Ct*q.v};
    const conc={ha:q.HA,ac:q.A,total:q.Ct};
    if(!near(conc.ha+conc.ac,conc.total)||
      !near(amount.total,(q.acidMol+q.saltMol)*1000)||
      !near(q.Na*q.v,q.saltMol*1000))return null;
    if(q.Ct===0 && (q.fracA!==null||q.fracHA!==null))return null;
    if(q.Ct!==0 && (!between(q.fracA,0,1)||!between(q.fracHA,0,1)||
      !near(q.fracA,q.A/q.Ct)||!near(q.fracHA,q.HA/q.Ct)))return null;
    return {volumeMl:q.v,acidInputMol:q.acidMol,saltInputMol:q.saltMol,
      pH:q.pH,amount,conc,fracA:q.fracA,
      ions:{h3o:q.H,oh:q.OH,na:q.Na,acetate:q.A}};
  }
  function sourceMatches(s,q){
    return !!q&&INPUTS.every(k=>pos(q[k]))&&near(s.volumeMl,q.acidV+q.saltV+q.waterV)&&
      near(s.acidInputMol,q.acidV*q.acidC/1000)&&near(s.saltInputMol,q.saltV*q.saltC/1000);
  }
  function model({before,after,beforeParams,afterParams}={}){
    const x=read(before),y=read(after);
    if(!x||!y)return {ok:false,reason:before?.reason==='empty'||after?.reason==='empty'?'empty':'unavailable'};
    const sameStock=near(x.acidInputMol,y.acidInputMol)&&near(x.saltInputMol,y.saltInputMol);
    const verifiedInputs=sourceMatches(x,beforeParams)&&sourceMatches(y,afterParams);
    const waterOnly=verifiedInputs&&sameStock&&INPUTS.slice(0,-1).every(k=>beforeParams[k]===afterParams[k])&&afterParams.waterV>beforeParams.waterV&&
      near(y.volumeMl-x.volumeMl,afterParams.waterV-beforeParams.waterV);
    return {ok:true,before:x,after:y,sameStock,waterOnly,deltaPH:y.pH-x.pH,deltaFraction:x.fracA===null||y.fracA===null?null:y.fracA-x.fracA};
  }

  function axisMax(a,b){
    const top=Math.max(a,b);
    if(!(top>0))return 1;
    const e=10**Math.floor(Math.log10(top)),f=top/e;
    return Math.max(top,(f<=1?1:f<=2?2:f<=4?4:f<=5?5:f<=8.000000000001?8:10)*e);
  }
  function axis(y,max,group){
    const ticks=[0,max/2,max];
    return '<path d="M'+X0+' '+y+'H'+X1+'" stroke="'+PALETTE.line+'" stroke-width="1.1" data-zero="'+group+'"/>'+
      ticks.map((v,i)=>{const x=X0+(X1-X0)*i/2;return '<path d="M'+x+' '+y+'v5" stroke="'+PALETTE.line+'"/><text x="'+x+'" y="'+(y+18)+'" font-size="13" font-weight="660" text-anchor="middle">'+esc(num(v,3))+'</text>';}).join('');
  }
  function bar(q,y,max,group,when,prefix){
    const scale=(X1-X0)/max,len=round(q.total*scale),split=round(q.ha*scale);
    const rest=Math.max(0,len-split);
    return '<text x="19" y="'+(y+13)+'" font-size="15" font-weight="750">'+(when==='before'?'前':'后')+'</text>'+
      '<path d="M'+X0+' '+(y+8)+'H'+X1+'" stroke="#bcd2d0" stroke-width="1.1"/>'+
      (split>0?'<rect x="'+X0+'" y="'+y+'" width="'+split+'" height="16" fill="url(#'+prefix+'-ha)" stroke="#795528" stroke-width=".8" data-species="HA" data-group="'+group+'" data-when="'+when+'" data-value="'+q.ha+'"/>':'')+
      (rest>0?'<rect x="'+(X0+split)+'" y="'+y+'" width="'+rest+'" height="16" fill="url(#'+prefix+'-ac)" stroke="#366c71" stroke-width=".8" data-species="Ac" data-group="'+group+'" data-when="'+when+'" data-value="'+q.ac+'"/>':'')+
      '<path d="M'+X0+' '+(y-2)+'v20" stroke="#536f73" stroke-width="1.05"/>'+
      '<text x="'+(X0-8)+'" y="'+(y+12)+'" text-anchor="end" font-size="12.5" font-weight="700">'+esc(num(q.total))+'</text>';
  }
  function chart(m,{prefix='acetate',hideConclusion=false}={}){
    if(!m?.ok||!/^[\w-]+$/.test(prefix))return '';
    const r=m.before,s=m.after,ar=axisMax(r.amount.total,s.amount.total),cr=axisMax(r.conc.total,s.conc.total);
    const legend='<rect x="17" y="39" width="14" height="12" rx="2" fill="url(#'+prefix+'-ha)" stroke="#795528"/><text x="38" y="50" font-size="14">乙酸 HAc</text>'+
      '<rect x="152" y="39" width="14" height="12" rx="2" fill="url(#'+prefix+'-ac)" stroke="#366c71"/><text x="173" y="50" font-size="14">乙酸根 Ac⁻</text>';
    const note=r.conc.total===0&&s.conc.total===0?'总量是0；没有乙酸系，组成比例不适用。':
      hideConclusion?'同类数据用同一把尺，物料和浓度分开读。':
      m.waterOnly&&m.sameStock?'只加水：每杯总量不变，每升浓度下降。':
      m.sameStock?'同乙酸、乙酸钠投入量；未核对是否只加水。':'乙酸或乙酸钠投入量变了，不是只加水对照。';
    return '<defs><pattern id="'+prefix+'-ha" patternUnits="userSpaceOnUse" width="8" height="8"><rect width="8" height="8" fill="'+PALETTE.ha+'"/><path d="M0 8 8 0M-3 3 3-3M5 11 11 5" stroke="#986525" stroke-opacity=".34"/></pattern>'+
      '<pattern id="'+prefix+'-ac" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="'+PALETTE.ac+'"/><circle cx="3" cy="3" r="1.2" fill="#34636d"/></pattern></defs>'+
      '<rect width="'+WIDTH+'" height="'+HEIGHT+'" rx="11" fill="'+PALETTE.bg+'"/><g font-family="system-ui,sans-serif" fill="'+PALETTE.ink+'">'+
      '<text x="16" y="25" font-size="19" font-weight="900">同一乙酸系，看两种量</text>'+legend+
      '<text x="17" y="77" font-size="16" font-weight="820">每杯有多少 · mmol</text>'+
      bar(r.amount,86,ar,'amount','before',prefix)+bar(s.amount,111,ar,'amount','after',prefix)+axis(133,ar,'amount')+
      '<text x="17" y="177" font-size="16" font-weight="820">每升有多少 · mol/L</text>'+
      bar(r.conc,186,cr,'concentration','before',prefix)+bar(s.conc,211,cr,'concentration','after',prefix)+axis(233,cr,'concentration')+
      '<text x="17" y="274" font-size="12.5" fill="'+PALETTE.muted+'">'+esc(note)+'</text>'+
      '<text x="17" y="299" font-size="13.2" font-weight="730">pH '+esc(num(r.pH,7))+' → '+esc(num(s.pH,7))+
      '</text><text x="332" y="299" text-anchor="end" font-size="13.2" font-weight="730">ΔpH '+esc(signed(m.deltaPH))+'</text></g>';
  }

  function describe(m){
    const r=m.before,s=m.after,part=q=>q.fracA===null?'没有乙酸系比例':num(q.fracA*100)+'%的乙酸系为乙酸根';
    return '总量：'+num(r.amount.total)+'→'+num(s.amount.total)+' 毫摩尔；浓度：'+num(r.conc.total)+'→'+num(s.conc.total)+' 摩尔每升。'+
      '前后分别'+part(r)+'和'+part(s)+'。计算 pH '+num(r.pH,7)+'→'+num(s.pH,7)+'，差 '+signed(m.deltaPH)+'。';
  }
  function asSvg(m,options){
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+WIDTH+' '+HEIGHT+'" role="img" aria-label="'+esc(m?.ok?describe(m):'没有可用的两份模型记录')+'">'+chart(m,options)+'</svg>';
  }
  function render(svg,args){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model(args);
    svg.setAttribute('viewBox','0 0 '+WIDTH+' '+HEIGHT);
    svg.setAttribute('role','img');
    if(!m.ok){
      svg.innerHTML='';
      svg.setAttribute('aria-label',m.reason==='empty'?'空杯没有 pH 或浓度':'没有可用的两份模型记录');
      return false;
    }
    if(!ids.has(svg))ids.set(svg,'acetate-'+ ++uid);
    svg.innerHTML=chart(m,{prefix:ids.get(svg),hideConclusion:args.hideConclusion===true});
    svg.setAttribute('aria-label',describe(m));
    return true;
  }
  return Object.freeze({read,model,num,signed,chart,describe,asSvg,render,geometry:Object.freeze({WIDTH,HEIGHT,X0,X1})});
});
