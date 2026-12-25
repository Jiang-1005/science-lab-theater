/* 轴向感应的独立证据图。只画实际传入的虚拟记录，不重建轨迹或真实单位。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.InductionEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function inductionEvidence(){
  'use strict';
  const cache=new WeakMap(),fields=['flux','reading'];
  const config={flux:{ink:'#125d82',wash:'#e5f3fa',name:'相对磁通链 NΦ'},
    reading:{ink:'#934715',wash:'#fff1dd',name:'相对感应读数'}};
  const c={ink:'#163a48',muted:'#4c6873',line:'#517380',edge:'#c0d8e0',grid:'#d3e2e6',paper:'#fbfeff'};
  const f=Number.isFinite,range=(n,l,h)=>f(n)&&n>=l&&n<=h;
  const close=(a,b,margin=64*Number.EPSILON)=>Math.abs(a-b)<=margin*Math.max(Math.abs(a),Math.abs(b),Number.MIN_VALUE);
  const px=n=>Number(n.toFixed(8));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const supers='⁰¹²³⁴⁵⁶⁷⁸⁹',power=e=>String(e).replaceAll('-','⁻').replace(/\d/g,n=>supers[+n]);
  let uid=0;
  function sizeText(n,places=3){
    if(!f(n))return '—';
    if(n===0)return '0';
    const a=Math.abs(n),symbol=n<0?'−':'';
    if(a>=.001&&a<10000)return symbol+Number(a.toFixed(places));
    const fixed=a.toExponential(2).split('e');
    return symbol+Number(fixed[0])+'×10'+power(+fixed[1]);
  }
  const signed=n=>n>0?'+'+sizeText(n):sizeText(n);
  const axisTime=n=>sizeText(n);
  const textMeasures=new WeakMap();
  function scientificSize(svg,label,size,budget,weight){
    if(!label.includes('×10'))return size;
    let width;
    try{
      const doc=svg.ownerDocument;
      if(doc){
        if(!textMeasures.has(doc))textMeasures.set(doc,doc.createElement('canvas').getContext('2d'));
        const ctx=textMeasures.get(doc);
        if(ctx){
          ctx.font=(weight>=750?'800':'700')+' '+size+'px "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", Arial, sans-serif';
          const m=ctx.measureText(label);
          width=Math.max(m.width,(m.actualBoundingBoxLeft??0)+(m.actualBoundingBoxRight??0));
        }
      }
    }catch(_){}
    // A renderer without Canvas still needs the same complete scientific text.
    if(!f(width)||width<=0||width>size*label.length*1.6)
      width=size*[...label].reduce((n,ch)=>n+(/[0-9]/.test(ch)?.72:ch==='.'?.40:(supers+'⁻').includes(ch)?1.1:.96),0);
    return Math.min(size,Math.floor(10*size*budget/width)/10);
  }

  function snapshot(q){
    const p=q?.params;
    if(q?.ok!==true||!p||!range(p.distance,1,25)||!range(p.speed,-20,20)||
       !range(p.radius,1,6)||!Number.isInteger(p.turns)||!range(p.turns,1,120)||![-1,1].includes(p.polarity)||
       ![q.perTurnFlux,q.linkedFlux,q.reading,q.effectiveSpeed].every(f)||
       !['still','moving','blocked'].includes(q.status)||![null,'near','far'].includes(q.boundary)||
       !close(q.linkedFlux,p.turns*q.perTurnFlux)||Math.abs(q.perTurnFlux)>1||Math.sign(q.perTurnFlux)!==p.polarity)return null;
    if(q.status==='moving'){
      if(p.speed===0||q.effectiveSpeed!==p.speed||Math.sign(q.reading)!==Math.sign(p.speed)*p.polarity)return null;
    }else if(q.effectiveSpeed!==0||q.reading!==0||
      (q.status==='still'&&p.speed!==0)||
      (q.status==='blocked'&&!((q.boundary==='near'&&p.distance===1&&p.speed<0)||
        (q.boundary==='far'&&p.distance===25&&p.speed>0))))return null;
    return {flux:q.linkedFlux,reading:q.reading,perTurn:q.perTurnFlux,params:p,status:q.status,
      effectiveSpeed:q.effectiveSpeed,boundary:q.boundary};
  }
  function continuous(a,b){
    if(!a||b.breakBefore||!(b.time>a.time))return false;
    const p=a.value,q=b.value,A=p.params,B=q.params;
    if(A.polarity!==B.polarity||A.turns!==B.turns||A.radius!==B.radius||p.status!==q.status||
      p.effectiveSpeed!==q.effectiveSpeed||A.speed!==B.speed)return false;
    // Only connect readings compatible with a continuous move. Changing a
    // knob/distance/stop is a new observed point, not an induced transient.
    if(p.effectiveSpeed===0)return A.distance===B.distance;
    const move=p.effectiveSpeed*(b.time-a.time);
    const observed=B.distance-A.distance,tolerance=2e-6+Math.abs(move)*.055;
    return Math.abs(observed-move)<=tolerance;
  }
  function estimate(entry,time,stop,last){
    if(stop.status!=='blocked'||!f(entry?.time)||entry.time<0||entry.time<=last||entry.time>=time)return null;
    const q=snapshot(entry.result);
    if(!q||q.status!=='moving'||q.effectiveSpeed!==stop.params.speed) return null;
    const p=q.params,s=stop.params;
    if(p.polarity!==s.polarity||p.turns!==s.turns||p.radius!==s.radius)return null;
    const distance=s.distance-p.distance,advance=q.effectiveSpeed*(time-entry.time);
    // Both direction and elapsed distance must lead to this actual stop.
    if(Math.sign(distance)!==Math.sign(advance)||Math.abs(distance-advance)>2e-6+Math.abs(advance)*1e-8)return null;
    return {time:entry.time,value:q};
  }
  function records(history){
    const points=[],segments=[],estimates=[];
    let prev=null,last=-1,bad=0,gaps=0;
    for(const item of Array.isArray(history)?history.slice(-400):[]){
      const q=snapshot(item?.result),time=item?.time;
      if(!q||!f(time)||time<0||time<last){
        bad++;prev=null;continue;
      }
      const p={time,value:q,breakBefore:item.breakBefore===true};
      if(!continuous(prev,p)){
        if(points.length>0)gaps++;
        segments.push([]);
      }
      segments.at(-1).push(p);
      const mid=estimate(item.boundaryEstimate,time,q,last);
      if(mid)estimates.push(mid);
      points.push(p);prev=p;last=time;
    }
    const first=points[0]?.time??null,end=points.at(-1)?.time??null;
    return {points,segments,estimates,bad,gaps,first,end};
  }
  function bound(values){
    const max=Math.max(...values.map(Math.abs));
    if(!(max>0))return 1;
    const required=max*1.105, exp=10**Math.floor(Math.log10(required));
    const nice=[1,1.25,1.5,2,2.5,5,10].find(v=>exp*v>=required)??10;
    const out=nice*exp;
    return f(out)&&out>0?out:max;
  }
  function model({result,history,showTheory=false}={}){
    const current=snapshot(result);
    if(!current)return {ok:false};
    const obs=records(history),max={};
    for(const k of fields)max[k]=bound([current[k],...obs.points.map(p=>p.value[k]),...obs.estimates.map(p=>p.value[k])]);
    const time=obs.points.length?{first:obs.first,end:obs.end,low:Math.min(obs.first,obs.estimates[0]?.time??obs.first),high:obs.end}:null;
    if(time&&time.low===time.high){
      time.low=Math.max(0,time.first-.5);time.high=time.end+.5;
      if(!(time.high>time.low))return {ok:false};
    }
    return {ok:true,current,obs,time,max,showTheory:showTheory===true};
  }

  function render(svg,{result,history,showTheory=false}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const q=model({result,history,showTheory}),cw=svg.clientWidth||850,ch=svg.clientHeight||0;
    const narrow=cw<585||(ch>0&&cw/ch<1.38);
    const W=narrow?338:Math.min(900,Math.max(640,Math.round(ch?357*cw/ch:782)));
    const H=narrow?(q.showTheory?448:405):(q.showTheory?417:375);
    const old=cache.get(svg),id=old?.id||'induction-read-'+(++uid)+'-';
    if(old&&old.result===result&&old.history===history&&Object.isFrozen(result)&&Object.isFrozen(result?.params)&&
        Object.isFrozen(history)&&(!Array.isArray(history)||history.every(item=>Object.isFrozen(item)&&Object.isFrozen(item?.result)&&Object.isFrozen(item?.result?.params)))&&
        old.showTheory===q.showTheory&&old.W===W&&old.H===H)return;
    cache.set(svg,{result,history,id,showTheory:q.showTheory,W,H});
    for(const [k,v] of Object.entries({viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-induction-status':q.ok?'ready':'invalid','data-induction-motion':q.current?.status??'',
      'data-induction-layout':narrow?'portrait':'wide','data-induction-history-count':q.ok?q.obs.points.length:0,
      'data-induction-estimate-count':q.ok?q.obs.estimates.length:0,'data-induction-gap-count':q.ok?q.obs.gaps:0,'data-induction-time-domain':q.ok&&q.time?q.time.low+' '+q.time.high:'',
      'data-induction-theory':String(q.showTheory===true)}))svg.setAttribute(k,String(v));

    const out=[],add=s=>out.push(s),ref=k=>'url(#'+id+k+')';
    const rect=(x,y,w,h,r,fill,tail='')=>add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    const line=(x,y,z,u,ink,w=1,tail='')=>add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(u)+'" stroke="'+ink+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(x,y,t,sz=13,ink=c.ink,weight=650,anchor='start',tail='')=>add('<text x="'+px(x)+'" y="'+px(y)+'" font-size="'+sz+'" fill="'+ink+'" font-weight="'+weight+'" text-anchor="'+anchor+'" '+tail+'>'+esc(t)+'</text>');
    const wrap='<g aria-hidden="true" pointer-events="none" stroke-linejoin="round" stroke-linecap="round" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">';
    function mark(x,y,r,k,tail='',estimated=false){
      const ink=config[k].ink,style=estimated?'fill="#fff" stroke="'+ink+'" stroke-width="1.55" ':
        'fill="'+ink+'" stroke="#fff" stroke-width=".85" ';
      const shape=k==='flux'?'<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+r+'"':
        '<path d="M'+px(x)+' '+px(y-r)+' '+px(x+r)+' '+px(y)+' '+px(x)+' '+px(y+r)+' '+px(x-r)+' '+px(y)+'Z"';
      add(shape+' '+style+tail+'/>');
    }
    if(!q.ok){
      add(wrap);rect(0,0,W,H,12,c.paper);text(W/2,H/2,'没有有效的模型读数',16,c.muted,735,'middle');add('</g>');
      svg.setAttribute('aria-label','没有有效的模型读数。');svg.innerHTML=out.join('');return;
    }
    const current=q.current,obs=q.obs,hasTime=!!q.time;
    const tX=t=>left+(right-left)*(t-q.time.low)/(q.time.high-q.time.low);
    // Reserve an invariant gutter for signed small-scale exponents; no
    // lateral chart jump when the current reading crosses a power of ten.
    const left=narrow?82:86,right=W-19;
    const status=current.status==='blocked'?'到达边界，已停止':
      current.status==='still'?'静止':current.effectiveSpeed<0?'靠近线圈':'远离线圈';
    const direction=current.reading===0?'读数为零':current.reading>0?'正向':'负向';
    const hasEstimates=obs.estimates.length>0;
    const note=hasEstimates?'实点为采样；空心点为触边前的模型估算。':
      obs.points.length===0?'还没有时间记录，只显示当前读数。':
      obs.gaps?'实点为已记录读数；设置或运动跳变处不连线。':'两图共用同一段记录时间；实点为已记录读数。';
    add('<defs><linearGradient id="'+id+'paper" x2="100%" y2="100%"><stop stop-color="#fcfeff"/><stop offset="1" stop-color="#e8f2f6"/></linearGradient></defs>');
    add(wrap);rect(0,0,W,H,13,ref('paper'));
    text(14,narrow?27:30,'磁通链与感应读数',narrow?16.3:21,c.ink,780);
    text(W-14,narrow?25:30,'轴向数字模型 · 相对值',narrow?10.2:12.5,c.muted,675,'end');
    const cardY=narrow?42:46,cardW=(W-29)/2-4,cardH=69,cx=[14,W/2+4];
    for(const [i,k] of fields.entries()){
      const x=cx[i],p=config[k],num=current[k];
      rect(x,cardY,cardW,cardH,8,p.wash,'stroke="'+c.edge+'"');
      mark(x+13,cardY+17,4.5,k);
      text(x+23,cardY+21,p.name,narrow?11.1:14,p.ink,760);
      const display=signed(num);
      text(x+10,cardY+50,display,scientificSize(svg,display,narrow?23:29,cardW-20,800),p.ink,800,'start','data-induction-current="'+k+'" data-value="'+num+'"');
      text(x+cardW-8,cardY+62,k==='flux'?'总链 · 相对值':direction,narrow?9.8:12,c.muted,680,'end');
    }
    text(15,cardY+cardH+18,'当前：'+status,narrow?10.9:12.8,c.muted,720,'start','data-induction-state="true"');

    const plotBaseY=narrow?157:153,plotH=narrow?76:69,plotGap=narrow?111:103;
    const fractions=narrow?[0,.5,1]:[0,.25,.5,.75,1];
    const tickTime=hasTime?fractions.map(t=>q.time.low+t*(q.time.high-q.time.low)):[];
    for(const [i,k] of fields.entries()){
      const p=config[k],top=plotBaseY+i*plotGap,bottom=top+plotH,yAt=v=>bottom-(bottom-top)*(v+q.max[k])/(2*q.max[k]);
      rect(left,top,right-left,plotH,4,'#f5fafb','stroke="'+c.edge+'" data-induction-pane="'+k+'"'+' data-domain="'+(-q.max[k])+' '+q.max[k]+'"');
      text(left,top-7,p.name,narrow?10.9:13.5,p.ink,760);
      text(right,top-7,'相对量',narrow?9.8:11.8,c.muted,630,'end');
      for(const [j,v] of [q.max[k],0,-q.max[k]].entries()){
        const y=yAt(v);
        line(left-4,y,right,y,j===1?c.line:c.grid,j===1?1.2:.85,
          'data-induction-y-tick="'+v+'" data-induction-axis="'+k+'"'+(j===1?' stroke-dasharray="4 3" data-induction-zero="'+k+'"':''));
        const tickLabel=j===1?'0':signed(v);
        text(left-7,y+3.7,tickLabel,scientificSize(svg,tickLabel,narrow?9.35:11,left-13,650),c.muted,650,'end');
      }
      if(hasTime){
        for(const [j,t] of tickTime.entries()){
          const x=tX(t);
          line(x,top,x,bottom,c.grid,.85,'stroke-dasharray="2 4" data-induction-grid="'+k+'" data-time="'+t+'"');
          if(i===1){
            line(x,bottom,x,bottom+5,c.line,1,'data-induction-time-tick="'+t+'"');
            text(x,bottom+17,axisTime(t),narrow?10:11.6,c.muted,630,j===tickTime.length-1?'end':j===0?'start':'middle');
          }
        }
        for(const [seg,rows] of obs.segments.entries()){
          if(rows.length>1){
            const d=rows.map((row,j)=>(j?'L':'M')+px(tX(row.time))+' '+px(yAt(row.value[k]))).join('');
            add('<path d="'+d+'" fill="none" stroke="'+p.ink+'" stroke-width="1.9" '+
              (k==='reading'?'stroke-dasharray="5 3" ':'')+
              'data-induction-series="'+k+'" data-segment="'+seg+'" data-start="'+rows[0].time+'" data-end="'+rows.at(-1).time+'"/>');
          }
        }
        for(const p of obs.estimates){
          const x=tX(p.time),y=yAt(p.value[k]);
          mark(x,y,4,k,'data-induction-boundary-estimate="'+k+'" data-time="'+p.time+'" data-value="'+p.value[k]+'" data-x="'+px(x)+'" data-y="'+px(y)+'"',true);
        }
        for(const [n,p] of obs.points.entries()){
          const x=tX(p.time),y=yAt(p.value[k]);
          mark(x,y,n===obs.points.length-1?4.1:obs.points.length>90?1.8:2.7,k,
            'data-induction-observation="'+k+'" data-time="'+p.time+'" data-value="'+p.value[k]+'"'+' data-x="'+px(x)+'" data-y="'+px(y)+'"');
        }
      }else{
        rect((left+right)/2-41,(top+bottom)/2-11,82,21,5,'#fafdfe','stroke="'+c.edge+'"');
        text((left+right)/2,(top+bottom)/2+4,'暂无记录',narrow?10.5:12,c.muted,700,'middle','data-induction-blank="'+k+'"');
      }
    }
    const lastPlot=plotBaseY+plotGap+plotH;
    if(hasTime)text(right,lastPlot+31,hasEstimates?'模型时间 / s':'记录时间 / s',narrow?10:11.8,c.muted,660,'end','data-induction-x-unit="s"');
    const foot=lastPlot+(narrow?48:43);
    text(15,foot,note,narrow?10.5:12,c.muted,650,'start','data-induction-history-note="true"');
    if(q.showTheory){
      line(14,foot+11,W-14,foot+11,c.edge);
      text(15,foot+27,'理想瞬时：读数 ∝ −d(NΦ)/dt',narrow?11.5:13.3,c.ink,720,'start','data-induction-formula="true"');
      text(15,foot+44,'磁通链非零，停止变化时读数仍为零。',narrow?10.7:12.5,c.muted,640);
    }
    add('</g>');
    const last=obs.points.at(-1);
    const histories=hasTime?'已记录 '+obs.points.length+' 个时刻，从 '+axisTime(q.time.first)+' 到 '+axisTime(q.time.end)+
      ' 秒。最后一个记录点的相对磁通链 '+signed(last.value.flux)+'，相对感应读数 '+signed(last.value.reading)+'。':'暂无时间记录。';
    svg.setAttribute('aria-label','轴向感应数字模型。当前'+status+'，相对磁通链 '+signed(current.flux)+
      '，相对感应读数 '+signed(current.reading)+'，'+direction+'。两个相对纵尺独立，共用时间轴。'+histories+
      (hasEstimates?'另有 '+obs.estimates.length+' 个空心标记：只是在实际触边位移内用模型估算的时刻，不是采样读数。':'')+
      (q.showTheory?'读数的符号与磁通链的变化方向相反。':''));
    svg.innerHTML=out.join('');
  }
  return Object.freeze({model,render,format:Object.freeze({relative:sizeText,signed})});
});
