(() => {
 "use strict";
 const root=globalThis.LabPaths;
 if(!Array.isArray(root?.routes)||!root.routes.length)return;
 const byId=id=>document.getElementById(id);
 const optionalId=id=>{try{return byId(id);}catch(_){return null;}};
 const el=(tag,text,style)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(style)e.className=style;return e;};
 const statuses={guide:"知识与方法",available:"可操作",extension:"拓展 · 待精修",planned:"待补教具"};
 const statusLabel=n=>n.status==="extension"&&n.extensionReady===true&&n.link?"拓展 · 可操作":statuses[n.status];
 const kind={lab:"实验",concept:"知识点",method:"实验方法",transfer:"迁移"};
 const params=new URLSearchParams(location.search);
 const routes=root.routes,current=routes.find(r=>r.id===params.get("route"))??routes[0];
 const startStep=r=>r.steps.find(n=>n.id===r.start)??r.steps[0];
 const step=current.steps.find(n=>n.id===params.get("node"))??startStep(current);
 const index=current.steps.indexOf(step),routeKeys=["stage","subject","grade"],navLinks=[];
 const nodeMap=new Map(routes.flatMap(r=>r.steps.map(s=>[s.id,{r,s}])));
 let filters={stage:"",subject:"",grade:""};
 const url=(r,id)=>{
  const p=new URLSearchParams({route:r.id,...(id?{node:id}:{})});
  for(const key of routeKeys)if(filters[key])p.set(key,filters[key]);
  return "?"+p.toString()+"#route-workbench";
 };
 const link=(text,href)=>{const a=el("a",text);a.href=href;return a;};
 const pathLink=(name,r,id,refresh=true)=>{const a=link(name,url(r,id));if(refresh)navLinks.push([a,r,id]);return a;};
 const selected=a=>{a.setAttribute("aria-current","page");return a;};

 // Render the direct lesson path first. A missing/failing classification file
 // must not remove existing node links or the bench action.
 const tabs=byId("route-tabs"),track=byId("route-track"),detail=byId("route-detail");
 const heading=el("p",current.summary,"track-head"),list=el("ol",null,"node-list");
 current.steps.forEach((n,i)=>{
  const li=el("li"),a=pathLink("",current,n.id),number=el("span",String(i+1).padStart(2,"0"),"node-number");
  number.setAttribute("aria-hidden","true");a.append(number,el("strong",n.title),el("small",statusLabel(n)));
  if(n===step)selected(a);li.append(a);list.append(li);
 });
 track.replaceChildren(heading,list);
 const left=el("div",null,"node-main"),crumb=el("p",null,"route-crumb"),title=el("h2",step.title,"node-title");
 title.id="node-title";title.tabIndex=-1;
 crumb.append(el("span",current.title),el("span",(kind[step.kind]??"节点")+" · "+(statusLabel(step)??"路径"),"node-availability"));
 left.append(crumb,title);
 // A filter is not a new lesson selection. Keep the existing notice next
 // to the retained lesson, even when the Finder disclosure is closed.
 const retained=optionalId("route-filter-context");
 if(retained){retained.remove();left.append(retained);}
 let benchOpen=null,benchSecondary=null,suggestedJump=null;
 if(step.link){
  const action=el("div",null,"node-action"),open=link(step.linkLabel??"打开实验",step.link);
  open.className="node-open";action.append(open);benchOpen=open;
  const secondary=step.secondary??(step.id==="focus-observe"?
   {label:"自由旋转光具座",href:"../optical/index.html?preset=focus#optical-bench"}:null);
  if(secondary){const view=link(secondary.label,secondary.href);view.dataset.secondary="true";action.append(view);benchSecondary=view;}
  left.append(action);
 }else{
  const handsOn=current.steps.find(n=>n.link&&(n.status==="available"||n.extensionReady===true));
  if(handsOn){
   const action=el("div",null,"node-action"),jump=pathLink("查看本路径的可操作教具",current,handsOn.id);
   jump.dataset.routeJump="true";suggestedJump=jump;action.append(jump);left.append(action);
  }
 }
 left.append(el("p",step.body,"node-body"));
 const notes=el("div",null,"node-aside-body");
 const note=(label,content)=>{if(content)notes.append(el("strong",label),el("p",content));};
 const chips=(label,ids)=>{
  const items=(ids??[]).map(i=>nodeMap.get(i)).filter(Boolean);
  if(!items.length)return;
  const set=el("div",null,"node-chips");notes.append(el("strong",label),set);
  for(const {r,s} of items)set.append(pathLink(s.title,r,s.id));
 };
 note("模型范围",step.boundary);note("带进课堂的问题",step.question);note("可以拿来解释的证据",step.evidence);
 chips("先学这个",step.prerequisites);chips("到别处用同一种方法",step.related);
 const nav=el("nav",null,"node-nav");nav.setAttribute("aria-label","路径前后步骤");
 const prev=current.steps[index-1],sequential=current.steps[index+1];
 const next=step.next?nodeMap.get(step.next):(sequential?{r:current,s:sequential}:null);
 if(prev)nav.append(pathLink("上一步："+prev.title,current,prev.id));
 if(next)nav.append(pathLink((next.r===current?"下一步：":"换个学科也能用：")+next.s.title,next.r,next.s.id));
 detail.replaceChildren(left);
 if(nav.children.length)detail.append(nav);
 if(notes.children.length){
  const aside=el("details",null,"node-aside");aside.append(el("summary","课堂问题与关联知识"),notes);detail.append(aside);
 }
 detail.hidden=false;
 if(params.has("node"))document.title=step.title+" · 知识与实验";
 const sources=byId("route-sources"),cited=new Set(step.source??[]);
 const catalogue=globalThis.LabRouteFacets;
 const nodeGrade=(r,n)=>typeof catalogue?.getNodeGrade==="function"?catalogue.getNodeGrade(r.id,n.id):null;
 const citedGrade=nodeGrade(current,step);
 if(citedGrade){
  const p=el("p");p.append(link(citedGrade.reference,citedGrade.sourceUrl),document.createTextNode("（本教具的教材年级依据）"));sources.append(p);
 }
 for(const [id,s] of Object.entries(root.sources??{})){
  const p=el("p");p.append(link(s.title,s.url),document.createTextNode("。"+s.note+(cited.has(id)?"（本节点有关）":"")));sources.append(p);
 }
 // Old standalone setups and unit fixtures only contain the route DOM.
 // Native link labels stay exact in this baseline, including original routes.
 const plainTabs=()=>tabs.replaceChildren(...routes.map(r=>{
  const a=pathLink(r.title,r,r.start,false);return r===current?selected(a):a;
 }));
 plainTabs();
 const browser=optionalId("route-browser"),steps=optionalId("route-steps");
 const wide=globalThis.matchMedia?.("(min-width:761px)");
 const responsiveDetails=(box,enable=true)=>{
  let follows=true,expected=Boolean(enable&&wide?.matches);
  if(expected)box.open=true;
  box.addEventListener?.("toggle",()=>{if(box.open!==expected)follows=false;});
  wide?.addEventListener?.("change",e=>{if(follows){expected=Boolean(enable&&e.matches);box.open=expected;}});
 };
 if(browser){browser.hidden=false;responsiveDetails(browser);}
 if(steps){
  const stepHeading=optionalId("route-steps-label");
  if(stepHeading)stepHeading.textContent="路径步骤 · "+(index+1)+"/"+current.steps.length;
  if(current.steps.length>1||step.next){steps.hidden=false;responsiveDetails(steps,current.steps.length>1);}
 }
 if(!browser||!catalogue?.routes||!Array.isArray(catalogue.subjects)||!Array.isArray(catalogue.grades)||
    !Array.isArray(catalogue.stages)||typeof globalThis.history?.replaceState!=="function")return;
 const form=byId("route-filter"),clear=byId("route-filter-clear"),count=byId("route-result-count"),
       context=byId("route-filter-context"),total=byId("route-browser-total");
 const controls={stage:byId("route-stage"),subject:byId("route-subject"),grade:byId("route-grade")};
 if(!form||!clear||!count||!context||!total||Object.values(controls).some(c=>!c?.addEventListener))return;
 const labels=dict=>new Map(dict.filter(x=>typeof x?.id==="string"&&typeof x.label==="string").map(x=>[x.id,x]));
 const subjects=labels(catalogue.subjects),stages=labels(catalogue.stages),grades=labels(catalogue.grades),
       filterPage=5;
 if(!subjects.size||!stages.size||!grades.size)return;
 const routeData=new Map(routes.map(r=>{
  const f=catalogue.routes[r.id];
  const routeGrades=Array.isArray(f?.grades)?[...new Set(f.grades.filter(id=>grades.has(id)))]:[];
  const routeStages=[...new Set([...(Array.isArray(f?.stages)?f.stages.filter(id=>stages.has(id)):[]),
   ...routeGrades.map(id=>grades.get(id)?.stage).filter(id=>stages.has(id))])];
  return [r.id,{subject:subjects.has(f?.subject)?f.subject:"",grades:routeGrades,stages:routeStages,
   title:typeof f?.title==="string"&&f.title.trim()?f.title:r.title.replace(/^(?:小学|初中|高中)[^：:]{1,10}[：:]\s*/u,"")}];
 }));
 const valid=(data)=>{
  const stage=stages.has(data.stage)?data.stage:"",subject=subjects.has(data.subject)?data.subject:"";
  const grade=grades.has(data.grade)&&(!stage||grades.get(data.grade).stage===stage)?data.grade:"";
  return {stage,subject,grade};
 };
 const fromLocation=()=>{
  const p=new URLSearchParams(location.search);return valid(Object.fromEntries(routeKeys.map(k=>[k,p.get(k)])));
 };
 // Carry finding context only on these existing lesson identities.
 // These mappings do not add placements or assign a textbook grade.
 const scopedReturns=new Map([
  ["middle-geography/earth-rotation","earth"],
  ["high-geography/cold-front-lift","cold-front-lift"],
  ["middle-thermal/boiling-water","boiling-water"],
  ["middle-breathing/chest-breathing","chest-breathing"],
  ["middle-leaf/leaf-section","leaf-section"]
 ]);
 const optionSets=new WeakMap();
 const filterOptions=(control,options,name,value)=>{
  const set=options.map(o=>o.id).join(",");
  if(optionSets.get(control)!==set){
   const make=o=>{const t=el("option",o.label);t.value=o.id;return t;};
   control.replaceChildren(make({id:"",label:name}),...options.map(make));optionSets.set(control,set);
  }
  if(control.value!==value)control.value=value;
 };
 const score=(r,f)=>{
  if(r===current)return 10;
  const a=routeData.get(current.id),b=routeData.get(r.id);
  return f?0:(a.subject&&a.subject===b.subject?2:0)+(a.stages.some(id=>b.stages.includes(id))?1:0);
 };
 const stageOf=()=>filters.stage||grades.get(filters.grade)?.stage||"";
 const focusedFilter=()=>Object.values(filters).some(Boolean);
 const gradeLabel=(m)=>{
  const ys=m.grades.map(n=>grades.get(n).label),s=m.stages.map(n=>stages.get(n).label);
  if(ys.length>0)return ys.join("、");
  return s.length>0?s.join("／")+(s.length>1?" · 未细分":""):"";
 };
 const paintGroup=({rs,title,mark,alwaysTitle=false,limit=filterPage,matches,currentShown,benches=[]})=>{
  const group=el("section",null,"route-group");
  if(alwaysTitle&&title)group.append(el("h3",title));
  const rows=(rset,lead=[])=>{
   const items=el("ul",null,"route-result-list");
   for(const entry of lead){
    const context=new URLSearchParams({k12:entry.id,route:current.id,node:step.id});
    for(const key of routeKeys)if(filters[key])context.set(key,filters[key]);
    // This exact native href also carries the return when it is copied or
    // opened in a fresh tab without a referrer. Other entrances stay bare.
    const a=link("",entry.href+(["day-shadow","condensation-cup","heat-rail","filtration-primary"].includes(entry.id)?"?"+context.toString():"")),li=el("li");
    a.dataset.gradeBandBench=entry.id;
    a.append(el("strong",entry.title),el("small",[subjects.get(entry.subject)?.label,entry.bandLabel].filter(Boolean).join(" · ")));
    li.append(a);items.append(li);
   }
   for(const r of rset){
    const f=routeData.get(r.id),target=matches?.get(r.id),a=pathLink("",r,target?.n.id??r.start,false);
    const phase=target?grades.get(target.tag.grade).label+"（"+target.tag.edition+"）":mark||gradeLabel(f),
          subject=subjects.get(f.subject)?.label??"";
    const meta=[subject,phase].filter(Boolean).join(" · "),li=el("li");
    a.append(el("strong",target?.tag.title??f.title));if(meta)a.append(el("small",meta));
    if(r===current&&currentShown)selected(a);li.append(a);items.append(li);
   }
   return items;
  };
  const routeLimit=Math.max(0,limit-benches.length);
  const first=rs.slice(0,routeLimit);group.append(rows(first,benches));
  if(rs.length>routeLimit){
   const more=el("details",null,"route-more");more.append(el("summary","显示其余 "+(rs.length-routeLimit)+" 个主题"),rows(rs.slice(routeLimit)));group.append(more);
  }
  return group;
 };
 function paintFilters({resetScroll=false}={}){
  const stage=stageOf(),scanning=focusedFilter(),specific=grades.get(filters.grade);
  filterOptions(controls.stage,[...stages.values()],"全部学段",filters.stage);
  filterOptions(controls.subject,[...subjects.values()],"全部学科",filters.subject);
  filterOptions(controls.grade,[...grades.values()].filter(o=>!filters.stage||o.stage===filters.stage),"全部年级",filters.grade);
  const exact=[],uncertain=[],nodeMatches=new Map();
  for(const r of routes){
   const m=routeData.get(r.id);
   if((filters.subject&&m.subject!==filters.subject)||(stage&&!m.stages.includes(stage)))continue;
   if(specific){
    for(const n of r.steps){
     if(!n.link||n.status!=="available"||n.kind!=="lab")continue;
     const tag=nodeGrade(r,n);
     if(tag?.grade===specific.id){nodeMatches.set(r.id,{n,tag});break;}
    }
    if(nodeMatches.has(r.id)||m.grades.includes(specific.id))exact.push(r);
    else if(!m.grades.some(id=>grades.get(id).stage===specific.stage))uncertain.push(r);
    continue;
   }
   exact.push(r);
  }
  const order=(r,s)=>Number(nodeMatches.has(s.id))-Number(nodeMatches.has(r.id))||score(s,scanning)-score(r,scanning);
  exact.sort(order);uncertain.sort(order);
  const benches=specific?(catalogue.gradeBandBenches??[]).filter(entry=>entry.stage===stage&&
   (!filters.subject||filters.subject===entry.subject)&&entry.grades.includes(specific.id)):[];
  const length=exact.length+uncertain.length+benches.length;
  clear.hidden=!scanning;
  count.textContent=specific?[`${exact.length} 个已定位教材年级`,
   benches.length?`${benches.length} 个课标建议学段教具`:"",uncertain.length?`${uncertain.length} 个未细分`:""].filter(Boolean).join(" · "):`${length} 个主题`;
  total.textContent=scanning?`${length} 项`:"";
  const shownNode=nodeMatches.get(current.id)?.n;
  // For a concrete grade, an ungraded theme links to its usual start,
  // not to the different, already open lesson from that theme.
  const currentShown=(exact.includes(current)&&(!shownNode||shownNode===step))||
                     (uncertain.includes(current)&&startStep(current)===step);
  const currentHidden=scanning&&!currentShown;
  context.hidden=!currentHidden;context.textContent=currentHidden?`当前${benchOpen?"教具":"知识点"}不在筛选结果中，仍保留在操作区。`:"";
  if(currentHidden)detail.setAttribute("aria-describedby",context.id);
  else if(detail.getAttribute("aria-describedby")===context.id)detail.removeAttribute("aria-describedby");
  const content=[];
  if(exact.length||benches.length)content.push(paintGroup({rs:exact,title:benches.length?"按年级可找":"已定位教材年级",
   alwaysTitle:Boolean(specific&&uncertain.length),matches:nodeMatches,currentShown,benches}));
  if(uncertain.length){
   content.push(paintGroup({rs:uncertain,title:"同学段 · 未细分",mark:"未细分到年级",alwaysTitle:true,
                            limit:Math.max(1,filterPage-exact.length-benches.length),currentShown}));
  }
  if(!length)content.push(el("p","当前条件下没有主题。可以换个学科或年级，或清除筛选。","route-empty"));
  tabs.replaceChildren(...content);
  // Carry the selected filters only to the two verified chapter benches.
  // Foreign query keys, inactive selections, and every other lab link stay as authored.
  if(benchOpen&&nodeGrade(current,step)){
   const tag=nodeGrade(current,step),m=routeData.get(current.id);
   const matched=specific?.id===tag.grade&&(!filters.subject||filters.subject===m.subject);
   const query=new URLSearchParams();
   if(matched)for(const k of routeKeys)if(filters[k])query.set(k,filters[k]);
   benchOpen.href=step.link+(matched?"?k12=1&"+query.toString():"");
  }
  // Carry the existing primary math finder context, not an exact textbook grade claim.
  if(benchOpen&&current.id==="primary-measurement"&&step.id==="cube-net-fold"){
   const matched=["5","6"].includes(filters.grade)&&(!filters.stage||filters.stage==="primary")&&(!filters.subject||filters.subject==="math");
   const query=new URLSearchParams({k12:"cube-net"});
   if(matched)for(const key of routeKeys)if(filters[key])query.set(key,filters[key]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  const scopedReturn=scopedReturns.get(current.id+"/"+step.id);
  if(benchOpen&&scopedReturn){
   const source=new URLSearchParams(location.search),nodes=source.getAll("node");
   const explicit=!source.has("embed")&&source.getAll("route").length===1&&source.get("route")===current.id&&
    (nodes.length===1?nodes[0]===step.id:nodes.length===0&&step===startStep(current))&&
    routeKeys.every(key=>source.getAll(key).length<2&&(source.has(key)?Boolean(filters[key])&&source.get(key)===filters[key]:!filters[key]));
   const matched=scanning&&currentShown&&explicit;
   const query=new URLSearchParams({k12:scopedReturn});
   if(matched)for(const key of routeKeys)if(filters[key])query.set(key,filters[key]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  // A finder scope is not a grade assignment. The two circuit-meter views
  // share the same ungraded node and use this context only for navigation.
  if(benchOpen&&benchSecondary&&current.id==="electricity"&&step.id==="circuit-meter"){
   const matched=scanning&&(!stage||stage==="middle")&&(!filters.subject||filters.subject==="physics");
   const query=new URLSearchParams({k12:"meter"});
   if(matched)for(const k of routeKeys)if(filters[k])query.set(k,filters[k]);
   const suffix=matched?"?"+query.toString():"";
   benchOpen.href=step.link+suffix;
   benchSecondary.href=step.secondary.href+suffix;
  }
  // Preserve a teacher's finder scope when opening the standalone lens bench.
  if(benchOpen&&current.id==="optics"&&step.id==="lens-image"){
   const matched=filters.grade==="8"&&(!filters.stage||filters.stage==="middle")&&(!filters.subject||filters.subject==="physics");
   const query=new URLSearchParams({k12:"lens-image"});
   if(matched)for(const key of routeKeys)if(filters[key])query.set(key,filters[key]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  // The existing grade-eight optics entry opens a classroom rather than a
  // standalone bench. Carry only its three accepted finder values.
  if(benchOpen&&current.id==="optics"&&step.id==="focus-observe"){
   const matched=filters.grade==="8"&&(!filters.subject||filters.subject==="physics");
   const query=new URLSearchParams({k12:"1"});
   if(matched)for(const k of routeKeys)if(filters[k])query.set(k,filters[k]);
   benchOpen.href=step.link+(matched?"&"+query.toString():"");
  }
  // The camera transfer has no edition-grade tag; carry the teacher's
  // existing finder selection without using it as a curriculum claim.
  if(benchOpen&&current.id==="optics"&&step.id==="camera-transfer"){
   const source=new URLSearchParams(location.search);
   const single=(!source.has("embed")&&source.getAll("route").length===1&&source.getAll("node").length===1&&
    routeKeys.every(key=>source.getAll(key).length<2&&(source.has(key)?Boolean(filters[key])&&source.get(key)===filters[key]:!filters[key])));
   const matched=scanning&&single&&(!filters.stage||filters.stage==="middle")&&
    (!filters.subject||filters.subject==="physics")&&(!filters.grade||["7","8","9"].includes(filters.grade));
   const query=new URLSearchParams({k12:"camera-transfer"});
   if(matched)for(const key of routeKeys)if(filters[key])query.set(key,filters[key]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  // Preserve the matched primary-science finder scope, not a textbook grade.
  if(benchOpen&&current.id==="primary-forces"&&step.id==="spring-force-read"){
   const matched=scanning&&(!stage||stage==="primary")&&(!filters.subject||filters.subject==="science");
   const query=new URLSearchParams({k12:"spring-force"});
   if(matched)for(const key of routeKeys)if(filters[key])query.set(key,filters[key]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  // Keep the compatible teacher finder selection, not a specific grade claim,
  // when opening the one verified middle-school filtration workbench.
  if(benchOpen&&current.id==="solutions"&&step.id==="selective-filtration"){
   const matched=scanning&&(!stage||stage==="middle")&&(!filters.subject||filters.subject==="chemistry");
   const query=new URLSearchParams({k12:"selective-filtration"});
   if(matched)for(const k of routeKeys)if(filters[k])query.set(k,filters[k]);
   benchOpen.href=step.link+(matched?"?"+query.toString():"");
  }
  if(resetScroll)tabs.scrollTop=0;
  for(const [a,r,id] of navLinks)a.href=url(r,id);
  // An overview keeps its authored start, but its bench suggestion should
  // not jump across stages when the teacher has explicitly narrowed them.
  if(suggestedJump&&stage&&(!filters.subject||filters.subject===routeData.get(current.id).subject)){
   const id=catalogue.getStageBench?.(current.id,stage);
   const bench=current.steps.find(n=>n.id===id&&n.kind==="lab"&&n.status==="available"&&n.link);
   if(bench)suggestedJump.href=url(current,bench.id);
  }
 }
 const change=(values)=>{
  filters=valid(values);
  const p=new URLSearchParams(location.search);
  for(const k of routeKeys){if(filters[k])p.set(k,filters[k]);else p.delete(k);}
  const query=p.toString(),dest=location.pathname+(query?"?"+query:"")+(location.hash||"");
  try{globalThis.history.replaceState(globalThis.history.state,"",dest);}catch(_){/* Filtering still works in restricted embedded views. */}
  paintFilters({resetScroll:true});
 };
 for(const key of routeKeys)controls[key].addEventListener("change",()=>{
  const value=controls[key].value,next={...filters,[key]:value};
  if(key==="stage"&&value&&grades.has(next.grade)&&grades.get(next.grade).stage!==value)next.grade="";
  change(next);
 });
 form.addEventListener("submit",e=>e.preventDefault());
 clear.addEventListener("click",()=>{change({});controls.stage.focus();});
 const restore=()=>{
  filters=fromLocation();paintFilters();
  // An explicit filter destination should not land inside a closed narrow
  // disclosure. Ordinary workbench and catalogue returns keep their defaults.
  if(location.hash==="#route-filter")browser.open=true;
 };
 globalThis.addEventListener?.("popstate",restore);
 form.hidden=false;restore();
})();
