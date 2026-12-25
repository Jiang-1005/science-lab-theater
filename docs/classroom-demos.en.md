# Three-minute classroom demos: predict, then verify

Enter the original experiment benches from the science campus. Values below are simulation-model outputs, not physical measurements or actual geographic observations.

## Physics: why does current still flow when the switch is open?

In the DC circuit bench, first open the series/parallel comparison, then choose the rewiring mode and keep the source at 6 V, R1=6 Ω, R2=3 Ω.

1. With the orange R2 return lead at D, close the knife switch: the current in the source row is about 0.667 A. Open it: the current is 0.
2. Keep the knife switch open. Select the orange return lead and connect it to the empty E socket (or use the Connect E button). The source current is about 0.667 A again.
3. Ask students to trace the conducting path. The switch branch carries no current; moving one terminal creates a bypass.
4. Return the lead to D (or use Connect D) and open the switch to verify that source current returns to 0.

Scope: this is the designated R2 return-end connection, not unrestricted wiring. Distinguish source current from switch-branch current.

## Geography: does moving a front necessarily change the condensation heights?

At the cold-front bench, keep the starting temperature at 20 °C, A/B dew points at 16/12 °C, the shared lift at 700 m and the modeled A/B condensation heights near 500/1000 m.

1. On the bench, use View ruler and View front in order. Ask what will change when the blue front moves from 30 to 38 km, then record the original condition.
2. Grab the blue model front marker on the section, drag it horizontally, release, then use View ruler and View front again and record the new condition.
3. The front position changes, but the specified 700 m lift and 500/1000 m condensational heights remain unchanged. The model estimates the latter from temperature and dew point.
4. Return to the bench, open the records, select the two observations and compare them to separate the spatial parameter from the thermodynamic ones.

Scope: the condensation-height approximation is not a real cloud, rainfall or weather forecast.

## Physics: why is there still light when one slit is blocked?

Open the original double-slit bench in the physics hall. In “器材与参数” (apparatus and parameters), keep wavelength 600 nm, screen distance 1 m and slit spacing 0.30 mm; choose “仅比较双缝” (double slits only) and 100% transmission. Use “读屏” (read screen) → “光强” (intensity). Return to “全台” (full bench) to adjust each new transmittance, then read the screen again.

1. Set one-side transmittance to 100%: observe the fringe pattern and model intensity profile (peak near 1, trough near 0).
2. Set it to 25%: fringe contrast falls (model peak near 0.5625 and trough near 0.0625).
3. Set it to 0%: the other beam remains, so the double-slit interference fringes disappear while the simplified model intensity stays near 0.25. Ask students why it is interference contrast, not all light, that disappears.
4. Return to 100% to compare with the original screen while keeping other variables unchanged.

Scope: model intensity is normalized to the peak without attenuation. Single-slit diffraction is omitted; these are not photometer measurements.

![Original double-slit screen texture and intensity profile in three conditions](images/double-slit-intensity.png)

*Equivalent-source CPU software render and actual SVG curves; not a browser screenshot. Columns: 100%, 25%, 0% one-side transmittance.*

## Biology: zooming does not change experimental conditions

At the original leaf-light comparison bench in the biology hall, retain the shade and A/B light conditions. Choose “近看” (close view) and spread two fingers in empty canvas space (not on the shade). For example, a gesture from 50 to 70 px produces a 1.4× model magnification.

Observe the same leaf and shade from the front, top and underside; zooming does not change the experiment settings or the A/B readings. To read the color-change evidence, open “看证据” (view evidence) first. Reset only the camera using Home or “返回漫游” → “近看” (return to campus → close view), not “复原” (reset experiment); then move the actual shade to distinguish observation from changing variables.

Scope: this is 3D scene viewing-projection magnification, not a change to model size or settings, not optical microscope magnification or a physical measurement of leaf photosynthesis.

## Three-minute teaching card | Why does a galvanic cell need a salt bridge?

- **0:00–0:30 | Predict.** Open the in-hall cell overview with an empty notebook (explicitly clear prior notes or use a new lesson session). In “浓度与电阻” (concentration and resistance), apply the example conditions and close the details. Keep the model conditions (10 Ω load, 1 Ω internal resistance, both model concentrations 0.1 mol/L). Wire open, bridge connected. Does theoretical EMF alone guarantee sustained current?
- **0:30–1:30 | Three matched observations.** When the full bench shows an eligible “记一次” (record once), save it, click the virtual wire switch to close it, record, then click the salt bridge to open it and record again. Notebook 3 (“手记 3”) should show a complete matched set. For either path open, **model steady current is 0 A; load voltage and power are unavailable**. For both connected: **0.1 A, 1 V, 0.1 W**. Theoretical EMF is 1.1 V in all three.
- **1:30–2:40 | Change one condition.** Return to experiment, reconnect the bridge, enter Measure load (“测负载”), and click the virtual +1 Ω key. The close-up meter reads about +1.008 V. Return to the full bench and record when eligible: at 11 Ω, about 0.0917 A, 1.0083 V, 0.09243 W. It is a different profile, not a completed 10 Ω comparison.
- **2:40–3:00 | Exit question.** Which observation shows why the salt bridge matters? Why is theoretical 1.1 V not a measured 1.1 V?

**Limit:** Ideal steady-state simulation; both the external electronic and internal ionic paths are required. An unavailable reading is not measured zero voltage. All figures are model outputs, not physical chemical readings or laboratory instructions.

![Three conditions on the same galvanic bench with the native meter face](images/galvanic-three-states.png)

*Narrow-view source-model CPU render and actual meter texture, not physical measurements. Columns: wire open/bridge connected, both connected, wire connected/bridge open.*
