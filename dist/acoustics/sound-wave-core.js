/* Classroom time-domain model, not a sound-pressure instrument or a listening test. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.SoundWaveCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const freeze = Object.freeze;
  const has = (ob, key) => Object.prototype.hasOwnProperty.call(ob, key);
  const record = (value) => value !== null && typeof value === 'object' &&
    Object.prototype.toString.call(value) === '[object Object]';
  const limits = freeze({
    frequency: freeze([120, 880]),
    amplitude: freeze([0, 1]),
    windowMs: freeze([5, 10, 20])
  });
  const defaults = freeze({
    a: freeze({ frequency: 220, amplitude: .35 }),
    b: freeze({ frequency: 440, amplitude: .35 }),
    windowMs: 10
  });
  const sampleIntervals = 512;
  const amplitudeAxis = freeze([-1, 1]);
  const grids = new Map(limits.windowMs.map((windowMs) => [windowMs, freeze({
    timesMs: freeze(Array.from({ length: sampleIntervals + 1 }, (_, i) => i * windowMs / sampleIntervals)),
    axis: freeze({ time: freeze([0, windowMs]), amplitude: amplitudeAxis })
  })]));
  const decimalPattern = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,3}))?$/;
  const fail = (field, code, message) => freeze({ ok: false, field, code, message });

  // Value domains and exact zero are checked before Float64 projection; never clamp.
  function numberLiteral(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string' || raw.length > 48) return null;
    const match = decimalPattern.exec(raw);
    if (!match || match[0].length !== raw.length) return null;
    const before = match[2] || '';
    const after = match[3] || match[4] || '';
    const exponent = Number(match[5] || 0);
    if (Math.abs(exponent) > 100 || before.length + after.length > 32) return null;
    let numerator = BigInt(before + after);
    let denominator = 1n;
    const scale = exponent - after.length;
    if (scale >= 0) numerator *= 10n ** BigInt(scale);
    else denominator = 10n ** BigInt(-scale);
    if (match[1] === '-') numerator = -numerator;
    return { numerator, denominator, value: numerator === 0n ? 0 : Number(raw) };
  }

  function compare(a, b) {
    const delta = a.numerator * b.denominator - b.numerator * a.denominator;
    return delta < 0n ? -1 : delta > 0n ? 1 : 0;
  }
  const integer = (i) => ({ numerator: BigInt(i), denominator: 1n, value: i });

  function parse(input, key, fallback, accepted, field = key) {
    const val = numberLiteral(has(input, key) ? input[key] : fallback);
    if (!val) return fail(field, 'invalid-number', '请输入有效数值，不能留空或使用无法处理的精度。');
    if (key === 'windowMs') {
      if (!accepted.some((n) => compare(val, integer(n)) === 0)) {
        return fail(field, 'invalid-window', '同一观察窗只能选 5、10 或 20 ms。');
      }
    } else if (compare(val, integer(accepted[0])) < 0 || compare(val, integer(accepted[1])) > 0) {
      const name = key === 'frequency' ? '频率（Hz）' : '相对振幅';
      return fail(field, 'out-of-range', name + '须在 ' + accepted[0] + ' 到 ' + accepted[1] + ' 之间。');
    }
    return { ok: true, exact: val };
  }

  function readTrack(input, key) {
    const source = has(input, key) ? input[key] : defaults[key];
    if (!record(source)) return fail(key, 'invalid-track', '每个声波轨都需要频率与相对振幅参数。');
    const f = parse(source, 'frequency', defaults[key].frequency, limits.frequency, key + '.frequency');
    if (!f.ok) return f;
    const a = parse(source, 'amplitude', defaults[key].amplitude, limits.amplitude, key + '.amplitude');
    if (!a.ok) return a;
    return { ok: true, frequency: f.exact, amplitude: a.exact };
  }

  const zeroSamples = freeze(Array(sampleIntervals + 1).fill(0));
  const noExtrema = freeze([]);

  function sampleWave(rawFrequency, amplitude, windowMs) {
    // Exact modulo arithmetic for sampled zero crossings, then evaluate in the first
    // quadrant. This avoids false nonzero endpoints at exact zero, and preserves a
    // tiny, real signed displacement near a zero crossing (no tolerance clipping).
    const delta = rawFrequency.numerator * BigInt(windowMs);
    const full = rawFrequency.denominator * (1000n * BigInt(sampleIntervals));
    const half = full / 2n;
    const quarter = full / 4n;
    const threeQuarters = quarter * 3n;
    const fullAsNumber = Number(full);
    let phase = 0n;
    const samples = [];
    for (let i = 0; i <= sampleIntervals; i += 1) {
      let distance;
      let sign = 1;
      if (phase <= quarter) distance = phase;
      else if (phase <= half) distance = half - phase;
      else if (phase <= threeQuarters) {
        distance = phase - half;
        sign = -1;
      } else {
        distance = full - phase;
        sign = -1;
      }
      samples.push(distance === 0n ? 0 : sign * amplitude * Math.sin(2 * Math.PI * (Number(distance) / fullAsNumber)));
      phase += delta;
      // Max 880 Hz × 20 ms = 17.6 cycles / 512 intervals, hence one modulo step is enough.
      if (phase >= full) phase -= full;
    }
    return freeze(samples);
  }

  function peakMarkers(rawFrequency, amplitude, windowMs) {
    // In the exact model, y hits +/-A at t=(1+2j)/(4f). Keep markers only
    // when their exact times are in the current window, including equality.
    const markers = [];
    const den = 4n * rawFrequency.numerator;
    const markerUnit = 1000n * rawFrequency.denominator;
    const limit = BigInt(windowMs) * den;
    for (let i = 0n; (1n + 2n * i) * markerUnit <= limit; i += 1n) {
      const marker = (1n + 2n * i) * markerUnit;
      // Only project markers proven in bounds. Do not include an out-of-window
      // peak simply because its floating-point coordinate rounds to the edge.
      const timeMs = Math.min(windowMs, Number(marker) / Number(den));
      markers.push(freeze({ timeMs, y: i % 2n === 0n ? amplitude : -amplitude }));
    }
    return freeze(markers);
  }

  function track(raw, windowMs) {
    const frequency = raw.frequency.value;
    const amplitude = raw.amplitude.value;
    const hasWave = raw.amplitude.numerator !== 0n;
    // Count return to the same rising phase from t=0, not the sampled
    // peaks or every zero crossing. A fractional endpoint never earns a cycle.
    const wholeCyclesInWindow = hasWave ? Number(
      raw.frequency.numerator * BigInt(windowMs) / (1000n * raw.frequency.denominator)) : null;
    return freeze({
      frequency,
      amplitude,
      // These two are computed from the setting, not read off a count of peaks.
      periodMs: 1000 / frequency,
      cyclesInWindow: frequency * windowMs / 1000,
      // The signal contains periodic variation; this flag never means "audible".
      periodObservable: hasWave,
      wholeCyclesInWindow,
      fullCycleInWindow: wholeCyclesInWindow > 0,
      status: hasWave ? 'wave' : 'flat',
      samples: hasWave ? sampleWave(raw.frequency, amplitude, windowMs) : zeroSamples,
      extrema: hasWave ? peakMarkers(raw.frequency, amplitude, windowMs) : noExtrema
    });
  }

  function solve(input = defaults) {
    if (!record(input)) return fail('input', 'invalid-input', '请输入两轨参数及共同观察窗。');
    const window = parse(input, 'windowMs', defaults.windowMs, limits.windowMs);
    if (!window.ok) return window;
    const a = readTrack(input, 'a');
    if (!a.ok) return a;
    const b = readTrack(input, 'b');
    if (!b.ok) return b;
    const windowMs = window.exact.value;
    const grid = grids.get(windowMs);
    return freeze({
      ok: true,
      params: freeze({
        a: freeze({ frequency: a.frequency.value, amplitude: a.amplitude.value }),
        b: freeze({ frequency: b.frequency.value, amplitude: b.amplitude.value }),
        windowMs
      }),
      timesMs: grid.timesMs,
      axis: grid.axis,
      tracks: freeze({ a: track(a, windowMs), b: track(b, windowMs) }),
      comparison: freeze({
        sameFrequency: compare(a.frequency, b.frequency) === 0,
        sameAmplitude: compare(a.amplitude, b.amplitude) === 0
      })
    });
  }

  // Fixed classroom comparison: equal digital RMS, not equal perceived loudness.
  // Each registered spectrum is the actual input to the graph, diaphragm and PCM.
  const timbreAxis = freeze([-.15,.15]);
  const timbreFrequency = 440, timbreScale = .1;
  const partial = (order,coefficient) => freeze({order,frequency:timbreFrequency*order,coefficient});
  function meteredSignal(thirdRatio,thirdPhase=0) {
    // Two sine components are orthogonal over a whole fundamental period.
    // A₁²+A₃² stays fixed so only their mix changes, not the digital RMS.
    const normalization=Math.sqrt(1+thirdRatio**2),
      partials=freeze(thirdRatio===0?[partial(1,timbreScale)]:
        [partial(1,timbreScale/normalization),partial(3,timbreScale*thirdRatio/normalization)]);
    return freeze({frequency:timbreFrequency,partials,thirdRatio,...(thirdPhase?{thirdPhase}:{}),
      rms:Math.sqrt(partials.reduce((sum,p)=>sum+p.coefficient**2/2,0)),
      highestFrequency:partials.at(-1).frequency});
  }
  const timbreSignals=new Map([['sine',0],['harmonic25',.25],['third',.5],['harmonic75',.75],['harmonic100',1]]
    .map(([key,ratio])=>[key,meteredSignal(ratio)]));
  const reversedTimbres=new Map([...timbreSignals].map(([key,signal])=>
    [key,signal.thirdRatio?meteredSignal(signal.thirdRatio,180):signal]));
  const pureTimbre=timbreSignals.get('sine'),registeredTimbres=new Set([...timbreSignals.values(),...reversedTimbres.values()]);
  const isTimbreSignal = signal => registeredTimbres.has(signal);
  function sampleTimbre(signal,cycles) {
    const phase=cycles%1;
    const t=Math.abs(phase);
    if(t===0||t===.5)return 0;
    const ratio=signal.thirdRatio,reversed=signal.thirdPhase===180;
    if(registeredTimbres.has(signal)&&((reversed&&ratio===.5)||ratio===1)){
      // For these mixes, two separately rounded partials falsely disagree
      // at common classroom phase stops or erase a real adjacent signal.
      // Factor the same sum around its exact roots; never epsilon-snap it.
      const tau=2*Math.PI,a=signal.partials[0].coefficient,
        fundamental=Math.sin(tau*(t<.25?t:t>.75?t-1:.5-t))*(phase<0?-1:1);
      if(reversed){
        // sin(x) - r sin(3x) = 2r sin(x)[cos(2u) - cos(2x)].
        // u is the root in this quadrant (in radians in that identity).
        const q=Math.floor(4*t),p=q===0?1:q===1?5:q===2?7:11,d=ratio===1?(1+2*q)/8:p/12;
        if(t===d)return 0;
        // A twelfth is not binary-exact. Recover d - p/12 before using
        // the offset so even the neighbouring representable inputs retain
        // their genuine magnitude. Both power-of-two products are exact.
        const offset=(t-d)+(ratio===1?0:((8*d-p)+4*d)/12);
        return 4*ratio*a*fundamental*Math.sin(tau*(t+d))*Math.sin(tau*offset);
      }
      // sin(x) + sin(3x) = 4 sin(x) cos²(x); these roots do not change sign.
      const d=t<.5?.25:.75;
      if(t===d)return 0;
      const atNode=Math.sin(tau*(t-d));
      return 4*a*fundamental*atNode*atNode;
    }
    let value=0;
    for(const p of signal.partials){
      // The spectral ordinate remains a magnitude; only the third
      // component's actual sample changes sign in the reversed comparison.
      const sign=p.order===3&&signal.thirdPhase===180?-1:1;
      value+=sign*p.coefficient*Math.sin(2*Math.PI*p.order*phase);
    }
    return value;
  }
  function fillTimbrePCM(signal,sampleRate,output) {
    if(!isTimbreSignal(signal)||!Number.isFinite(sampleRate)||sampleRate<=2*signal.highestFrequency)
      throw new RangeError('Invalid comparison signal or sample rate');
    // Reduce the sample index *before* division: an exact rational phase
    // does not pick up a false residual just because several cycles elapsed.
    for(let i=0;i<output.length;i++)output[i]=sampleTimbre(signal,(i*signal.frequency%sampleRate)/sampleRate);
    return output;
  }
  function compareTimbre(windowMs,bPartials='third',thirdPhase=0) {
    windowMs=Number(windowMs);
    const b=(thirdPhase===0?timbreSignals:thirdPhase===180?reversedTimbres:null)?.get(bPartials);
    if(!grids.has(windowMs)||!b)
      return fail('timbre','invalid-comparison','请选择已有的观察窗和B轨波形。');
    const grid=grids.get(windowMs);
    function line(signal){
      return freeze({
        frequency:signal.frequency, amplitude:timbreScale, periodMs:1000/signal.frequency,
        cyclesInWindow:signal.frequency*windowMs/1000,
        wholeCyclesInWindow:Math.floor(signal.frequency*windowMs/1000),periodObservable:true,fullCycleInWindow:true,
        status:'wave',signal,extrema:noExtrema,
        samples:freeze(grid.timesMs.map(ms=>sampleTimbre(signal,(ms*signal.frequency%1000)/1000)))
      });
    }
    return freeze({ok:true,timbre:bPartials,params:freeze({windowMs}),timesMs:grid.timesMs,
      axis:freeze({time:grid.axis.time,amplitude:timbreAxis}),
      tracks:freeze({a:line(pureTimbre),b:line(b)})});
  }
  return freeze({ defaults, limits, sampleIntervals, solve, compareTimbre, isTimbreSignal, sampleTimbre, fillTimbrePCM });
});
