/* Preserve the prior discovery view without changing direct visits' links. */
(() => {
  'use strict';
  const contextual=new Set(['/primary/day-shadow-lab','/primary/circle-roll-lab']);
  const returns=new Set(['/primary/digestive-route-lab','/primary/condensation-cup-lab',...contextual]);
  const key='science.catalogue-return.v1',marker='catalogue-view',ids=['query','subject','level'];
  const page=url=>url.pathname.replace(/\.html$/,'');
  const sameOrigin=url=>url.origin===location.origin;
  const asURL=url=>{try{return new URL(url,location.href);}catch{return null;}};
  const receipt=(lab,consume=false)=>{
    const token=lab.searchParams.get(marker);
    if(!token)return null;
    try{
      const saved=JSON.parse(sessionStorage.getItem(key));
      if(!saved||saved.token!==token||saved.destination!==page(lab))return null;
      if(consume)sessionStorage.removeItem(key);
      return Array.isArray(saved.values)&&saved.values.length===ids.length&&saved.values.every(value=>typeof value==='string')?saved:null;
    }catch{return null;}
  };
  const grid=document.getElementById('map-grid');
  if(!grid){
    const lab=asURL(location.href),link=document.getElementById('graph-return');
    // The 5–6 benches opt in only from their own grade result. Ordinary exits stay as authored.
    const band56=lab&&!lab.searchParams.has(marker)&&(
      (page(lab)==='/primary/condensation-cup-lab'&&lab.searchParams.get('k12')==='condensation-cup')||
      (page(lab)==='/thermal/heat-rail-lab'&&lab.searchParams.get('k12')==='heat-rail'));
    if(!lab||!link||(!band56&&!contextual.has(page(lab))))return;
    const fallback=link.getAttribute('href'),label=link.textContent;
    const gradeReturn=(fields,portable=false)=>{
      const grade=fields.get('grade'),subject=fields.get('subject'),stage=fields.get('stage');
      if(!(band56?['5','6']:['3','4']).includes(grade)||(subject!==null&&subject!=='science')||(stage!==null&&stage!=='primary'))return null;
      const keys=['route','node'],safe=id=>typeof id==='string'&&/^[a-z0-9-]{1,64}$/.test(id);
      if(portable&&([...keys,'k12','grade','subject','stage'].some(key=>fields.getAll(key).length>1)||
         keys.some(key=>!safe(fields.get(key)))))return null;
      const p=new URLSearchParams();
      for(const key of keys){
        const id=fields.get(key);
        if(safe(id))p.set(key,id);
      }
      if(stage)p.set('stage',stage);
      if(subject)p.set('subject',subject);
      p.set('grade',grade);
      return '../learning/routes.html?'+p.toString()+'#route-filter';
    };
    const sync=()=>{
      const from=document.referrer&&asURL(document.referrer);
      const fromMap=from&&sameOrigin(from)&&['/learning/','/learning/index'].includes(page(from));
      const matched=fromMap&&receipt(lab);
      const scope=lab.searchParams;
      const fromRoutes=from&&sameOrigin(from)&&page(from)==='/learning/routes';
      const scoped=band56&&!fromMap?gradeReturn(scope,true):
       page(lab)==='/primary/day-shadow-lab'&&!fromMap?
       ((scope.get('k12')==='day-shadow'?gradeReturn(scope,true):null)??
        (fromRoutes?gradeReturn(from.searchParams):null)):null;
      link.setAttribute('href',matched?'../learning/index.html#map-grid':scoped??fallback);
      link.textContent=matched?'返回实验清单':scoped?'返回年级筛选':label;
    };
    sync();
    window.addEventListener('pageshow',e=>{if(e.persisted)sync();});
    return;
  }
  const controls=ids.map(id=>document.getElementById(id));
  if(controls.some(control=>!control))return;

  grid.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const link=e.target?.closest?.('a[href]');
    if(!link||!grid.contains(link)||link.hasAttribute('download')||link.target&&link.target!=='_self')return;
    const destination=asURL(link.href);
    if(!destination||!sameOrigin(destination)||!returns.has(page(destination)))return;
    const token=Math.random().toString(36).slice(2)+Date.now().toString(36);
    try{
      sessionStorage.setItem(key,JSON.stringify({token,destination:page(destination),values:controls.map(el=>el.value)}));
    }catch{return;}
    destination.searchParams.set(marker,token);
    e.preventDefault();
    location.assign(destination.href);
  });

  if(location.hash!=='#map-grid'||!document.referrer)return;
  const from=asURL(document.referrer);
  if(!from||!sameOrigin(from)||!returns.has(page(from)))return;
  const saved=receipt(from,true);
  if(!saved)return;

  controls.forEach((el,i)=>{el.value=saved.values[i];});
  controls[0].dispatchEvent(new Event('input',{bubbles:true}));
  const link=Array.from(grid.querySelectorAll('a[href]')).find(el=>{
    const candidate=asURL(el.href);
    return candidate&&sameOrigin(candidate)&&page(candidate)===saved.destination&&!el.closest('[hidden]');
  });
  if(!link)return;
  const reveal=()=>requestAnimationFrame(()=>{
    const active=document.activeElement;
    if(active&&active!==document.body&&active!==grid)return;
    link.focus({preventScroll:true});
    link.scrollIntoView({block:'nearest'});
  });
  if(document.readyState==='complete')reveal();
  else window.addEventListener('load',reveal,{once:true});
})();
