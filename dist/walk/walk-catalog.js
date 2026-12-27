(function (g) {
  'use strict';
  const school=['小学','初中','高中'], stages=['primary','middle','high'];
  const years=['','一年级','二年级','三年级','四年级','五年级','六年级','七年级','八年级','九年级','高一','高二','高三'];
  // Teachers commonly use spoken junior-high names or Arabic grade numerals.
  // Canonicalize only recognized qualifier tokens, not arbitrary topic text.
  const gradeAliases=new Map([
    ['初一','七年级'],['初二','八年级'],['初三','九年级'],
    ['高1','高一'],['高2','高二'],['高3','高三'],
    ...years.slice(1,10).map((name,i)=>[`${i+1}年级`,name])
  ]);
  // Older course names and the full academic labels are common teacher queries.
  // Keep the authored subject keys and all actual placement metadata unchanged.
  const subjectAliases=new Map([['信息技术','信息科技'],['生物学','生物'],['物理学','物理'],['地理学','地理']]);
  const normalize=value=>String(value??'').toLocaleLowerCase('zh-CN');
  const stageFor=g=>stages[g<=6?0:g<=9?1:2];
  const stageKey=s=>s==='junior'?'middle':s==='senior'?'high':s;
  // Split only recognized leading/suffix school qualifiers. Preserve arbitrary
  // topic text, and never split a one-letter residual (e.g. 科学家).
  function queryWords(query,qualifiers){
    const ordered=[...qualifiers].sort((a,b)=>b.length-a.length);
    const chunks=normalize(query).trim().split(/\s+/).filter(Boolean);
    return chunks.flatMap(chunk=>{
      if(qualifiers.has(chunk))return [chunk];
      let rest=chunk;const left=[],right=[];
      for(let guard=0;guard<4&&rest;guard++){
        if(qualifiers.has(rest)){left.push(rest);rest='';break;}
        const match=ordered.find(q=>rest.startsWith(q)&&rest.length-q.length>=2);
        if(!match)break;
        left.push(match);rest=rest.slice(match.length);
      }
      for(let guard=0;guard<3&&rest;guard++){
        const match=ordered.find(q=>rest.endsWith(q)&&rest.length-q.length>=2);
        if(!match)break;
        right.unshift(match);rest=rest.slice(0,-match.length);
      }
      return [...left,...(rest?[rest]:[]),...right];
    });
  }
  function urlFor(item){
    const href=item?.href;
    if(typeof href!=='string'||!/^\/(?!\/)/.test(href)||/[\\\u0000-\u0020]/u.test(href))return null;
    try {
      const url=new URL(href,'https://lab.invalid');
      if(url.origin!=='https://lab.invalid'||/^\/(?:plaza|walk|learning)(?:\/|$)/i.test(url.pathname)||!url.pathname.endsWith('.html'))return null;
      return href;
    } catch(_){return null;}
  }
  // Strict search stays primary. For explicit classroom phrasing only,
  // remove the action wrapper, keeping every concrete topic and qualifier.
  // This is not semantic search: unknown terms and conflicting grades
  // continue to produce no match instead of guessing a different apparatus.
  function teacherWords(query){
    const raw=normalize(query).trim();
    const parts=raw.split(/[，,、；;。！？!?]/u).map(x=>x.trim()).filter(Boolean);
    let changed=parts.length>1;
    const out=parts.flatMap(part=>{
      const m=part.match(/^用([^，。]{2,20})观察([^，。]{2,24})$/u);
      if(m){changed=true;return [m[1],m[2]];}
      const n=part.match(/^用([^，。]{2,24})做实验$/u);
      if(n){changed=true;return [n[1]];}
      const v=part.match(/^能拖([^的，。]{2,16})的([^，。]{2,24})$/u);
      if(v){changed=true;return [v[1],v[2]];}
      return [part];
    });
    return changed?out.join(' '):null;
  }
  function findWithPlacements(catalog,subject='',grade=0,query='',allowTeacherPhrase=true){
    const value=Number(grade);
    if(value!==0&&(!Number.isInteger(value)||value<1||value>12))return [];
    const scope=value?stageFor(value):'';
    const labels=new Map((catalog?.subjects||[]).map(s=>[s.id,s.label]));
    const editionLabels=[...new Set((catalog?.items||[]).flatMap(i=>i.placements||[i]).map(p=>String(p.gradeLabel||'').match(/^([\u4e00-\u9fff]{2,6}版)\s/u)?.[1]).filter(Boolean))].map(normalize);
    const qualifiers=new Set([...labels.values(),...school,...years.slice(1),...gradeAliases.keys(),...subjectAliases.keys(),...editionLabels].map(normalize));
    const words=queryWords(query,qualifiers).map(word=>gradeAliases.get(word)||subjectAliases.get(word)||word);
    const requestedYears=words.map(w=>years.indexOf(w)).filter(g=>g>0);
    if(requestedYears.length>1&&new Set(requestedYears).size>1)return [];
    if(value&&requestedYears.some(g=>g!==value))return [];
    const matches=(catalog?.items||[]).flatMap(item=>{
      if(item.isIndependent!==true||!urlFor(item))return [];
      const topic=normalize([item.title,item.description,item.summary,item.aliases,item.tags,item.keywords].flat().filter(Boolean).join(' '));
      const placement=(item.placements?.length?item.placements:[item]).find(p=>{
        if(subject&&p.subject!==subject)return false;
        const grades=(p.grades||[]).map(Number).filter(g=>Number.isInteger(g)&&g>=1&&g<=12);
        const schools=[p.stage,...(p.stages||[]),...grades.map(stageFor)].map(stageKey);
        if(scope&&(!schools.includes(scope)||(grades.length&&!grades.includes(value))))return false;
        if(!words.length)return true;
        const terms=[labels.get(p.subject),...schools.map(s=>school[stages.indexOf(s)]),...grades.filter(g=>!value||g===value).map(g=>years[g])].filter(Boolean).map(normalize);
        const edition=normalize(p.gradeLabel||'');
        // A stage-only item is eligible for a compatible year, just as in the
        // existing year filter. Its original stage-only label stays intact;
        // an edition filter must never treat this as a textbook-year match.
        const yearMatch=w=>{
          const g=years.indexOf(w);
          if(g<1)return null;
          if(value&&g!==value)return false;
          return grades.length?grades.includes(g):p.gradePrecision==='stage-only'&&schools.includes(stageFor(g));
        };
        const haystack=[topic,...terms,edition].join(' ');
        return words.every(w=>{
          const year=yearMatch(w);if(year!==null)return year;
          if(editionLabels.includes(w))return edition.startsWith(w+' ');
          return qualifiers.has(w)?terms.includes(w):haystack.includes(w);
        });
      });
      // Display the same subject, year and text placement that matched.
      return placement?[{item,placement}]:[];
    });
    // Exact authored year/band before a stage-only alternative. No grade
    // data is invented; the original placement label is still displayed.
    if(!matches.length&&allowTeacherPhrase){
      const phrase=teacherWords(query);
      if(phrase&&queryWords(phrase,qualifiers).some(w=>!qualifiers.has(w)))
        return findWithPlacements(catalog,subject,grade,phrase,false);
    }
    return requestedYears.length?matches.sort((a,b)=>Number((b.placement.grades||[]).map(Number).includes(requestedYears[0]))-Number((a.placement.grades||[]).map(Number).includes(requestedYears[0]))):matches;
  }
  function find(catalog,subject='',grade=0,query=''){
    return findWithPlacements(catalog,subject,grade,query).map(({item})=>item);
  }
  const api=Object.freeze({find,findWithPlacements,urlFor});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.ScienceWalkCatalog=api;
})(globalThis);
