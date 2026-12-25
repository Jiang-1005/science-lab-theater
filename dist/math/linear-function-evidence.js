/* Precise evidence for two read paths. Arithmetic snapshots come from LinearFunctionCore. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(root);
  else if(typeof define==='function'&&define.amd)define([],()=>factory(root));
  else root.LinearFunctionEvidence=factory(root);
})(typeof globalThis==='object'?globalThis:this,function linearEvidence(root){
  'use strict';
  const kinds=new Set(['linear','constant','vertical','coincident']);
  const ordered=['increasing','decreasing','linear','constant','vertical','coincident'];
  const cache=new WeakMap();
  const C={ink:'#234653',soft:'#476773',blue:'#146287',orange:'#8c461d',line:'#cadfe6',
    blueWash:'#edf7fc',orangeWash:'#fff5e9',paper:'#fbfdfe'};
  const chars=/^-?(?:0|[1-9]\d*)(?:\.\d+|\/[1-9]\d*)?$/;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const tid=s=>ordered.includes(s)?s:null;
  const exact=r=>r?.exact;
  function reading(q){
    if(!q||!Number.isFinite(q.value)||typeof q.exact!=='string'||q.exact.length>520||!chars.test(q.exact))return null;
    const [num,den]=q.exact.split('/');
    if(den&&num==='0')return null;
    if(q.value>0&&num.startsWith('-')||q.value<0&&!num.startsWith('-')||q.value===0&&num!=='0')return null;
    return {exact:q.exact,value:q.value};
  }
  const same=(a,b)=>a!=null&&b!=null&&a.exact===b.exact;
  const zero=a=>exact(a)==='0';
  function point(q){
    const x=reading(q?.x),y=reading(q?.y);
    return x&&y?{x,y}:null;
  }
  function points(q){
    const a=point(Array.isArray(q)?q[0]:q?.a),b=point(Array.isArray(q)?q[1]:q?.b);
    return a&&b?[a,b]:null;
  }
  function line(q){
    if(q?.ok!==true||!['linear','constant'].includes(q.kind))return null;
    const k=reading(q.k),b=reading(q.b);
    return k&&b&&(zero(k)===(q.kind==='constant'))?{kind:q.kind,k,b}:null;
  }
  function verifyCoefficients(current,reference,comparison,probeVisibility,showMethod){
    const now=line(current),p=point(current?.probe),ref=line(reference);
    if(current?.mode!=='coefficients'||!now||!p||(zero(p.x)&&!same(p.y,now.b)))return {ok:false,mode:'coefficients'};
    let comp=comparison;
    if(comp===undefined&&ref&&typeof root?.LinearFunctionCore?.compare==='function'){
      try{comp=root.LinearFunctionCore.compare(current,reference,current.probe.x);}catch(_){comp=null;}
    }
    let against=null;
    if(ref&&comp?.ok===true){
      const x=reading(comp.x),l=reading(comp.current),r=reading(comp.reference),d=reading(comp.delta);
      const saved=point(reference.probe);
      if(x&&l&&r&&d&&same(x,p.x)&&same(l,p.y)&&
        (!zero(x)||same(r,ref.b))&&(!same(saved?.x,x)||same(saved?.y,r))&&((same(l,r))===zero(d))){
        against={ref,probe:r,delta:d,sameK:same(now.k,ref.k),sameB:same(now.b,ref.b),
          sameProbe:same(l,r),outside:probeVisibility?.reference===false};
      }
    }
    return {ok:true,mode:'coefficients',now:{...now,probe:p.y,outside:(probeVisibility?.current??current.probe.inViewport)===false},
      x:p.x,against,missingComparison:!!ref&&!against,showMethod:showMethod===true};
  }
  function verifyPoints(current,prediction,checked,showMethod,probeVisibility,showProbe){
    const pair=points(current?.points),p=tid(prediction);
    if(current?.ok!==true||current.mode!=='points'||!pair||!kinds.has(current.kind))return {ok:false,mode:'points'};
    if(checked!==true||!p)return {ok:true,mode:'points',pair,prediction:p,checked:false,answer:null};
    const dx=reading(current.dx),dy=reading(current.dy);
    if(!dx||!dy||zero(dx)!==same(pair[0].x,pair[1].x)||zero(dy)!==same(pair[0].y,pair[1].y))return {ok:false,mode:'points'};
    const k=reading(current.k),b=reading(current.b),vx=reading(current.verticalX);
    let kind=current.kind,probe=null;
    if(zero(dx)){
      if(k||b||(zero(dy)?kind!=='coincident'||vx:kind!=='vertical'||!same(vx,pair[0].x)))return {ok:false,mode:'points'};
    }else{
      if(!k||!b||vx||(zero(dy)?kind!=='constant'||!zero(k):kind!=='linear'||zero(k)))return {ok:false,mode:'points'};
      if((zero(pair[0].x)&&!same(b,pair[0].y))||(zero(pair[1].x)&&!same(b,pair[1].y)))return {ok:false,mode:'points'};
      if(kind==='linear')kind=k.value>0?'increasing':'decreasing';
      if(showProbe===true){
        probe=point(current.probe);
        if(!probe)return {ok:false,mode:'points'};
        probe.outside=(probeVisibility?.current??current.probe.inViewport)===false;
      }
    }
    return {ok:true,mode:'points',pair,prediction:p,checked:true,answer:{kind,
      correct:p===kind||(p==='linear'&&['increasing','decreasing'].includes(kind)),
      dx,dy,k,b,verticalX:vx,probe},showMethod:showMethod===true};
  }
  function model({mode='coefficients',current,reference,comparison,prediction,checked=false,showMethod=false,probeVisibility,showProbe=false}={}){
    if(mode==='coefficients')return verifyCoefficients(current,reference,comparison,probeVisibility,showMethod);
    if(mode==='points')return verifyPoints(current,prediction,checked,showMethod,probeVisibility,showProbe);
    return {ok:false,mode:'invalid'};
  }

  const textLine='margin:.35rem 0 0;color:'+C.soft+';line-height:1.5';
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,117px),1fr));gap:8px';
  const small='font-size:.85em;font-weight:690;color:'+C.soft;
  const panel='box-sizing:border-box;min-width:0;padding:9px 11px;border:1px solid '+C.line+
    ';border-radius:11px;background:'+C.paper+';overflow-wrap:anywhere';
  const row='display:flex;align-items:baseline;gap:.5em;flex-wrap:wrap';
  const top='display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 14px;margin-bottom:8px';
  const th='padding:5px 4px;text-align:center;border-bottom:1px solid '+C.line;
  const td='padding:6px 4px;text-align:center;vertical-align:middle;border-bottom:1px solid '+C.line;
  const dash='—';
  const signedText=s=>s.replace(/^-/, '−');
  function v(n,which){
    if(!n)return dash;
    const [num,den]=n.exact.split('/'),attr=(which?'data-linear-'+which+'="'+esc(n.exact)+'" ':'')+'data-linear-exact="'+esc(n.exact)+'"';
    if(!den)return '<span '+attr+' style="display:inline-block;font-variant-numeric:tabular-nums;max-width:100%;overflow-wrap:anywhere">'+esc(signedText(num))+'</span>';
    const sign=num.startsWith('-')?'−':'',nn=num.replace(/^-/,'');
    return '<span '+attr+' role="img" aria-label="'+(sign?'负 ':'')+esc(den)+' 分之 '+esc(nn)+'" style="max-width:100%;display:inline-flex;align-items:center;gap:.12em;vertical-align:middle;font-variant-numeric:tabular-nums;line-height:1.15">'+
      (sign?'<span aria-hidden="true">−</span>':'')+'<span aria-hidden="true" style="display:inline-grid;grid-template-rows:auto auto;min-width:.85em;max-width:100%;text-align:center">'+
      '<span style="padding:0 .15em .05em;border-bottom:1.3px solid currentColor;overflow-wrap:anywhere">'+esc(nn)+'</span>'+
      '<span style="padding:.06em .15em 0;overflow-wrap:anywhere">'+esc(den)+'</span></span></span>';
  }
  const pairName=(name,p,k)=>'<span data-linear-point="'+k+'" style="display:inline-flex;gap:.21em;align-items:center;flex-wrap:wrap;margin-inline-end:.25em">'+
    name+'<span>(</span>'+v(p.x,k+'-x')+'<span>,</span>'+v(p.y,k+'-y')+'<span>)</span></span>';
  const outside=which=>'<small data-linear-outside="'+which+'" style="display:block;font-size:.78em;color:#784522">在图窗外</small>';
  function colorMark(name,isRef){
    return '<span style="display:inline-flex;gap:5px;align-items:center;justify-content:center;flex-wrap:wrap;color:'+(isRef?C.orange:C.blue)+'">'+
      '<i aria-hidden="true" style="width:16px;min-width:16px;border-top:2px '+(isRef?'dashed':'solid')+' currentColor"></i>'+name+'</span>';
  }
  function coefficient(q){
    const a=q.now,c=q.against;
    const originalTitle='<strong>同一个 x，读两条线</strong>';
    const title=c?originalTitle:'<strong>读这条线</strong>';
    const xTag='<span style="'+small+'">探针 x = <b style="color:'+C.ink+'">'+v(q.x,'probe-x')+'</b></span>';
    const tableHead='<thead><tr><th scope="col" style="'+th+';text-align:left">取哪个 x</th><th scope="col" style="'+th+'">'+colorMark('当前线',false)+'</th>'+
      (c?'<th scope="col" style="'+th+'">'+colorMark('参考线',true)+'</th>':'')+'</tr></thead>';
    function tableRow(name,id,cur,ref,specific){
      return '<tr data-linear-reading="'+id+'"><th scope="row" style="'+td+';text-align:left;width:34%">'+name+'</th><td style="'+td+'">'+
        v(cur,'current-'+id)+(specific&&a.outside?outside('current'):'')+'</td>'+
        (c?'<td style="'+td+'">'+v(ref,'reference-'+id)+(specific&&c.outside?outside('reference'):'')+'</td>':'')+'</tr>';
    }
    const table='<table aria-label="同一横坐标下的精确读数" style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;line-height:1.35">'+tableHead+
      '<tbody>'+tableRow('探针处的 y','probe',a.probe,c?.probe,true)+tableRow('x = 0 时的 y','intercept',a.b,c?.ref.b,false)+'</tbody></table>';
    const noReference=q.missingComparison?'参考线在这个探针位置的读数还没对齐，先只显示当前线。':'还没有参考线。可以先留住一条，再只改 k 或只改 b。';
    const info='<div style="'+top+'">'+title+xTag+'</div>'+table+
      (c?'<p style="'+textLine+'" data-linear-probe-difference="true">在这个 x，当前 y − 参考 y = <strong>'+v(c.delta,'delta')+'</strong>。</p>':
         '<p style="'+textLine+'">'+noReference+'</p>');
    let note;
    if(!c)note=a.kind==='constant'?'k = 0。无论 x 怎么动，读数都等于 b；它是常函数，不是一次函数。':
      '把探针移到 x = 0，再对照第二行：读到的就是 b。';
    else if(c.sameK&&c.sameB)note='两个系数都没变，当前线与参考线重合。';
    else if(c.sameK)note='k 没变。两条线平行，x = 0 时读到不同的 b。';
    else if(c.sameB)note='b 没变。两条线都经过 (0, '+signedText(a.b.exact)+')；改变的是倾斜，不是纵截点。';
    else note='k 和 b 都变了。即使两条线在这个 x 读数恰好一样，也不能用一个点区分两种改动。';
    const equation=(label,k,b,answer)=>'<div style="'+row+'"><strong>'+label+'</strong><span>'+
      v(answer)+' = ('+v(k)+') × ('+v(q.x)+') + ('+v(b)+')</span></div>';
    const method=q.showMethod?'<div data-linear-method="true" style="'+textLine+';padding-top:6px;border-top:1px solid '+C.line+'">'+
      equation('当前线',a.k,a.b,a.probe)+(c?equation('参考线',c.ref.k,c.ref.b,c.probe):'')+
      '<div>x = 0 时，kx 为 0，只剩下 b。</div></div>':'';
    return '<div style="'+panel+'" data-linear-reference="'+(c?'pinned':'none')+'">'+info+
      '<p style="'+textLine+'" data-linear-observation="true">'+esc(note)+'</p>'+method+'</div>';
  }
  const results={
    increasing:{title:'向右上升',label:'k 为正；x 增大时，y 也增大。'},
    decreasing:{title:'向右下降',label:'k 为负；x 增大时，y 减小。'},
    constant:{title:'水平线，是常函数',label:'k 为 0；y 始终等于 b。这不是一次函数。'},
    vertical:{title:'竖直线，不是 y = f(x)',label:'一个 x 对应两个不同的 y，不能给出斜率或纵截距参数 b。'},
    coincident:{title:'两点重合，不能唯一确定直线',label:'只给出了一个不同的点，不够确定斜率和截距。'}
  };
  function pairProof(q){
    const points='<div style="'+row+'">'+pairName('A',q.pair[0],'a')+pairName('B',q.pair[1],'b')+'</div>';
    if(!q.answer)return '<div style="'+panel+'" data-linear-awaiting="true">'+points+'<p style="'+textLine+'">'+
      (q.prediction?'先保留你的预测，点「核对」再看结果。':'先看 A、B 的坐标，猜一猜这两点会给出怎样的线。')+'</p></div>';
    const a=q.answer,{title,label}=results[a.kind];
    const heading='<div style="'+top+'"><strong style="color:'+C.blue+'">'+title+'</strong>'+
      '<span style="'+small+'">'+(a.correct?'预测相符':'再看一步')+'</span></div>';
    const qty=(name,id,n)=>'<div style="'+panel+';background:white"><span style="'+small+'">'+name+'</span>'+
      '<div style="font-size:clamp(17px,3vw,25px);font-weight:780;line-height:1.2">'+v(n,id)+'</div></div>';
    const dxdy='<div style="'+grid+';margin-top:8px" data-linear-difference="true">'+
      qty('横向差 Δx','dx',a.dx)+qty('竖向差 Δy','dy',a.dy)+'</div>';
    const kb=a.k?'<div style="'+grid+';margin-top:8px" data-linear-parameters="true">'+
      qty('斜率 k','k',a.k)+qty('纵截距 b','b',a.b)+'</div>':'';
    const vertical=a.verticalX?'<p style="'+textLine+'" data-linear-vertical-line="true">这条线是 x = <strong>'+v(a.verticalX,'vertical-x')+'</strong>。</p>':'';
    const probe=a.probe?'<p style="'+textLine+'" data-linear-point-probe="true">探针处：x = '+v(a.probe.x,'probe-x')+'，y = <strong>'+
      v(a.probe.y,'point-probe-y')+'</strong>'+ (a.probe.outside?' <small data-linear-outside="current" style="color:#784522">在图窗外</small>':'')+'。</p>':'';
    const proof=!q.showMethod?'':a.k?
      '<div data-linear-method="true" style="'+textLine+'">始终按 B 减 A：<br>k = Δy ÷ Δx = '+v(a.dy)+' ÷ '+v(a.dx)+' = '+v(a.k)+
      '<br>b = y<sub>A</sub> − kx<sub>A</sub> = '+v(q.pair[0].y)+' − ('+v(a.k)+') × ('+v(q.pair[0].x)+') = '+v(a.b)+'</div>':
      '<p data-linear-method="true" style="'+textLine+'">'+(a.kind==='coincident'?'B 减 A：Δx 和 Δy 都为 0。这不是一个能用来求斜率的比。':'B 减 A：Δx = 0，但 Δy ≠ 0。不能用 0 作除数。')+'</p>';
    return '<div style="'+panel+';background:'+C.blueWash+'" data-linear-verdict="'+a.kind+'" data-linear-correct="'+String(a.correct)+'">'+heading+points+
      '<p style="'+textLine+'">'+label+'</p>'+vertical+'<p style="'+textLine+'">两方向都按 B 减 A。</p>'+dxdy+kb+probe+proof+'</div>';
  }
  function markup(q){
    if(!q.ok)return '<p role="status" data-linear-evidence="invalid">还没有可核对的精确读数。</p>';
    return '<section aria-label="一次函数读数证据" style="color:'+C.ink+';font-size:clamp(13px,2.2vw,15px);line-height:1.45;min-width:0" data-linear-evidence="'+
      (q.mode==='coefficients'?'coefficients':q.checked?'checked':'awaiting')+'">'+
      (q.mode==='coefficients'?coefficient(q):pairProof(q))+'</section>';
  }
  function render(host,options){
    const q=model(options);
    if(!host||typeof host.setAttribute!=='function')return q;
    const content=markup(q);
    if(cache.get(host)!==content){host.innerHTML=content;cache.set(host,content);}
    return q;
  }
  return Object.freeze({model,render});
});
