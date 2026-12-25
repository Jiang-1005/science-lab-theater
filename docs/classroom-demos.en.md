# Three-minute classroom demos: predict, then verify

Except where a standalone lab is specified, enter the original experiment benches from the locally served science campus. Follow the [README quick start](../README.en.md#quick-start), run `python3 -m http.server 8000 --directory dist` at the repository root, then open `http://localhost:8000/walk/index.html`. Use the local source from the same published snapshot: the live demonstration evolves independently and may not include the newer controls described here. Values below are simulation-model outputs, not physical measurements or actual geographic observations.

## Physics: why does the spring scale reading fall as buoyancy increases?
**Teacher follow-along card | 2–3 minutes | Idealized virtual model**

**Enter:** Science Plaza → Where to go (“去哪儿”) → Walk to the Physics Hall (“走到物理馆”) → Enter it (“进入物理馆”) → Buoyancy bench (前往浮力台) → Close force view (受力近看). Open **Adjust parameters (调参数)**; set mass to **240 g**, liquid density to **1.12 g/cm³** (1120 kg/m³), and the height of the block's bottom to **8.00 cm**. Close the parameter panel to expose the orange lifting handle.

1. **Observe:** The block's bottom is level with the initial liquid surface; displaced volume is **0.00 cm³** and the spring scale reads **2.352 N**.
2. **Manipulate:** Drag the orange handle downward until the block's bottom is **7.25 cm** above the tank floor. Release and let the display settle.
3. **Record:** Spring scale **2.161 N**, displaced liquid **17.42 cm³**, liquid level **8.12 cm**, buoyant force **0.191 N**. Select **Record once (记一次)**. To finish, use **Return to plaza entrance (回广场入口)**.

**Ask:** Why does the scale reading decrease while the weight stays the same? In static equilibrium, upward spring tension T plus buoyant force Fᵦ equals weight G. Here G = 0.240 × 9.8 = 2.352 N; Archimedes' principle gives Fᵦ = ρgVdisplaced ≈ 1120 × 9.8 × 17.419355 × 10⁻⁶ = 0.191195 N. Thus T = G − Fᵦ ≈ 2.160805 N. **The spring scale measures tension, not buoyant force. The 17.419355 cm³ is displaced liquid volume, not total block volume.**

*The values above are from the same verified virtual model frame; the interface rounds Newtons to three decimals and volume to two. The idealized static model neglects air buoyancy; it is not a physical measurement.*

## Physics: why does current still flow when the switch is open?

In the DC circuit bench, first open the series/parallel comparison (“串并联对照”), then choose the rewiring mode (“改接”) and keep the source at 6 V, R1=6 Ω, R2=3 Ω.

1. With the orange R2 return lead at D, close the knife switch: the current in the source row is about 0.667 A. Open it: the current is 0.
2. Keep the knife switch open. Select the orange return lead and connect it to the empty E socket (or use Connect E, “接 E”). The source current is about 0.667 A again.
3. Ask students to trace the conducting path. The switch branch carries no current; moving one terminal creates a bypass.
4. Return the lead to D (or use Connect D, “接 D”) and open the switch to verify that source current returns to 0.

Scope: this is the designated R2 return-end connection, not unrestricted wiring. Distinguish source current from switch-branch current.

## Geography: does moving a front necessarily change the condensation heights?

At the cold-front bench, keep the starting temperature at 20 °C, A/B dew points at 16/12 °C, the shared lift at 700 m and the modeled A/B condensation heights near 500/1000 m.

1. On the bench, use View ruler (“看量尺”) and View front (“看锋面”) in order. Ask what will change when the blue front moves from 30 to 38 km, then choose Record once (“记一次”) to save the original condition.
2. Grab the blue model front marker on the section, drag it horizontally, release, then use View ruler (“看量尺”) and View front (“看锋面”) again and choose Record once (“记一次”) to save the new condition.
3. The front position changes, but the specified 700 m lift and 500/1000 m condensational heights remain unchanged. The model estimates the latter from temperature and dew point.
4. Return to the bench (“回原台”), open the records (“记录”), select the two observations and compare them to separate the spatial parameter from the thermodynamic ones.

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

## Primary science: can morning and afternoon shadows be equally long?

**Primary science, grades 3–4.**

**Question:** Can a vertical rod cast equally long shadows in the morning and afternoon?

**Try it.** In the plaza, use “去哪儿” (Where to go), then “走到科学总馆” (Walk to the science hall) and “进入科学总馆” (Enter the science hall). Select “一天中的影子变化” (Shadows During a Day) in the directory and choose “馆内操作” (Use in the hall). Open “条件” (Conditions), enter latitude 33°N and rod height 14 cm, select “应用” (Apply), then “看刻度” (View the scale). Slide to 13:40, 10:20 and 12:00. When each shadow tip is visible, choose “记影” (Record shadow). Open “3/3”.

**Observe.** In time order, the shadow lengths are 11.97, 9.09 and 11.97 cm. The three marked tips lie along an east–west line. The noon shadow points north and is shortest. Close the record list. Change only latitude to 45°N: the noon shadow becomes 14 cm. Increase rod height to 18 cm: it becomes 18 cm. Changing conditions clears the previous records. Reopen “看刻度” if needed.

**Limits:** An ideal equinox model with parallel sunlight, northern mid-latitudes, a vertical rod and level ground. Times are simulated local apparent solar times, not city clock times or outdoor measurements.

## Chemistry: the filtrate is clear. Is the salt gone?
After starting the local server, open `http://localhost:8000/chemistry/filtration-lab.html` (standalone page).

**Question (30 sec):** If no mineral particles remain visible in the filtrate, does that mean the dissolved salt has been removed?

**Actions (90 sec, virtual lab only)**
1. Start a fresh lab. Expand the precise pore, material and progress controls (“精确孔径、配料与跳转”), then Reset example (“恢复示例”). The model contains 100 g water, 10 g dissolved salt and 9 g insoluble mineral, split into three equal-mass particle groups of 0.05, 0.20 and 0.60 mm.
2. Keep the default 0.10 mm setting. Ask students to predict whether dissolved salt remains and choose “还有” (yes) or “没有了” (no). Select Go to 100% (“到 100%”), Save this moment (“存这一刻”), then Check this cup (“核对这杯”).
3. Under same-progress pore comparison (“同进度换孔径”), select “0.02 mm”. Confirm progress is still 100%; save and check this cup again. Compare both notebook rows without changing other conditions.

**Observations (40 sec):** All values are model outputs.

| Ideal pore | Retained on filter | Total filtrate | Mineral in filtrate | Dissolved salt in filtrate |
|---|---:|---:|---:|---:|
| 0.10 mm | 6 g | 113 g | 3 g | 10 g |
| 0.02 mm | 9 g | 110 g | 0 g | 10 g |

**Explanation (20 sec):** Both transfers are complete: feed cup 0 g and conserved total 119 g. The smaller ideal pore retains more mineral, but 10 g dissolved salt remains in the liquid. Use the second row to explain why clear-looking water is not necessarily pure water.

**Model limits:** An ideal virtual sieve passes particles smaller than its pores. It does not simulate actual filter clogging, flow rate, adsorption or material losses, or assess drinking-water safety. These are not real laboratory or water-treatment instructions.

## Primary mathematics: the same distance, one full turn?

**Suggested grades 5–6 | Standalone lab**

Open `http://localhost:8000/primary/circle-roll-lab.html` (“车轮滚一圈，走多远？”). Ask: If differently sized wheels travel the same distance, have both completed one full turn?

1. Choose Roll (“滚动”), set diameter to 8 cm and angle to 360°, then select Keep one turn (“保留一圈”).
2. Set diameter to 12 cm and angle to 240°. Observe the rim mark and blue comparison clip; use View scale closely (“近看刻度”) if helpful. Both distances are **25.13 cm**, but the larger wheel has turned only two thirds of a turn. Its current circumference and ratio are unavailable (—).
3. If using the close view, select Return (“返回原位”). Turn the larger wheel to 360° to obtain circumference **37.70 cm** and circumference-to-diameter ratio **3.142**. Select Spin in place (“原地转”) and turn 360°: the centre travels 0 cm, so this distance cannot measure circumference. Select Clear comparison (“清除对照”) to finish.

**Limits:** An ideal circle rolling without slipping along a straight, level track. These are simulated geometric values, not physical measurements or a circle-area experiment.

## Biology: how does moving the slide differ from changing magnification?

**Five-minute follow-along | Desktop mouse, keyboard and projector recommended**

Open `http://localhost:8000/walk/index.html`, choose Walk to Biology Hall (“走到生物馆”) → Enter Biology Hall (“进入生物馆”) and use the original plant-cell microscope. Stay in normal operation view, not structural inspection.

1. Select the 4× objective, open View eyepiece (“看目镜”) and focus with coarse ±20 μm and fine ±2 μm controls, using moderate illumination such as 64%. Confirm modeled total magnification **40×** and field diameter **4.50 mm**. Record A with “记一次” when an eligible frame is shown.
2. Strafe right about 0.75 model metres and look at the original stage from the side. Drag a visible X/Y traverse-knob rim: each valid increment is **10 μm**, leaving the other axis and magnification unchanged. Alternatively use Slide (“移片”), arrow keys (10 μm) or Shift + arrow (50 μm). The specimen region changes while 40× / 4.50 mm remains. Release, wait for an eligible frame and record B.
3. Select the 10× objective and refocus if needed. Read **100×, 1.80 mm**; X/Y remains unchanged. Optionally open Measure (“测距”) and choose a horizontal or vertical 100 μm simulated reticle; use it only when visible and valid. Record C, then compare A/B and B/C with “对照” (Compare).

**Takeaway:** Stage travel changes the specimen region observed; objective power changes total magnification and field diameter. The model uses a 10× eyepiece: total power = objective power × 10; modeled object-side field diameter = 18 mm / objective power. At the 40× objective, use fine focus only.

**Limits:** Simulated onion epidermis and reticle, not calibrated physical microscope readings. On small screens, use the existing Slide control if the knob rims are difficult to operate.

## Prism dispersion | What changes when only the screen moves?

**3-minute teach-along**

1. Open Science Plaza → Physics Hall → Enter the hall. Stay at the original prism bench. Keep white light, incidence at 57°, and screen offset at 0 mm.
2. Ask students to predict first. Move the actual model screen to +24 mm and compare the red–violet spot separation: about **25.8 → 30.3 mm**.
3. Did the prism bend the rays more? No. Their outgoing directions are unchanged. As the screen moves farther away, the diverging rays travel farther and their spots spread apart.

These are idealized two-dimensional model readings, not laboratory measurements. In this setup, moving the screen does not change the refraction angles.

![Same-scale source-model receiver screen comparison](images/prism-screen-comparison.png)

*CPU software render of the original model; camera follows the screen along its original axis at equal ruler scale, white light at 57° incidence, 400 and 700 nm endpoints. Not a browser screenshot, physical measurement, or absolute screen distance.*
