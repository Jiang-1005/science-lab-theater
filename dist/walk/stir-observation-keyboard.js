/* Only the explicitly owned Stir view can bypass Walk's keyboard shortcuts. */
(function(g,make){
 'use strict';
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirObservationKeyboard=api;
})(globalThis,function(){
 'use strict';
 const isElement=n=>typeof n?.tagName==='string';
 const within=(el,n)=>!!el&&isElement(n)&&el.contains(n);
 const editing=n=>{
  if(n?.isContentEditable)return true;
  const edit=n?.closest?.('[contenteditable]');
  return !!edit&&String(edit.getAttribute('contenteditable')).toLowerCase()!=='false';
 };
 const escapeNative=n=>{
  if(editing(n)||n?.closest?.('select,textarea'))return true;
  const input=n?.closest?.('input');
  return !!input&&input.type!=='range';
 };
 const ownsNative=n=>editing(n)||!!n?.closest?.('input,select,textarea,button,a');
 const viewKeys=new Set(['arrowleft','arrowright','arrowup','arrowdown','f','b','home']);

 // true asks the single Walk listener to return. Never stop DOM propagation
 // or move focus here. The host clears held movement on owner transitions.
 function keyDown(e,{owned,viewport,dock,focused,menuOpen,back,walkActions,viewKey}={}){
  if(owned!==true)return false;
  if(!e||e.defaultPrevented||e.isComposing||e.cancelable===false||e.altKey||e.metaKey||e.ctrlKey)return true;
  const k=String(e.key??'').toLowerCase(),target=e.target,
   inView=within(viewport,target),inDock=dock?.hidden===false&&within(dock,target);
  if(k==='escape'){
   // There is no portable popup-open signal. Always yield Esc to a native
   // select, including retargeted events while the select retains focus.
   if(menuOpen||escapeNative(target)||escapeNative(focused))return true;
   if(!e.repeat&&(inView||inDock)&&back?.()===true)e.preventDefault();
   return true;
  }
  if(menuOpen||!inView||ownsNative(target)||ownsNative(focused))return true;
  if(viewKeys.has(k)&&viewKey?.(k,e)===true||k!=='shift'&&walkActions?.has(k))e.preventDefault();
  return true;
 }

 const usable=(n,d)=>{
  if(!n||n.isConnected!==true||n.ownerDocument!==d||typeof n.focus!=='function'||n.disabled||
     n.getAttribute?.('aria-disabled')==='true')return false;
  for(let p=n;p;p=p.parentElement)if(p.hidden||p.inert)return false;
  const style=d.defaultView?.getComputedStyle?.(n);
  return (!style||!['hidden','collapse'].includes(style.visibility)&&style.display!=='none')&&
   (typeof n.getClientRects!=='function'||n.getClientRects().length>0);
 };
 function returnTarget({explicit,sameOwner,document:d,viewport,dock,trigger}={}){
  if(explicit!==true||sameOwner!==true||!d||d.hidden||d.hasFocus?.()===false)return null;
  const active=d.activeElement;
  // A real Tab/click elsewhere during the return transition wins.
  if(active&&active!==d.body&&!within(viewport,active)&&!within(dock,active))return null;
  const next=usable(trigger,d)?trigger:usable(viewport,d)?viewport:null;
  return next===active?null:next;
 }
 return Object.freeze({keyDown,returnTarget});
});
