/* 现有两页的手填核对。没有导入、状态同步、URL 参数或自动修改。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.PressureBridgeHandoff=factory();
})(typeof globalThis==='object'?globalThis:this,function pressureBridgeHandoff(){
  'use strict';
  const freeze=Object.freeze,cache=new WeakMap();
  const base='./';
  const links=freeze({
    pressure:freeze({href:'./pressure-lab.html',url:base+'pressure-lab.html',label:'去液体压强页'}),
    buoyancy:freeze({href:'./buoyancy-free.html',url:base+'buoyancy-free.html',label:'去浮力自由实验页'})
  });
  const pressure=freeze({rho:1000,g:9.8,level:12,aAngle:0,bAngle:90});
  const buoyancy=freeze({
    width:20,depth:20,height:18,blockWidth:10,blockDepth:10,blockHeight:4,
    initialWaterline:11,mass:1000,uiDensity:1,g:9.8
  });
  const cases=freeze([
    freeze({id:'before',label:'下沉前',topDepth:2,bottomDepth:6,aHeight:10,bHeight:6,blockBottom:6}),
    freeze({id:'after',label:'下沉后',topDepth:4,bottomDepth:8,aHeight:8,bHeight:4,blockBottom:4})
  ]);
  const results=freeze({
    before:freeze({topPa:196,bottomPa:588,differencePa:392,waterline:12,volume:400,forceN:3.92}),
    after:freeze({topPa:392,bottomPa:784,differencePa:392,waterline:12,volume:400,forceN:3.92})
  });
  function model({showResults=false}={}){
    return freeze({links,pressure,buoyancy,cases,results:showResults===true?results:null});
  }

  const css={
    frame:'background:#f2f9fc;border:1px solid #bed6e3;border-radius:11px;padding:.64rem .72rem;color:#173f50;min-width:0;overflow-wrap:anywhere',
    p:'margin:.31rem 0;line-height:1.5;overflow-wrap:anywhere',
    h:'margin:.56rem 0 .2rem;font-size:.96rem;line-height:1.3',
    link:'font-weight:750;color:#145b7c;text-decoration:underline;text-underline-offset:.15em',
    td:'text-align:left;line-height:1.28;border-bottom:1px solid #d0e2ec;padding:.38rem .24rem;vertical-align:middle;overflow-wrap:anywhere',
    why:'border:1px solid #c8dce7;border-radius:8px;background:#fcfeff;padding:.4rem .49rem;margin:.45rem 0'
  };
  const link=(q,id)=>'<a href="'+q.links[id].href+'" target="_blank" rel="noopener" data-hydro-link="'+id+'" style="'+css.link+'">'+q.links[id].label+'</a>';
  const p=(s,attrs='')=>'<p style="'+css.p+'" '+attrs+'>'+s+'</p>';
  function render(host,{showResults=false}={}){
    if(!host||typeof host.setAttribute!=='function')return;
    const q=model({showResults}),prior=host.querySelector?.('[data-hydro-handoff-panel]');
    const active=host.ownerDocument?.activeElement;
    const retainFocus=!!active&&prior?.querySelector?.('summary')===active;
    const out=[],add=s=>out.push(s);
    add('<details data-hydro-handoff-panel="true" '+(prior?.open?'open':'')+' style="'+css.frame+'">');
    add('<summary style="cursor:pointer;font-weight:790;line-height:1.35">展开手填对照 · 默认算例</summary>');
    add(p('两页都要手填。链接仅在新标签页打开，不传参数，不改你原来那一页。','data-hydro-handoff-boundary="true"'));
    add(p('这里只对应本页默认算例；改本页参数不会改这张表。比的是距当前液面的<strong>深度</strong>，不能把桥页的 18 cm 参考槽底坐标照抄给旧实验。','data-hydro-handoff-coordinate="true"'));
    add('<h3 style="'+css.h+'">1. '+link(q,'pressure')+'</h3>');
    add(p('展开「精确参数」。液面距槽底 <strong>12 cm</strong>、密度 <strong>1000 kg/m³</strong>、重力加速度 <strong>9.8 m/s²</strong>。按表填「甲：距槽底」（顶面）和「乙：距槽底」（底面），每次点「应用参数」，不改朝向。','data-hydro-setup="pressure"'));
    add('<h3 style="'+css.h+'">2. '+link(q,'buoyancy')+'</h3>');
    add(p('展开「实验参数」。水槽宽／深／高 <strong>20／20／18 cm</strong>，物块 <strong>10／10／4 cm</strong>。初始液位 <strong>11 cm</strong>、质量 <strong>'+q.buoyancy.mass+' g</strong>、密度 <strong>1 g/cm³</strong>、重力加速度 <strong>9.8 m/s²</strong>。','data-hydro-setup="buoyancy"'));
    add(p('点「应用参数」回到装置。先点「空气中」记测力计，再用「升降」右侧 cm 数字框分别填 <strong>6</strong>、<strong>4</strong>，每次按回车。只有完全浸没的记录作对照。'));
    add('<table data-hydro-position-table="true" style="table-layout:fixed;width:100%;border-collapse:collapse;font-size:.83rem;margin:.42rem 0">');
    add('<colgroup><col style="width:52%"><col style="width:24%"><col style="width:24%"></colgroup><thead><tr>'+
      ['手填／核对（cm）',...q.cases.map(r=>r.label)].map(t=>'<th scope="col" style="'+css.td+'">'+t+'</th>').join('')+'</tr></thead><tbody>');
    for(const [key,label,read] of [
      ['aHeight','压强页 · 甲距槽底',r=>r.aHeight],
      ['bHeight','压强页 · 乙距槽底',r=>r.bHeight],
      ['blockBottom','浮力页 · 物块底高',r=>r.blockBottom],
      ['underSurface','换成距液面 · 顶／底',r=>r.topDepth+'／'+r.bottomDepth]
    ]){
      add('<tr data-hydro-input="'+key+'"><th scope="row" style="'+css.td+'">'+label+'</th>'+
        q.cases.map(r=>'<td style="'+css.td+'" data-hydro-position="'+r.id+'">'+read(r)+'</td>').join('')+'</tr>');
    }
    add('</tbody></table>');
    add(p('展开「读数工具」，勾「看受力与读数差」，读「浮力」。上方测力计读数是拉力，不能当浮力。','data-hydro-force-which="buoyancy"'));
    if(q.results){
      add('<section data-hydro-example-results="true" aria-label="默认算例核验结果" style="'+css.why+'">');
      add(p('<strong>默认算例核对</strong>'));
      for(const r of q.cases){
        const z=q.results[r.id];
        add(p(r.label+'：顶／底 '+z.topPa+'／'+z.bottomPa+' Pa，差 '+z.differencePa+' Pa，浮力 '+z.forceN.toFixed(2)+' N。',
          'data-hydro-result="'+r.id+'"'));
      }
      const air=q.buoyancy.mass*q.buoyancy.g/1000,b=q.results.before.forceN;
      add(p('两次均全浸没：液面距槽底 12 cm、排液 400 cm³。空气中 '+air.toFixed(2)+' N − 浸没时拉力 '+(air-b).toFixed(2)+' N = 浮力 '+b.toFixed(2)+' N。',
        'data-hydro-force-check="buoyancy"'));
      add('</section>');
    }
    add('</details>');
    const html=out.join('');
    if(cache.get(host)!==html){
      host.innerHTML=html;
      cache.set(host,html);
      if(retainFocus)host.querySelector?.('[data-hydro-handoff-panel] summary')?.focus?.({preventScroll:true});
    }
    host.setAttribute('data-hydro-handoff',q.results?'verified-example':'inputs-only');
    return q;
  }
  return freeze({model,render});
});
