/* Evidence for two identical-volume, fictional irreversible reaction vessels. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.ReactionRateEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function reactionRateEvidence(){
  'use strict';
  const cache=new WeakMap(),curveCache=new WeakMap(),pathCache=new WeakMap(),saved=new WeakSet(),empty=Object.freeze([]),keys=['alpha','beta'];
  const groupName={alpha:'甲盘',beta:'乙盘',same:'两盘相同'};
  const ink={alpha:'#126a68',beta:'#954b1d',text:'#29484f',quiet:'#48686e',line:'#d1e2e4',clock:'#56407e'};
  const sup='⁰¹²³⁴⁵⁶⁷⁸⁹',plain=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i;
  const finite=Number.isFinite,within=(x,l,h)=>finite(x)&&x>=l&&x<=h;
  const near=(a,b)=>Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b),1)*48*Number.EPSILON;
  const round=x=>Number(x.toFixed(8));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  function parsed(s){
    if(typeof s!=='string'||s.length>256)return null;
    const m=plain.exec(s);if(!m)return null;
    const exp=+(m[3]??0);if(!Number.isInteger(exp)||Math.abs(exp)>300)return null;
    const frac=m[2]??'';
    return {n:BigInt(m[1]+frac),e:exp-frac.length};
  }
  function compare(a,b){
    const u=parsed(a),v=parsed(b);
    if(!u||!v)return null;
    const e=Math.min(u.e,v.e),p=u.n*10n**BigInt(u.e-e),q=v.n*10n**BigInt(v.e-e);
    return p<q?-1:p>q?1:0;
  }
  function exact(v,s){
    const t=typeof s==='string'?s:String(v);
    return parsed(t)&&near(Number(t),v)&&Math.sign(Number(t))===Math.sign(v)?t:null;
  }
  function proofKey(p,raw){
    if(!p)return null;
    const parts=[];
    for(const k of keys){
      const a=p[k],r=raw?.[k];
      if(!within(a?.a0,0,1.5)||!within(a.b0,0,1.5)||!within(a.temperature,10,50))return null;
      const fields=['a0','b0','temperature'].map(key=>exact(a[key],r?.[key]));
      if(fields.includes(null))return null;
      parts.push(fields);
    }
    return JSON.stringify(parts);
  }
  function state(s,params,raw,time,axis){
    if(!s||s.a0!==params.a0||s.b0!==params.b0||s.temperature!==params.temperature||
      !within(s.a,0,1.5)||!within(s.b,0,1.5)||!within(s.p,0,1.5)||!within(s.pMax,0,1.5)||
      !within(s.remainingToLimit,0,1.5)||!near(s.p+s.remainingToLimit,s.pMax)||
      !within(s.initialRate,0,axis)||!within(s.rate,0,axis)||s.rate>s.initialRate&&!near(s.rate,s.initialRate)||
      !near(s.a+s.p,s.a0)||!near(s.b+s.p,s.b0)||!near(s.pMax,Math.min(s.a0,s.b0))||
      s.p>s.pMax&&!near(s.p,s.pMax)||
      (time===0&&(s.p!==0||s.a!==s.a0||s.b!==s.b0||s.rate!==s.initialRate)))return null;
    const a=exact(s.a0,raw?.a0),b=exact(s.b0,raw?.b0),t=exact(s.temperature,raw?.temperature);
    if(!a||!b||!t)return null;
    const pMax=exact(s.pMax,s.pMaxExact??(compare(a,b)<=0?a:b));
    if(!pMax)return null;
    return {a0:a,b0:b,temperature:t,a:s.a,b:s.b,p:s.p,initialRate:s.initialRate,rate:s.rate,pMax,remaining:s.remainingToLimit};
  }
  function input(q){
    const axis=q?.axis,t=q?.t,p=q?.params,e=q?.paramsExact;
    if(q?.ok!==true||!within(t,0,120)||axis?.time?.[0]!==0||axis?.time?.[1]!==120||
      axis?.concentration?.[0]!==0||axis?.concentration?.[1]!==1.5||axis?.rate?.[0]!==0||!finite(axis?.rate?.[1])||axis.rate[1]<=0)return null;
    const time=exact(t,e?.t),key=proofKey(p,e);
    if(!time||!key)return null;
    const lim=axis.rate[1],a=state(q.groups?.alpha,p.alpha,e?.alpha,t,lim),b=state(q.groups?.beta,p.beta,e?.beta,t,lim);
    if(!a||!b||q.limitOrder!==compare(a.pMax,b.pMax))return null;
    return {time,t,key,limitOrder:q.limitOrder,groups:{alpha:a,beta:b},axis:{product:1.5,rate:lim}};
  }
  function curve(series,q,mode){
    const t=series?.times,group=series?.groups,limit=q.axis[mode];
    const signature=q.key+'|'+mode+'|'+q.axis.rate;
    const old=series&&curveCache.get(series);
    if(old?.has(signature))return old.get(signature);
    if(series?.ok!==true||proofKey(series.params,series.paramsExact)!==q.key||
      series.axis?.rate?.[1]!==q.axis.rate||series.limitOrder!==q.limitOrder||
      !Array.isArray(t)||t.length<2||t.length>1001||!Array.isArray(group?.alpha)||!Array.isArray(group?.beta)||
      t.length!==group.alpha.length||t.length!==group.beta.length||t[0]!==0||t.at(-1)!==120)return null;
    const out={alpha:[],beta:[]};
    for(let i=0;i<t.length;i++){
      const time=t[i];
      if(!within(time,0,120)||(i&&time<=t[i-1]))return null;
      for(const k of keys){
        const x=state(group[k][i],series.params[k],series.paramsExact?.[k],time,q.axis.rate),v=x&&(mode==='rate'?x.rate:x.p);
        if(!x||!within(v,0,limit))return null;
        out[k].push(Object.freeze({time,v}));
      }
    }
    for(const k of keys)Object.freeze(out[k]);
    Object.freeze(out);
    if(Object.isFrozen(series)&&Object.isFrozen(t)&&Object.isFrozen(group)&&
      keys.every(k=>Object.isFrozen(group[k])&&group[k].every(Object.isFrozen))){
      const m=old??new Map();m.set(signature,out);curveCache.set(series,m);
    }
    return out;
  }
  function choice(p){return p==='alpha'||p==='a'?'alpha':p==='beta'||p==='b'?'beta':p==='same'?'same':null;}
  function reading(a){
    const {pMax,remaining,...visible}=a;
    return visible;
  }
// A two-point classroom ruler reads only two observations the teacher actually
// saved in this configuration. Never reconstruct a theoretical rate from k or
// substitute an endpoint rate when the observed concentration difference is lost.
function exactSpan(a,b){
  const x=parsed(a),y=parsed(b);if(!x||!y)return null;
  const e=Math.min(x.e,y.e),n=y.n*10n**BigInt(y.e-e)-x.n*10n**BigInt(x.e-e);
  if(n<=0n)return null;const value=Number(n.toString()+'e'+e);
  if(!finite(value)||value<=0)return null;
  const d=n.toString(),p=e<0?d.padStart(1-e,'0'):'';
  const text=e>=0?d+'0'.repeat(e):(p.slice(0,e)+'.'+p.slice(e)).replace(/0+$/,'').replace(/\.$/,'');
  return {value,text};
}
function intervalReadings(q,rows,requested){
  if(!Array.isArray(requested)||requested.length!==2)return null;
  const a=rows.find(r=>r.time===requested[0]),b=rows.find(r=>r.time===requested[1]);
  if(!a||!b||!saved.has(a)||!saved.has(b)||a.key!==q.key||b.key!==q.key)return null;
  const duration=exactSpan(a.time,b.time);if(duration===null)return null;const dt=duration.value;
  const renderedSpan=Number(b.time)-Number(a.time),groups={};
  for(const k of keys){
    const x=a[k],y=b[k],delta=y.p-x.p,mean=delta/dt;
    const empty=compare(q.groups[k].a0,'0')===0||compare(q.groups[k].b0,'0')===0;
    const massTolerance=Math.max(4*Number.MIN_VALUE,4*Number.EPSILON*(Math.abs(x.p)+Math.abs(y.p)));
    // This is a numerical readability guard, not an experimental error bar.
    // The measured secant of this monotone model must lie between the two
    // endpoint rates. If clock or concentration resolution hides the contrast,
    // return no slope rather than invent zero or average the two derivatives.
    const relative=(massTolerance/Math.abs(delta))+Math.abs(renderedSpan-dt)/dt;
    const uncertainty=Math.abs(mean)*relative+8*Number.EPSILON*Math.max(x.rate,y.rate);
    const ok=empty||(renderedSpan>0&&delta>massTolerance&&finite(mean)&&mean>0&&
      finite(relative)&&relative<=.05&&mean>=Math.min(x.rate,y.rate)-uncertainty&&mean<=Math.max(x.rate,y.rate)+uncertainty);
    groups[k]={fromP:x.p,toP:y.p,change:ok?delta:null,mean:ok?(empty?0:mean):null,
      digits:empty?1:ok?Math.max(1,Math.min(5,Math.floor(-Math.log10(2*relative)))):0,
      status:empty?'empty':ok?'resolved':'insufficient-resolution'};
  }
  return {from:a.time,to:b.time,seconds:dt,secondsExact:duration.text,groups,inTrace:compare(b.time,q.time)<=0};
}

function drawableSpan(m){
  const v=m.interval;return !!v&&v.inTrace&&(Number(v.to)-Number(v.from))*(R-L)/120>=1&&keys.some(k=>v.groups[k].mean!==null);
}

  function model({solution,series,mode='product',prediction,checked=false,records,conversionPercent=50,interval}={}){
    const q=input(solution);
    if(!q)return {ok:false};
    const m=mode==='rate'?'rate':'product',p=choice(prediction),show=checked===true&&!!p;
    const a=q.groups.alpha,b=q.groups.beta,amount=q.limitOrder;
    const answer=show?(amount>0?'alpha':amount<0?'beta':'same'):null;
    const percent=[25,50,75].includes(conversionPercent)?conversionPercent:50;
    const conversion=show?Object.fromEntries(keys.map(k=>{
      const time=solution.conversionTimes?.[k]?.[percent], amount=Number(q.groups[k].pMax)*percent/100;
      const status=solution.conversionStatuses?.[k]?.[percent]??(time>120?'outside':time<=q.t?'seen':'pending');
      return [k, finite(time)&&time>0&&amount>0?{time,amount,status}:null];
    })):null;
    const observations=(Array.isArray(records)?records:[]).filter(entry=>entry&&saved.has(entry)&&entry.key===q.key)
      .slice().sort((x,y)=>compare(x.time,y.time));
    return {ok:true,mode:m,t:q.t,time:q.time,axis:q.axis[m],
      readings:{alpha:reading(a),beta:reading(b)},lines:curve(series,q,m),prediction:p,checked:show,answer,conversion,conversionPercent:percent,
      compared:show?{alpha:a.pMax,beta:b.pMax,correct:p===answer,fast:a.initialRate===b.initialRate?'same':a.initialRate>b.initialRate?'alpha':'beta',
        gaps:{alpha:a.remaining,beta:b.remaining}}:null,
      records:observations,interval:intervalReadings(q,observations,interval)};
  }
  function create(){
    let all=[];
    function getRecords(solution){
      const q=solution===undefined?undefined:input(solution);
      return Object.freeze((q===undefined?all:q?all.filter(r=>r.key===q.key):[]).slice());
    }
    function record(solution){
      const q=input(solution);
      if(!q)return Object.freeze({ok:false,code:'invalid',entries:empty});
      const own=getRecords(solution);
      if(own.some(x=>compare(x.time,q.time)===0))return Object.freeze({ok:false,code:'duplicate',entries:own});
      const observe=k=>Object.freeze({p:q.groups[k].p,rate:q.groups[k].rate});
      const entry=Object.freeze({key:q.key,time:q.time,alpha:observe('alpha'),beta:observe('beta')});
      saved.add(entry);all.push(entry);
      return Object.freeze({ok:true,entry,entries:getRecords(solution)});
    }
    function clear(solution){
      if(solution===undefined){const count=all.length;all=[];return count;}
      const q=input(solution);if(!q)return 0;
      const n=all.length;all=all.filter(x=>x.key!==q.key);return n-all.length;
    }
    return Object.freeze({getRecords,record,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords(opts.solution)})});
  }

  // Keep the exact original coordinate system and marks. The rate scale
  // may require eight to ten decimal characters; allocate a real left
  // gutter in both modes instead of clipping those digits or rounding them.
  const XMIN=-18,W=370,H=225,L=48,R=326,T=37,B=163;
  const meta={product:{unit:'mol/L',head:'产物 P 浓度',key:'p'},rate:{unit:'mol/(L·s)',head:'瞬时反应速率',key:'rate'}};
  function pow(n){return String(n).replace('-','⁻').replace(/\d/g,k=>sup[+k]);}
  function fmt(v,digits=6){
    const n=Number(v);
    if(n===0)return '0';
    if(n<.001){const [x,e]=n.toExponential(digits-3).split('e');return Number(x)+'×10'+pow(+e);}
    return String(Number(n.toPrecision(digits)));
  }
  // Read two actual model values with the same bounded precision. A small
  // difference must not become an unexplained equality in the current
  // graph, the cards, and the saved observations. Do not separate identical
  // values or pretend to resolve differences beyond the compact numeral.
  function paired(a,b){
    let alpha=fmt(a),beta=fmt(b);
    if(a===b||alpha!==beta)return {alpha,beta,collapsed:false};
    for(const digits of [7,8]){
      alpha=fmt(a,digits);beta=fmt(b,digits);
      if(alpha!==beta)return {alpha,beta,collapsed:false};
    }
    return {alpha:'≈'+alpha,beta:'≈'+beta,collapsed:true};
  }
  const readPair=(groups,key)=>paired(groups.alpha[key],groups.beta[key]);
  const label=(n,tag='',shown=fmt(n))=>'<span '+tag+' title="'+esc(String(n))+'">'+esc(shown).replace('×','<wbr>×')+'</span>';
  const exactLabel=(n,tag='')=>compare(Number(n)>0&&Number(n)<.001?Number(n).toExponential(3):fmt(n),n)===0?
    label(n,tag):'<span '+tag+' style="overflow-wrap:anywhere">'+esc(n)+'</span>';
  function clockLabel(time){
    const n=Number(time),rounded=n>0&&n<.001?n.toExponential(3):String(Number(n.toPrecision(6)));
    return 't '+(compare(rounded,time)===0?'=':'≈')+' '+fmt(n)+' s';
  }
  function plot(m){
    const p=meta[m.mode],display=readPair(m.readings,p.key),x=t=>L+(R-L)*t/120,y=v=>B-(B-T)*(v/m.axis),now=x(m.t);
    const ss=[],push=s=>ss.push(s);
    const line=(a,b,c,d,stroke,tail='')=>push('<line x1="'+round(a)+'" y1="'+round(b)+'" x2="'+round(c)+'" y2="'+round(d)+'" stroke="'+stroke+'" '+tail+'/>');
    const text=(x,y,t,size=11,anchor='start',color=ink.quiet)=>push('<text x="'+round(x)+'" y="'+round(y)+'" fill="'+color+
      '" font-size="'+size+'" font-weight="650" text-anchor="'+anchor+'">'+esc(t)+'</text>');
    const summary=p.head+'，甲盘实线与圆、乙盘虚线与菱形，共用一把时间尺和一把纵尺。紫色竖线是当前时刻。'+
      '当前模型时刻 '+m.time+' 秒。'+
      (display.collapsed?'两盘的模型读数不同，带≈的相同显示值仅是舍入。':'')+
      (m.lines?'曲线取同一虚构数模，仅绘至当前共同读点，不是实测。':'没有曲线数据，仅标出当前读点。')+
      (drawableSpan(m)?'从 '+m.interval.from+' 到 '+m.interval.to+' 秒，点划线表示手存两点'+(m.mode==='product'?'的割线。':'所得的区间平均速率，不是当前瞬时值。'):'')+
      (m.lines&&m.mode==='product'&&keys.some(k=>m.conversion?.[k]?.status==='seen')?
        '描边标记标出已达到各盘各自理论上限 '+m.conversionPercent+'% 的读点。':'');
    push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+XMIN+' 0 '+W+' '+H+'" role="img" aria-label="'+summary+
      '" data-rx-plot="'+m.mode+'" data-rx-y-domain="0 '+m.axis+'" data-rx-time-domain="0 120" data-rx-unit="'+p.unit+
      '" data-rx-time-origin-x="'+L+'" data-rx-time-px-per-s="'+((R-L)/120)+'" data-rx-y-zero="'+B+'" data-rx-y-px-per-unit="'+((B-T)/m.axis)+
      '" style="display:block;width:100%;height:auto;max-width:740px;margin-inline:auto;font-family:Noto Sans CJK SC,Microsoft YaHei,sans-serif;font-variant-numeric:tabular-nums">'+
      '<g aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">');
    push('<rect x="'+(XMIN+.5)+'" y=".5" width="'+(W-1)+'" height="'+(H-1)+'" fill="#fbfefe" stroke="'+ink.line+'" rx="12"/>');
    push('<rect x="'+L+'" y="'+T+'" width="'+(R-L)+'" height="'+(B-T)+'" fill="#f0f7f7" rx="3"/>');
    text(12,22,p.head+'（'+p.unit+'）',12.3,'start',ink.text);
    text(338,22,clockLabel(m.time),11.4,'end',ink.clock);
    for(const value of [0,.25,.5,.75,1].map(f=>f*m.axis)){
      const py=y(value);
      line(L,py,R,py,value===0?'#607c80':'#d6e6e8','stroke-width=".9" data-rx-y-tick="'+value+'"');
      text(L-5,py+3.5,fmt(value),9.6,'end');
    }
    for(const t of [0,30,60,90,120]){
      const px=x(t);
      line(px,T,px,B,'#d6e6e8','stroke-width=".85" data-rx-time-tick="'+t+'"');
      text(px,B+17,t,11,'middle');
    }
    line(L,T,L,B,'#5c7d81','stroke-width="1.05"');
    if(m.lines){
      let prefix=pathCache.get(m.lines);
      if(!prefix){
        prefix=Object.fromEntries(keys.map(k=>[k,m.lines[k].map((p,i)=>
          (i?'L':'M')+round(x(p.time))+' '+round(y(p.v)))]));pathCache.set(m.lines,prefix);
      }
      // Keep the common ruler fixed but never paint the as-yet unseen portion.
      // The final point comes from the actual snapshot, not interpolation of
      // the cached whole-second model samples or the Float64 time label.
      const i=m.lines.alpha.findIndex(p=>p.time>=m.t),count=i<0?m.lines.alpha.length:i;
      for(const k of keys){
        const exactEndpoint=m.readings[k][p.key],xy=round(now)+' '+round(y(exactEndpoint));
        const path=(count?prefix[k].slice(0,count).join(' ')+' L':'M')+xy;
        push('<path d="'+path+'" fill="none" stroke="'+ink[k]+'" stroke-width="'+(k==='alpha'?2.85:2.1)+
          '" '+(k==='beta'?'stroke-dasharray="4 3" ':'')+'data-rx-track="'+k+'" data-rx-track-end-time="'+esc(m.time)+
          '" data-rx-track-end-value="'+exactEndpoint+'"/>');
      }
    }
    // This is a secant through two saved samples, not an intermediate trace;
    // in rate mode draw the corresponding constant mean, never a fake
    // instantaneous data point. Respect the original no-future-curve rule.
    const win=m.interval;
    if(drawableSpan(m)){
      for(const k of ['beta','alpha']){
        const g=win.groups[k];if(g.mean===null)continue;
        const x1=x(Number(win.from)),x2=x(Number(win.to)),y1=y(m.mode==='product'?g.fromP:g.mean),y2=y(m.mode==='product'?g.toP:g.mean);
        if(x2-x1<1.0)continue; // A visually inseparable interval stays numerical.
        const kind=m.mode==='product'?'secant':'average';
        push('<g data-rx-span-overlay="'+k+'" data-rx-kind="'+kind+'"><title>'+groupName[k]+'：'+esc(win.from)+' 到 '+esc(win.to)+' 秒的手存点'+(kind==='secant'?'连线':'区间均速')+'</title>');
        line(x1,y1,x2,y2,ink[k],'stroke-width="'+(k==='beta'?3.0:1.55)+'" stroke-dasharray="6 2 1 2" data-rx-span-line="'+k+'"');
        for(const [j,[cx,cy]]of [[x1,y1],[x2,y2]].entries()){
          const other=win.groups[k==='alpha'?'beta':'alpha'],otherY=other.mean===null?Infinity:y(m.mode==='product'?(j===0?other.fromP:other.toP):other.mean);
          const overlap=Math.abs(cy-otherY)<2.7+3.4;
          // Keep both saved endpoints centered on the same actual values.
          // Near the left scale, leave the foreground interior open instead
          // of growing the outer diamond into the existing tick lettering.
          const outer=Math.min(5.4,4.05+cx-L);
          if(k==='alpha')push('<rect x="'+round(cx-2.7)+'" y="'+round(cy-2.7)+'" width="5.4" height="5.4" stroke="'+ink[k]+'" stroke-width="1.3" fill="'+(overlap&&outer<5.4?'none':'#fbfefe')+'"/>');
          else{
            const r=overlap?round(outer):3.4;
            push('<path d="M'+round(cx)+' '+round(cy-r)+'l'+r+' '+r+' -'+r+' '+r+' -'+r+' -'+r+'z" stroke="'+ink[k]+'" stroke-width="1.3" fill="#fbfefe"/>');
          }
        }
        push('</g>');
      }
    }
    if(m.lines&&m.mode==='product')for(const k of ['beta','alpha']){
      const event=m.conversion?.[k];if(event?.status!=='seen')continue;
      const x0=x(event.time),y0=y(event.amount),w=k==='alpha'?5.9:7.4;
      const hook=' stroke="'+ink[k]+'" stroke-width="1.5" fill="none" data-rx-conversion-marker="'+k+
        '" data-rx-conversion-time="'+event.time+'" data-rx-conversion-amount="'+event.amount+'"/>';
      if(k==='alpha')push('<circle cx="'+round(x0)+'" cy="'+round(y0)+'" r="'+w+'"'+hook);
      else push('<path d="M'+round(x0)+' '+round(y0-w)+' L'+round(x0+w)+' '+round(y0)+' L'+round(x0)+' '+round(y0+w)+
        ' L'+round(x0-w)+' '+round(y0)+' Z"'+hook);
    }
    line(now,T-3,now,B,ink.clock,'stroke-width="1.6" stroke-dasharray="3 2" data-rx-time-cursor="'+esc(m.time)+'"');
    for(const k of ['beta','alpha']){
      const v=m.readings[k][p.key],py=y(v),hook='data-rx-point="'+k+'" data-rx-point-value="'+v+'"';
      if(k==='alpha')push('<circle cx="'+round(now)+'" cy="'+round(py)+'" r="3" stroke="'+ink[k]+'" stroke-width="1.5" fill="white" '+hook+'/>');
      else push('<path d="M'+round(now)+' '+round(py-5.4)+' L'+round(now+5.4)+' '+round(py)+' L'+round(now)+' '+round(py+5.4)+
        ' L'+round(now-5.4)+' '+round(py)+' Z" stroke="'+ink[k]+'" stroke-width="1.45" fill="white" '+hook+'/>');
    }
    for(const [k,pos,name] of [['alpha',12,'甲 ○'],['beta',175,'乙 ◇']]){
      const value=m.readings[k][p.key];
      push('<text x="'+pos+'" y="197" fill="'+ink[k]+'" font-size="12" font-weight="740" data-rx-endpoint-reading="'+k+
        '" data-rx-endpoint-value="'+value+'">'+name+' '+esc(display[k])+'</text>');
    }
    text(12,214,m.lines?'曲线画到当前读点 · 非实测':'只有当前读点，未载入曲线',9.8);
    text(338,214,'共享时间（s）',10.8,'end');
    push('</g></svg>');
    return ss.join('');
  }

  const panel='min-width:0;box-sizing:border-box;border:1px solid '+ink.line+';border-radius:10px;background:#faffff;padding:8px 10px;overflow-wrap:anywhere';
  const textLine='margin:4px 0 0;color:'+ink.quiet+';line-height:1.45';
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,138px),1fr));gap:8px';
  function cards(m){
    const display=Object.fromEntries(['p','a','b','initialRate','rate'].map(key=>[key,readPair(m.readings,key)]));
    return '<div style="'+grid+'">'+keys.map(k=>{
      const u=m.readings[k],mark=k==='alpha'?'○ 实线':'◇ 虚线';
      return '<div style="'+panel+'" data-rx-group="'+k+'"><strong style="color:'+ink[k]+'">'+groupName[k]+' · '+mark+'</strong>'+
        '<p style="'+textLine+';font-size:.82em">'+exactLabel(u.temperature)+' °C；A₀ '+exactLabel(u.a0)+'，B₀ '+exactLabel(u.b0)+' mol/L</p>'+
        '<p style="'+textLine+'">当前 P <b data-rx-current-product="'+u.p+'">'+label(u.p,'',display.p[k])+'</b> mol/L</p>'+
        '<p style="'+textLine+';font-size:.82em">当前 A '+label(u.a,'data-rx-current-a="'+u.a+'"',display.a[k])+'，B '+label(u.b,'data-rx-current-b="'+u.b+'"',display.b[k])+' mol/L</p>'+
        '<p style="'+textLine+';font-size:.86em">速率 mol/(L·s)<br>初速 <b data-rx-initial-rate="'+u.initialRate+'">'+label(u.initialRate,'',display.initialRate[k])+'</b> · 当前 '+
        '<b data-rx-current-rate="'+u.rate+'">'+label(u.rate,'',display.rate[k])+'</b></p>'+
        (compare(u.a0,'0')===0||compare(u.b0,'0')===0?'<p data-rx-empty="true" style="'+textLine+';font-size:.82em">缺一种反应物，不产生 P。</p>':'')+'</div>';
    }).join('')+'</div>'+
      (Object.values(display).some(v=>v.collapsed)?'<p style="'+textLine+';font-size:.82em">带≈的同显值仅是舍入，两盘模型值略有差异。</p>':'');
  }
  function conversionLine(m){
    const part=k=>{
      const q=m.conversion[k],state=q?.status??'unavailable',
        value=state==='outside'?'超过 120 s':state==='unavailable'?'不适用':
          ((compare(fmt(q.time),String(q.time))===0?'':'约 ')+fmt(q.time)+' s'+(state==='pending'?'（未到）':'（已到）'));
      return '<span data-rx-conversion="'+k+'" data-rx-conversion-state="'+state+'"'+
        (q?' data-rx-conversion-time="'+q.time+'"':'')+'>'+
        (k==='alpha'?'甲 ○':'乙 ◇')+' <b style="color:'+ink[k]+'">'+value+'</b></span>';
    };
    return '<p style="'+textLine+';font-size:.88em" data-rx-conversion-percent="'+m.conversionPercent+'">'+
      '到各自理论上限 '+m.conversionPercent+'% 的模型时间：'+keys.map(part).join('；')+'</p>';
  }
  function final(m){
    if(!m.checked)return '<p style="'+textLine+'">'+(m.prediction?'已经留下预测，点核对看理论上限。':'先猜两盘谁的最终理论上限更大，再核对。')+
      ' 当前时刻的读数不是最终值。</p>';
    const v=m.compared;
    const title=v.fast==='same'?'两盘初速读数相同。':groupName[v.fast]+'起初更快。';
    const response=m.answer==='same'?'两盘最终理论上限相同。':groupName[m.answer]+'的最终理论上限更高。';
    const nearly=keys.filter(k=>v.gaps[k]>0&&fmt(m.readings[k].p)===fmt(v[k]));
    return '<div data-rx-final="'+m.answer+'" data-rx-prediction-match="'+v.correct+'" style="'+panel+';margin-top:8px;background:#eff6f8">'+
      '<strong>'+title+response+'</strong><p style="'+textLine+'">甲盘理论上限 '+exactLabel(v.alpha,'data-rx-final-alpha="'+esc(v.alpha)+'"')+'；乙盘 '+
      exactLabel(v.beta,'data-rx-final-beta="'+esc(v.beta)+'"')+' mol/L。'+(v.correct?'预测相符。':'预测不同。')+'</p>'+
      (nearly.length?'<p data-rx-not-final="true" style="'+textLine+'">'+nearly.map(k=>groupName[k]+'离上限还差 '+label(v.gaps[k])).join('；')+
        ' mol/L。显示相同是舍入，不是反应已到上限。</p>':'')+conversionLine(m)+
      '<p style="'+textLine+';font-size:.88em">按 A、B 中较小的初始浓度求模型上限；不是 120 s 的产物值，也不是实测产率。</p></div>';
  }
  function rulerTable(m){
    const v=m.interval;if(!v)return '';
    const rows=keys.map(k=>{
      const r=v.groups[k],a='data-rx-span-group="'+k+'" data-rx-span-status="'+r.status+'"';
      if(r.mean===null)return '<tr '+a+'><th scope="row">'+groupName[k]+'</th><td colspan="2">记录精度不足，分辨不出均速</td></tr>';
      const vText=n=>fmt(Number(n.toPrecision(r.digits)));
      return '<tr '+a+'><th scope="row">'+groupName[k]+'</th><td data-rx-delta-p="'+r.change+'">'+esc(vText(r.change))+'</td><td data-rx-mean-rate="'+r.mean+'"><strong>'+esc(vText(r.mean))+'</strong></td></tr>';
    }).join('');
    const tags=' data-rx-interval="saved" data-rx-from="'+esc(v.from)+'" data-rx-to="'+esc(v.to)+'" data-rx-seconds="'+v.seconds+'"';
    const past=compare(v.to,m.time)>0,close=(Number(v.to)-Number(v.from))*(R-L)/120<1;
    const mark=past?'当前曲线还未回到区间终点，先只显示已存记录的结果。':close?'两点在全程横尺上太近，保留数值，不夸大图上间距。':!drawableSpan(m)?'本区间没有可分辨的均速，不画点划线。':m.mode==='product'?'图中点划线连接两个已存浓度，不是中途反应轨迹。':'图中水平点划线是区间均速，不是两个瞬时值的平均。';
    return '<section'+tags+' aria-label="已存两点的平均速率" style="'+panel+';margin-top:8px"><strong>这段的平均速率</strong><p style="'+textLine+'">从 '+exactLabel(v.from)+' 到 '+exactLabel(v.to)+' s；Δt = '+exactLabel(v.secondsExact)+' s</p>'+
      '<table style="border-collapse:collapse;width:100%;text-align:left;overflow-wrap:anywhere"><thead><tr><th scope="col">盘</th><th scope="col">Δ[P]（mol/L）</th><th scope="col">Δ[P]/Δt（mol/(L·s)）</th></tr></thead><tbody>'+rows+'</tbody></table><p style="'+textLine+';font-size:.86em">'+mark+'</p></section>';
  }
  function notes(m){
    if(!m.records.length)return '<p style="'+textLine+';font-size:.87em">只在你主动保存后记下当前时刻，两盘的理论上限不会写进记录。</p>';
    const rows=m.records.map(rec=>({rec,p:readPair(rec,'p'),rate:readPair(rec,'rate')}));
    const tr=({rec,p,rate})=>'<tr data-rx-record-time="'+esc(rec.time)+'"><th scope="row">'+exactLabel(rec.time)+'</th>'+
      keys.map(k=>'<td>'+label(rec[k].p,'',p[k])+'</td><td>'+label(rec[k].rate,'',rate[k])+'</td>').join('')+'</tr>';
    return '<details style="'+textLine+'" data-rx-record-count="'+m.records.length+'"><summary>已手存 '+m.records.length+' 个观察时刻</summary>'+
      '<table aria-label="实际手存的模型时刻" style="width:100%;table-layout:fixed;text-align:left;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;font-size:.86em">'+
      '<thead><tr><th scope="col">秒</th><th scope="col">甲 P</th><th scope="col">甲瞬速</th><th scope="col">乙 P</th><th scope="col">乙瞬速</th></tr></thead><tbody>'+
      rows.map(tr).join('')+'</tbody></table><p style="'+textLine+';font-size:.82em">P 单位 mol/L；瞬速单位 mol/(L·s)。每行只是该时刻。'+
      (rows.some(row=>row.p.collapsed||row.rate.collapsed)?'带≈的同显值仅是舍入。':'')+'</p></details>';
  }
  function render(host,opts){
    const m=model(opts);
    if(!host||typeof host.setAttribute!=='function')return m;
    const old=cache.get(host)??{};
    if(!m.ok){
      const html='<p role="status" data-rx-evidence="invalid">没有可对照的模型读数。</p>';
      if(old.html!==html)host.innerHTML=html;
      cache.set(host,{html});return m;
    }
    const status=m.checked?'checked':'awaiting';
    const opening='<section aria-label="反应速率证据" data-rx-evidence="'+status+
      '" style="min-width:0;color:'+ink.text+';font-size:clamp(13px,2.2vw,15px);line-height:1.42">';
    const gridStart='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,276px),1fr));align-items:start;gap:9px">';
    const chunks={interval:rulerTable(m),plot:plot(m),cards:cards(m),final:final(m),notes:notes(m)};
    if(typeof host.querySelector!=='function'){
      const html=opening+chunks.interval+gridStart+chunks.plot+chunks.cards+'</div>'+chunks.final+chunks.notes+'</section>';
      if(old.html!==html)host.innerHTML=html;
      cache.set(host,{html});return m;
    }
    const part=k=>'<div data-rx-part="'+k+'" style="min-width:0"></div>';
    const find=k=>host.querySelector('[data-rx-part="'+k+'"]');
    let shell=host.querySelector('[data-rx-evidence="checked"],[data-rx-evidence="awaiting"]'),parts=old.parts,prior=old.chunks;
    if(!shell||!parts||parts.plot!==find('plot')){
      host.innerHTML=opening+part('interval')+gridStart+part('plot')+part('cards')+'</div>'+part('final')+part('notes')+'</section>';
      shell=host.querySelector('[data-rx-evidence="'+status+'"]');parts={};prior={};
      for(const k of Object.keys(chunks))parts[k]=find(k);
    }
    if(shell?.getAttribute('data-rx-evidence')!==status)shell?.setAttribute('data-rx-evidence',status);
    // A running clock never replaces untouched native record controls.
    for(const [k,html] of Object.entries(chunks)){
      if(!parts[k]||prior?.[k]===html)continue;
      const details=k==='notes'?parts[k].querySelector('[data-rx-record-count]'):null;
      const wasOpen=details?.open===true,hadFocus=!!details&&host.ownerDocument?.activeElement===details.querySelector('summary');
      parts[k].innerHTML=html;
      if(details){
        const next=parts[k].querySelector('[data-rx-record-count]');
        if(next&&wasOpen)next.open=true;
        if(next&&hadFocus)next.querySelector('summary')?.focus();
      }
    }
    cache.set(host,{parts,chunks});
    return m;
  }
  return Object.freeze({model,render,create});
});
