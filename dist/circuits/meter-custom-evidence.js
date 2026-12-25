/* 电源证据：电动势是参数，端电压是安全上电后的模型结果。
 * 与电压表探针的测量点不同，不把预检、保护动作或开关断开当成观测。 */
(function attach(root,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.MeterCustomEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function create(){
  'use strict';
  const hazards=new Set(['short','conflict','ammeter-across','overload']);
  const c={dark:'#1d414e',muted:'#3e626e',e:'#146657',u:'#165e95',drop:'#875019',
    stop:'#853b27',paper:'#fbfefe',blank:'#e6f0f3',frame:'#c6dde3'};
  const finite=Number.isFinite;
  const bounded=(n,a,b)=>finite(n)&&n>=a&&n<=b;
  const npx=n=>Number(n.toFixed(6));
  const show=(n,d=3)=>n>0&&n<10**-d?'＜'+(10**-d).toFixed(d)+' V':n.toFixed(d)+' V';

  function model(input){
    const s=input?.state??input;
    const q=input?.solution??s?.solution??input?.result;
    if(!q||!bounded(q.volts,1.5,6))return {kind:'invalid',note:'电源数据暂不可用'};
    const E=q.volts;
    const trip=hazards.has(s?.trip)?s.trip:hazards.has(input?.trip)?input.trip:hazards.has(q.safety)?q.safety:null;
    const anyOver=['A','V'].some(k=>q.devices?.[k]?.overload===true||q.devices?.[k]?.status==='overload');
    const closed=q.closed===true;
    const energized=typeof s?.energized==='boolean'?s.energized:
      typeof input?.energized==='boolean'?input.energized:closed&&q.safety==='ok';
    if(trip||(closed&&(anyOver||hazards.has(q.hazard))))
      return {E,kind:'protected',note:'保护已断电 · 未测得端电压'};
    if(!closed)
      return hazards.has(q.hazard)
        ? {E,kind:'preview',note:'这是危险接线预检，不是读数'}
        : {E,kind:'off',note:'开关断开 · 尚无端电压观测'};
    if(!energized||q.safety!=='ok')return {E,kind:'off',note:'未上电 · 没有端电压读数'};
    const source=q.source;
    if(!source||!bounded(source.voltage,-1e-10,E+1e-9)||
      !bounded(source.current,-1e-10,130)||!bounded(source.internalResistance,.05,2))
      return {E,kind:'invalid',note:'电源数据暂不可用'};
    const I=Math.max(0,source.current),U=Math.max(0,Math.min(E,source.voltage));
    const voltsLost=E-U;
    if(Math.abs(voltsLost-I*source.internalResistance)>2e-6)
      return {E,kind:'invalid',note:'电源数据暂不可用'};
    const realLoad=q.load?.connected===true&&I>1e-10;
    const kind=realLoad?'loaded':I<=1e-10?'unloaded':'other-current';
    const name=realLoad?'带载端压 U':kind==='unloaded'?'空载端压 U':'端电压 U';
    const reveal=input?.showResults===true||input?.reveal===true;
    if(!reveal)return {E,kind:'prediction',name,
      note:'先读表盘，再核对电源模型值'};
    const note=realLoad?'这是电源两端的模型值':
      kind==='unloaded'?'空载无电流，端电压等于电动势':'主负载未接，电表支路仍有电流';
    // A valid model result can accompany an invalid placement or reverse
    // meter. It remains a *source* model value, not a correct meter answer.
    return {E,U,I,voltsLost,kind,name,note};
  }

  // Model values only: never mistake a small voltmeter burden for U=E.
  function sourceDigits(E,U){
    if(!finite(E)||!finite(U)||E-U<=1e-10)return 3;
    if(E-U>=.0001&&E.toFixed(3)!==U.toFixed(3))return 3;
    const digits=Math.max(4,Math.min(6,Math.ceil(-Math.log10(E-U))+1));
    return E.toFixed(digits)===U.toFixed(digits)?7:digits;
  }

  function render(svg,input={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const q=model(input),requested=svg.clientWidth||560;
    const W=Math.max(358,Math.min(860,Math.round(requested))),H=137;
    const small=W<430,left=105;
    const rightText=W-11;
    const sourceN=finite(q.E),observed=finite(q.U);
    // Preserve the distinction even for the voltmeter's small burden. Extra
    // decimals are explicitly model values, not claimed meter resolution.
    const digits=sourceDigits(q.E,q.U);
    const right=W-(digits>4?(small?88:112):71);
    const note=q.note, uLabel=q.name||'端电压 U';
    const aria=(sourceN?'电池电动势设定 '+show(q.E,digits)+'。':'')+
      (observed?uLabel+' '+show(q.U,digits)+'。电池内部压降 '+show(q.voltsLost,digits)+'。':'')+note+'。';
    const attrs={viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img','aria-label':aria,
      'data-source-state':q.kind,'data-source-revealed':String(observed)};
    for(const [k,v] of Object.entries(attrs))svg.setAttribute(k,String(v));
    const out=['<title>'+aria+'</title><g font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" text-rendering="optimizeLegibility" style="font-variant-numeric:tabular-nums" aria-hidden="true">'];
    const add=s=>out.push(s);
    const rect=(x,y,w,h,rad,fill,more='')=>
      add('<rect x="'+npx(x)+'" y="'+y+'" width="'+npx(w)+'" height="'+h+'" rx="'+rad+'" fill="'+fill+'" '+more+'/>');
    const line=(x,y,xx,yy,stroke,size=1,more='')=>
      add('<line x1="'+npx(x)+'" y1="'+y+'" x2="'+npx(xx)+'" y2="'+yy+'" stroke="'+stroke+'" stroke-width="'+size+'" '+more+'/>');
    const txt=(x,y,s,size=13,fill=c.dark,weight=660,anchor='start',more='')=>
      add('<text x="'+npx(x)+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" '+more+'>'+s+'</text>');
    rect(1,1,W-2,H-2,10,c.paper,'stroke="'+c.frame+'"');
    txt(11,20,'同一电源的两种量',small?13.8:14.8,c.dark,760);
    txt(W-11,20,'模型值 · 单位 V',12.1,c.muted,620,'end');
    const X=v=>left+v*(right-left)/6;
    function bar(y,label,num,ink,k,active){
      txt(11,y+1,label,small?12.5:13.6,ink,690);
      rect(left,y-11,right-left,13,3,c.blank);
      if(active){
        if(num>0)rect(left,y-11,X(num)-left,13,3,ink,'data-source-bar="'+k+'" data-value="'+num+'"');
        else line(left,y-11,left,y+2,ink,2.2,'data-source-bar="'+k+'" data-value="0"');
        txt(rightText,y+1,show(num,digits),small?(digits>4?11.4:13.75):15.2,ink,760,'end','data-source-value="'+k+'"');
      }else txt(rightText,y+1,'—',14,c.muted,660,'end');
    }
    bar(44,'电动势 E',q.E,c.e,'emf',sourceN);
    bar(72,uLabel,q.U,c.u,'terminal',observed);
    const guide=92;
    line(left,guide,right,guide,'#809fa9',1.05,'data-role="source-scale"');
    for(let i=0;i<=6;i++){
      const x=X(i);
      line(x,guide-2,x,guide+(i%2?2:5),'#587981',i%2?.9:1.2,'data-volt-tick="'+i+'"');
      if(i%2===0)txt(x,guide+16,''+i,11.6,c.muted,620,'middle');
    }
    if(observed){
      txt(10,127,note,small?10.7:12,c.muted,610);
      txt(W-10,127,'内压降 '+show(q.voltsLost,digits),small?12.1:13.5,c.drop,750,'end',
        'data-source-value="drop" data-value="'+q.voltsLost+'"');
    }else txt(11,127,note,small?11.9:13,(q.kind==='protected'||q.kind==='preview')?c.stop:c.muted,680);
    add('</g>');
    svg.innerHTML=out.join('');
  }
  return Object.freeze({render,model,sourceDigits});
});
