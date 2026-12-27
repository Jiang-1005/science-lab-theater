/* 同一把时间尺与有符号读数。只显示求解器传入的有效帧；不填补轨端之后。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.AccelerationEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function accelerationEvidence(){
  'use strict';
  const cache=new WeakMap(), ids=['current','reference'], statuses=['ready','running','window-end','track-end'];
  const pal={current:{ink:'#954614',wash:'#fff0dc',shape:'circle',name:'A 当前'},
    reference:{ink:'#185e83',wash:'#e5f3fa',shape:'diamond',name:'B 对照'}};
  const c={ink:'#173b47',quiet:'#486873',axis:'#547480',grid:'#d2e1e6',rim:'#bcd4db',paper:'#fcfeff'};
  const maxX=4;
  let next=0;
  const f=Number.isFinite;
  const informative=(x,n=3)=>x===0?'0':Math.abs(x)<10**-n?(x<0?'绝对值＜':'＜')+(10**-n).toFixed(n):Number(x.toFixed(n)).toString();
  const signed=(x,n=3)=>x>0&&x>=10**-n?'+'+informative(x,n):x<0&&Math.abs(x)<10**-n?'−，'+informative(x,n):informative(x,n);
  const axisTxt=(x,n=4)=>String(Number(x.toFixed(n)));
  const px=x=>Number(x.toFixed(9));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const timeWord=x=>{
    const s=informative(x);
    return (Number.isFinite(Number(s))&&Number(s)!==x?'≈':'')+s+' s';
  };
  const target=(m)=>m==='x'||m==='position'?'x':m==='v'||m==='velocity'||m===undefined?'v':null;

  function series(src){
    if(!src||src.ok!==true||!Array.isArray(src.frames)||src.frames.length===0)return null;
    const params=src.params??null;
    const frames=[];
    let last=null,trackEnd=null;
    for(const q of src.frames){
      // A terminal frame is part of the record; a later supplied frame is not.
      if(last&&['track-end','window-end'].includes(last.status))break;
      if(!q||!f(q.time)||q.time<0||q.time>5||(last&&q.time<=last.time)||
         !f(q.x)||q.x<0||q.x>maxX||!f(q.v)||!f(q.a)||!statuses.includes(q.status))return null;
      if(q.status==='track-end'&&(q.x!==0&&q.x!==maxX))return null;
      if(q.terminal!=null&&q.status!=='track-end')return null;
      if(q.status==='track-end'){
        const t=q.terminal??src.terminal;
        if(!t||t.time!==q.time||t.end!==q.x||t.approachVelocity!==q.v||
          !['moving-contact','tangent-contact'].includes(t.kind))return null;
        trackEnd={time:q.time,end:q.x,v:q.v,kind:t.kind};
      }
      frames.push(q);last=q;
    }
    return frames.length?{params,frames,first:frames[0],last,trackEnd}:null;
  }

  function inputTime(s){
    if(typeof s!=='number'&&typeof s!=='string')return null;
    const text=String(s).trim(),m=text.length<=72?/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(text):null;
    if(!m)return null;
    const frac=m[3]??m[4]??'',p=Number(m[5]??0),number=Number(text);
    if(Math.abs(p)>80||!f(number)||number<0)return null;
    const n=BigInt((m[2]??'0')+frac);
    if(m[1]==='-'&&n>0n)return null;
    return {n,e:p-frac.length,number};
  }
  function compareTime(a,b){
    const e=Math.min(a.e,b.e);
    const x=a.n*10n**BigInt(a.e-e),y=b.n*10n**BigInt(b.e-e);
    return x<y?-1:x>y?1:0;
  }
  function at(record,t){
    const p=record.frames;
    let l=0,h=p.length-1;
    while(l<=h){
      const i=(l+h)>>1;
      if(t===p[i].time)return p[i];
      if(t<p[i].time)h=i-1;else l=i+1;
    }
    const a=p[h],b=p[l];
    if(!a||!b)return null;
    const dt=b.time-a.time,s=(t-a.time)/dt,dx=b.x-a.x;
    // The ideal trajectory has continuous v between effective points.
    // Hermite uses only the bounding frame positions and their velocities.
    const x=a.x+s*(dt*a.v+s*(3*dx-dt*(2*a.v+b.v)+s*(-2*dx+dt*(a.v+b.v))));
    const v=a.v+(b.v-a.v)*s;
    return {time:t,x,v};
  }
  function readNormalized(r,{t1,t2,mode}={}){
    const k=target(mode);
    const failure=reason=>({ok:false,reason,mode:k});
    if(!r)return failure('no-record');
    if(!k)return failure('bad-mode');
    const from=inputTime(t1),to=inputTime(t2);
    if(from===null||to===null)return failure('bad-time');
    if(compareTime(to,from)<=0)return failure('time-order');
    // Compare the written decimal against the publicly recorded numeric time
    // before Float64 rounding can turn a too-late request into the endpoint.
    if(compareTime(from,inputTime(r.first.time))<0||compareTime(to,inputTime(r.last.time))>0)return failure('out-of-record');
    const a=from.number,b=to.number;
    if(!(b>a))return failure('time-resolution');
    const p=at(r,a),q=at(r,b);
    if(!p||!q)return failure('out-of-record');
    const dt=b-a,delta=q[k]-p[k],slope=delta/dt;
    if(!f(dt)||!f(delta)||!f(slope))return failure('bad-value');
    // A constant nonzero acceleration cannot produce equal velocities at
    // distinct times. Equal recorded Float64 values can hide that change;
    // keep the observed curve, but do not present its unresolved slope as zero.
    if(k==='v'&&delta===0&&r.first.a!==0&&r.frames.every(frame=>frame.a===r.first.a))
      return failure('velocity-resolution');
    // The two values are observed Float64 samples, not exact symbolic
    // expressions. Do not amplify their unresolved last bits into a
    // three-decimal slope. A rounded-away displacement in one direction
    // is not evidence that the cart was stationary.
    const valueResolution=Number.EPSILON*Math.max(Math.abs(p[k]),Math.abs(q[k]));
    const timeResolution=Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
    const oneWay=k==='x'&&((p.v>=0&&q.v>=0&&(p.v>0||q.v>0))||
      (p.v<=0&&q.v<=0&&(p.v<0||q.v<0)));
    if(dt<=timeResolution||
       (valueResolution+Math.abs(slope)*timeResolution)/(dt-timeResolution)>=.0005||
       (Math.abs(delta)<=valueResolution&&(delta!==0||oneWay)))return failure('time-resolution');
    return {ok:true,mode:k,t1:a,t2:b,dt,value1:p[k],value2:q[k],delta,slope,
      slopeUnit:k==='v'?'m/s²':'m/s',slopeKind:k==='v'?'acceleration':'average-velocity'};
  }
  function read(src,opts){return readNormalized(series(src),opts);}

  function tickStep(width,n){
    const ideal=width/n, d=10**Math.floor(Math.log10(ideal));
    return ([1,2,2.5,5,10].find(x=>d*x>=ideal)??10)*d;
  }
  function velocityDomain(rows){
    let lo=0,hi=0;
    for(const r of rows)for(const q of r.frames){lo=Math.min(lo,q.v);hi=Math.max(hi,q.v);}
    const span=hi-lo;
    if(!(span>0))return {min:-1,max:1,step:.5};
    const step=tickStep(Math.max(.001,span*1.06),6);
    if(!f(step)||step<=0)return null;
    return {min:Math.min(-1,Math.floor(lo/step))*step,max:Math.max(1,Math.ceil(hi/step))*step,step};
  }
  function model({mode,current,reference,probe,showTheory=false}={}){
    const k=target(mode);
    if(!k)return {ok:false};
    const a=series(current),b=series(reference);
    const rows=[a,b].filter(Boolean);
    const times={min:0,max:Math.max(...rows.map(r=>r.last.time),0)};
    // A zero-duration card still needs a readable time axis, but no extra data.
    if(times.max===0)times.max=1;
    if(!f(times.max))return {ok:false};
    const values=k==='x'?{min:0,max:maxX,step:1}:velocityDomain(rows);
    if(!values||!f(values.max)||!f(values.min))return {ok:false};
    const chosen=probe?.record==='reference'?'reference':'current';
    const observed=probe&&typeof probe==='object'&&(probe.t1!==undefined||probe.t2!==undefined)?
      readNormalized(chosen==='current'?a:b,{...probe,mode:k}):null;
    const theory={};
    if(showTheory===true){
      for(const [id,r] of [['current',a],['reference',b]]){
        const p=r?.params;
        if(p&&f(p.force)&&f(p.mass)&&p.mass>0&&f(p.force/p.mass))theory[id]=p.force/p.mass;
      }
    }
    return {ok:rows.length>0,mode:k,records:{current:a,reference:b},time:times,value:values,
      probe:observed?{...observed,record:chosen}:null,theory,showTheory:showTheory===true};
  }

  function render(svg,{mode,current,reference,probe,showTheory=false}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const q=model({mode,current,reference,probe,showTheory}),cw=svg.clientWidth||860;
    // A responsive return from the narrow, expanded card must read the
    // ordinary CSS height before deciding whether to use the wide plot.
    if(cw>=580&&svg.getAttribute?.('data-motion-wrapped')==='true')svg.setAttribute('data-motion-wrapped','false');
    const ch=svg.clientHeight||0;
    const portrait=cw<580||(ch>0&&cw/ch<1.36);
    const W=portrait?338:Math.min(960,Math.max(620,Math.round(ch?355*cw/ch:785)));
    // The same existing evidence can be longer than its card at valid
    // near-zero signed values. Wrap only the rows which cannot share space.
    const isV=q.mode==='v',vUnit=isV?'m/s':'m',symbol=isV?'v':'x',a=q.probe;
    const reading=(t,z)=>timeWord(t)+'：'+signed(z)+' '+vUnit;
    const pair1=a?.ok?pal[a.record].name+'  '+reading(a.t1,a.value1):'',
      pair2=a?.ok?reading(a.t2,a.value2):'',pairText=pair1+'   →   '+pair2;
    const slopeLabel=isV?'速度斜率＝加速度':'位置割线＝平均速度',
      slopeValue=a?.ok?signed(a.slope)+' '+a.slopeUnit:'';
    const theoryLabel='理论：净力 ÷ 质量',
      theoryText=q.showTheory?ids.filter(id=>Object.hasOwn(q.theory??{},id)).map(id=>pal[id].name[0]+' '+signed(q.theory[id])+' m/s²').join('   ·   '):'';
    // A conservative, deterministic font advance estimate works in the
    // standalone SVG as well as the full page, before native fonts load.
    const textSpan=(s,size)=>[...s].reduce((sum,ch)=>sum+(ch===' '?.30:/[0-9]/.test(ch)?.59:/[A-Za-z]/.test(ch)?.66:/[\x00-\x7f]/.test(ch)?.52:1),0)*size;
    const pairSize=portrait?10.5:13,slopeSize=portrait?21:24,labelSize=portrait?12.5:14,
      theorySize=portrait?10.8:13,theoryLabelSize=portrait?11.1:13.2;
    const pairWrap=!!a?.ok&&textSpan(pairText,pairSize)>W-46,
      slopeWrap=!!a?.ok&&textSpan(slopeLabel,labelSize)+textSpan(slopeValue,slopeSize)+10>W-46,
      theoryWrap=!!theoryText&&textSpan(theoryLabel,theoryLabelSize)+textSpan(theoryText,theorySize)+10>W-34;
    const pairExtra=pairWrap?15:0,slopeExtra=slopeWrap?26:0,theoryExtra=theoryWrap?19:0;
    const H=(portrait?(q.showTheory?368:341):(q.showTheory?371:342))+pairExtra+slopeExtra+theoryExtra;
    const old=cache.get(svg),tag=old?.id||'motion-read-'+(++next)+'-';
    const key=[W,H,q.mode,q.ok,q.probe?.record,q.probe?.reason,q.probe?.t1,q.probe?.t2,q.showTheory];
    if(old&&old.current===current&&old.reference===reference&&Object.isFrozen(current)&&Object.isFrozen(reference)&&
       Object.isFrozen(current?.frames)&&Object.isFrozen(reference?.frames)&&key.every((v,i)=>v===old.key[i]))return;
    cache.set(svg,{id:tag,current,reference,key});
    for(const [k,v] of Object.entries({viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-motion-mode':q.mode??'', 'data-motion-status':q.ok?'ready':'empty',
      'data-motion-time-domain':q.ok?q.time.min+' '+q.time.max:'',
      'data-motion-value-domain':q.ok?q.value.min+' '+q.value.max:'',
      'data-motion-layout':portrait?'portrait':'wide','data-motion-show-theory':String(q.showTheory===true),
      'data-motion-wrapped':String(cw<580&&(pairWrap||slopeWrap||theoryWrap))}))
      svg.setAttribute(k,String(v));

    const out=[],add=s=>out.push(s),ref=s=>'url(#'+tag+s+')';
    const rect=(x,y,w,h,r,paint,tail='')=>add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+paint+'" '+tail+'/>');
    const line=(x,y,z,u,paint,w=1,tail='')=>add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(u)+'" stroke="'+paint+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(x,y,t,sz=13,ink=c.ink,weight=650,anchor='start',tail='')=>add('<text x="'+px(x)+'" y="'+px(y)+'" font-size="'+sz+'" fill="'+ink+'" font-weight="'+weight+'" text-anchor="'+anchor+'" '+tail+'>'+esc(t)+'</text>');
    function dot(x,y,rad,id,tail='',inner=false,outlineOnly=false){
      const ink=pal[id].ink,fill=inner?'#fff':ink,outline=inner?ink:'#fff';
      if(id==='current')add('<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+rad+'" fill="'+fill+'" stroke="'+outline+'" stroke-width="1.3" '+tail+'/>');
      else add('<path d="M'+px(x)+' '+px(y-rad)+' '+px(x+rad)+' '+px(y)+' '+px(x)+' '+px(y+rad)+' '+px(x-rad)+' '+px(y)+'Z" fill="'+(outlineOnly?'none':fill)+'" stroke="'+(outlineOnly?ink:outline)+'" stroke-width="'+(outlineOnly?'1.7':'1.3')+'" '+tail+'/>');
    }
    const wrap='<g aria-hidden="true" pointer-events="none" stroke-linejoin="round" stroke-linecap="round" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums; user-select:none">';
    if(!q.ok){
      add(wrap);rect(0,0,W,H,13,c.paper);text(W/2,H/2,'等待有效运动记录',17,c.quiet,730,'middle');add('</g>');
      svg.setAttribute('aria-label','等待有效运动记录。');svg.innerHTML=out.join('');return;
    }
    const chartTitle=isV?'速度随时间变化':'位置随时间变化';
    const left=portrait?48:54,right=W-(portrait?19:29),top=portrait?78:72,bottom=portrait?217:222;
    const x=t=>left+(right-left)*(t-q.time.min)/(q.time.max-q.time.min);
    const y=n=>bottom-(bottom-top)*(n-q.value.min)/(q.value.max-q.value.min);
    const claim={};
    const elapsed=r=>r.trackEnd?'到'+(r.trackEnd.end===0?'左':'右')+'端 '+timeWord(r.last.time):r.last.status==='window-end'?
      '结束 '+timeWord(r.last.time):'有效到 '+timeWord(r.last.time);

    add('<defs><linearGradient id="'+tag+'paper" x2="100%" y2="100%"><stop stop-color="#fafeff"/><stop offset="1" stop-color="#e9f3f6"/></linearGradient>'+
      '<clipPath id="'+tag+'plot"><rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'"/></clipPath></defs>');
    add(wrap);rect(0,0,W,H,13,ref('paper'));
    rect(8,8,W-16,H-16,10,'#fbfeff','stroke="'+c.rim+'"');
    text(17,portrait?28:30,chartTitle,portrait?16:21,c.ink,780);
    text(W-17,portrait?27:30,'数字模拟 · 共用坐标',portrait?10.2:13,c.quiet,620,'end');
    const legendY=portrait?51:53;
    ids.forEach((id,i)=>{
      const r=q.records[id],ink=pal[id].ink;
      if(!r)return;
      const xx=portrait?18+i*159:18+i*(W/2);
      line(xx,legendY-4,xx+12,legendY-4,ink,2.4,id==='reference'?'stroke-dasharray="4 3"':'');
      dot(xx+6,legendY-4,3.8,id);
      const summary=pal[id].name+' · '+elapsed(r);
      claim[id]=summary+(r.trackEnd?'，到达时速度 '+informative(r.last.v)+' 米/秒，之后无记录。':'。');
      text(xx+16,legendY,summary,portrait?10.5:12.9,ink,730,'start','data-motion-series-summary="'+id+'"');
    });

    rect(left,top,right-left,bottom-top,4,'#f7fbfc','stroke="'+c.rim+'"');
    const valueCount=Math.round((q.value.max-q.value.min)/q.value.step);
    for(let i=0;i<=valueCount&&i<=22;i++){
      let val=q.value.min+i*q.value.step;
      if(Math.abs(val)<q.value.step*1e-10)val=0;
      const yy=y(val),zero=isV&&val===0;
      line(left,yy,right,yy,zero?'#345763':c.grid,zero?1.35:.8,
        'data-motion-value-tick="'+val+'"'+(zero?' data-motion-zero="v" stroke-dasharray="4 3"':''));
      line(left-4,yy,left,yy,c.axis,1.0);
      text(left-7,yy+4,axisTxt(val),portrait?10.1:11.8,c.quiet,630,'end');
      if(zero)text(right-5,yy-4,'v = 0',portrait?9.1:10.4,c.quiet,730,'end','data-motion-zero-label="true"');
    }
    const tStep=tickStep(q.time.max,portrait?4:7);
    const times=[0];
    if(f(tStep)&&tStep>0)for(let i=1;i<=20&&i*tStep<q.time.max;i++)
      if(q.time.max-i*tStep>tStep*.28)times.push(i*tStep);
    times.push(q.time.max);
    const endOnGrid=f(tStep)&&tStep>0&&Math.abs(q.time.max/tStep-Math.round(q.time.max/tStep))<1e-9;
    for(const [i,t] of times.entries()){
      const xx=x(t);
      line(xx,top,xx,bottom,c.grid,.75,'stroke-dasharray="2 4"');
      line(xx,bottom,xx,bottom+5,c.axis,1,'data-motion-time-tick="'+t+'"');
      if(i<times.length-1||endOnGrid)
        text(xx,bottom+19,axisTxt(t),portrait?10.3:12,c.quiet,640,i===times.length-1?'end':'middle');
    }
    line(left,bottom,right,bottom,c.axis,1.25);
    line(left,top,left,bottom,c.axis,1.25);
    text(left,top-8,symbol+' / '+vUnit,portrait?10.8:12.4,c.quiet,690);
    text(right,bottom+34,'t / s',portrait?10.3:11.8,c.quiet,650,'end');

    // Exact shared endpoints keep both existing identities at the recorded
    // coordinate. Paint the circle and an open, concentric diamond after
    // the two unchanged curves and terminal guides; no data point is moved.
    const aEnd=q.records.current?.last,bEnd=q.records.reference?.last;
    const coincident=aEnd&&bEnd&&aEnd.time===bEnd.time&&aEnd[q.mode]===bEnd[q.mode];
    const radius=r=>r.trackEnd?5.4:4.2;
    const endMark=(id,rad,outlineOnly=false)=>{
      const r=q.records[id],z=r.last;
      dot(x(z.time),y(z[q.mode]),rad,id,'data-motion-end="'+id+'" data-time="'+z.time+
        '" data-status="'+z.status+'" data-x="'+z.x+'" data-v="'+z.v+'"',!r.trackEnd,outlineOnly);
    };
    for(const id of ids){
      const r=q.records[id],p=pal[id];
      if(!r)continue;
      const n=r.frames.length;
      add('<g clip-path="'+ref('plot')+'">');
      if(n>1){
        const frames=r.frames;
        let d='M'+px(x(frames[0].time))+' '+px(y(frames[0][q.mode]));
        for(let i=1;i<n;i++){
          const a=frames[i-1],b=frames[i],end=px(x(b.time))+' '+px(y(b[q.mode]));
          if(isV)d+='L'+end;
          else{
            const third=(b.time-a.time)/3;
            d+='C'+px(x(a.time+third))+' '+px(y(a.x+a.v*third))+' '+px(x(b.time-third))+' '+px(y(b.x-b.v*third))+' '+end;
          }
        }
        add('<path d="'+d+'" fill="none" stroke="'+p.ink+'" stroke-width="'+(id==='current'?2.6:2.2)+'"'+
          (id==='reference'?' stroke-dasharray="6 4"':'')+' data-motion-line="'+id+'" data-start="'+r.first.time+'" data-end="'+r.last.time+'"/>');
      }
      add('</g>');
      const z=r.last;
      if(!coincident)endMark(id,radius(r));
      if(r.trackEnd)
        line(x(z.time),top,x(z.time),bottom,c.axis,.95,'stroke-dasharray="3 3" data-motion-terminal="'+id+'" data-time="'+z.time+'" data-boundary="'+r.trackEnd.end+'"');
    }

    const sharedRadius=coincident?Math.SQRT2*(Math.max(radius(q.records.current),radius(q.records.reference))+1.8):0;
    if(coincident){
      endMark('current',radius(q.records.current));
      endMark('reference',sharedRadius,true);
    }

    const rowY=bottom+(portrait?42:49), panelY=rowY;
    rect(15,panelY,W-30,(portrait?65:60)+pairExtra+slopeExtra,7,'#f6fafb','stroke="'+c.rim+'" data-motion-readout="true"');
    let readVoice;
    if(a?.ok){
      const record=a.record,ink=pal[record].ink;
      // The readout strings and their wrapping were determined before the viewBox.
      for(const [i,[t,z]] of [[a.t1,a.value1],[a.t2,a.value2]].entries()){
        const xx=x(t),yy=y(z);
        line(xx,yy,xx,bottom,ink,1.0,'stroke-dasharray="1.8 3.1"');
        // A B-probe exactly on the shared endpoint must not place its
        // white-filled diamond across the circle. The already drawn
        // concentric outline and this probe keep one physical center;
        // the existing projection line and readout still identify selection.
        const sharedProbe=!!(coincident&&record==='reference'&&t===bEnd.time&&z===bEnd[q.mode]);
        dot(xx,yy,sharedProbe?sharedRadius:5,record,'data-motion-probe="'+(i===0?'t1':'t2')+'" data-value="'+z+'" data-time="'+t+'"',true,sharedProbe);
      }
      text(23,panelY+18,pairWrap?pair1:pairText,pairSize,c.quiet,720,'start','data-motion-sample-pair="true"');
      if(pairWrap)text(23,panelY+18+pairExtra,'→   '+pair2,pairSize,c.quiet,720,'start','data-motion-sample-pair-next="true"');
      text(23,panelY+32+pairExtra,'Δ'+symbol+' '+signed(a.delta)+' '+vUnit+'  ÷  Δt '+timeWord(a.dt),
        portrait?10.6:12,c.quiet,680,'start','data-motion-probe-delta="'+a.delta+'" data-motion-probe-dt="'+a.dt+'"');
      text(23,panelY+(portrait?53:51)+pairExtra,slopeLabel,labelSize,c.ink,740);
      text(W-23,panelY+(portrait?53:51)+pairExtra+slopeExtra,slopeValue,slopeSize,ink,780,'end',
        'data-motion-slope="'+a.slope+'" data-slope-kind="'+a.slopeKind+'" data-slope-unit="'+a.slopeUnit+'"');
      readVoice=pal[record].name+'，'+reading(a.t1,a.value1)+'，'+reading(a.t2,a.value2)+'。'+slopeLabel+'，'+slopeValue+'。';
    }else{
      const hint=a?.reason==='out-of-record'?'选点超出了该条记录，不给斜率。':
        a?.reason==='time-order'?'第二个时刻必须晚于第一个。':
        a?.reason==='time-resolution'?'两个时刻离得太近，请拉开再读。':
        a?.reason==='velocity-resolution'?'速度差未能分辨，不能判为零加速度。':
        a?.reason==='no-record'?'这组还没有有效记录。':
        a?.reason==='bad-time'?'请填两个有效的时间。':
        isV?'选两个时刻，计算速度变化除以经过时间。':'选两个时刻，比较位置变化。';
      text(23,panelY+(portrait?36:34),hint,portrait?12.4:14.1,c.quiet,700,'start',
        'data-motion-probe-state="'+(a?.reason??'idle')+'"');
      readVoice=hint;
    }
    const theory=theoryText;
    if(theory){
      text(17,H-16-theoryExtra,theoryLabel,theoryLabelSize,c.quiet,710,'start','data-motion-theory-label="true"');
      text(W-17,H-16,theory,theorySize,c.ink,720,'end','data-motion-theory="true"');
    }
    add('</g>');
    svg.setAttribute('aria-label',chartTitle+'。数字模拟，'+(isV?'纵轴是有符号速度，已标出零线。':
      '位置从轨道左端量，向右为正。')+ids.map(id=>claim[id]??'').join('')+readVoice+(theory?'理论净力除以质量：'+theory+'。':''));
    svg.innerHTML=out.join('');
  }
  return Object.freeze({model,read,render});
});
