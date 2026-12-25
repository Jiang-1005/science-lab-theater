<p align="center">
  <img src="docs/images/hero-en.png" alt="Science Experiment Theater: interactive apparatus illustration" width="100%">
</p>

<h1 align="center">Science Experiment Theater</h1>

<p align="center"><strong>Turn abstract concepts into experiments students can manipulate, observe, and discuss.</strong></p>
<p align="center">
  <a href="https://science-lab-theater-jc.jiangcj05.chatgpt.site/">Live demo</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#experiment-gallery">Experiment gallery</a> ·
  <a href="README.md">简体中文</a>
</p>

---

Science Experiment Theater is a browser-based 3D teaching environment for K–12 classrooms. Teachers can explore a virtual science campus, find experiments by subject and grade, manipulate apparatus, change model parameters, observe results, and compare readings. The apparatus is the focus; the teacher leads the discussion.

**No account, external API, or CDN is required.** Download the complete source and serve it locally.

> The live demonstration and the GitHub source develop independently. The live site is currently v705; the repository contains the audited public source snapshot 645. Simulation readings are mathematical or geometric model outputs, not measurements from physical instruments.

## Experiment gallery

<p align="center">
  <img src="docs/images/optics.png" width="48%" alt="Convex-lens optical bench with object, lens, screen and ruler">
  <img src="docs/images/circuits.png" width="48%" alt="DC circuits: native series and parallel presets">
</p>

<p align="center">
  <img src="docs/images/microscope.png" width="48%" alt="Microscope: eyepiece, objectives, stage and knobs">
  <img src="docs/images/crystal.png" width="48%" alt="Sodium chloride crystal: spatial arrangement of two ion types">
</p>

These illustrations are software renders of the released snapshot 602 models, not browser screenshots or photographs.

The wider collection covers physics, chemistry, biology, mathematics, primary school science, geography, information science, and technology. Explore the [live theater](https://science-lab-theater-jc.jiangcj05.chatgpt.site/) or the local campus, then filter by subject, grade, or topic.

### First classroom try: does a missing screen image always mean a virtual image?

Keep the focal length at **6 cm** and select object distances **12, 7, and 4 cm**. Ask students to predict before moving the screen.

- 12 cm: move the screen to 12 cm from the lens to observe an inverted real image of equal size.
- 7 cm: a real image still forms at 42 cm, beyond the screen’s maximum movable distance of 24 cm from the lens.
- 4 cm: an upright virtual image forms and cannot be projected onto the screen.

Takeaway: **no captured image does not necessarily mean no real image.** After starting the local server, open `http://localhost:8000/optical/imaging.html`.

## What you can do

- **Explore one scene:** enter a virtual science hall and operate its 3D apparatus instead of viewing a static illustration.
- **Vary parameters:** change supported quantities such as object distance, mass, friction, temperature, and angle and observe the response.
- **Compare model readings:** selected experiments retain samples, A/B conditions, charts, and records, with explicit model limitations.
- **Teach with less friction:** standalone pages, projection, and teacher follow-along cards keep the apparatus central to the lesson.
- **Run offline:** rendering and physics dependencies are stored locally for use in classrooms with unreliable connectivity.

### Recent apparatus improvements · 645

- **Physics · Free buoyancy:** the 3D apparatus and side-view diagram use one readable force-arrow reference scale. For equal immersions, doubling the mass leaves the buoyancy-arrow length unchanged while doubling the weight arrow under the same scale. Scale changes are indicated; exact numerical forces, controls and notes remain unchanged.
- **Chemistry · Crystal cells:** rotate and modestly enlarge the existing cut-center mark at the exact same sphere center so it is no longer fully obscured by cell-frame rods in the face-on section. Physical back-side occlusion, all centers and other geometry, scientific counts and ruler measurements remain unchanged. [Mesa software raster of actual geometry](docs/images/crystal-center-visibility-644.png): visible face-on centers improve from 8/9 to 9/9, not a browser screenshot.
- **Physics · Optical workbench:** free orbit now consumes a valid final pointer displacement on release rather than accidentally selecting the lens as a tap. Pinch, genuine taps, apparatus manipulation, scientific conditions and the in-hall shared model are retained.
- **Science · Spring force meter:** reading and checking the needle requires a valid current visible frame or fresh SVG representation. Retired frames and page ownership cannot write new readings; original range, estimate, hook interaction and records remain.
- **Physics · Photoelectric effect:** the frequency dial accepts valid left-button mouse ownership; mixed buttons and retired gestures cannot accidentally change the photoelectric conditions. Legitimate mouse, touch and pen controls, particle feedback and records remain.
- **Astronomy · Moon phases:** suspend the model clock and retire unfinished motion when leaving the page. Returning preserves the last observed angle and ledger; a late release cannot create an unobserved entry. Original scientific geometry and explicit resume controls remain.
- **Physics · Solid density:** save mass and cylinder readings only from the current successfully presented observation; stale captures, retired pages and missing or undersized render buffers cannot create a record. Immersion, capacity limits, exact versus estimated readings and historical data remain intact.
- **Physics · Hydrostatic pressure:** retain the apparatus, readings and occlusion rules while reusing identical ray queries during one synchronous pointer contact. Across 40 real interactions per view size, ray queries fell from 112 to 40; actual geometry previews still perform both queries.
- **Mathematics · Rolling circle:** align the measurement mark with the original rolling origin while preserving genuine wheel geometry.
- **Biology · Meiosis:** when a pending chromosome is selected, a genuine empty slot tap places that piece rather than selecting a nearby committed chromosome through touch tolerance. Direct selection, drag/return and scientific assignment rules remain. [Scene-based hit comparison (CPU raster)](docs/images/meiosis-slot-intent.png)
- **Biology · Leaf cross-section:** confirm a selected tissue only after its current frame is actually presented; wait on a dropped frame and use the original 2D section if needed. Original anatomy, stomata, model quantities and notes remain.
- **Biology · Leaf-light experiment:** standalone pinch zoom uses the same 3D specimen in front, top and bottom views. Original paper shading, revealed evidence and A/B records are retained; stale touch capture after frame or layout invalidation is rejected.
- **Biology · Cells and microscope:** refine the cell color key; a record immediately after restoring illumination matches the ordinary scale-bar occlusion and current ocular image. Previous photos and the measurement reticle are unchanged.
- **Chemistry · Galvanic cell and crystals:** reduce the computation spent on marker occlusion and measurement-direction search without altering geometry, readings, or eligibility of obscured endpoints.
- **Science campus:** the directory close action explicitly returns to the current scene, retaining the original Escape flow. Route search eliminates repeated work without changing paths, wall avoidance or cancellation. In 35 interleaved CPU rounds on 14 actual routes, route-JavaScript time fell 77.03%.

The figure compares controlled CPU workload for crystal measurements. Across 252 real endpoint operations, all 16,128 candidate-direction scores matched and vector clone calls fell 95.95%. The narrow single-layout P95 worsened; these numbers do not establish browser frame rate.

<p align="center"><img src="docs/images/crystal-ruler-cpu-work-comparison.png" width="90%" alt="Controlled CPU work and timing before and after crystal ruler optimization, not browser FPS"></p>

<p align="center"><img src="docs/images/leaf-light-pinch-3views.png" width="80%" alt="Three views of the same leaf-light geometry before and after direct pinch zoom; software raster"></p>

The figure uses an approximate CPU raster of the actual model and camera, not a browser screenshot. Leaf width increases from roughly 233 to 326 pixels in the original 345 × 430 viewport; the scientific state and revealed evidence remain unchanged.

[Leaf cross-section frame recovery (source-model software raster)](docs/images/leafsection-display-authority.png) illustrates why an old tissue cannot be treated as a newly selected one. The middle waiting panel is a labeled diagram, not a screenshot of an unsubmitted frame.

See the [changelog](CHANGELOG.md) for changes and validation scope. Explore [31 bilingual teacher follow-along cards by subject](docs/teacher-cards/README.en.md) and the [three-minute classroom demonstrations](docs/classroom-demos.en.md).

## Quick start

**Requirements:** Python 3 and a modern browser with WebGL. No npm installation is needed.

```bash
git clone https://github.com/Jiang-1005/science-lab-theater.git
cd science-lab-theater
python3 -m http.server 8000 --directory dist
```

On Windows, `py -3` can replace `python3`.

Open one of these local entry points:

- `http://localhost:8000/walk/index.html` — science campus
- `http://localhost:8000/` — theater home
- `http://localhost:8000/plaza/index.html` — subject and grade catalog
- `http://localhost:8000/learning/routes.html` — curriculum paths
- `http://localhost:8000/exhibits/teacher-cards.html` — teacher cards

Serve `dist/` as the HTTP document root. Some standalone pages also work directly from HTML files, but the integrated campus uses root-relative navigation. Deployment under a GitHub Pages project subpath requires routing adaptation.

## Project structure

```text
science-lab-theater/
├── dist/
│   ├── walk/          # Campus, apparatus, and interaction
│   ├── plaza/         # Subject and grade catalog
│   ├── learning/      # Curriculum paths
│   ├── exhibits/      # Standalone exhibits and teacher materials
│   ├── motion/        # Mechanics and motion
│   ├── optical/       # Optics
│   ├── circuits/      # Circuits
│   ├── fluids/        # Fluids
│   ├── thermal/       # Thermal physics
│   ├── chemistry/     # Chemistry
│   ├── biology/       # Biology
│   └── ...            # Other subjects and local resources
├── scripts/           # Reproducible link, syntax, and model checks
├── docs/              # Documentation and visual assets
├── CHANGELOG.md
└── THIRD_PARTY_NOTICES.md
```

Built with browser-native HTML, CSS, JavaScript, Three.js, and Rapier. The campus uses a shared scene and renderer, with experiment-specific model and interaction modules. Third-party libraries and their original license texts are bundled locally.

## Classroom use and quality

The catalog lists **69 interactive entry points and 6 guided entry points**, not 75 experiments fully validated on physical devices. A previously selected 37-item teacher-training kit is a separate release; this repository contains the complete theater source. Choose experiments that fit your curriculum and test the exact classroom device before teaching. Avoid entering personal student information.

Run the public-source checks:

```bash
python3 scripts/check-links.py
node scripts/check.mjs
```

Snapshot 645 passed HTTP byte verification of 767 static resources, 1,314 local references, syntax checks on 545 JS/CJS files and 5 inline scripts, 5 model test files, and 10 compatibility checks. **Controlled source-model checks are not comprehensive tests in real Chrome/on GPUs, physical phones, actual laboratory instruments, or classrooms.**

## Contributing

Issues, reproducible interaction feedback, and classroom suggestions are welcome.

- Preserve scientific equations, units, valid model ranges, and record semantics.
- Never commit credentials, student or company information, private audit logs, backups, or unlicensed assets.
- Run the public checks before submitting changes. Document new dependencies and their licenses.
- Provide reproducible positive and negative cases for significant interactions, separating software-model verification from real-device or physical measurements.

The public source is updated as improvements pass quality and publication audits. Development, live-site deployments, and offline teacher packages are independently versioned.

## Licensing

Third-party software is provided under its respective license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Public repository visibility is not an open-source license. The project's original code has not yet been assigned a general open-source license; rights for reuse and redistribution remain subject to explicit authorization by the rights holder.
