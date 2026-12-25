/* Wall-clock adapter only. It never detects a physical or collision event. */
(function (root,factory){
  if(typeof module==='object'&&module&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.CartCollisionClock=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze,abs=n=>n<0n?-n:n,ten=p=>10n**BigInt(p);
  const constants=freeze({duration:8,frameCapMs:80,resumeGapMs:250,ticksPerSecond:1000000});
  const invalidNow='invalid-wall-clock',invalidModel='invalid-model-time';
  function r(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;while(b)[a,b]=[b,a%b];
    return {n:n/a,d:d/a};
  }
  const ZERO=r(0n),END=r(8n),CAP=r(80n),GAP=r(250n),WALL_MAX=r(BigInt(Number.MAX_SAFE_INTEGER));
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const plus=(a,b)=>r(a.n*b.d+b.n*a.d,a.d*b.d);
  const sub=(a,b)=>r(a.n*b.d-b.n*a.d,a.d*b.d);
  function parse(raw,model){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim();
    if(text.length>(model?768:90))return null;
    if(model){
      // Leave room for multiplying by the 10^6 time base so the output stays
      // directly replayable by the analytical model's 400-digit parser.
      const f=/^([+-]?\d{1,380})\s*\/\s*([+-]?\d{1,380})$/.exec(text);
      if(f){const d=BigInt(f[2]);return d===0n?null:r(BigInt(f[1]),d);}
    }
    const parts=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!parts)return null;
    const head=parts[2]||'0',tail=parts[3]||parts[4]||'',ex=+(parts[5]||0);
    if(head.length+tail.length>70||Math.abs(ex)>60)return null;
    let n=BigInt(head+tail)*(parts[1]==='-'?-1n:1n),p=tail.length-ex;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>60)return null;
    return p>=0?r(n,ten(p)):r(n*ten(-p));
  }
  function textOf({n,d}){
    if(d===1n)return String(n);
    let rest=d,twos=0,fives=0;
    while(rest%2n===0n){rest/=2n;twos++;}
    while(rest%5n===0n){rest/=5n;fives++;}
    const p=Math.max(twos,fives);
    if(rest!==1n||p>60)return n+'/'+d;
    const s=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  function numeric({n,d}){
    if(n===0n)return 0;
    const N=abs(n),p=22+String(d).length-String(N).length;
    const a=p>=0?N*ten(p):N,b=p>=0?d:d*ten(-p);
    return Number((n<0n?'-':'')+((a+b/2n)/b)+'e'+(-p));
  }
  function wall(value){
    const q=parse(value,false);
    return q!==null&&cmp(q,ZERO)>=0n&&cmp(q,WALL_MAX)<=0n?q:null;
  }
  function model(value){
    const q=parse(value,true);
    return q!==null&&cmp(q,ZERO)>=0n&&cmp(q,END)<=0n?q:null;
  }
  function create(){
    let anchor=ZERO,visible=ZERO,cumulativeMs=ZERO,last=null,running=false;
    const snap=(ok,reason,advanced=ZERO)=>freeze({ok,time:numeric(visible),timeExact:textOf(visible),running,
      advanced:numeric(advanced),atLimit:cmp(visible,END)===0n,reason});
    function start(nowMs,modelSeconds){
      const w=wall(nowMs);
      if(w===null)return snap(false,invalidNow);
      const startAt=modelSeconds===undefined?visible:model(modelSeconds);
      if(startAt===null)return snap(false,invalidModel);
      anchor=visible=startAt;cumulativeMs=ZERO;last=w;running=cmp(visible,END)<0n;
      return snap(true,running?'started':'at-limit');
    }
    function step(nowMs){
      if(!running)return snap(true,cmp(visible,END)===0n?'at-limit':'not-running');
      const w=wall(nowMs);
      if(w===null)return snap(false,invalidNow);
      if(cmp(w,last)<=0n)return snap(true,'non-increasing');
      const actual=sub(w,last);last=w;
      // Pause credit over a tab/background/sleep gap; only accept the first
      // smooth following step. A merely slow frame still advances up to CAP.
      if(cmp(actual,GAP)>=0n)return snap(true,'resume-gap');
      const slow=cmp(actual,CAP)>0n;
      cumulativeMs=plus(cumulativeMs,slow?CAP:actual);
      const micros=cumulativeMs.n*1000n/cumulativeMs.d;
      const next=plus(anchor,r(micros,1000000n));
      const prior=visible;
      visible=cmp(next,END)>=0n?END:next;
      const advanced=sub(visible,prior);
      if(cmp(visible,END)===0n){running=false;return snap(true,'at-limit',advanced);}
      return snap(true,slow?'frame-cap':advanced.n===0n?'subtick':'advanced',advanced);
    }
    function pause(){running=false;last=null;return snap(true,'paused');}
    function reset(){anchor=visible=cumulativeMs=ZERO;last=null;running=false;return snap(true,'reset');}
    return freeze({start,step,pause,reset});
  }
  return freeze({constants,create});
});
