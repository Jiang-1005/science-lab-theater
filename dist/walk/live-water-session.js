(function (g) {
  'use strict';
  function create(core) {
    if (!core || typeof core.solve !== 'function' || !core.defaults || !core.axis) {
      throw new TypeError('Live water session needs WaterFeedbackCore.');
    }
    const unit = 1e6;
    const stop = Math.round(core.axis.time[1] * unit);
    const disturbance = Math.round(core.defaults.disturbanceTime * unit);
    let time = 0, duration = core.defaults.openDuration, target = core.defaults.target, faultAt = core.defaults.sensorFaultAt, running = false, data = null, solution = null;
    function project() {
      const solved = core.solve({t:time/unit,openDuration:duration,target,sensorFaultAt:faultAt});
      if (!solved.ok) throw new Error('Original water feedback model rejected session clock.');
      solution=solved;
      const {open,feedback} = solved.groups;
      data = Object.freeze({
        t:solved.t, timerHeight:open.height, feedbackHeight:feedback.height,
        timerPump:open.pumpOn, feedbackPump:feedback.pumpOn, running,
        target:solved.params.target, flow:solved.params.flow, faultAt:solved.params.sensorFaultAt,
        duration:solved.params.openDuration, durationAdjustmentAllowed:!running&&time===0,
        disturbed:time>=disturbance, disturbanceTime:disturbance/unit,
        sensorSample:feedback.sensor?.sampledAt??null,
        ended:time>=stop, maxHeight:solved.axis.height[1]
      });
      return data;
    }
    function move(next, play=running) {
      next = Math.min(stop,Math.max(0,next));
      if (next>=stop) play=false;
      if(time===next && running===play && data) return data;
      time=next; running=play;
      return project();
    }
    function dispatch(action,value) {
      switch(action) {
        case 'duration': {
          if(running||time!==0)return data;
          const next=typeof value==='string'&&/^(0|2|4)$/.test(value)?Number(value):value;
          if((next!==0&&next!==2&&next!==4)||next===duration)return data;
          duration=next;return project();
        }
        case 'target': {
          // Set a counterfactual before the trial, never recompute a
          // completed trajectory under an undisclosed new setpoint.
          if(running||time!==0)return data;
          const next=typeof value==='string'&&/^[0-9]{2}$/.test(value)?Number(value):value;
          const bounds=core.limits?.target;
          if(!bounds||!Number.isInteger(next)||next<bounds[0]||next>bounds[1]||next===target)return data;
          target=next;return project();
        }
        case 'sensor-fault': {
          // A deliberately selected illustrative fault belongs to the next
          // unchanged trial, never to a running or previously viewed history.
          if(running||time!==0||value!=='normal'&&value!=='8')return data;
          const next=value==='normal'?null:8;
          if(next===faultAt)return data;
          faultAt=next;return project();
        }
        case 'toggle': return move(time,!running);
        case 'step': return move(time+unit,false);
        case 'perturb': return time>=disturbance?data:move(disturbance,running);
        case 'reset': return move(0,false);
        default: return data;
      }
    }
    function tick(seconds) {
      if(!running||!Number.isFinite(seconds)||seconds<=0) return data;
      const elapsed = Math.round(Math.min(seconds,stop/unit)*unit);
      return elapsed>0?move(time+elapsed):data;
    }
    project();
    return Object.freeze({getState:()=>data,solutionFor:state=>state===data?solution:null,dispatch,tick});
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports) module.exports=api;
  else g.ScienceLiveWaterSession=api;
})(globalThis);
