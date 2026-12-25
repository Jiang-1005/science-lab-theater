/* Local, explicitly requested previews. There are no microphone or network APIs. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(root,require('./sound-wave-core.js'));
  else if(typeof define==='function'&&define.amd)define(['./sound-wave-core'],Core=>factory(root,Core));
  else root.SoundWaveAudio=factory(root,root.SoundWaveCore);
})(typeof globalThis==='object'?globalThis:this,function soundWaveAudio(root,Core){
  'use strict';
  const duration=.7,maxGain=.08,attack=.035,release=.07,lead=.012;
  const startTimeout=1200,finishTimeout=1050;
  const finite=Number.isFinite, noop=()=>{};
  const reasonNames=new Set(['user','manual','changed','parameters','window','reset','hidden','pagehide','freeze','superseded','disposed','interrupted','time-limit']);
  const details=(status,fields)=>Object.freeze({status,...fields});
  const safe=(run)=>{try{return run();}catch(_){return undefined;}};

  function create(options={}){
    const scope=options.scope??root,doc=options.document??scope?.document;
    const onState=typeof options.onState==='function'?options.onState:noop;
    const setTimer=(scope?.setTimeout??root.setTimeout).bind(scope??root);
    const clearTimer=(scope?.clearTimeout??root.clearTimeout).bind(scope??root);
    let ctx=null,ctxListener=null,voice=null,pending=null,disposed=false,generation=0;
    let state=details('idle');
    const visible=()=>doc?.hidden!==true&&doc?.visibilityState!=='hidden'&&doc?.visibilityState!=='prerender';
    const publish=(status,more)=>{
      const report=details(status,more);state=report;safe(()=>onState(report));return report;
    };
    function releaseContext(){
      const old=ctx;
      ctx=null;
      if(!old)return;
      if(ctxListener)safe(()=>old.removeEventListener('statechange',ctxListener));
      ctxListener=null;
      if(old.state!=='closed'){
        const p=safe(()=>old.close());
        if(p&&typeof p.catch==='function')p.catch(noop);
      }
    }
    function unroute(v,cut){
      if(!v)return;
      clearTimer(v.watch);
      v.osc.onended=null;
      // Remove the destination route FIRST on user stop, switch or hide.
      // The natural preview uses its scheduled fade; a stop cannot leave a tail.
      safe(()=>v.gain.disconnect());
      if(cut)safe(()=>v.osc.stop(Math.max(0,v.ctx.currentTime)));
      safe(()=>v.osc.disconnect());
    }
    function removeVoice(cut){
      const previous=voice;voice=null;unroute(previous,cut);
    }
    function finishVoice(v){
      if(voice!==v)return state;
      removeVoice(false);releaseContext();
      return publish('ended',{track:v.track});
    }
    function refreshPlayback(){
      const v=voice;
      // The audio clock reaches the scheduled zero-gain stop even if
      // main-thread delivery of the oscillator's onended event lags.
      return v&&v.ctx.currentTime>=v.end?finishVoice(v):state;
    }
    function resolvePending(p,report){
      if(!p||p.done)return;
      p.done=true;clearTimer(p.timer);
      if(pending===p)pending=null;
      p.resolve(report);
    }
    function abandon(reason){
      generation++;
      const previous=pending;
      if(previous)resolvePending(previous,details('stopped',{reason,track:previous.track}));
      removeVoice(true);
    }
    function stop(reason='user'){
      const why=reasonNames.has(reason)?reason:'user';
      const running=!!voice||!!pending||state.status==='playing'||state.status==='starting';
      const track=state.track;
      abandon(why);releaseContext();
      return running?publish('stopped',{reason:why,track}):state;
    }
    function connectContext(){
      if(ctx?.state==='closed')releaseContext();
      if(ctx)return ctx;
      const make=[scope?.AudioContext,scope?.webkitAudioContext].filter((C,i,a)=>typeof C==='function'&&a.indexOf(C)===i);
      for(const C of make){
        const candidate=safe(()=>new C());
        if(!candidate)continue;
        ctx=candidate;
        ctxListener=()=>{
          if(voice?.ctx===candidate&&candidate.state!=='running')stop('interrupted');
        };
        safe(()=>candidate.addEventListener('statechange',ctxListener));
        return ctx;
      }
      return null;
    }
    function start(c,id,tone,track){
      if(disposed||id!==generation||ctx!==c)return details('stopped',{reason:'superseded',track});
      if(!visible()){
        releaseContext();return publish('stopped',{reason:'hidden',track});
      }
      if(c.state!=='running'){
        releaseContext();return publish('blocked',{reason:'activation',track});
      }
      if(!finite(c.sampleRate)||c.sampleRate<=2*(tone.signal?.highestFrequency??tone.frequency)){
        releaseContext();return publish('unsupported',{reason:'sample-rate',track});
      }
      if(!finite(c.currentTime)||c.currentTime<0){
        releaseContext();return publish('error',{reason:'clock',track});
      }
      const peak=tone.signal?maxGain:tone.amplitude*maxGain,begin=c.currentTime+lead,end=begin+duration;
      let osc,gain,v;
      try{
        if(tone.signal){
          const buffer=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate);
          Core.fillTimbrePCM(tone.signal,c.sampleRate,buffer.getChannelData(0));
          osc=c.createBufferSource();osc.buffer=buffer;
        }else{
          osc=c.createOscillator();
          osc.type='sine';
          osc.frequency.setValueAtTime(tone.frequency,begin);
        }
        gain=c.createGain();
        gain.gain.value=0;
        gain.gain.setValueAtTime(0,begin);
        gain.gain.linearRampToValueAtTime(peak,begin+attack);
        gain.gain.setValueAtTime(peak,end-release);
        gain.gain.linearRampToValueAtTime(0,end);
        osc.connect(gain);gain.connect(c.destination);
        v={ctx:c,osc,gain,watch:null,track,end};
        voice=v;
        osc.onended=()=>finishVoice(v);
        osc.start(begin);
        osc.stop(end);
        v.watch=setTimer(()=>{
          if(voice===v)stop('time-limit');
        },finishTimeout);
        return publish('playing',{track,frequency:tone.frequency,amplitude:tone.amplitude,duration});
      }catch(_){
        if(v&&voice===v)removeVoice(true);
        else{
          safe(()=>gain?.disconnect());safe(()=>osc?.stop());safe(()=>osc?.disconnect());
        }
        releaseContext();return publish('error',{reason:'audio-setup',track});
      }
    }
    function realActivation(e){
      // A native button dispatches a trusted click for pointer or keyboard.
      // currentTarget vanishes outside its synchronous listener. A stored
      // event or programmatically dispatched click cannot trigger sound.
      return !!(e?.type==='click'&&e.isTrusted===true&&e.currentTarget&&visible());
    }
    function play(parameters,event,key){
      const track=key==='a'||key==='b'?key:null;
      if(disposed)return Promise.resolve(details('stopped',{reason:'disposed',track}));
      if(!realActivation(event))return Promise.resolve(details('blocked',{reason:'gesture',track}));
      const tone={frequency:parameters?.frequency,amplitude:parameters?.amplitude,signal:parameters?.signal};
      abandon('superseded');
      const id=generation;
      if(!finite(tone.frequency)||tone.frequency<120||tone.frequency>880||
         !finite(tone.amplitude)||tone.amplitude<0||tone.amplitude>1||
         (tone.signal!==undefined&&(!Core?.isTimbreSignal(tone.signal)||tone.frequency!==tone.signal.frequency||tone.amplitude!==.1))){
        releaseContext();return Promise.resolve(publish('error',{reason:'parameters',track}));
      }
      if(tone.amplitude===0){
        releaseContext();
        return Promise.resolve(publish('silent',{track,frequency:tone.frequency,amplitude:0}));
      }
      // AudioParam values are single-precision. Respect a valid nonzero math
      // input without pretending that an underflowed preview is its waveform.
      if(Math.fround(maxGain*tone.amplitude)===0){
        releaseContext();
        return Promise.resolve(publish('too-small',{reason:'playback-resolution',track,frequency:tone.frequency,amplitude:tone.amplitude}));
      }
      const c=connectContext();
      if(!c)return Promise.resolve(publish('unsupported',{reason:'web-audio-unavailable',track}));
      if(c.state==='running')return Promise.resolve(start(c,id,tone,track));
      if(typeof c.resume!=='function'){
        releaseContext();return Promise.resolve(publish('unsupported',{reason:'web-audio-unavailable',track}));
      }
      let resume;
      try{resume=c.resume();}catch(_){
        releaseContext();return Promise.resolve(publish('blocked',{reason:'activation',track}));
      }
      return new Promise(resolve=>{
        const p={resolve,done:false,track,timer:null};
        pending=p;
        p.timer=setTimer(()=>{
          if(pending!==p||id!==generation)return;
          pending=null;releaseContext();
          resolvePending(p,publish('blocked',{reason:'activation-timeout',track}));
        },startTimeout);
        Promise.resolve(resume).then(()=>{
          if(pending!==p||id!==generation||ctx!==c||disposed)return;
          pending=null;
          if(!visible()){
            releaseContext();
            resolvePending(p,publish('stopped',{reason:'hidden',track}));
            return;
          }
          resolvePending(p,start(c,id,tone,track));
        },()=>{
          if(pending!==p||id!==generation||ctx!==c)return;
          pending=null;releaseContext();
          resolvePending(p,publish('blocked',{reason:'activation',track}));
        });
        publish('starting',{track});
      });
    }
    const visibility=()=>{if(!visible())stop('hidden');};
    const pagehide=()=>stop('pagehide');
    const freeze=()=>stop('freeze');
    safe(()=>doc?.addEventListener('visibilitychange',visibility));
    safe(()=>doc?.addEventListener('freeze',freeze));
    safe(()=>scope?.addEventListener('pagehide',pagehide));
    function dispose(){
      if(disposed)return state;
      disposed=true;
      safe(()=>doc?.removeEventListener('visibilitychange',visibility));
      safe(()=>doc?.removeEventListener('freeze',freeze));
      safe(()=>scope?.removeEventListener('pagehide',pagehide));
      return stop('disposed');
    }
    return Object.freeze({play,stop,refreshPlayback,getState:()=>state,dispose});
  }
  return Object.freeze({create,duration,maxGain});
});
