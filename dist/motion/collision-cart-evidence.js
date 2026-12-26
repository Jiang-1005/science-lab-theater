/* 高中虚拟小车图板。只读取求解器当前与真正观测到的碰后数据。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root){root.CartCollisionEvidence=api;root.CollisionCartEvidence=api;}
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const keys=['a','b','total'],label={a:'A 车',b:'B 车',total:'两车总量'};
  const conditionKeys=['massA','massB','vA','vB','gap'];
  const official='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=64';
  const textbook='https://openstax.org/books/university-physics-volume-1/pages/9-3-conservation-of-linear-momentum';
  const clipText=s=>String(s??'').slice(0,1600);
  const nodes=new WeakMap(),parsed=new WeakMap(),presentations=new WeakMap();
  const finite=Number.isFinite;
  const num=x=>+x.toFixed(7);
  function fmt(v,d=3){
    if(v===0)return '0';
    if(Math.abs(v)<10**-d)return v.toExponential(1).replace(/^-/,'−').replace('e-','e−');
    return String(+v.toFixed(d)).replace(/^-/,'−');
  }
  function rational(t){
    if(typeof t!=='string'||t.length>1600)return null;
    const fraction=/^(-?\d+)\/([1-9]\d*)$/.exec(t);
    if(fraction)return Object.freeze({n:BigInt(fraction[1]),d:BigInt(fraction[2])});
    const dec=/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d{1,3}))?$/i.exec(t);
    if(!dec)return null;
    const j=dec[3]||'',p=j.length-Number(dec[4]||0),a=BigInt(dec[1]+dec[2]+j);
    if(p>400||p<-400)return null;
    return Object.freeze(p<0?{n:a*10n**BigInt(-p),d:1n}:{n:a,d:10n**BigInt(p)});
  }
  const compare=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  function momentumChange(before,after){
    const a=rational(before.pExact),b=rational(after.pExact);
    const n=b.n*a.d-a.n*b.d,d=a.d*b.d;
    if(n===0n)return {exact:'0',label:'0'};
    const m=n<0n?-n:n;
    let x=m,y=d;while(y)[x,y]=[y,x%y];
    const denominator=d/x,numerator=n/x,places=(1000n*m+d/2n)/d;
    const exact=denominator===1n?String(numerator):numerator+'/'+denominator;
    if(!places)return {exact,label:n<0n?'略小于 0':'略大于 0'};
    const tail=String(places%1000n).padStart(3,'0').replace(/0+$/,'');
    return {exact,label:(n<0n?'−':'+')+String(places/1000n)+(tail?'.'+tail:'')};
  }
  function exact(o,k){return typeof o?.[k+'Exact']==='string'?o[k+'Exact']:String(o[k]);}
  function measure(x){
    if(!x||!finite(x.momentum)||!finite(x.kinetic)||Math.abs(x.momentum)>25||x.kinetic<0||x.kinetic>30)return null;
    const p=exact(x,'momentum'),K=exact(x,'kinetic');
    if(!rational(p,x.momentum)||!rational(K,x.kinetic))return null;
    return Object.freeze({p:x.momentum,K:x.kinetic,pExact:p,KExact:K});
  }
  function triplet(x){
    if(!x)return null;
    const a=measure(x.a),b=measure(x.b),total=measure(x.total);
    return a&&b&&total?Object.freeze({a,b,total}):null;
  }

  function read(q){
    if(q&&typeof q==='object'&&parsed.has(q))return parsed.get(q);
    if(!q?.ok||!q.params||!conditionKeys.every(k=>finite(q.params[k]))||
      !finite(q.params.e)||q.params.e<0||q.params.e>1||
      !['pre','contact','post'].includes(q.phase)||!finite(q.time)||q.time<0||q.time>8)return null;
    const {massA,massB}=q.params;
    if(massA<.1||massA>3||massB<.1||massB>3||typeof q.ended!=='boolean')return null;
    const live=triplet({a:q.carts?.a,b:q.carts?.b,total:q.total});
    if(!live)return null;
    const seen=q.phase==='post'&&q.collision?.observed===true;
    const before=seen?triplet(q.collision.before):live;
    const after=seen?triplet(q.collision.after):null;
    if(!before||q.phase==='post'&&!seen||seen&&!after)return null;
    const ext=finite(q.collision?.time)?q.collision.time:null;
    const eExact=clipText(q.paramsExact?.e??q.params.e);
    if(!rational(eExact,q.params.e))return null;
    const profile=Object.freeze(Object.fromEntries(conditionKeys.map(k=>{
      const raw=clipText(q.paramsExact?.[k]??q.params[k]);
      return [k,rational(raw,q.params[k])?raw:String(q.params[k])];
    })));
    const tExact=clipText(q.timeExact??q.time);
    const t=rational(tExact);
    if(!t)return null;
    if(seen){
      const contact=rational(exact(q.collision,'time'));
      if(!contact||compare(t,contact)<=0)return null;
    }
    const vA=rational(profile.vA,q.params.vA),vB=rational(profile.vB,q.params.vB);
    const endReason=q.terminal?.reason??null,noCollisionReason=q.terminal?.noCollisionReason??null;
    const m=Object.freeze({before,after,seen,phase:q.phase,ended:q.ended,time:q.time,tExact,t,collisionTime:ext,massA,massB,
      profile,key:JSON.stringify(profile),e:q.params.e,eExact,
      catchDirection:vA&&vB?compare(vA,vB):0,endReason,noCollisionReason,
      energyOrder:after?compare(rational(after.total.KExact,after.total.K),rational(before.total.KExact,before.total.K)):null});
    if(Object.isFrozen(q)&&Object.isFrozen(q.params)&&Object.isFrozen(q.carts)&&Object.isFrozen(q.total))parsed.set(q,m);
    return m;
  }
  const snap=o=>read(o?.snapshot??o?.solution??o?.result??o);
  function endpoints(q,notes){
    if(!q)return null;
    const sample=notes.filter(r=>r.seen&&r.key===q.key);
    const inelastic=sample.find(p=>p.eExact==='0'),elastic=sample.find(p=>p.eExact==='1');
    return inelastic&&elastic?{inelastic,elastic}:null;
  }
  function history(q,series){
    if(!series?.ok||!Array.isArray(series.frames))return null;
    const frames=[];
    for(const f of series.frames.slice(0,501)){
      const p=read(f),tail=frames.at(-1);
      if(!p||p.key!==q.key||p.eExact!==q.eExact||compare(p.t,q.t)>0||
        (p.seen&&!q.seen)||tail&&compare(p.t,tail.t)<=0)continue;
      frames.push(p);
    }
    if(!frames.length)return null;
    if(compare(frames.at(-1).t,q.t)===0)frames[frames.length-1]=q;
    else frames.push(q);
    return frames;
  }
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const notes=Array.isArray(args.records)?args.records.map(snap).filter(r=>r?.seen):[];
    const comparison=endpoints(q,notes),voted=['p','k','both','neither'].includes(args.prediction);
    const feedback=args.checked===true&&voted?(comparison?(args.prediction==='p'?'correct':'explain'):'pending'):null;
    return {ok:true,q,notes,comparison,feedback,trace:history(q,args.series),showMethod:args.showMethod===true};
  }

  function eLabel(q){
    const n=fmt(q.e);
    if(n==='1'&&q.eExact!=='1')return '略小于 1';
    if(n==='0'&&q.eExact!=='0')return '略大于 0';
    return n;
  }
  function phase(q){
    if(q.seen)return q.ended?'已观察到碰后 · 窗口到此结束':'已观察到碰后';
    if(q.phase==='contact')return q.ended?'接触恰逢终点 · 没有碰后读数':'刚接触 · 还没有碰后读数';
    if(q.ended){
      if(q.noCollisionReason==='window-before-contact')return q.endReason==='track-end'?'先到轨端 · 未碰撞':'观察窗口先结束 · 未碰撞';
      if(q.noCollisionReason==='equal-speed')return '观测结束 · 两车同速未碰';
      if(q.noCollisionReason==='separating')return '观测结束 · 两车远离未碰';
      return '观测结束 · 未碰撞';
    }
    if(q.catchDirection<=0)return q.catchDirection===0?'两车相对距离不变':'两车没有追近';
    return '还在碰前';
  }
  function nice(n){
    const g=10**Math.floor(Math.log10(n)),a=n/g;
    return (a<=1?1:a<=2?2:a<=5?5:10)*g;
  }
  function graph(m,kind){
    if(!m?.ok||!['momentum','kinetic'].includes(kind))return '';
    const q=m.q,W=342,H=192,p=kind==='momentum',field=p?'p':'K';
    const L=76,R=264,center=p?(L+R)/2:L;
    const max=p?nice(Math.max(.1,Math.sqrt(2*Math.max(q.massA,q.massB)*q.before.total.K),Math.abs(q.before.total.p),
      ...keys.map(k=>Math.max(Math.abs(q.before[k].p),Math.abs(q.after?.[k].p??0))))):
      nice(Math.max(.1,q.before.total.K,...keys.map(k=>q.after?.[k].K??0)));
    const X=n=>num(p?center+(R-center)*n/max:L+(R-L)*n/max);
    const dark='#225969',light='#c5e0e6',ink='#244654',slate='#577983';
    const line=(x,y,xx,yy,a)=>'<line x1="'+num(x)+'" y1="'+y+'" x2="'+num(xx)+'" y2="'+yy+'" '+a+'/>';
    const txt=(x,y,s,anchor='start',f=12,w=620)=>'<text x="'+num(x)+'" y="'+y+'" fill="'+ink+'" text-anchor="'+anchor+
      '" font-size="'+f+'" font-weight="'+w+'">'+esc(s)+'</text>';
    const t=p?'动量 p / kg·m/s':'动能 K / J';
    const info=t+'。'+(p?'负值向左，正值向右。':'动能从零起，不画负值。')+keys.map(k=>{
      const base=label[k]+(q.seen?'，碰前 ':'，当前 ')+fmt(q.before[k][field]);
      return q.after?base+'，碰后 '+fmt(q.after[k][field]):base;
    }).join('；');
    let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-cart-collision-chart="'+kind+'" data-limit="'+max+
      '" aria-label="'+esc(info)+'" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif">'+
      '<title>'+esc(info)+'</title><rect x="1" y="1" width="340" height="190" rx="14" fill="#fbfefe" stroke="#d1e5e9"/>'+
      txt(13,20,t,'start',13.8,760)+txt(W-12,20,q.seen?'空框·碰前　实条·碰后':'当前观测','end',10.75,700)+
      '<rect x="'+L+'" y="35" width="'+(R-L)+'" height="114" fill="#eef8f9"/>';
    for(const v of p?[-max,0,max]:[0,max/2,max]){
      out+=line(X(v),35,X(v),155,'stroke="'+(v===0?slate:'#cfe1e7')+'" stroke-width="'+(v===0?'1.5':'1')+
        '" '+(v===0?'data-cart-collision-zero="true"':''));
      out+=txt(X(v),172,p&&v>0?'+'+fmt(v):fmt(v),'middle',11.2);
    }
    const zero=X(0);
    function bar(stage,key,v,y){
      const end=X(v),left=Math.min(zero,end),w=Math.abs(end-zero),solid=stage==='after';
      const args='data-cart-collision-bar="'+stage+'" data-object="'+key+'" data-value="'+v+'"';
      if(v===0)return '<circle cx="'+zero+'" cy="'+y+'" r="'+(solid?2.9:2.3)+'" fill="'+(solid?dark:'#fff')+'" stroke="'+dark+'" stroke-width="1.2" '+args+'/>';
      return '<rect x="'+left+'" y="'+(y-3.5)+'" width="'+w+'" height="7" rx="1.2" fill="'+(solid?dark:light)+
        '" stroke="'+dark+'" stroke-width="'+(w<1.15?'.3':'1')+'" '+(solid?'':'stroke-dasharray="3 2" ')+args+'/>';
    }
    for(const [i,key] of keys.entries()){
      const row=57+i*38,a=q.before[key][field],b=q.after?.[key][field];
      out+=txt(13,row+4,label[key],'start',key==='total'?11.7:12.3,key==='total'?770:680)+
        bar('before',key,a,row-(q.seen?4.5:0));
      if(q.seen){
        out+=bar('after',key,b,row+6.5)+txt(W-11,row-2,fmt(a),'end',10.65)+txt(W-11,row+12,fmt(b),'end',11.15,770);
      }else out+=txt(W-11,row+4,fmt(a),'end',11.3,760);
    }
    return out+'</svg>';
  }

  function trajectory(m){
    if(!m?.ok||!m.trace)return '';
    const W=342,H=133,left=89,right=324,titleY=[17,69],zeroY=[38,104],colors=['#265a6b','#9d6430'];
    const X=t=>num(left+(right-left)*t/8);
    const datum=(f,k)=>(f.after??f.before).total[k];
    const pLimit=nice(Math.max(.1,...m.trace.map(f=>Math.abs(datum(f,'p')))));
    const KLimit=nice(Math.max(.1,...m.trace.map(f=>datum(f,'K'))));
    const Y=[v=>num(zeroY[0]-v*15/pLimit),v=>num(zeroY[1]-v*29/KLimit)];
    const xx=X(m.q.time);
    const range=(k,i)=>m.trace.map((a,j)=>{
      const prior=m.trace[j-1],x=X(a.time),y=Y[i](datum(a,k));
      if(!prior)return 'M'+x+' '+y;
      if(!prior.seen&&a.seen&&a.collisionTime!==null&&Y[i](datum(prior,k))!==y){
        const jump=X(a.collisionTime);
        return 'H'+jump+' V'+y+' H'+x;
      }
      return 'L'+x+' '+y;
    }).join(' ');
    const text=(x,y,t,a='start',size=11.55)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="#345864" font-size="'+size+'" font-weight="680">'+esc(t)+'</text>';
    const line=(x,y,xx,yy,style)=>'<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'" '+style+'/>';
    let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-cart-collision-trace="true" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" '+
      'aria-label="已观察时间条：总动量与总动能共用时间，分别使用本量的尺度。观测未到的位置不画数据。">'+
      '<rect x="1" y="1" width="340" height="131" rx="14" fill="#fbfefe" stroke="#d1e5e9"/>'+
      text(12,17,'总动量 / kg·m/s','start',10.4)+text(12,69,'总动能 / J','start',11.3);
    for(let i=0;i<2;i++){
      const k=i===0?'p':'K',y0=zeroY[i];
      s+='<rect x="'+left+'" y="'+(titleY[i]+3)+'" width="'+(right-left)+'" height="'+(i===0?37:32)+'" fill="#edf7f8"/>'+
        line(left,y0,right,y0,'stroke="#9cb7be" stroke-width="1" data-cart-trace-zero="'+k+'"')+
        text(left-7,y0+4,'0','end',10.7)+(i===0?text(left-7,26,'+'+fmt(pLimit),'end',10.2)+text(left-7,54,'−'+fmt(pLimit),'end',10.2):
        text(left-7,79,fmt(KLimit),'end',10.2))+
        '<path d="'+range(k,i)+'" fill="none" stroke="'+colors[i]+'" stroke-width="2.45" stroke-linecap="round" data-cart-trace-path="'+k+'"/>'+
        '<circle cx="'+xx+'" cy="'+Y[i](datum(m.q,k))+'" r="3.2" fill="'+colors[i]+'" stroke="white" stroke-width="1.1" data-cart-trace-current="'+k+'"/>';
    }
    s+=line(xx,20,xx,104,'stroke="#516d76" stroke-width="1.1" stroke-dasharray="2 4" data-cart-trace-time="'+m.q.time+'" data-time-exact="'+esc(m.q.tExact)+'"');
    // Do not mark the contact time before actual contact is known.
    if(m.q.collisionTime!==null){
      const x=X(m.q.collisionTime);
      s+=line(x,20,x,104,'stroke="#805f47" stroke-width="1" stroke-dasharray="4 4" data-cart-trace-contact="'+m.q.collisionTime+'"');
    }
    s+=text(left,122,'0','middle')+text(X(4),122,'4','middle')+text(right,122,'8 s','middle');
    return s+'</svg>';
  }

  const css='<style>'+
    '.cce{min-width:0;color:#244654;font-variant-numeric:tabular-nums}.cce h3,.cce p{margin:0;line-height:1.42}.cce h3{font-size:1rem}.cce-pn{display:grid;gap:7px}.cce-pn svg{width:100%;max-width:520px;height:auto;display:block;margin-inline:auto}.cce-state,.cce-log,.cce-reply{padding:7px 9px;border:1px solid #cfe3e6;border-radius:12px;background:#fbfefe}.cce-state{background:#eef7f8;margin:5px 0 7px}.cce-state p,.cce-method,.cce-log p,.cce-reply p{font-size:.82rem;overflow-wrap:anywhere}.cce-state small{font-size:.77rem;color:#49666f}.cce-trace svg{display:block;width:100%;height:auto;max-width:520px;margin:5px auto 0}.cce-log{margin-top:8px}.cce-log ol{list-style:none;margin:0;padding:0}.cce-log li{border-top:1px solid #dcebee;margin-top:5px;padding-top:5px}.cce-sub{color:#49666f;font-size:.8rem;margin:4px 0!important}.cce-reply{margin-top:7px;background:#eef8f3;border-color:#bbdccd}.cce-reply[data-cart-collision-feedback=pending]{background:#fff8eb;border-color:#ecd7b2}.cce-method{margin-top:4px!important;color:#385f6f}.cce-method a{color:#1c6775}@media(min-width:850px){.cce-pn{grid-template-columns:repeat(2,minmax(0,1fr))}}'+
    '</style>';

  function transfer(q){
    // The two signed changes use the observed boundary values, not the
    // rounded HUD, a force/impact time, or a future solver prediction.
    if(!q.seen||!q.after)return '';
    return '<p data-cart-momentum-transfer>各车动量变化：'+['a','b'].map(k=>{
      const change=momentumChange(q.before[k],q.after[k]);
      return label[k]+' <span data-cart-momentum-delta="'+k+'" data-momentum-delta-exact="'+esc(change.exact)+'" title="未舍入变化量 '+
        esc(change.exact)+' kg·m/s">'+esc(change.label)+'</span>';
    }).join('，')+' kg·m/s</p>';
  }

  function presentedTime(q){
    const time=fmt(q.time)+' s'+(q.seen&&q.collisionTime!==null&&fmt(q.collisionTime)===fmt(q.time)?'（已越过接触瞬间）':'');
    return '模型时间 '+time+' · e '+eLabel(q);
  }
  function live(m){
    const q=m.q;
    const these=q.seen?(q.energyOrder===0?'两车总动能和碰前相同。':q.energyOrder<0?
      (fmt(q.before.total.K)===fmt(q.after.total.K)?'按显示位数读起来相同，模型的总动能略有下降。':
       '两车总动能下降；不能由此说总能量消失。'):'两车总动能数据待复核。'):'本轮图里还没有碰后读数。';
    return '<section class="cce-state" data-cart-collision-phase="'+q.phase+'" data-observed="'+q.seen+'" data-time-exact="'+esc(q.tExact)+'">'+
      '<h3>'+phase(q)+'</h3><small>'+esc(presentedTime(q))+'</small><p>'+these+
      (q.ended&&q.endReason==='track-end'?' 轨端只停止观察，不是撞墙。':'')+'</p>'+transfer(q)+'</section>';
  }
  function stamp(m){
    let out='<h3>手记 <small>· 只留实际碰后 · 最近 20 笔，满后替换最早</small></h3>';
    if(!m.notes.length)return out+'<p class="cce-sub">播放越过真实接触后再保存；可用相同初始条件试 e=0 与 e=1。</p>';
    out+='<ol>';
    for(const [i,r] of m.notes.entries()){
      const same=r.key===m.q.key;
      const mini=(x,key)=>fmt(x.before.total[key])+' → '+fmt(x.after.total[key]);
      const micro=r.energyOrder<0&&fmt(r.before.total.K)===fmt(r.after.total.K)?'（降幅小于显示分度）':'';
      out+='<li data-cart-collision-record="'+(i+1)+'" data-e-exact="'+esc(r.eExact)+'" data-same="'+same+'"><p><strong>第 '+(i+1)+' 笔 · e '+esc(eLabel(r))+'</strong>'+
        // Saving the rounded chart time can put a replay on the incoming side of the collision.
        ' · <span data-cart-record-time>'+esc(r.tExact)+'</span> s'+(!same?' · 另一初始条件，不参与对照':'')+'</p>'+
        // Preserve the actual initial conditions, even where distinct exact
        // inputs give identical rounded outcome text. Keep the existing e
        // endpoint warning, but disclose its full input if shortened.
        '<p data-cart-record-conditions>初始：A '+esc(r.profile.massA)+' kg，'+esc(r.profile.vA.replace(/^-/,'−'))+' m/s；B '+
        esc(r.profile.massB)+' kg，'+esc(r.profile.vB.replace(/^-/,'−'))+' m/s；间隙 '+esc(r.profile.gap)+' m。'+
        (eLabel(r)!==r.eExact?' e 实参 '+esc(r.eExact)+'。':'')+'</p>'+
        '<p>总动量 '+esc(mini(r,'p'))+' kg·m/s；总动能 '+esc(mini(r,'K'))+' J'+micro+'。</p>'+transfer(r)+'</li>';
    }
    return out+'</ol>';
  }
  function feedback(m){
    if(!m.feedback)return '';
    let text='要核对这道题，请把初始质量、速度和车头空隙保持相同，各手存一次 e=0 与 e=1 的真实碰后。';
    if(m.feedback!=='pending')text=(m.feedback==='correct'?'<strong>猜对了。</strong> ':'<strong>再比较两笔总量。</strong> ')+
      '在这个理想水平轨模型里，两车总动量都没变。e=1 时总动能也不变，e=0 时总动能变小；两车碰后等速，不表示材料实际粘合。';
    return '<div class="cce-reply" role="status" data-cart-collision-feedback="'+m.feedback+'"><p>'+text+'</p></div>';
  }
  function rememberPresentation(host,q){
    presentations.delete(host);
    const state=host.querySelector?.('[data-cart-collision-phase]'),small=state?.querySelector?.('small'),
      trace=host.querySelector?.('[data-cart-collision-trace]'),
      cursor=trace?.querySelector?.('[data-cart-trace-time]'),
      paths=['p','K'].map(k=>trace?.querySelector?.('[data-cart-trace-path="'+k+'"]')),
      markers=['p','K'].map(k=>trace?.querySelector?.('[data-cart-trace-current="'+k+'"]'));
    if(!state||!small||!cursor||paths.some(x=>!x)||markers.some(x=>!x)||
       state.getAttribute('data-time-exact')!==q.tExact||cursor.getAttribute('data-time-exact')!==q.tExact)return;
    presentations.set(host,{q,state,small,trace,cursor,paths,markers,base:paths.map(path=>path.getAttribute('d'))});
  }
  function advancePresented(host,solution){
    const old=presentations.get(host),q=read(solution);
    if(!old||!q)return false;
    const prev=old.q,same=(a,b)=>!a&&!b||!!a&&!!b&&keys.every(k=>a[k].pExact===b[k].pExact&&a[k].KExact===b[k].KExact);
    // Only extend the current observed constant branch, never anticipate a
    // collision/endpoint or infer new values from chart coordinates. Phase
    // transitions, rewinds and changed quantities require a full rebuild.
    if(q.key!==prev.key||q.eExact!==prev.eExact||q.phase!==prev.phase||q.ended!==prev.ended||q.seen!==prev.seen||
       compare(q.t,prev.t)<0||!same(q.before,prev.before)||!same(q.after,prev.after)||
       host.querySelector?.('[data-cart-collision-phase]')!==old.state||
       host.querySelector?.('[data-cart-collision-trace]')!==old.trace||
       old.cursor.getAttribute('data-time-exact')!==prev.tExact)return false;
    if(q.tExact===prev.tExact)return true;
    const x=num(89+(324-89)*q.time/8);
    // Use the same shared time scale as trajectory(). The analytical model
    // has constant p and K within a branch (proved above from exact per-car
    // values). Replace the single tail on the last full trace, not grow a
    // list of generated samples on every animation frame.
    for(let i=0;i<2;i++){
      old.paths[i].setAttribute('d',old.base[i]+' H'+x);
      old.markers[i].setAttribute('cx',String(x));
    }
    old.cursor.setAttribute('x1',String(x));old.cursor.setAttribute('x2',String(x));
    old.cursor.setAttribute('data-cart-trace-time',String(q.time));
    old.cursor.setAttribute('data-time-exact',q.tExact);
    old.state.setAttribute('data-time-exact',q.tExact);
    old.small.textContent=presentedTime(q);old.q=q;
    // A later seek may match the earlier cached markup exactly. The DOM
    // above has changed, so invalidate those two slots before any full paint.
    const cached=nodes.get(host);if(cached){delete cached.state;delete cached.trace;}
    return true;
  }
  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';nodes.delete(host);presentations.delete(host);return m;}
    const structure=css+'<section class="cce" aria-label="碰撞前后两车的动量和动能证据"><div data-cce-slot="state"></div><div class="cce-pn"><div data-cce-slot="p"></div><div data-cce-slot="k"></div></div>'+
      '<div class="cce-trace" data-cce-slot="trace"></div><p class="cce-sub">动量带方向，向右为正；两车总量按未舍入量合计。</p><section class="cce-log" data-cce-slot="log"></section><div data-cce-slot="feedback"></div><div data-cce-slot="method"></div></section>';
    const parts={state:live(m),p:graph(m,'momentum'),k:graph(m,'kinetic'),trace:trajectory(m),log:stamp(m),feedback:feedback(m),method:m.showMethod?
      '<p class="cce-method">比较的是两车整体；真实实验还要检验外力影响。<a href="'+official+'" target="_blank" rel="noopener noreferrer">实验目录第34项</a> · <a href="'+textbook+'" target="_blank" rel="noopener noreferrer">线动量守恒</a></p>':''};
    let prior=nodes.get(host);
    if(!prior||!host.querySelector?.('[data-cce-slot]')){host.innerHTML=structure;prior={};nodes.set(host,prior);}
    if(!host.querySelector?.('[data-cce-slot]')){
      host.innerHTML=structure.replace(/(data-cce-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+parts[k]+b);
      presentations.delete(host);return m;
    }
    for(const [k,v] of Object.entries(parts))if(prior[k]!==v){
      const el=host.querySelector('[data-cce-slot="'+k+'"]');if(el){el.innerHTML=v;prior[k]=v;}
    }
    rememberPresentation(host,m.q);return m;
  }
  return Object.freeze({render,advancePresented,model,graph,trajectory,canRecord:q=>read(q)?.seen===true,
    canCheck:(q,r)=>!!endpoints(read(q),Array.isArray(r)?r.map(snap).filter(Boolean):[])});
});
