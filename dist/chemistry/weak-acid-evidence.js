/* 同一虚拟弱酸的两次平衡读数。% 与 mol/L 不共轴；对数轴不含 0。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.WeakAcidEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function weakAcidEvidence(){
  'use strict';
  const cache=new WeakMap(), sides=['stock','diluted'],species=['h','anion'];
  const ion={h:'H₃O⁺',anion:'A⁻'};
  const pal={stock:{name:'原液',ink:'#8e4611',wash:'#f5d8b0'},diluted:{name:'稀释',ink:'#10636b',wash:'#a7d9d6'}};
  const c={ink:'#173e42',muted:'#456869',grid:'#cedfde',outline:'#bfd5d4',paper:'#fbfefe'};
  // Integrity checks against the frozen 25 °C model contract, not an equilibrium solver.
  const Ka=1.8e-5,Kw=1e-14;
  const ceiling=[.001,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,25,50,100];
  const supers='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup=x=>String(x).replaceAll('-','⁻').replace(/\d/g,d=>supers[+d]);
  const finite=Number.isFinite,nn=n=>finite(n)&&n>=0;
  const close=(x,y)=>Math.abs(x-y)<=1.2e-12*Math.max(Math.abs(x),Math.abs(y),Number.MIN_VALUE);
  const clean=(n,d)=>String(Number(n.toFixed(d)));
  const px=n=>Number(n.toFixed(8));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  let seq=0;

  // Formal settings have their original graph cue; they identify the
  // experiment rather than represent a shortened measurement.
  function formalLabel(n){
    if(!nn(n))return '—';
    if(n===0)return '0';
    if(n>=1e-3&&n<1000)return clean(n,6);
    let e=Math.floor(Math.log10(n)),s=Number((n/10**e).toFixed(3));
    if(s>=10){s/=10;e++;}
    return s+'×10'+sup(e);
  }
  // One display convention for the DOM reading table, graph and notebook.
  // Never round a small positive concentration down to decimal zero.
  function compact(n){
    if(!nn(n)||n===0)return null;
    const precision=Math.abs(Math.floor(Math.log10(n)))>=10?2:3;
    const [raw,exponent]=n.toExponential(precision).split('e'),s=String(Number(raw)),e=Number(exponent);
    return {text:s+'e'+e,value:Number(s+'e'+e)};
  }
  function concentration(n){
    if(!nn(n))return '—';
    if(n===0)return '0';
    const v=compact(n);
    return (v.value===n?'':'≈')+v.text;
  }
  const pureH=Math.sqrt(Kw);
  function hydrogen(n){
    const v=compact(n);
    // A rounded neutral-water reference must not imply pure water.
    if(v?.value===pureH&&n!==pureH)return (n>pureH?'＞':'＜')+v.text;
    return concentration(n);
  }
  function percent(alpha){
    if(alpha===null||!nn(alpha))return '不适用';
    const n=100*alpha,s=clean(n,3);
    if(n>0&&s==='0')return '＜0.001%';
    if(n<100&&s==='100')return '＜100%';
    return s+'%';
  }
  function acidity(q){
    if(!q||!nn(q.formal)||!nn(q.pH))return '—';
    if(q.formal===0)return '7';
    const n=clean(q.pH,3);
    return n==='7'?'略低于 7':n;
  }
  function comparison(result){
    const rows={stock:result.stock,diluted:result.diluted};
    const display=Object.fromEntries(sides.map(k=>[k,{alpha:percent(rows[k].alpha),h:hydrogen(rows[k].h),
      anion:concentration(rows[k].anion),pH:acidity(rows[k])}]));
    const order={stock:{},diluted:{}};let hasDirection=false;
    const nominal=s=>s.replace(/^[≈＞＜]/u,'');
    for(const key of ['alpha','h','anion','pH']){
      const a=rows.stock[key],b=rows.diluted[key];
      // If compact values collide, do not invent more digits or imply
      // exact equality. Direction is relative to the other column here.
      if(Number.isFinite(a)&&Number.isFinite(b)&&a!==b&&nominal(display.stock[key])===nominal(display.diluted[key])){
        order.stock[key]=a>b?'higher':'lower';order.diluted[key]=a>b?'lower':'higher';
        display.stock[key]+=a>b?'↑':'↓';display.diluted[key]+=a>b?'↓':'↑';hasDirection=true;
      }
    }
    return {display,order,hasDirection};
  }
  function solution(q,formal){
    if(!q||!['formal','h','oh','anion','undissociated','pH'].every(k=>nn(q[k]))||
       !close(formal,q.formal)||!(q.h>0)||!(q.oh>0)||q.pH>7||
       !close(q.h,q.oh+q.anion)||!close(q.h*q.oh,Kw)||!close(q.formal,q.anion+q.undissociated)||
       Math.abs(q.pH+Math.log10(q.h))>1e-10)return false;
    if(formal===0)return q.alpha===null&&q.h===1e-7&&q.oh===1e-7&&q.anion===0&&q.undissociated===0&&q.pH===7;
    return nn(q.alpha)&&q.alpha>0&&q.alpha<1&&q.pH<7&&q.undissociated>0&&
      close(q.h*q.anion/q.undissociated,Ka)&&close(q.alpha*formal,q.anion);
  }
  function model(result,{showTheory=false}={}){
    const p=result?.params;
    if(result?.ok!==true||!p||!nn(p.initial)||p.initial>.1||(p.initial>0&&p.initial<1e-12)||
       !finite(p.factor)||p.factor<1||p.factor>100||!solution(result.stock,p.initial)||
       !solution(result.diluted,p.initial/p.factor))return {ok:false};
    const rows={stock:result.stock,diluted:result.diluted},pure=p.initial===0;
    const maxAlpha=Math.max(...sides.map(k=>100*(rows[k].alpha??0)));
    const topPct=pure?100:ceiling.find(v=>v>=maxAlpha*1.015)??100;
    const detected=sides.flatMap(k=>species.map(s=>rows[k][s])).filter(v=>v>0).map(Math.log10);
    const low=Math.min(...detected),high=Math.max(...detected);
    const logLo=Math.floor(low-(Math.abs(low-Math.round(low))<1e-12?.28:0));
    const logHi=Math.ceil(high+(Math.abs(high-Math.round(high))<1e-12?.28:0));
    if(!finite(logLo)||!finite(logHi)||!(logLo<logHi))return {ok:false};
    const compared=comparison(result);
    return {ok:true,pure,rows,initial:p.initial,factor:p.factor,alpha:{min:0,max:topPct},
      concentration:{logLo,logHi},...compared,showTheory:showTheory===true};
  }

  function render(svg,{result,showTheory=false}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const m=model(result,{showTheory}),cw=svg.clientWidth||860,ch=svg.clientHeight||0;
    const narrow=cw<560||(ch>0&&cw/ch<1.39);
    const W=narrow?338:Math.min(880,Math.max(630,Math.round(ch?345*cw/ch:765)));
    const H=narrow?(m.showTheory?410:363):(m.showTheory?369:329);
    const previous=cache.get(svg),id=previous?.id||'weak-acid-'+(++seq)+'-';
    if(previous&&previous.result===result&&previous.W===W&&previous.H===H&&previous.theory===m.showTheory&&
       Object.isFrozen(result)&&Object.isFrozen(result?.params)&&Object.isFrozen(result?.stock)&&Object.isFrozen(result?.diluted))return;
    cache.set(svg,{id,result,W,H,theory:m.showTheory});
    for(const [k,v] of Object.entries({viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-acid-status':m.ok?(m.pure?'water':'ready'):'invalid','data-acid-layout':narrow?'portrait':'wide',
      'data-acid-alpha-domain':m.ok?'0 '+m.alpha.max:'',
      'data-acid-concentration-domain':m.ok?m.concentration.logLo+' '+m.concentration.logHi:'',
      'data-acid-theory':String(m.showTheory===true)}))svg.setAttribute(k,String(v));

    const parts=[],add=s=>parts.push(s),paint=s=>'url(#'+id+s+')';
    const box=(x,y,w,h,r,fill,tail='')=>add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    const line=(x,y,z,u,stroke,w=1,tail='')=>add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(u)+'" stroke="'+stroke+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(x,y,s,sz=13,fill=c.ink,weight=640,anchor='start',tail='')=>add('<text x="'+px(x)+'" y="'+px(y)+'" font-size="'+sz+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+anchor+'" '+tail+'>'+esc(s)+'</text>');
    function mark(x,y,r,key,tail=''){
      const p=pal[key];
      if(key==='stock')add('<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+r+'" fill="'+p.ink+'" stroke="#fff" stroke-width="1.25" '+tail+'/>');
      else add('<path d="M'+px(x)+' '+px(y-r)+' '+px(x+r)+' '+px(y)+' '+px(x)+' '+px(y+r)+' '+px(x-r)+' '+px(y)+'Z" fill="'+p.ink+'" stroke="#fff" stroke-width="1.25" '+tail+'/>');
    }
    const wrap='<g aria-hidden="true" pointer-events="none" stroke-linecap="round" stroke-linejoin="round" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">';
    if(!m.ok){
      add(wrap);box(0,0,W,H,12,c.paper);text(W/2,H/2,'没有有效的平衡读数',16,c.muted,740,'middle');add('</g>');
      svg.setAttribute('aria-label','没有有效的平衡读数。');svg.innerHTML=parts.join('');return;
    }
    add('<defs><linearGradient id="'+id+'paper" x2="100%" y2="100%"><stop stop-color="#fcfefe"/><stop offset="1" stop-color="#e4f2f0"/></linearGradient>'+
      '<linearGradient id="'+id+'stock" x2="100%" y2="0"><stop stop-color="#f8e4c5"/><stop offset="1" stop-color="#edbd84"/></linearGradient>'+
      '<linearGradient id="'+id+'diluted" x2="100%" y2="0"><stop stop-color="#c5e9e6"/><stop offset="1" stop-color="#87c7c3"/></linearGradient></defs>');
    add(wrap);box(0,0,W,H,13,paint('paper'));
    text(14,narrow?23:28,'比一比：电离比例与浓度',narrow?15:20,c.ink,780);
    text(W-14,narrow?22:27,'25 °C · 理想模型',narrow?10.1:12,c.muted,690,'end');
    const shownFactor=clean(m.factor,3);
    const volume=Number(shownFactor)===m.factor?'体积 ×'+shownFactor:
      m.factor>1&&shownFactor==='1'?'体积略增':'体积约为 '+shownFactor+' 倍';
    const title=m.pure?'纯水参照 · 没有酸的电离分母':volume+' · 同一份酸，酸总量不变';
    text(14,narrow?42:48,title,narrow?10.7:12.6,c.muted,670,'start','data-acid-sample-cue="true"');
    if(!m.pure&&!narrow)text(W-14,48,'形式浓度 '+formalLabel(m.rows.stock.formal)+' → '+formalLabel(m.rows.diluted.formal)+' mol/L',12.1,c.muted,670,'end');

    const pad=narrow?9:12,gap=narrow?7:11,startY=narrow?53:61,foot=narrow?215:185;
    const rightA=narrow?137:Math.round(W*.39)-8, leftC=rightA+gap,rightC=W-pad;
    box(pad,startY,rightA-pad,foot-startY+7,9,c.paper,'stroke="'+c.outline+'" data-acid-pane="alpha"');
    box(leftC,startY,rightC-leftC,foot-startY+7,9,c.paper,'stroke="'+c.outline+'" data-acid-pane="concentration"');
    text(pad+9,startY+19,'电离比例 · %',narrow?12.1:14.7,c.ink,760);
    text(rightA-8,startY+34,'同尺 · 0–'+clean(m.alpha.max,3)+'%',narrow?9.4:11.3,c.muted,655,'end','data-acid-percent-note="true"');
    text(leftC+9,startY+19,'离子浓度 · mol/L',narrow?12.1:14.7,c.ink,760);
    text(rightC-8,startY+34,'对数尺 · 不含 0',narrow?9.4:11.3,c.muted,655,'end','data-acid-log-note="true"');

    const top=startY+(narrow?40:41),bottom=foot-(narrow?26:21),axisHeight=bottom-top;
    const am=pad+28,ar=rightA-10,cx=leftC+(narrow?43:63),cr=rightC-11;
    const xa=i=>am+(ar-am)*(i===0?.28:.77);
    const ay=n=>bottom-axisHeight*n/m.alpha.max;
    const axisLog=e=>bottom-axisHeight*(e-m.concentration.logLo)/(m.concentration.logHi-m.concentration.logLo);
    line(am,top,am,bottom,'#557879',1.1,'data-acid-axis="alpha-pct"');
    line(cx,top,cx,bottom,'#557879',1.1,'data-acid-axis="concentration-log"');
    for(let i=0;i<=2;i++){
      const n=m.alpha.max*i/2,y=ay(n);
      line(am-3,y,ar,y,c.grid,.95,'data-acid-percent-tick="'+n+'"');
      text(am-6,y+3.6,clean(n,4),narrow?8.8:11.2,c.muted,640,'end');
    }
    line(am,bottom,ar,bottom,'#557879',1.2);
    const l=m.concentration.logLo,u=m.concentration.logHi,stride=Math.max(1,Math.ceil((u-l)/4));
    const logTicks=[l];
    for(let e=l+stride;e<u;e+=stride)logTicks.push(e);
    if(u-logTicks.at(-1)<stride*.65&&logTicks.length>1)logTicks.pop();
    logTicks.push(u);
    for(const e of logTicks){
      const y=axisLog(e);
      line(cx-3,y,cr,y,c.grid,.9,'data-acid-log-tick="'+e+'"');
      text(cx-7,y+3.6,'10'+sup(e),narrow?9.1:11.8,c.muted,640,'end');
    }

    if(m.pure)text((am+ar)/2,(top+bottom)/2,'不适用',narrow?11:14,c.muted,710,'middle','data-acid-alpha-na="true"');
    const bw=Math.min(37,(ar-am)*.24);
    for(const [i,key] of sides.entries()){
      const s=m.rows[key],x=xa(i),pi=pal[key];
      if(s.alpha!==null){
        const y=ay(s.alpha*100);
        box(x-bw/2,y,bw,bottom-y,2,paint(key),'stroke="'+pi.ink+'" stroke-width=".7" data-acid-alpha="'+key+
          '" data-value="'+s.alpha+'" data-percent="'+100*s.alpha+'"');
        mark(x,y,narrow?4.25:5.75,key);
      }
      text(x,bottom+(narrow?16:14),key==='stock'?'原':'稀',narrow?10.1:11.5,pi.ink,730,'middle');
    }

    for(const [j,s] of species.entries()){
      const group=(cr-cx)*.5, x0=cx+group*j;
      for(const [i,key] of sides.entries()){
        const n=m.rows[key][s];
        if(n===0)continue;
        const x=x0+group*(i===0?.34:.69),y=axisLog(Math.log10(n));
        mark(x,y,narrow?4.4:6.2,key,'data-acid-concentration="'+s+'" data-series="'+key+'" data-value="'+n+'" data-log10="'+Math.log10(n)+'"');
      }
      text(x0+group*.52,bottom+(narrow?16:14),ion[s],narrow?11.1:12.4,c.ink,740,'middle');
    }
    if(m.pure)text(cr,bottom+(narrow?29:27),'A⁻ = 0，不落对数点',narrow?8.9:11,c.muted,650,'end','data-acid-zero-log="true"');

    const tableY=foot+15, tableW=W-2*pad, lh=narrow?22:21, head=tableY+16;
    const xx=[pad+10,pad+tableW*.54,pad+tableW*.852];
    const rows=[
      ['alpha','电离比例（%）'],['h','[H₃O⁺]（mol/L）'],['anion','[A⁻]（mol/L）'],['pH','pH']
    ];
    box(pad,tableY,tableW,H-tableY-(m.showTheory?(narrow?58:52):10),8,c.paper,'stroke="'+c.outline+'" data-acid-readout="true"');
    for(const [i,key] of sides.entries()){
      const x=xx[i+1],label=pal[key].name;
      mark(x-21,head-4,narrow?4.4:5.1,key,'data-acid-series="'+key+'"');
      text(x+1,head,label,narrow?11.3:12.9,pal[key].ink,730,'middle');
    }
    if(m.hasDirection)text(xx[0],head,'↑较大 ↓较小',narrow?9.6:10.8,c.muted,650,'start','data-acid-pair-direction-key="true"');
    line(pad+7,head+6,W-pad-7,head+6,c.grid);
    rows.forEach(([key,label],i)=>{
      const pos=head+19+i*lh;
      if(i===3)line(pad+7,pos-(narrow?13:14),W-pad-7,pos-(narrow?13:14),c.grid);
      text(xx[0],pos,label,narrow?10.65:12,c.ink,key==='pH'?760:670);
      for(const [j,side] of sides.entries()){
        const val=m.display[side][key], raw=m.rows[side][key];
        text(xx[j+1],pos,val,narrow?(key==='pH'?15.1:12.1):(key==='pH'?17:13.7),pal[side].ink,760,'middle',
          'data-acid-reading="'+key+'" data-series="'+side+'" data-value="'+(raw??'')+'"'+
          (key==='pH'?' data-acid-ph="'+side+'"':(key==='alpha'&&raw===null?' data-not-applicable="true"':''))+
          (m.order[side][key]?' data-pair-order="'+m.order[side][key]+'"':''));
      }
    });

    const formals=m.showTheory
      ?[formalLabel(m.rows.stock.formal),formalLabel(m.rows.diluted.formal)]:null;
    if(formals){
      const y=H-(narrow?35:32);
      text(14,y,m.pure?'纯水：形式酸浓度为 0，不能定义该比例。':'α=[A⁻]÷形式酸浓度 '+formals.join('→')+' mol/L',narrow?11:13,c.ink,680,'start','data-acid-formula="alpha" data-formal-stock="'+m.rows.stock.formal+'" data-formal-diluted="'+m.rows.diluted.formal+'"');
      text(14,y+17,'理想近似：pH = −lg([H₃O⁺] / (1 mol/L))',narrow?10.5:12.6,c.muted,660,'start','data-acid-formula="ph"');
    }
    add('</g>');
    const spoken=sides.map(k=>pal[k].name+'，电离比例 '+m.display[k].alpha+'，水合氢离子 '+m.display[k].h.replace(/^[＞>]/u,'大于 ').replace(/^[＜<]/u,'小于 ')+
      ' 摩尔每升，A 负离子 '+m.display[k].anion+' 摩尔每升，pH '+m.display[k].pH+'。').join('');
    const modelLabel=m.pure?'25 摄氏度的理想模型。':'25 摄氏度的理想弱酸数字模型。';
    svg.setAttribute('aria-label',modelLabel+title+'。比例图的单位是百分比。浓度图两种离子共用摩尔每升对数尺，零不画点；e-3 表示乘以十的负三次方。'+spoken+
      (m.hasDirection?'箭头表示本组两列实际值较大或较小，不是精确相等。':'')+
      (formals?(m.pure?'纯水形式酸浓度为零，电离比例不适用。':
        '形式酸浓度是电离比例的分母；原液 '+formals[0]+'，稀释后 '+formals[1]+'，单位摩尔每升。')+
        '理想模型中用水合氢离子浓度的负对数近似 pH。':''));
    svg.innerHTML=parts.join('');
  }
  return Object.freeze({model,render,format:Object.freeze({concentration,percent,acidity,comparison})});
});
