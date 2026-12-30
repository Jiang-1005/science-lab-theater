/* 液体压强正视读数。仅投影 PressureCore；高度距槽底，深度距实时液面。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.PressureEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function pressureEvidence(){
  'use strict';
  const range=3000,tank=18;
  const count=30,cache=new WeakMap();
  let sequence=0;
  const c={ink:'#153b49',muted:'#446571',edge:'#b6d0d8',axis:'#466e7d',water:'#206988',
    guide:'#cedee4',paper:'#fbfeff',dry:'#405863',trip:'#8c3d12'};
  const pal={a:{solid:'#904a0a',light:'#fff1de'},b:{solid:'#125a80',light:'#e5f3fb'}};
  const keys=['a','b'];
  const nn=(n)=>Number.isFinite(n)&&n>=0;
  const equal=(a,b)=>Math.abs(a-b)<=64*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b));
  // Keep the 0.1 Pa visual reading on the same decimal rule as the physical LCD.
  const readingTenth=n=>Math.round(n*10+1e-10)/10;
  function shown(n,digits){
    const v=digits===1?readingTenth(n):Number(n.toFixed(digits));
    return (n===v?'':'≈')+v;
  }
  const cm=n=>!nn(n)?'—':n>0&&n<.01?'＜0.01':shown(n,2);
  const pa=(n,{status,rangeRelation}={})=>{
    if(!nn(n))return '—';
    if(n===range&&status==='overrange')return '＞3000';
    if(n===range&&rangeRelation==='below')return '＜3000';
    if(n>0&&n<.1)return '＜0.1';
    if(n!==range&&readingTenth(n)===range)return n>range?'＞3000':'＜3000';
    return shown(n,1);
  };
  const labelDepth=n=>{const v=cm(n);return 'h '+(/^[≈＜]/.test(v)?v:'= '+v)+' cm';};
  const round=n=>Number(n.toFixed(10));
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

  function toProbe(p,params,key,showTheory,rangeRelation){
    if(!p||!nn(p.height)||p.height>tank||!nn(p.angle)||p.angle>=360||p.height!==params[key+'Height']||
       p.angle!==params[key+'Angle'])return null;
    const h=p.height,L=params.level,d=p.depth,a=p.physicalPa,r=p.readingPa;
    switch(p.status){
      case 'dry':
        if((h<L&&!equal(h,L))||d!==null||a!==null||r!==null)return null;
        break;
      case 'surface':
        if(!equal(h,L)||d!==0||a!==0||r!==0)return null;
        break;
      case 'reading':
      case 'overrange':
        if((h>L&&!equal(h,L))||!nn(d)||d<=0||!equal(d,L-h)||!nn(a)||a<=0)return null;
        if(p.status==='reading'&&(!nn(r)||r<=0||r>range||!equal(r,a)))return null;
        if(p.status==='overrange'&&(r!==null||a<range))return null;
        break;
      default:return null;
    }
    let text,detail;
    if(p.status==='dry'){text='取压点未浸液';detail='无液体读数';}
    else if(p.status==='surface'){text='0';detail='在液面 · h = 0 cm';}
    else if(p.status==='overrange'){text='超量程';detail=labelDepth(d);}
    else {text=pa(r,{status:p.status,rangeRelation});detail=labelDepth(d);}
    const theory=a===null?null:pa(a,{status:p.status,rangeRelation});
    return {height:h,depth:d,angle:p.angle,status:p.status,readingPa:r,
      valueText:text,detail,theory:showTheory?theory:null};
  }
  function model(result,{showTheory=false}={}){
    const bad={ok:false},params=result?.params;
    if(result?.ok!==true||!params||!nn(params.level)||params.level>tank||
       !nn(params.rho)||params.rho<=0||!nn(params.g)||params.g<=0)return bad;
    const precision=result.precision;
    const a=toProbe(result.probes?.a,params,'a',showTheory===true,precision?.rangeRelation?.a);
    const b=toProbe(result.probes?.b,params,'b',showTheory===true,precision?.rangeRelation?.b);
    if(!a||!b)return bad;
    const order=precision?.depthOrder;
    // Float64 coincidence (or identical two-place labels) alone is no evidence
    // of equal depth. Surface/surface is an exact zero case even on legacy data.
    const sameDepth=order==='equal'||(a.status==='surface'&&b.status==='surface');
    let relation='different',comparison='';
    if(a.depth===null||b.depth===null){
      relation='not-comparable';
      comparison=a.status==='surface'||b.status==='surface'?
        '取压点高于液面时无读数，齐平读 0 Pa。':'取压点高于液面时无液体读数。';
    }else if(sameDepth&&a.status===b.status&&a.readingPa===b.readingPa){
      relation='same';
      if(a.readingPa!==null&&b.readingPa!==null)
        comparison=a.angle===b.angle?'同深 · 读数相同':'同深、朝向不同 · 读数相同';
      else comparison='同深 · 表超量程';
    }else if(a.status===b.status&&a.detail===b.detail&&a.valueText===b.valueText){
      relation='similar';
      const which=order==='a-deeper'?'A 略深 · ':order==='b-deeper'?'B 略深 · ':'';
      comparison=which+(a.readingPa===null?'显示深度相同 · 表超量程':'显示示数相同');
    }
    return {ok:true,level:params.level,probes:{a,b},relation,comparison,revealed:showTheory===true};
  }

  function render(svg,{result,showTheory=false,shape='rectangular'}={}){
    if(!['rectangular','tapered'].includes(shape))return;
    const tapered=shape==='tapered';
    if(!svg||typeof svg.setAttribute!=='function')return;
    const data=model(result,{showTheory});
    const cw=svg.clientWidth||800,ch=svg.clientHeight||0;
    const narrow=cw<600||(ch>0&&cw/ch<1.42);
    const W=narrow?338:Math.max(650,Math.min(905,Math.round(ch?339*cw/ch:760)));
    const H=narrow?(data.revealed?431:400):339;
    const old=cache.get(svg),id=old?.id||'pressure-reading-'+(++sequence)+'-';
    if(old?.result===result&&Object.isFrozen(result)&&Object.isFrozen(result?.params)&&
       Object.isFrozen(result?.probes?.a)&&Object.isFrozen(result?.probes?.b)&&
       old.W===W&&old.H===H&&old.reveal===data.revealed&&old.shape===shape&&old.markup===svg.innerHTML)return;
    const proof={id,result,W,H,reveal:data.revealed,shape,markup:null,aria:null};cache.set(svg,proof);
    if(tapered)svg.setAttribute('data-pressure-vessel-shape',shape);else svg.removeAttribute?.('data-pressure-vessel-shape');
    for(const [k,v] of Object.entries({viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-pressure-status':data.ok?'ready':'invalid','data-pressure-layout':narrow?'portrait':'wide',
      'data-pressure-relation':data.relation??'invalid','data-theory-revealed':String(data.revealed===true),
      'data-pressure-range':data.ok?range:'','data-height-range':data.ok?tank:''}))svg.setAttribute(k,String(v));

    const out=[],add=s=>out.push(s),ref=t=>'url(#'+id+t+')';
    function rect(x,y,w,h,r,fill,tail=''){
      add('<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(w)+'" height="'+round(h)+'" rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    }
    function line(x,y,z,u,paint,width=1,tail=''){
      add('<line x1="'+round(x)+'" y1="'+round(y)+'" x2="'+round(z)+'" y2="'+round(u)+'" stroke="'+paint+'" stroke-width="'+width+'" '+tail+'/>');
    }
    function text(x,y,t,size=14,fill=c.ink,weight=600,anchor='start',tail=''){
      add('<text x="'+round(x)+'" y="'+round(y)+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" '+tail+'>'+esc(t)+'</text>');
    }
    function marker(x,y,r,key,letter=true,tail=''){
      const fill=pal[key].solid;
      if(key==='a')add('<circle cx="'+round(x)+'" cy="'+round(y)+'" r="'+r+'" fill="'+fill+'" stroke="#fafeff" stroke-width="1.5" '+tail+'/>');
      else add('<path d="M'+round(x)+' '+round(y-r)+' '+round(x+r)+' '+round(y)+' '+round(x)+' '+round(y+r)+' '+round(x-r)+' '+round(y)+'Z" fill="'+fill+'" stroke="#fafeff" stroke-width="1.5" '+tail+'/>');
      if(letter)text(x,y+3.6,key.toUpperCase(),10.8,'#fff',800,'middle');
    }
    const heading='<g aria-hidden="true" pointer-events="none" stroke-linecap="round" stroke-linejoin="round" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">';
    if(!data.ok){
      add(heading);
      rect(0,0,W,H,12,c.paper);
      text(W/2,H/2,'没有可用的压强读数',18,c.muted,740,'middle');
      add('</g>');svg.innerHTML=out.join('');
      svg.setAttribute('aria-label','没有可用的压强读数。');return;
    }
    const level=data.level,ps=data.probes;
    const speak=keys.map(k=>k.toUpperCase()+'，距底 '+cm(ps[k].height)+' 厘米，'+
      (ps[k].depth!==null?'距水面 '+cm(ps[k].depth)+' 厘米，':'取压点高于液面，')+
      '朝向 '+ps[k].angle+' 度，'+(ps[k].readingPa!==null?ps[k].valueText+' 帕':(ps[k].status==='dry'?'没有读数':ps[k].valueText+'，没有读数'))+
      (data.revealed&&ps[k].theory!==null?'，模型值 '+ps[k].theory+' 帕。':'。')).join('');
    svg.setAttribute('aria-label',(tapered?'梯形槽，横截面向上连续收窄。':'')+'水面距槽底 '+cm(level)+' 厘米。深度从当时的水面向下量。短箭头表示探头朝向。共用 0 到 3000 帕刻度，每小格 100 帕。'+speak+data.comparison+
      (data.revealed?'模型采用静水压强公式 p 等于液体密度乘重力加速度乘以米为单位的深度。':''));
    const left=39,right=narrow?W-18:Math.round(W*.54)-14,span=right-left;
    const top=narrow?53:59,bottom=narrow?222:303,cmScale=(bottom-top)/tank;
    const yAt=h=>bottom-cmScale*h,ly=yAt(level),middle=(left+right)/2;
    // Same existing donor's transverse linear taper: width at h decreases
    // by 28% from the bottom width at the 18 cm top, not depth or pressure.
    const inset=h=>tapered?span*.14*Math.max(0,Math.min(1,h/tank)):0,
      lAt=h=>left+inset(h),rAt=h=>right-inset(h),
      outline='M'+left+' '+bottom+' L'+round(lAt(tank))+' '+top+' L'+round(rAt(tank))+' '+top+' L'+right+' '+bottom+'Z';
    add('<defs><linearGradient id="'+id+'paper" x2="100%" y2="100%"><stop stop-color="#fbfeff"/><stop offset="1" stop-color="#e7f3f6"/></linearGradient>'+
      '<linearGradient id="'+id+'water" x2="0" y2="100%"><stop stop-color="#dfF1fa"/><stop offset="1" stop-color="#b2d9e8"/></linearGradient>'+
      '<clipPath id="'+id+'tank">'+(tapered?'<path d="'+outline+'"/>':'<rect x="'+left+'" y="'+top+'" width="'+span+'" height="'+(bottom-top)+'" rx="8"/>')+'</clipPath></defs>');
    add(heading);
    rect(0,0,W,H,12,ref('paper'));
    if(tapered)add('<path d="'+outline+'" fill="#fbfeff" stroke="'+c.edge+'" stroke-width="1.3" data-pressure-vessel-outline="tapered"/>');
    else rect(left,top,span,bottom-top,8,'#fbfeff','stroke="'+c.edge+'" stroke-width="1.3"');
    rect(left,ly,span,bottom-ly,0,ref('water'),'clip-path="'+ref('tank')+'" data-pressure-water="true" data-level="'+level+'"');
    text(15,25,'高度尺 · 距槽底（cm）',narrow?12.3:13,c.ink,760);
    text(right,25,'水面距底 '+cm(level)+' cm',12.6,c.water,740,'end','data-pressure-level-label="true"');
    text(15,narrow?39:43,'短箭头：探头朝向',narrow?10.3:11.6,c.muted,655,'start','data-pressure-angle-key="true"');
    for(let i=0;i<=tank;i++){
      const y=yAt(i);
      line(left-(i%3===0?8:4),y,left,y,c.axis,i%3===0?1.3:.75,'data-pressure-height-tick="'+i+'"');
      if(i%3===0){
        text(left-12,y+4,i,11.7,c.muted,620,'end');
        if(i>0&&i<tank)line(lAt(i)+1,y,rAt(i)-1,y,'#b6cfd8',.75,'stroke-opacity=".66" stroke-dasharray="2 4"');
      }
    }
    line(left,bottom,right,bottom,c.axis,1.45,'data-pressure-bottom="true"');
    line(lAt(level),ly,rAt(level),ly,c.water,2.1,'data-pressure-waterline="true" data-level="'+level+'"');
    rect(middle-42,ly-17,84,17,5,'#fbfeff','stroke="#afcdd9" stroke-width=".75"');
    text(middle,ly-5,'深度零点 h = 0',11,c.water,720,'middle','data-pressure-depth-origin="surface"');

    keys.forEach((k,i)=>{
      const s=ps[k],x=left+span*(i===0?.27:.73),y=yAt(s.height),ink=pal[k].solid;
      const dx0=x+(i===0?-1:1)*Math.min(39,span*.154),dx=tapered?Math.max(lAt(Math.max(s.height,level))+4,Math.min(rAt(Math.max(s.height,level))-4,dx0)):dx0;
      if(s.depth!==null){
        add('<g data-depth-arrow="'+k+'" data-depth="'+s.depth+'" data-from-y="'+round(ly)+'" data-to-y="'+round(y)+'">');
        line(dx,y,x+(i===0?-10:10),y,ink,1.05,'stroke-dasharray="2.3 2.6"');
        if(y>ly){
          line(dx,ly,dx,y,ink,1.25,'stroke-dasharray="4 2"');
          const v=Math.min(4,(y-ly)/2.6);
          if(v>.35)add('<path d="M'+round(dx-v)+' '+round(y-v)+' L'+round(dx)+' '+round(y)+' '+round(dx+v)+' '+round(y-v)+'" fill="none" stroke="'+ink+'" stroke-width="1.2"/>');
        }
        line(dx-4,ly,dx+4,ly,ink,1.15);
        if(y>ly)line(dx-4,y,dx+4,y,ink,1.15);
        add('</g>');
      }
      // The arrow is a direction key, not a pressure vector. If its head
      // would run into the rim or floor, put the same glyph on the other
      // side of the marker. The physical tap and the pressure ruler do not move.
      const theta=-s.angle*Math.PI/180,sy=Math.sin(theta),cx=Math.cos(theta),
        art=[8*sy,24*sy,19*sy-3.3*cx,19*sy+3.3*cx],
        low=Math.min(...art),high=Math.max(...art),gutter=2.1,
        tucked=(y+low<top+gutter||y+high>bottom-gutter)&&Math.abs(sy)>=.2,
        along=tucked?-36:0,
        graphicY=Math.max(top+gutter-low-along*sy,Math.min(bottom-gutter-high-along*sy,y));
      add('<g data-pressure-angle="'+k+'" data-degrees="'+s.angle+'" transform="translate('+round(x)+' '+round(graphicY)+') rotate('+round(-s.angle)+')'+
        (tucked?' translate('+along+' 0)':'')+'">'+
        '<path d="M8 0H24 M19 -3.3L24 0 19 3.3" fill="none" stroke="#fafeff" stroke-width="4.15"/>'+
        '<path d="M8 0H24 M19 -3.3L24 0 19 3.3" fill="none" stroke="'+ink+'" stroke-width="1.95"/></g>');
      marker(x,y,10,k,true,'data-pressure-probe="'+k+'" data-height="'+s.height+'" data-y="'+round(y)+'" data-status="'+s.status+'"');
    });

    const pane=narrow?8:right+13,paneW=W-pane-8,paneY=narrow?234:9;
    const paneH=H-paneY-8;
    rect(pane,paneY,paneW,paneH,9,c.paper,'stroke="'+c.edge+'" data-pressure-meters="true"');
    const lx=pane+25,rx=pane+paneW-16,px=p=>lx+(rx-lx)*p/range,mw=rx-lx;
    const scaleY=paneY+(narrow?119:218),labelY=scaleY+19;
    const rowYs=narrow?[paneY+51,paneY+94]:[paneY+93,paneY+168];
    text(pane+13,paneY+(narrow?19:26),'压强计示数',narrow?14:17,c.ink,770);
    text(rx,paneY+(narrow?19:26),'共用 · 每小格 100 Pa',narrow?10.8:12,c.muted,640,'end');
    for(const p of [0,1000,2000,3000]){
      const x=px(p);
      line(x,rowYs[0]+11,x,scaleY,c.guide,1,'stroke-dasharray="2 4"');
    }
    for(let i=0;i<=count;i++){
      const v=i*100,x=px(v),main=i%10===0,mid=i%5===0;
      line(x,scaleY,x,scaleY+(main?7:mid?5:3),c.axis,main?1.35:.85,'data-pressure-tick="'+v+'"');
      if(main)text(x,labelY,v,11.2,c.muted,620,i===0?'middle':i===count?'end':'middle');
    }
    line(lx,scaleY,rx,scaleY,c.axis,1.15,'data-pressure-axis="Pa"');

    keys.forEach((k,i)=>{
      const s=ps[k],y=rowYs[i],dy=y+(narrow?10:15),ink=pal[k].solid,has=s.readingPa!==null;
      marker(pane+19,y-4,9,k);
      text(pane+34,y,s.detail,narrow?11.7:13.4,c.muted,680,'start','data-pressure-depth-label="'+k+'"');
      const valC=has?ink:s.status==='overrange'?c.trip:c.dry;
      if(has)add('<text x="'+rx+'" y="'+y+'" fill="'+valC+'" font-size="'+(narrow?23:33)+'" font-weight="800" text-anchor="end" data-pressure-reading="'+k+'" data-status="'+s.status+'" data-reading-pa="'+s.readingPa+'">'+esc(s.valueText)+'<tspan dx="3" font-size="12" font-weight="680"> Pa</tspan></text>');
      else text(rx,y,s.valueText,narrow?17:23,valC,760,'end','data-pressure-reading="'+k+'" data-status="'+s.status+'"');
      line(lx,dy,rx,dy,has?'#bcced5':'#d6e1e5',narrow?2:3,has?'':'stroke-dasharray="3 4"');
      if(has){
        const x=px(s.readingPa);
        if(s.readingPa>0)line(lx,dy,x,dy,ink,narrow?2:3);
        add('<g data-pressure-pointer="'+k+'" data-reading-pa="'+s.readingPa+'" data-track-x="'+round(x)+'" data-position-y="'+round(dy)+'">');
        marker(x,dy,narrow?5.5:7,k,false);
        add('</g>');
      }
    });
    const comparisonY=labelY+(narrow?19:24);
    if(data.comparison)text(pane+13,comparisonY,data.comparison,narrow?11.4:12.4,data.relation==='same'?c.water:c.muted,680,'start','data-pressure-comparison="true"');
    if(data.revealed){
      const stacked=!narrow&&paneW<335;
      const theorY=paneY+(narrow?181:stacked?309:300);
      const formulaY=theorY-(stacked?17:0);
      line(pane+13,formulaY-16,rx,formulaY-16,c.guide);
      text(pane+13,formulaY,'p = ρgh · h 用 m',narrow?11.6:12,c.ink,690,'start','data-pressure-formula="true"');
      keys.forEach((key,i)=>{
        const s=ps[key],x=i===0?(stacked?pane+13:rx-(narrow?86:105)):rx;
        text(x,theorY,key.toUpperCase()+' '+(s.theory===null?'—':s.theory+' Pa'),narrow?10.9:12.1,pal[key].solid,730,stacked&&i===0?'start':'end','data-pressure-theory="'+key+'"');
      });
    }
    add('</g>');svg.innerHTML=out.join('');
    proof.markup=svg.innerHTML;proof.aria=svg.getAttribute('aria-label');proof.box=svg.getAttribute('viewBox');
  }
  // Only the new alternate-vessel action/readout requires this exact SVG
  // receipt. The original default model and its ordinary rendering API
  // remain byte-for-byte the same when no new vessel is selected.
  function shapeObservation(svg,result,shape,showTheory=false){
    const p=cache.get(svg);
    return !!(p&&p.result===result&&p.shape===shape&&p.reveal===(showTheory===true)&&p.markup!==null&&svg.innerHTML===p.markup&&
      svg.getAttribute('aria-label')===p.aria&&svg.getAttribute('viewBox')===p.box&&svg.getAttribute('data-pressure-status')==='ready'&&
      svg.getAttribute('data-pressure-vessel-shape')===(shape==='tapered'?'tapered':null));
  }
  return Object.freeze({model,render,shapeObservation,format:Object.freeze({pressure:pa,length:cm})});
});
