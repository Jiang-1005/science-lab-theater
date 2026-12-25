/* 倒扣杯共用等比剖面，读核真平衡量；不由颜色或舍入重判接触。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.TrappedAirEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const finite=Number.isFinite;
  const accepted=new Set(['sealed','open','both','neither']);
  const svgNS='http://www.w3.org/2000/svg';
  const official='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=10';
  const names={sealed:'空气出不去',open:'空气能出去'};
  const memo=new WeakMap(),mounted=new WeakMap();
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const within=(x,a,b)=>finite(x)&&x>=a&&x<=b;
  const close=(a,b)=>Math.abs(a-b)<2e-10*Math.max(1,Math.abs(a),Math.abs(b));
  const fmt=(x,d=3)=>x===0?'0':Math.abs(x)<10**-d?'＜'+(10**-d).toFixed(d):
    Number(x.toFixed(d)).toString().replace('-','−');
  const px=n=>+n.toFixed(8);

  function readGroup(o,p,g){
    if(!o||!['dry','partial','full'].includes(o.status)||typeof o.topContact!=='boolean'||
      !within(o.waterHeight,0,p.height+1e-12)||!within(o.airHeight,0,p.height+1e-12)||
      !within(o.waterVolume,0,g.totalVolume+1e-10)||!within(o.airVolume,0,g.totalVolume+1e-10)||
      !within(o.waterFraction,0,1+1e-12)||!within(o.airFraction,0,1+1e-12)||
      !finite(o.waterBoundaryDepth)||!close(o.waterHeight+o.airHeight,p.height)||
      !close(o.waterVolume+o.airVolume,g.totalVolume))return null;
    if(o.status==='full'&&(!o.topContact||o.airVolume!==0||o.airHeight!==0||o.interfaceDepth!==null))return null;
    if(o.status!=='full'&&(o.topContact||o.airVolume<=0||!finite(o.interfaceDepth)))return null;
    if(o.status==='dry'&&o.waterHeight!==0||o.status!=='dry'&&o.waterHeight<=0)return null;
    return Object.freeze({height:o.waterHeight,airHeight:o.airHeight,
      water:o.waterVolume,air:o.airVolume,fraction:o.waterFraction,airFraction:o.airFraction,
      interfaceDepth:o.interfaceDepth,boundary:o.waterBoundaryDepth,touch:o.topContact,status:o.status});
  }

  function read(q){
    if(q&&typeof q==='object'&&memo.has(q))return memo.get(q);
    const p=q?.params,g=q?.geometry;
    if(!q?.ok||!p||!g||!within(p.height,5,16)||!within(p.diameter,2,10)||!within(p.depth,0,45)||
      !within(p.pressure,50,120)||!finite(g.topDepth)||!finite(g.totalVolume)||g.totalVolume<=0||
      !close(g.mouthDepth,p.depth))return null;
    const sealed=readGroup(q.sealed,p,g),open=readGroup(q.open,p,g);
    if(!sealed||!open||sealed.touch||open.touch!==(g.topDepth>=0))return null;
    const profile=Object.freeze(Object.fromEntries(['height','diameter','depth','pressure'].map(k=>{
      const e=q.paramsExact?.[k];
      return [k,typeof e==='string'&&e.length<=74&&/^\d+(?:\.\d+)?$/.test(e)?e:String(p[k])];
    })));
    const model=Object.freeze({height:p.height,diameter:p.diameter,depth:p.depth,pressure:p.pressure,
      topDepth:g.topDepth,total:g.totalVolume,profile,key:JSON.stringify(profile),sealed,open});
    if(Object.isFrozen(q)&&Object.isFrozen(q.params)&&Object.isFrozen(q.open)&&Object.isFrozen(q.sealed))memo.set(q,model);
    return model;
  }

  const canCheck=q=>!!q?.open.touch;
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const rows=[];
    if(Array.isArray(args.records))for(const r of args.records){
      const snapshot=read(r?.snapshot??r?.solution??r?.result??r);
      if(snapshot)rows.push(snapshot);
    }
    const checked=args.checked===true&&accepted.has(args.prediction);
    const pressureDifference=Object.fromEntries(['sealed','open'].map(k=>{
      const value=args.solution[k].gaugePressure;
      return [k,q[k].status==='full'?null:within(value,0,5)?value:undefined];
    }));
    return {ok:true,q,rows,pressureDifference,ready:canCheck(q),feedback:checked?(canCheck(q)?(args.prediction==='open'?'correct':'explain'):'pending'):null,
      showMethod:args.showMethod===true};
  }

  function rise(r,q){
    return r.status==='partial'&&fmt(r.height)===fmt(q.height)?'略低于 '+fmt(q.height):fmt(r.height);
  }
  function paper(r){return r.touch?'纸片正触水':'纸片未触水';}
  function depthLabel(q){
    const label=fmt(q.depth);
    if(q.topDepth!==0&&label===fmt(q.height))return q.topDepth<0?'略浅于 '+fmt(q.height):'略深于 '+fmt(q.height);
    return label;
  }

  const c={ink:'#214a54',sub:'#3c6570',paper:'#fff5d9',hatch:'#e5bd70',wall:'#456d74',
    water:'#8fd4e1',outer:'#e7f7fa',outline:'#24788c',white:'#fcfefe',hot:'#9a4c13'};
  function diagram(m){
    if(!m?.ok)return '';
    const q=m.q,W=338,H=248,top=47,end=213,min=Math.min(0,q.topDepth);
    const scale=Math.min(16,(end-top)/Math.max(q.height,q.depth-min),63/q.diameter);
    const span=(q.depth-min)*scale,offset=top+((end-top)-span)/2;
    const Y=d=>px(offset+(d-min)*scale);
    const mouth=Y(q.depth),water=Y(0),roof=Y(q.topDepth),width=q.diameter*scale;
    const line=(x,y,xx,yy,a)=>'<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(xx)+'" y2="'+px(yy)+'" '+a+'/>';
    const text=(x,y,s,anchor='start',weight='650',sz='12.3')=>'<text x="'+px(x)+'" y="'+px(y)+'" fill="'+c.ink+
      '" font-size="'+sz+'" font-weight="'+weight+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
    const rect=(x,y,w,h,a)=>'<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(Math.max(0,h))+'" '+a+'/>';
    function hatch(left,yt,ww,hh){
      if(hh<=.01)return'';
      let d='';
      for(let base=-hh;base<ww;base+=7){
        const yy0=Math.max(0,-base),yy1=Math.min(hh,ww-base);
        if(yy0<yy1)d+='M'+px(left+base+yy0)+' '+px(yt+hh-yy0)+'L'+px(left+base+yy1)+' '+px(yt+hh-yy1);
      }
      return '<path d="'+d+'" fill="none" stroke="'+c.hatch+'" stroke-width=".65" pointer-events="none"/>';
    }
    const aria='同尺寸两杯，共用外水面。杯口深 '+depthLabel(q)+' cm，从外水面往下。右杯杯顶有通孔，细管开口在水面上方。'+['sealed','open'].map(k=>
      names[k]+'：杯内从杯口向上水高 '+rise(q[k],q)+' cm，余空气 '+fmt(q[k].air)+' cm³，'+paper(q[k])+'。').join('');
    let svg='<svg xmlns="'+svgNS+'" viewBox="0 0 '+W+' '+H+'" role="img" data-trapped-air-diagram="true" data-scale="'+px(scale)+
      '" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" aria-label="'+esc(aria)+'"><title>'+esc(aria)+'</title>'+
      rect(2,2,W-4,H-4,'rx="13" fill="'+c.white+'" stroke="#cde3e6"')+
      rect(12,water,W-24,224-water,'fill="'+c.outer+'"')+
      line(12,water,W-12,water,'stroke="'+c.outline+'" stroke-width="1.6" data-trapped-air-external="true" data-depth="0"')+
      text(W-17,water-6,'外水面','end','730','11.8')+
      text(118,24,names.sealed,'middle','760','14.2')+text(241,24,names.open,'middle','760','14.2');
    const dimX=38;
    svg+=line(dimX,water,dimX,mouth,'stroke="'+c.ink+'" stroke-width="1.2" data-trapped-air-depth-ruler="true" data-depth="'+q.depth+'"')+
      line(dimX-5,water,dimX+5,water,'stroke="'+c.ink+'" stroke-width="1.1"')+
      (mouth-water>1?line(dimX-5,mouth,dimX+5,mouth,'stroke="'+c.ink+'" stroke-width="1.1"'):'')+
      text(dimX-8,water+(mouth-water>18?(mouth-water)/2:16),'D','middle','760','13');

    for(const [k,x] of [['sealed',118],['open',241]]){
      const sample=q[k],left=x-width/2,right=x+width/2;
      // Use the numerical core boundary; preserve true snap-to-roof for a full cup.
      const inner=sample.status==='full'?roof:Y(sample.boundary);
      const projected=mouth-inner;
      svg+='<g data-trapped-air-cup="'+k+'" data-x="'+x+'" data-top="'+roof+'" data-mouth="'+mouth+'" data-diameter="'+q.diameter+'">';
      if(sample.status!=='full'){
        svg+=rect(left,roof,width,inner-roof,'fill="'+c.paper+'" data-trapped-air-air="'+k+'" data-air-volume="'+sample.air+'"')+
          hatch(left,roof,width,inner-roof);
      }
      if(sample.status!=='dry'){
        svg+=rect(left,inner,width,projected,'fill="'+c.water+'" data-trapped-air-water="'+k+'" data-water-volume="'+sample.water+'"');
      }
      if(sample.status==='partial'){
        svg+=line(left,inner,right,inner,'stroke="'+c.outline+'" stroke-width="'+(projected>=1.25?'1.35':'.45')+
          '" data-trapped-air-interface="'+k+'" data-depth="'+sample.interfaceDepth+'"');
      }
      const vented=k==='open',pipeX=x+width*.27,halfBore=Math.min(3.25,width*.14),
        holeLeft=px(pipeX-halfBore),holeRight=px(pipeX+halfBore),
        wall=vented?'M'+px(left)+' '+mouth+'V'+roof+'H'+holeLeft+'M'+holeRight+' '+roof+'H'+px(right)+'V'+mouth:
          'M'+px(left)+' '+mouth+'V'+roof+'H'+px(right)+'V'+mouth;
      // The drawn bore continues through the opening in the same cup wall.
      // Its width is a schematic aid, not a measurement or model parameter.
      svg+='<path d="'+wall+'" fill="none" stroke="'+c.wall+'" stroke-width="2" stroke-linejoin="round" data-trapped-air-cup-wall="'+k+'"/>';
      if(vented){
        const pipeY=px(Math.max(34,Math.min(water,roof)-11));
        // Same flooded opening as the 3D bench. The column is a section,
        // not an addition to the cup volume reported in the table.
        if(sample.status==='full'){
          if(roof>water)svg+=rect(holeLeft,water,holeRight-holeLeft,roof-water,
            'fill="'+c.water+'" data-trapped-air-vent-column="open"');
          svg+=line(holeLeft,water,holeRight,water,
            'stroke="'+c.outline+'" stroke-width="1.4" data-trapped-air-vent-waterline="open"');
        }
        svg+='<path d="M'+px(holeLeft-2.5)+' '+pipeY+'H'+holeLeft+'V'+roof+'M'+px(holeRight+2.5)+' '+pipeY+'H'+holeRight+'V'+roof+
          '" fill="none" stroke="#547983" stroke-width="1.2" stroke-linejoin="round" data-trapped-air-vent="open" data-exit-y="'+pipeY+'"/>';
      }
      // The zero-thickness contact marker remains on the true roof, off the bore.
      const markerX=vented?x-width*.20:x,markerW=vented?Math.min(20,width*.31):Math.min(20,Math.max(3.5,width*.4)),
        cap=vented?'butt':'round';
      svg+=line(markerX-markerW/2,roof,markerX+markerW/2,roof,'stroke="#fffefa" stroke-width="3.15" stroke-linecap="'+cap+'"')+
        line(markerX-markerW/2,roof,markerX+markerW/2,roof,'stroke="'+(sample.touch?c.outline:c.hot)+'" stroke-width="1.9" stroke-linecap="'+cap+'" '+
        (sample.touch?'':'stroke-dasharray="2 1.6" ')+'data-trapped-air-paper="'+k+'" data-contact="'+sample.touch+'"');
      const dX=right+7;
      if(sample.status!=='dry'){
        svg+=line(dX,inner,dX,mouth,'stroke="'+c.outline+'" stroke-width="1" data-trapped-air-rise="'+k+'" data-height="'+sample.height+'"')+
          (projected>1.5?line(dX-3,inner,dX+3,inner,'stroke="'+c.outline+'"')+
           line(dX-3,mouth,dX+3,mouth,'stroke="'+c.outline+'"'):'');
      }
      svg+='</g>';
    }
    svg+=text(15,240,'D 从外水面往下','start','650','11.55')+text(W-15,240,'杯内水高从杯口往上','end','650','11.55');
    return svg+'</svg>';
  }

  const css='<style>'+
    '.tae{min-width:0;color:#214a54;font-variant-numeric:tabular-nums}.tae h3,.tae p{margin:0;line-height:1.42}.tae h3{font-size:1rem}.tae-frame{padding:0;min-width:0}.tae-frame svg{display:block;width:100%;max-height:355px;max-width:570px;margin-inline:auto}.tae-units{color:#406776;font-size:.8rem;margin:4px 0 8px!important}.tae-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.tae-tile{border:1px solid #cde3e6;border-radius:12px;padding:8px 10px;background:#fbfefe;min-width:0}.tae-tile p{font-size:.85rem;overflow-wrap:anywhere}.tae-tile strong{font-weight:770}.tae-label{font-weight:700;font-size:.81rem!important;color:#295d6b;margin:5px 0 2px!important}.tae-tile svg{display:block;width:100%;height:13px;margin-block:4px}.tae-tile .tae-contact{margin-top:6px;color:#1a5c6b}.tae-tile .tae-contact[data-contact=false]{color:#795022}.tae-feedback{margin-top:8px;padding:8px 10px;border:1px solid #c7e0d7;border-radius:12px;background:#edf8f4;font-size:.84rem}.tae-feedback[data-trapped-air-feedback=pending]{background:#fff8eb;border-color:#ecdbb5}.tae-method{font-size:.81rem;margin-top:7px!important}.tae-method a{color:#156471}.tae-log{margin-top:10px;padding:8px 9px;border:1px solid #cde3e6;border-radius:12px;background:#fbfefe}.tae-log ol{list-style:none;margin:0;padding:0}.tae-log li{margin-top:5px;padding-top:5px;border-top:1px solid #dfecef}.tae-log p{font-size:.8rem;overflow-wrap:anywhere}.tae-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:2px}.tae-small{font-size:.77rem;color:#486a72}.tae-block{display:grid;gap:8px}@media(min-width:850px){.tae-block{grid-template-columns:minmax(320px,1fr) minmax(0,1fr);align-items:center}}@media(max-width:359px){.tae-tile{padding-inline:6px}.tae-groups{gap:5px}}'+
    '</style>';

  function capacity(r,k){
    const W=110,a=W*r.airFraction;
    return '<svg viewBox="0 0 110 10" role="img" aria-label="同一容量中空气和水的位置示意">'+
      '<rect x="0" y="0" width="110" height="10" fill="'+c.water+'" rx="3"/>'+
      '<rect x="0" y="0" width="'+px(a)+'" height="10" fill="'+c.paper+'" data-trapped-air-bar="'+k+'" data-air-fraction="'+r.airFraction+'"/>'+
      (a>0?'<line x1="'+px(a)+'" x2="'+px(a)+'" y1="0" y2="10" stroke="'+c.wall+'" stroke-width=".8"/>':'')+
      '<rect x=".4" y=".4" width="109.2" height="9.2" rx="3" fill="none" stroke="'+c.wall+'" stroke-width=".8"/></svg>';
  }
  function reads(m){
    const q=m.q;
    const nums='<p class="tae-units">同一杯内高 '+esc(fmt(q.height))+' cm、直径 '+esc(fmt(q.diameter))+' cm。杯口深 '+esc(depthLabel(q))+' cm。</p>';
    let out=nums+'<div class="tae-groups">';
    for(const k of ['sealed','open']){
      const r=q[k];
      const status=r.status==='full'?'水到了杯顶；杯里没有空气与水的分界。':
        r.status==='dry'?'水还没进杯。':
        r.height<.001?'进了极薄的一层水，图上未必分得清。':
        k==='open'?'杯内、杯外的水面一样高。':'杯内水线仍低，纸在水线上方。';
      out+='<article class="tae-tile" data-trapped-air-summary="'+k+'" data-status="'+r.status+'"><h3>'+names[k]+'</h3>'+
        '<p class="tae-label">杯内水高</p><p><strong data-trapped-air-value="water-height">'+esc(rise(r,q))+' cm</strong></p>'+
        '<p class="tae-label">空气剩余</p><p><strong data-trapped-air-value="air-volume">'+esc(fmt(r.air))+' cm³</strong></p>'+
        (m.pressureDifference[k]===undefined?'':'<p class="tae-small" data-trapped-air-gauge="'+k+'">杯内外压差（杯内−外界）：'+
          (m.pressureDifference[k]===null?'不适用（杯内无空气）':esc(fmt(m.pressureDifference[k]))+' kPa')+'</p>')+
        capacity(r,k)+'<p>'+esc(status)+'</p><p class="tae-contact" data-contact="'+r.touch+'">'+(r.touch?'◆ ':'○ ')+paper(r)+'</p></article>';
    }
    return out+'</div>';
  }
  function stamp(m){
    const compare=(r,k)=>'<p>'+names[k]+'：水高 '+esc(rise(r[k],r))+' cm，余空气 '+esc(fmt(r[k].air))+' cm³，'+paper(r[k])+'。</p>';
    return '<h3>手记 <small>· 同一深度的两组</small></h3>'+(!m.rows.length?'<p class="tae-small">点「存两组观察」才会留下记录。</p>':'<ol>'+
      m.rows.map((r,i)=>'<li data-trapped-air-record="'+(i+1)+'" data-depth="'+esc(r.profile.depth)+'" data-height="'+esc(r.profile.height)+
        '" data-diameter="'+esc(r.profile.diameter)+'"><p><strong>第 '+(i+1)+' 笔</strong> · 杯口深 <span title="'+esc(r.profile.depth)+
        ' cm">'+esc(depthLabel(r))+' cm</span>，杯高 '+esc(fmt(r.height))+' cm，直径 '+esc(fmt(r.diameter))+' cm，气压 '+esc(fmt(r.pressure))+' kPa</p>'+
        '<div class="tae-row">'+compare(r,'sealed')+compare(r,'open')+'</div></li>').join('')+'</ol>');
  }
  function verdict(m){
    if(!m.feedback)return '';
    let s='请把杯口压至少一个杯高，再核对纸片有没有碰水。';
    if(m.feedback!=='pending'){
      const phrase=m.feedback==='correct'?'猜对了。':'再对照两组纸片。';
      s='<strong>'+phrase+'</strong> 空气能出去的杯子里，水到了杯顶。空气出不去的杯子也进了一点水，但空气还占着地方，水没碰到纸。';
    }
    return '<div class="tae-feedback" role="status" data-trapped-air-feedback="'+m.feedback+'">'+s+'</div>';
  }

  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';mounted.delete(host);return m;}
    const structure=css+'<section class="tae" aria-label="同条件倒扣杯的两组观察"><div class="tae-block">'+
      '<div data-tae-slot="diagram" class="tae-frame"></div><div data-tae-slot="reads"></div></div>'+
      '<div data-tae-slot="verdict"></div><div data-tae-slot="method"></div><section class="tae-log" data-tae-slot="stamp"></section></section>';
    const data={diagram:diagram(m),reads:reads(m),verdict:verdict(m),stamp:stamp(m),method:m.showMethod?
      '<p class="tae-method">相同杯子只改空气有没有通路；纸片在这里仅作接触标记。<a href="'+official+'" target="_blank" rel="noopener noreferrer">实验目录第 14 项</a></p>':''};
    let prior=mounted.get(host);
    if(!prior||!host.querySelector?.('[data-tae-slot]')){host.innerHTML=structure;prior={};mounted.set(host,prior);}
    if(!host.querySelector?.('[data-tae-slot]')){
      host.innerHTML=structure.replace(/(data-tae-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+data[k]+b);
      return m;
    }
    for(const [k,v] of Object.entries(data))if(prior[k]!==v){
      const slot=host.querySelector('[data-tae-slot="'+k+'"]');
      if(slot){slot.innerHTML=v;prior[k]=v;}
    }
    return m;
  }

  return Object.freeze({model,render,diagram,canCheck:q=>canCheck(read(q))});
});
