/* Two warm-air parcels, one lift scale. All states and thresholds are from ColdFrontCore. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.ColdFrontEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function coldFrontEvidence(){
  'use strict';
  const max=2000,W=348,H=152,cache=new WeakMap(),inputPrecision=new WeakMap();
  const validChoice=new Set(['both','a','b','none']),statuses=['initially-saturated','below','at','above'];
  const ink={body:'#234554',quiet:'#476774',rim:'#cfe0e8',grid:'#d7e5eb',axis:'#6b8993',
    a:'#176f69',b:'#904b23',lift:'#4b4281',aPale:'#e9f7f2',bPale:'#fff3e9'};
  const sources=Object.freeze({
    approximation:'https://romps.berkeley.edu/papers/16lcl.pdf#page=1',
    weather:'https://www.weather.gov/spotterguide/ingredients'
  });
  const digits='⁰¹²³⁴⁵⁶⁷⁸⁹',n=Number.isFinite;
  const f=(q,a,b)=>n(q)&&q>=a&&q<=b;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const niceNum=v=>Number(v.toFixed(9));
  const tick=v=>v.toLocaleString('en-US');
  function exponent(v){return String(v).replaceAll('-','⁻').replace(/\d/g,m=>digits[+m]);}
  function format(v,{signed=false}={}){
    if(!n(v))return '—';
    if(v===0)return '0';
    const a=Math.abs(v),s=v<0?'−':signed?'+':'';
    if(a<.001){
      const [m,e]=a.toExponential(3).split('e');
      return s+Number(m)+'×10'+exponent(+e);
    }
    return s+Number(a.toPrecision(7)).toLocaleString('en-US',{maximumFractionDigits:10,useGrouping:true});
  }
  // A formatted input is not necessarily an exact given. Preserve the
  // original scientific distinction without long decimals in the cards.
  function given(v,force=false){
    const rounded=n(v)&&v!==0&&(Math.abs(v)<.001?Number(v.toExponential(3)):Number(v.toPrecision(7)))!==v;
    return (force||rounded?'≈ ':'')+format(v);
  }
  function rememberPrecision(q,a,b){
    const {temperature:T,dewA:A,dewB:B}=q.inputs;
    const different=a.lcl!==b.lcl||a.margin!==b.margin||a.status!==b.status;
    const collision=equal=>[a,b].some(g=>g.lcl>0&&equal(T,g.dew))||different&&equal(A,B);
    inputPrecision.set(q,{thermal:collision((x,y)=>format(x)===format(y)),force:collision((x,y)=>x===y)});
    return q;
  }
  function threshold(group){
    // A precise overflow can round to 2000 in Number. Do not draw or say this
    // is the 2000 m mark. Status and lclInView are the core's exact checks.
    if(!group.inView&&format(group.lcl)===tick(max))return '略高于 '+tick(max)+' m';
    return (group.lcl===0?'':'≈ ')+format(group.lcl)+' m';
  }

  function snapshot(s,p,dew){
    if(!s||s.dewPoint!==dew||!f(s.lcl,0,4250)||!f(s.margin,-4250,max)||!statuses.includes(s.status)||
      typeof s.lclInView!=='boolean'||typeof s.groundSaturated!=='boolean'||typeof s.lifted!=='boolean'||
      (s.lcl<max&&!s.lclInView)||(s.lcl>max&&s.lclInView)||s.lifted!==(p.lift>0)||
      s.groundSaturated!==(s.lcl===0))return null;
    const relation=s.margin<0?'below':s.margin>0?'above':'equal';
    const status=s.groundSaturated?'initially-saturated':relation==='equal'?'at':relation;
    if(s.relation!==relation||s.status!==status)return null;
    // Keep precise signed residue supplied by the exact core even when H and
    // LCL round to the same plotted double.
    if(Math.abs((p.lift-s.lcl)-s.margin)>Math.max(p.lift,s.lcl,1)*Number.EPSILON*8)return null;
    return {dew:s.dewPoint,lcl:s.lcl,margin:s.margin,status,relation,
      fromGround:s.groundSaturated,lifted:s.lifted,inView:s.lclInView,
      reached:status!=='below'};
  }

  function model({result,prediction,checked=false,direct=false,showMethod=false}={}){
    const p=result?.params,view=result?.viewport;
    if(result?.ok!==true||!p||!f(p.temperature,16,34)||!f(p.dewA,0,p.temperature)||!f(p.dewB,0,p.temperature)||
      !f(p.lift,0,max)||!f(p.front,10,50)||view?.heightMinM!==0||view?.heightMaxM!==max)return {ok:false};
    const a=snapshot(result.groups?.a,p,p.dewA),b=snapshot(result.groups?.b,p,p.dewB);
    if(!a||!b)return {ok:false};
    const guess=validChoice.has(prediction)?prediction:null,graded=checked===true&&guess!==null;
    const observed=direct===true&&!graded&&(prediction==null||prediction==='');
    const reveal=graded||observed;
    const inputs={temperature:p.temperature,dewA:p.dewA,dewB:p.dewB,lift:p.lift};
    if(!reveal)return rememberPrecision({ok:true,checked:false,prediction:guess,inputs,answer:null,groups:null,showMethod:false},a,b);
    const answer=a.reached?(b.reached?'both':'a'):(b.reached?'b':'none');
    return rememberPrecision({ok:true,checked:graded,observed,prediction:guess,inputs,answer,groups:{a,b},correct:graded?guess===answer:null,showMethod:showMethod===true},a,b);
  }

  const left=37,right=326,bottom=117,axisY={a:58,b:92};
  const x=h=>left+(right-left)*h/max;
  const keyName={a:'A',b:'B'};
  function plot(q){
    const out=[],add=s=>out.push(s);
    const line=(x1,y1,x2,y2,stroke,w,tail='')=>add('<line x1="'+niceNum(x1)+'" y1="'+niceNum(y1)+'" x2="'+niceNum(x2)+
      '" y2="'+niceNum(y2)+'" stroke="'+stroke+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(xx,yy,s,size,color,anchor='start',extra='')=>add('<text x="'+niceNum(xx)+'" y="'+niceNum(yy)+
      '" fill="'+color+'" font-size="'+size+'" font-weight="680" text-anchor="'+anchor+'" '+extra+'>'+esc(s)+'</text>');
    const h=q.inputs.lift,end=x(h);
    const caption='共用从起点到 2000 米的抬升高度尺。深色竖线是题设的同一抬升量。A 的圆、B 的菱形表示两组近似凝结高度；超出尺的阈值不画点。';
    add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+caption+
      '" data-cold-front-scale="0 2000" data-cold-front-scale-origin="'+left+'" data-cold-front-scale-px-per-m="'+((right-left)/max)+
      '" style="display:block;width:100%;height:auto;max-width:570px;margin-inline:auto;font-family:Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif;font-variant-numeric:tabular-nums"><g aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">');
    add('<rect x=".5" y=".5" width="'+(W-1)+'" height="'+(H-1)+'" rx="12" fill="#fcfeff" stroke="'+ink.rim+'"/>');
    add('<rect x="'+left+'" y="32" width="'+(right-left)+'" height="'+(bottom-32)+'" rx="3" fill="#f3f9fb"/>');
    text(12,22,'共用高度尺',13,ink.body);
    text(332,21,'抬升 H  '+given(h)+' m',11.5,ink.lift,'end');
    for(const z of [0,500,1000,1500,max]){
      const xx=x(z);
      line(xx,32,xx,bottom,ink.grid,.83);
      line(xx,bottom-2.5,xx,bottom+2.5,ink.axis,1.1,'data-cold-front-tick="'+z+'"');
      text(xx,136,tick(z),11.9,ink.quiet,'middle');
    }
    for(const k of ['a','b']){
      const yy=axisY[k];
      line(left,yy,right,yy,k==='a'?ink.a:ink.b,1.15,k==='b'?'stroke-opacity=".34" stroke-dasharray="3 4"':'stroke-opacity=".30"');
      text(15,yy+4,keyName[k],14,ink[k]);
    }
    line(left,bottom,right,bottom,ink.axis,1.05);
    line(end,34,end,bottom,ink.lift,2.4,'data-cold-front-shared-lift="'+h+'"');
    add('<path d="M'+niceNum(end-4)+' 32 L'+niceNum(end+4)+' 32 L'+niceNum(end)+' 39 Z" fill="'+ink.lift+'"/>');
    for(const k of ['a','b']){
      const g=q.groups[k],yy=axisY[k];
      if(!g.inView)continue;
      const xx=x(g.lcl),hook='data-cold-front-threshold="'+k+'" data-cold-front-height="'+g.lcl+'"';
      const stroke='fill="#fff" stroke="'+ink[k]+'" stroke-width="2.1"';
      if(k==='a')add('<circle cx="'+niceNum(xx)+'" cy="'+yy+'" r="5.1" '+stroke+' '+hook+'/>');
      else add('<path d="M'+niceNum(xx)+' '+(yy-6)+' L'+niceNum(xx+5.6)+' '+yy+' L'+niceNum(xx)+' '+(yy+6)+
        ' L'+niceNum(xx-5.6)+' '+yy+' Z" '+stroke+' '+hook+'/>');
    }
    text(right,147,'m · 自气团起点计',10.2,ink.quiet,'end');
    add('</g></svg>');
    return out.join('');
  }

  const caption='这是理想气团的近似饱和条件，不等于一定成云或下雨，也不是天气预报。';
  const card='min-width:0;border:1px solid '+ink.rim+';border-radius:11px;padding:9px 11px;overflow-wrap:anywhere';
  const para='margin:4px 0 0;color:'+ink.quiet+';font-size:.87em';
  const deck='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,149px),1fr));gap:8px';
  const choices={a:'A 组达到条件',b:'B 组达到条件',both:'A、B 都达到条件',none:'两组都没达到条件'};
  function status(g){
    if(g.fromGround)return g.lifted?'近地已饱和，随后抬升':'近地已饱和，没有抬升';
    if(g.status==='at')return '刚到近似饱和';
    if(g.status==='above')return '超过近似饱和所需高度';
    return '未到近似饱和高度';
  }
  function signedMargin(g){
    if(g.fromGround||g.status==='at')return '';
    return g.status==='above'?'抬升高出约 '+format(g.margin)+' m':'还差约 '+format(-g.margin)+' m';
  }
  function groupCard(g,id,force){
    const symbol=id==='a'?'○':'◇',m=signedMargin(g);
    return '<div data-cold-front-group="'+id+'" data-cold-front-status="'+g.status+'" data-cold-front-relation="'+g.relation+
      '" data-cold-front-lcl-in-view="'+g.inView+'" data-cold-front-margin="'+g.margin+'" style="'+card+';background:'+ink[id+'Pale']+'">'+
      '<div style="color:'+ink[id]+';font-weight:770"><span aria-hidden="true">'+symbol+' </span>'+keyName[id]+' 组 <small style="font-weight:620">露点 '+given(g.dew,force)+' °C</small></div>'+
      '<div style="font-size:.8em;color:'+ink.quiet+'">近似凝结高度</div>'+
      '<strong data-cold-front-lcl="'+g.lcl+'" style="font-size:clamp(16px,3vw,23px);font-variant-numeric:tabular-nums">'+threshold(g)+'</strong>'+
      (!g.inView?'<small data-cold-front-lcl-over="'+id+'" style="display:block;color:'+ink.b+'">在图尺外，不画点</small>':'')+
      '<p style="'+para+'"><b>'+status(g)+'</b>'+(m?' · '+m:'')+'</p></div>';
  }
  function markup(q){
    if(!q.ok)return '<p data-cold-front-evidence="invalid" role="status">还没有可核对的模型数据。</p>';
    const {temperature,dewA,dewB,lift}=q.inputs,precision=inputPrecision.get(q),force=!!precision?.force;
    const opened=q.checked?'checked':q.observed?'observed':'awaiting';
    const inputs='<div data-cold-front-given="true" style="display:flex;flex-wrap:wrap;gap:3px 13px;margin:0 0 8px;color:'+ink.quiet+';font-variant-numeric:tabular-nums">'+
      '<span>同温 <b>'+given(temperature,force)+' °C</b></span><span>A 露点 <b>'+given(dewA,force)+' °C</b></span><span>B 露点 <b>'+given(dewB,force)+' °C</b></span>'+
      '<span>同样抬升 <b>'+given(lift)+' m</b></span></div>';
    const start='<section aria-label="两组暖空气的抬升证据" data-cold-front-evidence="'+opened+
      '" style="color:'+ink.body+';font-size:clamp(13px,2.3vw,15px);line-height:1.45;min-width:0">';
    if(!q.checked&&!q.observed)return start+inputs+'<p style="'+para+'">'+
      (q.prediction?'点「核对我的判断」后，比较两组需要的高度。':'点「看两组读数」在同一把尺上比较。')+'</p></section>';
    const judgement=q.checked?'<span style="font-size:.88em;color:'+ink.quiet+'">'+
      (q.correct?'预测相符':'预测不同，再比较高度')+'</span>':'';
    const checks='<div style="display:flex;flex-wrap:wrap;gap:3px 12px;justify-content:space-between;margin:0 0 8px" data-cold-front-answer="'+q.answer+'"'+
      (q.checked?' data-cold-front-correct="'+q.correct+'"':'')+'><strong>'+choices[q.answer]+'</strong>'+judgement+'</div>';
    const tiny=Object.values(q.groups).some(g=>g.inView&&g.margin!==0&&!g.fromGround&&format(g.lcl)===format(lift));
    const precisionNote=tiny||precision?.thermal?'<p data-cold-front-rounding="true" style="'+para+'">'+(tiny?'图上可能重合；':'')+'显示值有舍入，微小差值仍按模型保留。</p>':'';
    const method=!q.showMethod?'':'<div data-cold-front-method="true" style="'+para+';padding-top:5px;border-top:1px solid '+ink.rim+'">'+
      '<p style="'+para+'">抬升凝结高度（LCL）是湿空气气块干绝热抬升至饱和的高度。自起点达到该高度所需抬升量 ≈ 125 m/°C ×（气温 − 露点）。同温时，露点越高，所需抬升越少。</p>'+
      '<p style="'+para+'">这是 <a href="'+sources.approximation+'" target="_blank" rel="noopener noreferrer">Romps 2017 引言式 (1)</a>讨论的经验近似，非其精确式。实际天气还受大气稳定性等因素影响（<a href="'+
      sources.weather+'" target="_blank" rel="noopener noreferrer">美国国家气象局</a>）。</p></div>';
    return start+inputs+checks+'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));align-items:center;gap:9px">'+
      plot(q)+'<div style="'+deck+'">'+groupCard(q.groups.a,'a',force)+groupCard(q.groups.b,'b',force)+'</div></div>'+
      precisionNote+'<p data-cold-front-limit="true" style="'+para+'">'+caption+'</p>'+method+'</section>';
  }
  function render(host,state){
    const q=model(state);
    if(!host||typeof host.setAttribute!=='function')return q;
    const html=markup(q);
    if(cache.get(host)!==html){host.innerHTML=html;cache.set(host,html);}
    return q;
  }
  return Object.freeze({model,render,sources});
});
