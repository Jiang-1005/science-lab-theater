/* 与钟罩数模共享当前值；不把屏幕图当人体测量、也不把模型平衡跳步当已走完的时间。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.ChestBreathingEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels={sealed:'外腔密封',open:'外腔通气'};
  const keys=['sealed','open'];
  const fields=['delta','outerVolume','compliance','tau'];
  const snap=entry=>entry?.snapshot??entry?.solution??entry?.result??entry;
  const layers=new WeakMap(), parsed=new WeakMap();
  const finite=Number.isFinite;
  const baseConditions='https://openstax.org/books/anatomy-and-physiology-2e/pages/22-3-the-process-of-breathing';
  const official='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=46';

  function range(x){
    return finite(x)&&Math.abs(x)<=2000;
  }
  function readGroup(g){
    if(!g||!range(g.x)||!range(g.flow)||typeof g.steady!=='boolean')return null;
    const expected=g.flow>0?'in':g.flow<0?'out':'zero';
    return g.direction===expected&&(!g.steady||g.flow===0)?
      Object.freeze({x:g.x,flow:g.flow,steady:g.steady,direction:g.direction}):null;
  }
  function exactTime(text,numeric){
    if(typeof text!=='string'||text.length>170)text=String(numeric);
    const frac=/^(\d+)\/([1-9]\d*)$/.exec(text);
    if(frac)return {n:BigInt(frac[1]),d:BigInt(frac[2]),text};
    const dec=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!dec)return null;
    const tail=dec[2]||'', places=tail.length-Number(dec[3]||0);
    const n=BigInt(dec[1]+tail);
    return places<0?{n:n*10n**BigInt(-places),d:1n,text}:{n,d:10n**BigInt(places),text};
  }
  const byTime=(a,b)=>{
    const p=a.exact.n*b.exact.d-b.exact.n*a.exact.d;
    return p<0n?-1:p>0n?1:0;
  };
  function read(q){
    const cached=q&&typeof q==='object'?parsed.get(q):null;
    if(cached)return cached;
    if(!q?.ok||!q.params||!fields.every(f=>range(q.params[f]))||
      q.params.tau<=0||!finite(q.time)||q.time<0||q.time>30)return null;
    const exact=exactTime(q.timeExact,q.time);
    if(!exact||exact.n>30n*exact.d)return null;
    const sealed=readGroup(q.sealed),open=readGroup(q.open);
    if(!sealed||!open||typeof q.equilibrated!=='boolean')return null;
    if(q.equilibrated&&(!sealed.steady||!open.steady))return null;
    const inputs=fields.map(f=>{
      const exact=q.paramsExact?.[f];
      return typeof exact==='string'&&exact.length<=90?exact:q.params[f];
    });
    const frame=Object.freeze({key:JSON.stringify(inputs),profile:JSON.stringify(inputs.slice(1)),time:q.time,exact:Object.freeze(exact),conditions:Object.freeze(inputs),
      sealed,open,equilibrated:q.equilibrated,delta:q.params.delta});
    if(Object.isFrozen(q)&&Object.isFrozen(q.sealed)&&Object.isFrozen(q.open)&&Object.isFrozen(q.params))parsed.set(q,frame);
    return frame;
  }
  const trueStop=a=>!!a&&a.sealed.steady&&a.open.steady&&a.sealed.flow===0&&a.open.flow===0;
  function testable(a){
    return a&&a.delta>0&&trueStop(a)&&a.sealed.x>0;
  }
  function num(v,d=3){
    if(v===0)return '0';
    if(Math.abs(v)<10**-d)return (v<0?'−':'')+'＜'+(10**-d).toFixed(d);
    return Number(Math.abs(v).toFixed(d)).toString().replace('e-','e−').replace(/^/,(v<0?'−':''));
  }
  const volume=v=>v!==0&&Math.abs(v)<.001?(v<0?'微减':'微增')+'（＜0.001）':(v>0?'+':'')+num(v);
  const flow=g=>g.direction==='zero'?'0 · 无净流动':num(Math.abs(g.flow))+(g.direction==='in'?' · 流入':' · 流出');
  const same=(a,b)=>byTime(a,b)===0&&a.equilibrated===b.equilibrated&&keys.every(k=>a[k].x===b[k].x&&a[k].flow===b[k].flow);
  function dedup(path,point){
    const prior=path[path.length-1];
    if(prior&&byTime(prior,point)===0){if(!same(prior,point))path[path.length-1]=point;}
    else path.push(point);
  }
  function phase(s){
    if(s.equilibrated)return 'model-balance';
    if(s.exact.n===0n)return 'start';
    return trueStop(s)?'steady':'moving';
  }
  const phases={'start':'起点','moving':'变化中','steady':'已平衡','model-balance':'平衡对照'};
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const frames=[];
    if(Array.isArray(args.history)){
      for(const entry of args.history){
        const frame=read(snap(entry));
        if(!frame||frame.key!==q.key||frame.equilibrated||byTime(frame,q)>0||(frames.length>0&&byTime(frame,frames.at(-1))<0))continue;
        dedup(frames,frame);
      }
    }
    if(!q.equilibrated)dedup(frames,q);
    const notes=[];let reviewed=null;const reviewButtons=args.reviewButtons===true;
    if(Array.isArray(args.records)){
      for(const [index,entry] of args.records.entries()){
        const original=snap(entry),frame=read(original);
        if(!frame)continue;
        const from=args.savedStroke?.get?.(original),different=frame.key!==q.key;
        const sameSettingsOldStroke=!different&&Number.isSafeInteger(from)&&from>=0&&Number.isSafeInteger(args.stroke)&&from<args.stroke;
        if(reviewButtons&&args.reviewIndex===index&&original===args.solution)reviewed=index;
        notes.push({...(reviewButtons?{index}:{}),frame,phase:phase(frame),different,sameSettingsOldStroke,
          baseline:different&&frame.profile===q.profile&&frame.delta===0&&frame.exact.n===0n&&trueStop(frame)&&frame.sealed.x===0&&frame.open.x===0});
      }
    }
    const voted=args.prediction==='yes'||args.prediction==='no';
    const canCheck=!!testable(q);
    const feedback=args.checked!==true||!voted?null:!canCheck?{kind:'pending'}:{kind:args.prediction==='no'?'correct':'explain'};
    return {ok:true,q,frames,notes,feedback,canCheck,showTheory:args.showTheory===true,...(reviewButtons?{reviewed,reviewButtons}: {})};
  }

  const sky='#176477',amber='#895123',grid='#dcebee',ink='#214a54',paper='#f3f9fa';
  const css='<style>'+
    '.cbe{min-width:0;color:#214a54;font-variant-numeric:tabular-nums}.cbe p,.cbe h3{margin:0}.cbe p{line-height:1.45}.cbe h3{font-size:1rem;line-height:1.4}'+
    '.cbe-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.85rem;margin:.35rem 0 .45rem;color:#284f58}.cbe-legend span{display:inline-flex;align-items:center;gap:6px}.cbe-key{display:inline-block;width:22px;border-top:3px solid #176477}.cbe-key.open{border-color:#895123;border-top-style:dashed}.cbe-key-dot{display:inline-grid;place-items:center;min-width:10px;font-size:1.04rem;font-weight:800}'+
    '.cbe-grids{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.cbe-card{border:1px solid #cde0e4;border-radius:15px;padding:5px 6px;min-width:0;background:#fcfefe}.cbe-card svg{display:block;width:100%;height:auto;max-height:270px}'+
    '.cbe-note,.cbe-method{font-size:.82rem;color:#466773;margin:.35rem 0 .5rem!important}.cbe-readout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}.cbe-readout>div{padding:7px 9px;border:1px solid #cde0e4;border-radius:10px;overflow-wrap:anywhere;font-size:.82rem}.cbe-readout strong{display:block;font-size:.92rem}.cbe-readout p+p{margin-top:1px}'+
    '.cbe-journal{margin-top:10px;border:1px solid #cde0e4;border-radius:14px;padding:8px 10px;background:#fcfefe}.cbe-journal h3{margin-bottom:4px}.cbe-journal ol{list-style:none;margin:0;padding:0;display:grid;gap:5px}.cbe-journal li{padding:5px 0;border-top:1px solid #dfebee}.cbe-journal li p{font-size:.82rem;overflow-wrap:anywhere}.cbe-index{font-size:.85rem;font-weight:750}.cbe-record-inset{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 8px;color:#284f58}.cbe-archive{color:#655133;font-size:.78rem}.cbe-feedback{margin-top:8px;border:1px solid #cadfd7;background:#edf8f4;border-radius:12px;padding:8px 10px;font-size:.83rem}.cbe-feedback[data-breathing-feedback=pending]{border-color:#eddbb9;background:#fff9ec}.cbe-method a{color:#175c6a;overflow-wrap:anywhere}'+
    '@media(max-width:699px){.cbe-grids{grid-template-columns:minmax(0,1fr)}.cbe-card{max-width:470px;margin-inline:auto;width:100%}}'+
    '@media(max-width:359px){.cbe-readout>div{padding-inline:6px}.cbe-journal{padding-inline:7px}}'+
    '</style>';

  function ceilNice(n){
    if(n===0)return 1;
    const m=10**Math.floor(Math.log10(n)),u=n/m;
    return (u<=1?1:u<=2?2:u<=5?5:10)*m;
  }
  function design(m,id){
    const W=338,H=186,left=57,right=317,top=26,bottom=140;
    // Only past/current data affects the display domain, never predicted future frames.
    const domain=Math.min(30,ceilNice(Math.max(1,m.q.time)));
    const field=id==='volume'?'x':'flow', limit=ceilNice(Math.max(id==='volume'?20:5,
      ...m.frames.flatMap(f=>keys.map(k=>Math.abs(f[k][field]))),...keys.map(k=>Math.abs(m.q[k][field]))));
    const X=t=>left+(right-left)*t/domain,Y=y=>bottom-(bottom-top)*(y+limit)/(2*limit);
    const fixed=x=>+x.toFixed(6);
    const paths={};const dots={};
    for(const k of keys){
      paths[k]=m.frames.map((f,i)=>(i?'L':'M')+fixed(X(f.time))+' '+fixed(Y(f[k][field]))).join(' ');
      dots[k]=[fixed(X(m.q.time)),fixed(Y(m.q[k][field]))];
    }
    const T=fixed(X(m.q.time));
    const shared=Math.abs(dots.sealed[1]-dots.open[1])<3; // retain both glyphs without moving their centers
    const title=id==='volume'?'体积变化 / 模型 mL':'气流 / 模型 mL/s';
    const descr=title+'，横轴模型时间。'+(Number.isSafeInteger(m.reviewed)?'回看第 '+(m.reviewed+1)+' 笔，只显示实际保存的点。':'')+(m.q.equilibrated?'当前点来自直接设定的模型平衡，不是走到此刻的轨迹。':'实线与虚线只连接已观察点。')+
      keys.map(k=>labels[k]+' '+(id==='volume'?volume(m.q[k].x)+' 模型 mL':flow(m.q[k])+'，模型 mL/s')).join('；');
    return {W,H,left,right,top,bottom,X,Y,limit,domain,field,paths,dots,T,title,descr,shared};
  }
  function diamond(x,y,r){return 'M'+x+' '+(y-r)+'L'+(x+r)+' '+y+'L'+x+' '+(y+r)+'L'+(x-r)+' '+y+'Z';}
  function points(m,d){
    let output='';
    for(const k of keys){
      const [x,y]=d.dots[k],color=k==='sealed'?sky:amber;
      const fill=m.q.equilibrated?'#fff':color;
      const shape=k==='sealed'?'<circle cx="'+x+'" cy="'+y+'" r="'+(d.shared?6.15:4.25)+'"/>':
        '<path d="'+diamond(x,y,d.shared?3.45:5.2)+'"/>';
      output+='<g data-breathing-current="'+k+'" data-value="'+m.q[k][d.field]+'" data-kind="'+(m.q.equilibrated?'model-balance':'observed')+
       '" fill="'+fill+'" stroke="'+color+'" stroke-width="1.4">'+shape+'</g>';
    }
    return output;
  }
  function chartMarkup(m,id,d){
    if(!m?.ok||(id!=='volume'&&id!=='flow'))return '';
    d=d||design(m,id);
    const {W,H,left,right,top,bottom,X,Y}=d;
    const line=(x1,y1,x2,y2,a)=>'<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+'" '+a+'/>';
    const text=(x,y,s,anchor='start',weight='560',f='12.6')=>'<text x="'+x+'" y="'+y+'" fill="'+ink+'" text-anchor="'+anchor+
      '" font-size="'+f+'" font-weight="'+weight+'">'+esc(s)+'</text>';
    let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-breathing-chart="'+id+
      '" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" aria-label="'+esc(d.descr)+'">'+
      '<rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'" fill="'+paper+'"/>'+
      text(7,17,d.title,'start','740','14')+text(right,H-5,'模型时间 / s','end','710');
    if(id==='flow')svg+=text(right,17,'正进 · 负出','end','650','12');
    for(const v of [-d.limit,0,d.limit]){
      svg+=line(left,Y(v),right,Y(v),v===0?'stroke="#6b8c91" stroke-width="1.4" data-breathing-zero="true"':'stroke="'+grid+'"');
      svg+=text(left-9,Y(v)+4,(id==='flow'&&v>0?'+':'')+num(v,3),'end');
    }
    for(let i=0;i<=4;i++){
      const s=i*d.domain/4,x=X(s);
      svg+=line(x,top,x,bottom,'stroke="'+grid+'"');
      svg+=text(x,bottom+17,num(s,2),'middle');
    }
    svg+=line(left,top,left,bottom,'stroke="#6b8c91" stroke-width="1.35"')+
      line(left,bottom,right,bottom,'stroke="#6b8c91" stroke-width="1.35"')+
      line(d.T,top,d.T,bottom,'stroke="#546e74" stroke-width="1.25" stroke-dasharray="2 4" data-breathing-time="'+m.q.time+'" data-time-exact="'+esc(m.q.exact.text)+'"')+
      '<path data-breathing-path="sealed" d="'+d.paths.sealed+'" fill="none" stroke="'+sky+'" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>'+
      '<path data-breathing-path="open" d="'+d.paths.open+'" fill="none" stroke="'+amber+'" stroke-width="2.6" stroke-dasharray="6 4" stroke-linejoin="round"/>'+
      points(m,d);
    return svg+'</svg>';
  }

  function readout(m){
    return keys.map(k=>'<div data-breathing-reading="'+k+'"><strong>'+labels[k]+'</strong><p>体积变化 '+esc(volume(m.q[k].x))+
      ' 模型 mL</p><p>气流 '+esc(flow(m.q[k]))+' <span class="cbe-unit">（模型 mL/s）</span></p></div>').join('');
  }
  function journal(m){
    // Compare settings actually applied at each saved observation, not uncommitted form fields.
    const names=['胸廓 ΔV','外腔起始体积','肺袋软硬','时间常数'];
    const units=['模型 mL','模型 mL','模型 mL/kPa','模型秒'];
    const varied=fields.map((_,i)=>m.notes.some(({frame})=>frame.conditions[i]!==m.q.conditions[i]));
    const settings=q=>names.map((name,i)=>varied[i]?name+' '+esc(q.conditions[i])+' '+units[i]:'').filter(Boolean).join('；');
    const rows=m.notes.map(({index,frame:q,phase:p,different,baseline,sameSettingsOldStroke},i)=>'<li data-breathing-record="'+p+'"><p class="cbe-index">第 '+(i+1)+' 笔 · '+
      phases[p]+' · '+esc(num(q.time,3))+' s'+(baseline?' <span class="cbe-archive">改动作前的同条件基线；只作参照</span>':
        different?' <span class="cbe-archive">另一步条件；不连入本图</span>':
        sameSettingsOldStroke?' <span class="cbe-archive">同设置的旧段；不连入本图</span>':'')+(q.equilibrated?' · 直接设定模型平衡':'')+
      (m.reviewButtons?' <button type="button" data-breathing-review="'+index+'" aria-pressed="'+String(m.reviewed===index)+'" aria-label="'+(m.reviewed===index?'返回当前实验':'回看第 '+(i+1)+' 笔真实模型')+'" disabled>'+(m.reviewed===index?'返回当前':'回看')+'</button>':'')+
      '</p>'+(varied.some(Boolean)?'<p class="cbe-archive" data-breathing-settings>该笔条件：'+settings(q)+'</p>':'')+'<div class="cbe-record-inset">'+keys.map(k=>'<p>'+labels[k]+'<br>ΔV '+esc(volume(q[k].x))+' mL · '+esc(flow(q[k]))+'（mL/s）</p>').join('')+'</div></li>').join('');
    return '<h3>手记 <small>· 起点、变化中、平衡</small></h3>'+(rows?'<ol>'+rows+'</ol>':'<p class="cbe-note">用「存这一刻」留观察。这里不会自己补结果。</p>');
  }
  function feedback(m){
    if(!m.feedback)return '';
    if(m.feedback.kind==='pending')return '<div class="cbe-feedback" role="status" data-breathing-feedback="pending">先增大胸廓并观察平衡后的实情，再核对预测。</div>';
    return '<div class="cbe-feedback" role="status" data-breathing-feedback="'+m.feedback.kind+'"><strong>'+
      (m.feedback.kind==='correct'?'猜对了：平衡后没有净流入。':'再看这两条读数：平衡后没有净流入。')+
      '</strong><p>密封组体积变化 '+esc(volume(m.q.sealed.x))+' 模型 mL，流量为 0。肺袋还大，不等于还在吸气。</p>'+
      '<p>同样动作下，理想外腔通气组的平衡体积变化 '+esc(volume(m.q.open.x))+' 模型 mL；气道并没有被堵住。</p></div>';
  }

  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';layers.delete(host);return m;}
    const inner=css+'<section class="cbe" aria-label="同一动作下的两组钟罩证据"><div class="cbe-legend">'+
      '<span><i class="cbe-key" aria-hidden="true"></i><i class="cbe-key-dot" aria-hidden="true">●</i>外腔密封</span>'+
      '<span><i class="cbe-key open" aria-hidden="true"></i><i class="cbe-key-dot" aria-hidden="true">◆</i>外腔通气</span></div>'+
      '<div class="cbe-grids"><div class="cbe-card" data-cbe-slot="volume"></div><div class="cbe-card" data-cbe-slot="flow"></div></div>'+
      '<p class="cbe-note" data-cbe-slot="detail"></p><div class="cbe-readout" data-cbe-slot="readout"></div><section class="cbe-journal" data-cbe-slot="journal"></section>'+
      '<div data-cbe-slot="feedback"></div><div data-cbe-slot="method"></div></section>';
    const parts={
      detail:Number.isSafeInteger(m.reviewed)?'回看保存的这一刻，只显示该笔，不复原未保存的过程。':m.q.equilibrated?'空心点是直接设定的模型平衡对照，不接到过程线上。':'仅连接已经观察的模型帧。体积从起始基线算，0 是不变，不是没肺袋。',
      readout:readout(m),journal:journal(m),feedback:feedback(m),method:m.showTheory?
      '<p class="cbe-method">气流随压差而变；体积是到这一刻的状态。此钟罩并非人体或测量。<a href="'+official+'" target="_blank" rel="noreferrer noopener">实验目录 #34</a> · <a href="'+baseConditions+'" target="_blank" rel="noreferrer noopener">呼吸过程</a></p>':''};
    let old=layers.get(host);
    if(!old||!host.querySelector?.('[data-cbe-slot]')){host.innerHTML=inner;old={};layers.set(host,old);}
    if(!host.querySelector?.('[data-cbe-slot]')){
      // DOM test doubles and server-side output still see the completed board.
      parts.volume=chartMarkup(m,'volume');parts.flow=chartMarkup(m,'flow');
      host.innerHTML=inner.replace(/(data-cbe-slot="([a-z]+)"[^>]*>)(<\/(?:div|p|section)>)/g,
        (_,before,k,after)=>before+parts[k]+after);
      return m;
    }
    for(const id of ['volume','flow']){
      const slot=host.querySelector('[data-cbe-slot="'+id+'"]'),d=design(m,id);
      const axis=d.limit+':'+d.domain;
      if(old[id]!==axis||!slot.querySelector?.('svg')){
        slot.innerHTML=chartMarkup(m,id,d);old[id]=axis;continue;
      }
      const set=(el,key,v)=>{if(el){const s=String(v);if(el.getAttribute(key)!==s)el.setAttribute(key,s);}};
      const find=x=>slot.querySelector(x);
      set(find('svg'),'aria-label',d.descr);
      const cursor=find('[data-breathing-time]');
      set(cursor,'x1',d.T);set(cursor,'x2',d.T);set(cursor,'data-breathing-time',m.q.time);set(cursor,'data-time-exact',m.q.exact.text);
      for(const k of keys){
        set(find('[data-breathing-path="'+k+'"]'),'d',d.paths[k]);
        const point=find('[data-breathing-current="'+k+'"]'),shape=point?.firstElementChild;
        set(point,'fill',m.q.equilibrated?'#fff':k==='sealed'?sky:amber);
        set(point,'data-kind',m.q.equilibrated?'model-balance':'observed');
        set(point,'data-value',m.q[k][d.field]);
        const [x,y]=d.dots[k];
        if(k==='sealed'){set(shape,'cx',x);set(shape,'cy',y);set(shape,'r',d.shared?6.15:4.25);}
        else set(shape,'d',diamond(x,y,d.shared?3.45:5.2));
      }
    }
    for(const [k,v] of Object.entries(parts)){
      if(old[k]===v)continue;
      host.querySelector('[data-cbe-slot="'+k+'"]').innerHTML=v;
      old[k]=v;
    }
    return m;
  }
  return Object.freeze({render,model,chartMarkup,canCheck:q=>!!testable(read(q))});
});
