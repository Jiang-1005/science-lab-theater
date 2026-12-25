/* 盐水自由实验 · 两杯同尺的质量示意，不是体积或实际液面高度。
 * 渲染守恒核心的已提交快照；动作中的箭头不会先行改写杯量。
 */
(function attach(root,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.SaltCustomEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function make(){
  'use strict';
  const cap=180, finite=Number.isFinite;
  const c={ink:'#1a4149',muted:'#42626d',scale:'#315d68',minor:'#668490',
    cupA:'#146c5d',cupB:'#7e4b16',liquid:'#067aa2',paper:'#faffff',wash:'#e9f5f7'};
  const labels={a:'A 杯',b:'B 杯',stock:'原液',supply:'清水',waste:'杯外'};
  const registry=new WeakMap();
  let count=0;
  const px=v=>Number(v.toFixed(8));
  const close=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
  const pos=v=>finite(v)&&v>=0;
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  const amount=(n,d=2)=>n>0&&n<.01?'＜0.01':n.toFixed(d);
  // Compare the displayed cents, not a second floating-point rounding. A
  // trace label or scientific notation is not an exact displayed hundredth.
  const cent=text=>/^\d+\.\d{2}$/.test(text)?BigInt(text.replace('.','')):null;
  const ratio=(n,d=2)=>n>0&&n*100<10**-d?'＜'+(10**-d).toFixed(d)+'%':(100*n).toFixed(d)+'%';
  function cup(q){
    return q&&['salt','water','mass'].every(k=>pos(q[k]))&&close(q.salt+q.water,q.mass)&&
      (q.mass===0?q.salt===0&&q.water===0&&q.fraction===null:
        pos(q.fraction)&&q.fraction<=1&&close(q.fraction,q.salt/q.mass));
  }
  function valid(s){
    if(!s||s.capacity!==cap||!cup(s.stock)||!(s.stock.mass>0)||
      !cup(s.a)||!cup(s.b)||s.a.mass>cap+1e-8||s.b.mass>cap+1e-8)return false;
    const l=s.ledger;
    if(!l||!pos(l.addedWater)||!cup(l.discarded)||!cup(l.retained))return false;
    for(const k of ['salt','water','mass']){
      const extra=k==='salt'?0:l.addedWater;
      if(!close(s.a[k]+s.b[k],l.retained[k])||!close(l.retained[k]+l.discarded[k],s.stock[k]+extra))return false;
    }
    return true;
  }
  function movement(m){
    if(!m||typeof m.kind!=='string'||!finite(m.amount)||m.amount<0||!finite(m.progress))return null;
    const kind=m.kind.toLowerCase();
    const isCup=k=>k==='a'||k==='b';
    const from=typeof m.from==='string'?m.from.toLowerCase():null;
    const to=typeof m.to==='string'?m.to.toLowerCase():null;
    if(['add-water','addwater','water','add','dilute'].includes(kind)&&(isCup(to)||isCup(from))){
      const target=isCup(to)?to:from;
      return {kind:'addWater',from:'supply',to:target,amount:m.amount,caption:'清水 → '+labels[target]};
    }
    if(['discard','decant','drain','remove'].includes(kind)&&isCup(from))
      return {kind:'discard',from,to:'waste',amount:m.amount,caption:labels[from]+' → 杯外'};
    if(['transfer','pour','exchange'].includes(kind)&&isCup(from)&&isCup(to)&&from!==to)
      return {kind:'transfer',from,to,amount:m.amount,caption:labels[from]+' → '+labels[to]};
    if(['split','prepare','mix'].includes(kind))
      return {kind,from:'stock',to:'both',amount:0,caption:'原液 → A、B 两杯'};
    return null;
  }

  function render(svg,{state,showLedger=false,motion=null,boardSize}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const cw=boardSize?.width??(svg.clientWidth||860),ch=boardSize?.height??(svg.clientHeight||0);
    const aspect=ch>0?cw/ch:cw>=660?2.0:1.13;
    const wide=cw>=645&&aspect>=1.52;
    const H=wide?289:312,W=wide?clamp(Math.round(H*aspect),565,760):clamp(Math.round(H*aspect),360,558);
    const ok=valid(state), reveal=ok&&showLedger===true;
    const attrs={viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-capacity':cap,'data-evidence-state':ok?'valid':'invalid','data-revealed':String(reveal)};
    for(const [k,v] of Object.entries(attrs))svg.setAttribute(k,String(v));
    if(!ok){
      registry.delete(svg);
      svg.setAttribute('aria-label','请先配制并分装盐水');
      svg.setAttribute('data-scale-floor','');svg.setAttribute('data-scale-full','');
      svg.innerHTML='<rect width="100%" height="100%" rx="12" fill="#edf7f8"/><text x="50%" y="50%" text-anchor="middle" fill="#345961" font-size="16" font-family="system-ui, sans-serif">请先配制并分装盐水</text>';
      return;
    }
    const old=registry.get(svg),id=old?.id||'salt-proof-'+(++count)+'-';
    const sceneTop=44,full=68,floor=wide?219:181;
    const ledgerW=wide?clamp(Math.round(W*.37),214,266):W-18;
    const ledgerX=wide?W-ledgerW-8:9;
    const D=wide?ledgerX-11:W,mid=D/2;
    const aX=16+(D-32)/4,bX=D-aX;
    const radius=clamp((bX-aX-56)/2,38,65);
    const yAt=m=>floor-(floor-full)*m/cap;
    const steps=6, yMark=m=>px(yAt(m));
    const lit=movement(motion);
    const affected=key=>!!(lit&&(lit.from===key||lit.to===key||lit.to==='both'));
    const a=state.a,b=state.b,stock=state.stock,ledger=state.ledger;
    const comparable=a.fraction!==null&&b.fraction!==null;
    // Only the core's exact rational comparison may assert equality. Legacy
    // snapshots can compare distinguishable display values, never exact ties.
    const exact=comparable&&['<','=','>'].includes(state.concentrationRelation)?state.concentrationRelation:null;
    const alike=exact==='=';
    const looksAlike=comparable&&ratio(a.fraction)===ratio(b.fraction);
    const relation=!comparable?null:alike?'=':looksAlike?'≈':exact??(a.fraction>b.fraction?'>':'<');
    const alikeSpeak=looksAlike&&exact&&exact!=='='?'两杯显示比例相同到当前精度，实际 A 杯盐的质量分数'+
      (exact==='<'?'低于':'高于')+' B 杯。':alike&&!looksAlike?'两杯的质量分数按模型原值相同；数字分别舍入。':'';
    const cueKey=lit?lit.kind+'/'+lit.from+'/'+lit.to+'/'+lit.amount:'';
    if(Object.isFrozen(state)&&old?.state===state&&old.W===W&&old.H===H&&old.reveal===reveal&&old.cueKey===cueKey)return;
    registry.set(svg,{id,W,H,state,reveal,cueKey});
    const speakCup=(key,q)=>labels[key]+(affected(key)?'上次总质量 ':' ')+amount(q.mass)+' 克'+(reveal?(q.fraction===null?
      '，空杯没有可计算的浓度':'，盐的质量分数 '+ratio(q.fraction)):'');
    const voice=speakCup('a',a)+'。'+speakCup('b',b)+'。同一质量尺，单杯上限 180 克，不是体积刻度。'+
      (lit?'正在操作：'+lit.caption+(lit.amount>0?'，'+amount(lit.amount)+' 克':'')+'。读数在操作结束后更新。':'')+
      (reveal?(lit?'上次总账：初始 ':'总账初始 ')+amount(stock.mass)+' 克，累计加清水 '+amount(ledger.addedWater)+
        ' 克，杯外倒出 '+amount(ledger.discarded.mass)+' 克，杯内 '+amount(ledger.retained.mass)+' 克。'+alikeSpeak:'');
    svg.setAttribute('aria-label',voice);
    svg.setAttribute('data-scale-floor',String(floor));
    svg.setAttribute('data-scale-full',String(full));
    const parts=[],add=s=>parts.push(s),paint=name=>'url(#'+id+name+')';
    const line=(x,y,z,u,stroke,size=1,more='')=>
      add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(u)+'" stroke="'+stroke+'" stroke-width="'+size+'" '+more+'/>');
    const box=(x,y,w,h,r,fill,more='')=>
      add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+fill+'" '+more+'/>');
    const dot=(x,y,r,fill,more='')=>add('<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+r+'" fill="'+fill+'" '+more+'/>');
    const text=(x,y,t,size=14,fill=c.ink,weight=650,anchor='middle',more='')=>
      add('<text x="'+px(x)+'" y="'+px(y)+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" '+more+'>'+t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</text>');
    function shade(name,colors,vertical=false){
      add('<linearGradient id="'+id+name+'" x2="'+(vertical?'0%':'100%')+'" y2="'+(vertical?'100%':'0%')+'">');
      colors.forEach((s,i)=>add('<stop offset="'+i/(colors.length-1)+'" stop-color="'+s+'"/>'));
      add('</linearGradient>');
    }
    const bottomEdge=floor+5, glassTop=full-6;
    const rimRadius=radius+3;
    const inside=x=>'M'+px(x-radius)+' '+full+'V'+(floor-4)+'Q'+px(x-radius)+' '+floor+' '+px(x-radius+5)+' '+floor+
      'H'+px(x+radius-5)+'Q'+px(x+radius)+' '+floor+' '+px(x+radius)+' '+(floor-4)+'V'+full+'Z';
    add('<defs>');
    shade('cloud',['#edf7f9','#faffff','#e6f2f4'],true);
    shade('liquid',['#b2eafb','#8dd7ed','#5cb7d8'],true);
    shade('glass',['#c4e3eb','#f4fcfd','#fbfeff','#dceff3','#aecfd9']);
    shade('glassrim',['#91b8c4','#f0fcfc','#a1c5ce'],true);
    for(const [k,x] of [['a',aX],['b',bX]])
      add('<clipPath id="'+id+k+'" clipPathUnits="userSpaceOnUse"><path d="'+inside(x)+'"/></clipPath>');
    add('</defs><g aria-hidden="true" pointer-events="none" stroke-linejoin="round" stroke-linecap="round" '+
      'font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">');
    box(0,0,W,H,11,paint('cloud'));
    line(15,bottomEdge,D-15,bottomEdge,'#c4dce2',1.35);
    if(lit){
      const lineColor=lit.to==='waste'?c.cupB:lit.from==='supply'?c.cupA:c.scale;
      box(mid-113,4,226,24,8,'#faffff','stroke="#c6dde1"');
      text(mid,20,lit.caption+(lit.amount>0?' · '+amount(lit.amount)+' g':''),13.7,lineColor,730,'middle',
        'data-motion="'+lit.kind+'" data-from="'+lit.from+'" data-to="'+lit.to+'"');
    }else text(mid,20,'质量示意 · 非体积刻度',13.7,c.muted,670);

    function vessel(q,key,x){
      const glow=affected(key), stamp=glow?'上次 ':'', time=' data-reading-frame="'+(glow?'last':'settled')+'"';
      const tint=c[key==='a'?'cupA':'cupB'];
      add('<g data-cup="'+key+'" data-mass="'+q.mass+'">');
      if(glow)box(x-rimRadius-5,glassTop-4,2*rimRadius+10,bottomEdge-glassTop+8,13,
        lit.from===key?'#e5f2f4':'#e3f5eb','stroke="'+tint+'" stroke-width="1.6" stroke-dasharray="'+(lit.from===key?'4 3':'none')+'" data-motion-highlight="'+(lit.from===key?'from':'to')+'"');
      add('<ellipse cx="'+px(x)+'" cy="'+(bottomEdge+1)+'" rx="'+px(radius+10)+'" ry="4.4" fill="#82b1be" opacity=".25"/>');
      box(x-rimRadius,glassTop,2*rimRadius,bottomEdge-glassTop,8,paint('glass'),'data-cup-outline="'+key+'" stroke="#729ba9" stroke-width="1.5"');
      box(x-radius,full,2*radius,floor-full,4,'#f5fcfd','stroke="#9ac0cb" stroke-width=".9"');
      if(q.mass>0){
        const g=yMark(Math.min(cap,q.mass)),h=px(floor-g);
        add('<g clip-path="'+paint(key)+'">');
        box(x-radius,g,2*radius,h,0,paint('liquid'),'data-liquid="'+key+'" data-mass="'+q.mass+'"');
        // A level marker has constant line weight for legibility, but its y
        // is always the actual mass; a 0.001 g sample is never inflated.
        line(x-radius,g,x+radius,g,c.liquid,1.9,'data-role="level"');
        add('</g>');
      } else line(x-radius+1,floor,x+radius-1,floor,'#7795a1',1.25,'data-role="empty-bottom"');
      for(let i=1;i<steps;i++){
        const y=yMark(i*cap/steps),z=key==='a'?x+radius:x-radius;
        const inward=key==='a'?-1:1;
        line(z,y,z+inward*7.3,y,c.scale,1.2, 'data-cup-tick="'+i*cap/steps+'"');
      }
      line(x-radius+6,full+7,x-radius+6,floor-7,'#feffff',3.1,'stroke-opacity=".74"');
      line(x+radius-4,full+8,x+radius-4,floor-7,'#f3feff',1.5,'stroke-opacity=".62"');
      box(x-rimRadius-1,glassTop-2,2*rimRadius+2,5.1,2,paint('glassrim'),'stroke="#8cb1bf" stroke-width=".95"');
      line(x-radius+4,glassTop-1,x+radius-4,glassTop-1,'#faffff',1.1);
      line(x-radius+5,floor+2,x+radius-5,floor+2,'#f8ffff',1.25);
      const mass=amount(q.mass)+' g';
      dot(x-radius+7,sceneTop-1,10,tint);
      text(x-radius+7,sceneTop+4,key.toUpperCase(),13.3,'#fff',800);
      // The landscape ledger narrows the scene's inner columns. Reserve
      // the badge plus a four-unit gutter instead of centering stale mass over it.
      const separate=glow&&wide;
      text(separate?x-radius+21:x+6,sceneTop+4,stamp+mass,glow?12.8:mass.length>9?14:16,tint,780,
        separate?'start':'middle','data-cup-reading="'+key+'"'+time);
      if(reveal){
        if(q.fraction===null){
          box(x-54,floor+12,108,24,8,'#f8fbfc','stroke="#d3e3e6"');
          text(x,floor+28,stamp+'空杯 · 无浓度',glow?11.3:12.6,c.muted,700,'middle','data-cup-result="'+key+'"'+time);
        }else{
          const v=ratio(q.fraction);
          box(x-54,floor+12,108,24,8,'#e9f8f6','stroke="#bedfda"');
          text(x,floor+28,stamp+'盐占 '+v,glow?12.2:14.5,c.cupA,780,'middle','data-cup-result="'+key+'"'+time);
        }
      }else if(q.mass===0)text(x,floor+27,glow?'上次为空杯':'空杯',13.4,c.muted,690);
      add('</g>');
    }
    vessel(a,'a',aX);vessel(b,'b',bX);
    // Between the vessels, separate from either contents: this is a shared
    // linear weighing rule, so changing concentration doesn't change height.
    text(mid,54,'g',12.5,c.scale,750);
    add('<g data-mass-axis="true">');
    for(let i=0;i<=steps;i++){
      const m=i*cap/steps,y=yMark(m);
      line(mid-23,y,mid-16,y,c.scale,1.5,'data-major-g="'+m+'"');
      line(mid+16,y,mid+23,y,c.scale,1.5);
      text(mid,y+4.25,String(m),12.8,c.scale,700);
    }
    add('</g>');
    if(reveal&&relation){
      dot(mid,floor+24,12,'#fcffff','stroke="#bfdadd"');
      text(mid,floor+29,relation,16,c.scale,760,'middle','data-concentration-relation="'+(alike?'same':looksAlike?'similar':'different')+'"'+
        (exact?' data-concentration-order="'+({'=':'equal','<':'a-lower','>':'a-higher'})[exact]+'"':''));
    }

    if(reveal){
      const y=wide?61:226,h=wide?190:79;
      const rows=[
        ['mass','总量',stock.mass,ledger.addedWater,ledger.discarded.mass,ledger.retained.mass],
        ['salt','盐',stock.salt,0,ledger.discarded.salt,ledger.retained.salt],
        ['water','水',stock.water,ledger.addedWater,ledger.discarded.water,ledger.retained.water]
      ];
      add('<g data-ledger="true" data-reading-frame="'+(lit?'last':'settled')+'">');
      box(ledgerX,y,ledgerW,h,9,c.paper,'stroke="#c3dde2"');
      const headY=y+(wide?45:15);
      const rowH=wide?34:17.1;
      const x0=ledgerX+11,pad=wide?42:57,step=(ledgerW-pad-6)/4;
      if(wide)text(ledgerX+12,y+21,lit?'上次总账 / g':'守恒账 / g',14.4,c.ink,760,'start');
      else text(x0,headY,lit?'上次 / g':'守恒 / g',11.7,c.ink,750,'start');
      for(const [i,t] of ['初始','补水','杯外','杯内'].entries())
        text(ledgerX+pad+step*(i+.53),headY,t,12.6,c.muted,720);
      line(ledgerX+7,headY+5,ledgerX+ledgerW-7,headY+5,'#d1e4e8',1);
      let approx=false;
      for(const [i,[key,name,...vals]] of rows.entries()){
        const ry=headY+rowH*(i+1);
        // Rounded source values can disagree by a hundredth; the visual
        // ledger is an input/output table, not a made-up exact rounded equation.
        const shown=vals.map(v=>amount(v));
        const cents=shown.map(cent);
        if(cents.includes(null)||cents[0]+cents[1]-cents[2]!==cents[3])approx=true;
        add('<g data-ledger-row="'+key+'">');
        text(x0,ry,name,13.1,c.ink,720,'start');
        for(const [j,v] of vals.entries()){
          const s=shown[j],x=ledgerX+pad+step*(j+.53);
          text(x,ry,s,s.length>7?11.4:13,j===3?c.cupA:c.ink,j===3?740:610,'middle',
            'data-ledger-column="'+['initial','added','discarded','retained'][j]+'" data-value="'+v+'"');
        }
        add('</g>');
        if(i!==2)line(ledgerX+8,ry+(wide?8:3.6),ledgerX+ledgerW-8,ry+(wide?8:3.6),'#dfedf0',.9);
      }
      if(wide)text(ledgerX+12,y+h-11,approx?'守恒按原值；表格保留两位小数。':'初始＋补水－杯外＝杯内',11.15,c.muted,580,'start');
      else if(approx)text(ledgerX+ledgerW-3,H-2,'显示值保留两位小数',9.8,c.muted,610,'end');
      if(approx)svg.setAttribute('aria-label',voice+'守恒按原值核算，显示值已舍入。');
      add('</g>');
    } else if(wide){
      box(ledgerX,61,ledgerW,156,9,'#f8fdfd','stroke="#cfdee2"');
      text(ledgerX+ledgerW/2,104,'两杯共用一把质量尺',15.4,c.ink,740);
      text(ledgerX+ledgerW/2,147,'180 g',25,c.scale,760);
      text(ledgerX+ledgerW/2,176,'单杯上限',12.7,c.muted,610);
    }
    add('</g>');
    svg.innerHTML=parts.join('');
  }
  return Object.freeze({render});
});
