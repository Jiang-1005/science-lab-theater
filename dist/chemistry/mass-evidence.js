/* 质量守恒 · 同一个秤示数纵标。只画 MassCore 的已求解快照，不是实物操作指导。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.MassEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function massEvidence(){
  'use strict';
  const instances=new WeakMap();
  let count=0;
  const c={panel:'#fbfefd',ink:'#183a38',muted:'#496661',guide:'#cfdfd8',rim:'#c2d8ce',
    tare:'#aebdbe',solid:'#a6d9c1',gas:'#b6dfed',outside:'#f6ddad',copper:'#75430a',moss:'#226752'};
  const roles=[['retained','假设气体全在秤上','留界'],['open','气体可离开秤盘','可逸']];
  const nn=n=>Number.isFinite(n)&&n>=0;
  const near=(a,b)=>Math.abs(a-b)<=32*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b),Number.MIN_VALUE);
  const equalMass=(a,b)=>Math.abs(a-b)<=32*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const xy=n=>Number(n.toFixed(9));
  const phaseText={ready:'开始前 · 尚未反应',partial:'进行中 · 当前模型读数（未完成）',
    'no-reaction':'未发生反应 · 没有生成 CO₂',complete:'演示完成 · 秤示数与边界',waiting:'进行中 · 等待当前读数'};
  const massText=n=>n>0&&n<.001?'＜0.001':n.toFixed(3);
  const formatTick=new Intl.NumberFormat('en-US',{maximumFractionDigits:7,useGrouping:false});

  // Recover the non-gas subtotal from its own model components instead
  // of subtracting a large rounded container reading. A valid positive
  // trace can survive even when the public total has rounded to tare.
  function nonGasMass(result){
    const r=result.remaining,p=result.products,
      quantities=[r?.bicarbonate,r?.acid,p?.acetate,p?.water];
    if(!quantities.every(nn))return undefined; // legacy partial view inputs
    return (quantities[0]*84+quantities[1]*60+quantities[2]*82+quantities[3]*18)/1000;
  }
  function column(q,start,tare,gas,fromModel,fromSpecies){
    if(!q||![q.onScale,q.escaped,q.accounted].every(nn))return null;
    if(!equalMass(q.onScale+q.escaped,q.accounted)||!equalMass(q.accounted,start)||
       !equalMass(q.onScale,start-q.escaped)||(q.escaped>gas&&!near(q.escaped,gas)))return null;
    const retainedGas=fromModel===undefined?Math.max(0,gas-q.escaped):fromModel;
    if(!nn(retainedGas)||!equalMass(retainedGas+q.escaped,gas))return null;
    const difference=q.onScale-tare-retainedGas;
    if(difference<0&&!equalMass(q.onScale,tare+retainedGas))return null;
    const other=fromSpecies===undefined?Math.max(0,difference):fromSpecies;
    if(!nn(other)||!equalMass(tare+other+retainedGas,q.onScale))return null;
    const values=[q.onScale,q.escaped,q.accounted];
    const [a,b,t]=values.map(v=>Math.round(Number(v.toFixed(3))*1000));
    return {onScale:q.onScale,escaped:q.escaped,accounted:q.accounted,tare,other,
      retainedGas,approximation:a+b!==t||values.some(v=>v>0&&v<.001)};
  }
  // The controller's progress may arrive ahead or behind its snapshot.
  // Never show a more complete snapshot than the controller requested.
  function model(result,{showTotals=true,progress}={}){
    const bad={ok:false,status:'invalid'};
    if(!result||result.ok!==true||!nn(result.before)||!nn(result.gasProduced)||
       !nn(result.params?.tare)||result.params.tare>result.before)return bad;
    const nonGas=nonGasMass(result);
    const retained=column(result.retained,result.before,result.params.tare,result.gasProduced,undefined,nonGas);
    const open=column(result.open,result.before,result.params.tare,result.gasProduced,result.openGasRetained,nonGas);
    if(!retained||retained.escaped!==0||!open)return bad;
    for(const t of [result.progress,progress])if(t!==undefined&&(!nn(t)||t>1))return bad;
    const phase=result.status??((result.progress??progress??1)<1?'partial':'complete');
    if(!['ready','partial','complete','no-reaction'].includes(phase))return bad;
    if((phase==='ready'||phase==='no-reaction')&&result.gasProduced>0)return bad;
    const p=result.progress;
    const stale=Number.isFinite(progress)&&phase!=='no-reaction'&&
      ((Number.isFinite(p)&&!near(p,progress))||
       (phase==='complete'&&progress<1)||(phase==='ready'&&progress>0));
    const running=phase==='partial'||stale;
    const n=result.before,base=n>0?n:1;
    const ideal=base*1.08/4,power=10**Math.floor(Math.log10(ideal));
    const unit=[1,2,2.5,5,10].find(i=>i*power>=ideal)??10;
    const tick=unit*power,scaleTop=Math.ceil(base*1.055/tick)*tick;
    if(!Number.isFinite(tick)||tick<=0||!Number.isFinite(scaleTop)||scaleTop<=0)return bad;
    return {ok:true,status:running?'running':'ready',phase:stale?'waiting':phase,
      revealed:showTotals===true&&!stale,waiting:stale,before:n,scaleTop,tick,
      result:stale?null:{retained,open},gasProduced:stale?null:result.gasProduced};
  }

  function render(svg,{result,showTotals=true,progress}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const q=model(result,{showTotals,progress});
    const cw=svg.clientWidth||820,ch=svg.clientHeight||0;
    const narrow=cw<570||(ch>0&&cw/ch<1.43);
    const W=narrow?338:Math.max(690,Math.min(920,Math.round(ch?322*cw/ch:780)));
    const H=narrow?(q.revealed?391:303):322;
    const old=instances.get(svg),id=old?.id||'mass-boundary-'+(++count)+'-';
    const key=[W,H,q.status,q.phase,q.revealed];
    if(old?.result===result&&Object.isFrozen(result)&&Object.isFrozen(result?.retained)&&
       Object.isFrozen(result?.open)&&key.every((v,i)=>v===old.key[i]))return;
    instances.set(svg,{id,result,key});
    for(const [name,value] of Object.entries({viewBox:'0 0 '+W+' '+H,
      preserveAspectRatio:'xMidYMid meet',role:'img','data-mass-status':q.status,
      'data-mass-phase':q.phase??'invalid','data-mass-revealed':String(q.revealed===true),
      'data-mass-domain':q.ok?'0 '+q.scaleTop:'','data-mass-layout':narrow?'portrait':'wide'}))
      svg.setAttribute(name,String(value));

    const parts=[],add=s=>parts.push(s);
    const ref=s=>'url(#'+id+s+')';
    const attrs=(x,y,w,h)=>'x="'+xy(x)+'" y="'+xy(y)+'" width="'+xy(w)+'" height="'+xy(h)+'"';
    const box=(x,y,w,h,r,fill,tail='')=>add('<rect '+attrs(x,y,w,h)+' rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    const line=(x,y,z,u,stroke,size=1,tail='')=>add('<line x1="'+xy(x)+'" y1="'+xy(y)+'" x2="'+xy(z)+'" y2="'+xy(u)+'" stroke="'+stroke+'" stroke-width="'+size+'" '+tail+'/>');
    const label=(x,y,s,size=13,fill=c.ink,weight=600,anchor='start',tail='')=>
      add('<text x="'+xy(x)+'" y="'+xy(y)+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" '+tail+'>'+esc(s)+'</text>');
    const stripe=(x,y,w,h,kind,tail='')=>box(x,y,w,h,0,ref(kind),tail);
    const datum=(role,value)=>'data-mass-role="'+role+'" data-value="'+value+'"';
    add('<defs><linearGradient id="'+id+'paper" x2="100%" y2="100%"><stop stop-color="#fbfefd"/><stop offset="1" stop-color="#e6f2ed"/></linearGradient>'+
      '<pattern id="'+id+'tare" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="'+c.tare+'"/><path d="M0 5.5H6" stroke="#8b9f9f" stroke-width=".65"/></pattern>'+
      '<linearGradient id="'+id+'solid" x2="100%" y2="0%"><stop stop-color="'+c.solid+'"/><stop offset="1" stop-color="#83c8a9"/></linearGradient>'+
      '<pattern id="'+id+'gas" patternUnits="userSpaceOnUse" width="7" height="7"><rect width="7" height="7" fill="'+c.gas+'"/><circle cx="3.5" cy="3.5" r="1.1" fill="#4b7885"/></pattern>'+
      '<pattern id="'+id+'outside" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(35)"><rect width="5" height="5" fill="'+c.outside+'"/><path d="M1 0V5" stroke="#8e591c" stroke-width="1.05"/></pattern></defs>');
    add('<g aria-hidden="true" pointer-events="none" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">');
    box(0,0,W,H,13,ref('paper'));
    if(!q.ok){
      svg.setAttribute('aria-label','没有可用的质量读数。');
      label(W/2,H/2,'没有可用的质量读数',18,c.muted,700,'middle');
      add('</g>');svg.innerHTML=parts.join('');return;
    }
    const live=q.result,trace=!!(live&&live.retained.other>0&&live.retained.other<.001&&near(live.retained.other,live.open.other));
    const voice=phaseText[q.phase]+'。初始质量 '+massText(q.before)+' 克，纵标从零开始。'+
      (live?roles.map(([k,title])=>title+'，秤内 '+massText(live[k].onScale)+' 克'+
      (q.revealed?'，秤外 CO₂ '+massText(live[k].escaped)+' 克，合计 '+massText(live[k].accounted)+' 克。':'。')).join(''):'尚无当前秤示数。')+
      (trace?'两秤均有非气体微量，低于 0.001 克，按比例极细的条带不代表零。':'');
    svg.setAttribute('aria-label',voice);

    const left=narrow?45:52,right=narrow?W-17:W-285,span=right-left,mid=(left+right)/2;
    const floor=narrow?233:246,top=narrow?100:97,scaleH=floor-top;
    const axis=m=>floor-m/q.scaleTop*scaleH;
    const cx=[left+span*.257,left+span*.75],barW=Math.min(83,span*.229);
    box(9,8,W-18,25,8,'#fbfefd','stroke="'+c.rim+'"');
    label(narrow?19:21,26,phaseText[q.phase],narrow?12:13,c.moss,730,'start','data-mass-phase-label="true"');
    label(W-19,26,'g · 共用纵标',narrow?11:12,c.muted,640,'end');

    const gridTicks=Math.round(q.scaleTop/q.tick);
    for(let i=0;i<=gridTicks;i++){
      const g=i*q.tick,y=axis(g);
      line(left-4,y,right,y,i?c.guide:'#658984',i?1:1.3,'data-mass-tick="'+g+'"');
      label(left-8,y+4,formatTick.format(g),11.5,c.muted,600,'end');
    }
    line(left,floor,left,top,'#658984',1.25,'data-mass-axis="g"');

    function bar(b,key,x){
      if(!b)return;
      const start=x-barW/2;
      const mark=(from,g,kind,name)=>{
        if(!(g>0))return;
        // True linear height; never inflate a thin gas band to a pixel minimum.
        stripe(start,axis(from+g),barW,g/q.scaleTop*scaleH,kind,'data-mass-component="'+key+'-'+name+'" data-value="'+g+'"');
      };
      add('<g '+datum(key+'-on',b.onScale)+'>');
      mark(0,b.tare,'tare','tare');
      mark(b.tare,b.other,'solid','non-gas');
      mark(b.tare+b.other,b.retainedGas,'gas','retained-CO2');
      const onY=axis(b.onScale);
      add('<path d="M'+xy(start)+' '+floor+'V'+xy(onY)+'H'+xy(start+barW)+'V'+floor+'Z" fill="none" stroke="'+c.moss+'" stroke-width="1.25" data-on-scale-outline="'+key+'"/>');
      add('</g>');
      if(b.escaped>0)stripe(start,axis(b.accounted),barW,b.escaped/q.scaleTop*scaleH,'outside',datum(key+'-out',b.escaped));
      // On-scale cap reads in monochrome and marks the actual y even for thin bands.
      line(start-3,onY,start+barW+3,onY,c.moss,1.1,'data-on-scale-line="'+key+'"');
    }
    roles.forEach(([k],i)=>bar(live?.[k],k,cx[i]));

    const startY=axis(q.before);
    line(left-3,startY,right+2,startY,'#335c59',1.45,'stroke-dasharray="4 4" '+datum('before',q.before));
    const startNote='初始 '+massText(q.before)+' g',startNoteW=narrow?113:125;
    const noteY=Math.min(floor-10,Math.max(top-4,startY-3));
    box(mid-startNoteW/2,noteY-16,startNoteW,17,4,'#f8fdfa','stroke="'+c.rim+'" stroke-width=".65"');
    label(mid,noteY-3,startNote,narrow?10.2:11.5,c.ink,660,'middle','data-mass-before-label="true"');

    roles.forEach(([k,s],i)=>{
      const x=cx[i],b=live?.[k];
      label(x,54,s,narrow?12:14,c.muted,720,'middle');
      if(b)add('<text x="'+xy(x)+'" y="82" font-size="'+(narrow?25:31)+'" font-weight="800" text-anchor="middle" fill="'+c.ink+'" data-mass-reading="'+k+'" data-value="'+b.onScale+'">'+esc(massText(b.onScale))+'<tspan dx="3" font-size="'+(narrow?12:14)+'" font-weight="680"> g</tspan></text>');
      else label(x,80,'待读数',19,c.muted,700,'middle');
    });
    // Do not magnify a sub-pixel band into a false quantity. Reuse the
    // chart note line to distinguish an actual trace from absent material.
    const noGas=q.gasProduced===0;
    if(noGas||trace)label(mid,narrow?253:267,[noGas?'CO₂ 生成量为 0':'',trace?'非气体微量（＜0.001 g）':''].filter(Boolean).join(' · '),
      narrow?11:12,c.muted,680,'middle',(noGas?'data-mass-no-gas="true" ':'')+
      (trace?'data-mass-non-gas-trace="true" data-value="'+live.retained.other+'"':''));

    const legend=[['tare','容器基重'],['solid','秤内非气体'],['gas','秤内 CO₂'],['outside','秤外 CO₂']];
    legend.forEach(([kind,name],i)=>{
      const x=narrow?22+(i%2)*155:20+i*((right-23)/4),y=narrow?263+Math.floor(i/2)*17:280;
      stripe(x,y,15,10,kind,'stroke="#718d83" stroke-width=".55" data-mass-key="'+kind+'"');
      label(x+21,y+9,name,narrow?10.9:Math.min(12.5,right/40),c.ink,650);
    });

    if(q.revealed){
      const pad=12,x=narrow?10:right+14,y=narrow?303:46,w=W-x-10,h=narrow?80:236;
      const leftNum=x+w*(narrow?.344:.329),second=x+w*(narrow?.61:.601),total=x+w*.874;
      box(x,y,w,h,10,c.panel,'stroke="'+c.rim+'" data-mass-ledger="true"');
      if(!narrow){
        label(x+pad,y+27,'把秤外的质量找回来',16,c.ink,760);
        label(x+pad,y+49,'秤内＋秤外，与初始值比较（g）',12,c.muted,610);
      }
      const head=y+(narrow?16:75);
      for(const [xi,t] of [[leftNum,'秤内'],[second,'秤外 CO₂'],[total,'合计']])
        label(xi,head,t,narrow?10.9:11.8,c.muted,630,'middle');
      line(x+pad,head+6,x+w-pad,head+6,c.guide);
      for(const [i,[k,,name]] of roles.entries()){
        const r=live[k],yy=head+(narrow?23:37)+i*(narrow?22:44);
        add('<g data-mass-ledger-row="'+k+'">');
        label(x+pad,yy,name,13,c.ink,740);
        for(const [pos,n,part] of [[leftNum,r.onScale,'on'],[second,r.escaped,'out'],[total,r.accounted,'total']])
          label(pos,yy,massText(n),narrow?13.4:13.3,part==='out'?(n>0?c.copper:c.muted):c.ink,part==='total'?800:680,'middle','data-mass-ledger-part="'+part+'" data-value="'+n+'"');
        label((leftNum+second)/2,yy,'+',narrow?12:11,c.muted,670,'middle');
        label((second+total)/2,yy,r.approximation?'≈':'=',narrow?12:11,c.muted,670,'middle','data-mass-relation="'+(r.approximation?'approximate':'exact')+'"');
        add('</g>');
      }
      if(!narrow){
        line(x+pad,y+168,x+w-pad,y+168,c.guide);
        label(x+pad,y+190,live.retained.approximation||live.open.approximation?'显示有舍入，按原值合计。':'秤外气体不在秤示数中。',11.4,c.muted,610);
        label(x+pad,y+210,'“留界”只是模型边界假设。',11.4,c.muted,610);
      }
    }else if(!narrow){
      const x=right+14,w=W-x-10;
      box(x,46,w,236,10,c.panel,'stroke="'+c.rim+'"');
      label(x+15,80,q.waiting?'等待当前快照':'先比较两个秤示数',16,c.ink,765);
      label(x+15,114,q.waiting?'未完成，不显示终态。':'哪一部分不再计入秤示数？',12.5,c.muted,650);
      label(x+15,267,'“留界”只是模型边界假设。',11.5,c.muted,620);
    }
    add('</g>');svg.innerHTML=parts.join('');
  }
  return Object.freeze({model,render});
});
