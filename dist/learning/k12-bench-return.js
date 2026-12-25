/* Restore just the verified curriculum filters on the visible teaching-workbench return. */
(() => {
 'use strict';
 const p=new URLSearchParams(location.search);
 const scoped={
  '/geography/cold-front-lab':['cold-front-lift','high-geography','high','geography',['10','11','12']],
  '/thermal/boiling-water-lab':['boiling-water','middle-thermal','middle','physics',['7','8','9']],
  '/biology/chest-breathing-lab':['chest-breathing','middle-breathing','middle','biology',['7','8','9']],
  '/biology/leaf-section-lab':['leaf-section','middle-leaf','middle','biology',['7','8','9']]
 }[location.pathname.replace(/\.html$/,'')];
 if(scoped){
  const [node,route,stage,subject,grades]=scoped,scope=[['stage',[stage]],['subject',[subject]],['grade',grades]];
  if(p.has('embed')||p.getAll('k12').length!==1||p.get('k12')!==node||
     !scope.some(([key])=>p.has(key))||!scope.every(([key,allowed])=>{
      const values=p.getAll(key);
      return !values.length||values.length===1&&allowed.includes(values[0]);
     }))return;
  const q=new URLSearchParams({route,node});
  for(const [key] of scope)if(p.has(key))q.set(key,p.get(key));
  for(const link of document.querySelectorAll('[data-k12-return]'))
   link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  return;
 }
 if(location.pathname.endsWith('/chemistry/filtration-lab.html')){
  if(p.get('k12')==='filtration-primary'){
   if(p.has('embed')||['k12','grade','stage','subject','route','node'].some(k=>p.getAll(k).length>1))return;
   const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
   if(!['3','4'].includes(grade)||(stage!==null&&stage!=='primary')||(subject!==null&&subject!=='science'))return;
   const route=p.get('route'),node=p.get('node'),token=/^[a-z][a-z0-9-]{0,79}$/;
   if(!token.test(route||'')||!token.test(node||''))return;
   // routes.html still validates these internal navigation IDs against its own catalogue.
   const q=new URLSearchParams({route,node});
   for(const [key,value] of Object.entries({stage,subject,grade}))if(value)q.set(key,value);
   for(const link of document.querySelectorAll('[data-k12-return]'))
    link.href='../learning/routes.html?'+q.toString()+'#route-filter';
   return;
  }

  if(p.has('embed')||p.get('k12')!=='selective-filtration'||['k12','grade','stage','subject'].some(k=>p.getAll(k).length>1))return;
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(!(stage||subject||grade)||(stage!==null&&stage!=='middle')||
     (subject!==null&&subject!=='chemistry')||(grade!==null&&!['7','8','9'].includes(grade)))return;
  const q=new URLSearchParams({route:'solutions',node:'selective-filtration'});
  for(const [key,value] of Object.entries({stage,subject,grade}))if(value)q.set(key,value);
  for(const link of document.querySelectorAll('[data-k12-return]'))
   link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  return;
 }

 if(location.pathname.endsWith('/optical/imaging.html')){
  if(p.has('embed')||p.get('k12')!=='lens-image'||['k12','grade','stage','subject'].some(k=>p.getAll(k).length>1))return;
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(grade!=='8'||(stage!==null&&stage!=='middle')||(subject!==null&&subject!=='physics'))return;
  const q=new URLSearchParams({route:'optics',node:'lens-image'});
  if(stage)q.set('stage',stage);
  if(subject)q.set('subject',subject);
  q.set('grade',grade);
  for(const link of document.querySelectorAll('[data-k12-return]'))link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  return;
 }

 if(location.pathname.endsWith('/optical/camera.html')){
  if(p.has('embed')||p.has('route')||p.has('node')||p.get('k12')!=='camera-transfer'||
     ['k12','grade','stage','subject'].some(k=>p.getAll(k).length>1))return;
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(!(stage||subject||grade)||(stage!==null&&stage!=='middle')||
     (subject!==null&&subject!=='physics')||(grade!==null&&!['7','8','9'].includes(grade)))return;
  const q=new URLSearchParams({route:'optics',node:'camera-transfer'});
  for(const [key,value] of Object.entries({stage,subject,grade}))if(value)q.set(key,value);
  for(const link of document.querySelectorAll('[data-k12-camera-return]')){
   link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  }
  return;
 }
 if(location.pathname==='/primary/cube-net-lab.html'){
  if(p.get('k12')!=='cube-net'||['k12','grade','stage','subject'].some(k=>p.getAll(k).length>1))return;
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(!['5','6'].includes(grade)||(stage!==null&&stage!=='primary')||(subject!==null&&subject!=='math'))return;
  const q=new URLSearchParams({route:'primary-measurement',node:'cube-net-fold'});
  if(stage)q.set('stage',stage);
  if(subject)q.set('subject',subject);
  q.set('grade',grade);
  for(const link of document.querySelectorAll('[data-k12-return]')){
   link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  }
  return;
 }
 const meterPeer={
  '/circuits/meter-lab.html':'meter-free.html',
  '/circuits/meter-free.html':'meter-lab.html'
 }[location.pathname];
 if(meterPeer&&p.get('k12')==='meter'){
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(!(stage||subject||grade)||(stage!==null&&stage!=='middle')||
     (subject!==null&&subject!=='physics')||(grade!==null&&!['7','8','9'].includes(grade)))return;
  const q=new URLSearchParams({route:'electricity',node:'circuit-meter'});
  const peer=new URLSearchParams({k12:'meter'});
  for(const [key,value] of Object.entries({stage,subject,grade})){
   if(value){q.set(key,value);peer.set(key,value);}
  }
  for(const link of document.querySelectorAll('[data-k12-return]')){
   link.href='../learning/routes.html?'+q.toString()+'#route-workbench';
  }
  for(const link of document.querySelectorAll('[data-k12-meter-peer]')){
   link.href=meterPeer+'?'+peer.toString();
  }
  return;
 }
 if(location.pathname==='/primary/force-meter.html'){
  if(p.get('k12')!=='spring-force'||['k12','grade','stage','subject'].some(k=>p.getAll(k).length>1))return;
  const stage=p.get('stage'),subject=p.get('subject'),grade=p.get('grade');
  if(!(stage||subject||grade)||(stage!==null&&stage!=='primary')||
     (subject!==null&&subject!=='science')||(grade!==null&&!['1','2','3','4','5','6'].includes(grade)))return;
  const q=new URLSearchParams({route:'primary-forces',node:'spring-force-read'});
  for(const [key,value] of Object.entries({stage,subject,grade}))if(value)q.set(key,value);
  for(const link of document.querySelectorAll('[data-k12-return]')){
   link.href='../learning/routes.html?'+q.toString()+'#route-filter';
  }
  return;
 }
 const pair={
  '/fluids/pressure-lab.html':['motion','liquid-pressure','8'],
  '/circuits/resistance-measure-lab.html':['electricity','resistance-measure','9']
 }[location.pathname];
 if(p.get('k12')!=='1'||!pair||p.get('grade')!==pair[2])return;
 const stage=p.get('stage'),subject=p.get('subject');
 if((stage!==null&&stage!=='middle')||(subject!==null&&subject!=='physics'))return;
 const q=new URLSearchParams({route:pair[0],node:pair[1]});
 if(stage)q.set('stage',stage);
 if(subject)q.set('subject',subject);
 q.set('grade',pair[2]);
 for(const link of document.querySelectorAll('[data-k12-return]')){
  link.href='../learning/routes.html?'+q.toString()+'#route-workbench';
 }
})();
