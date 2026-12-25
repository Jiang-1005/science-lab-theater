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

> The live demonstration and the GitHub source develop independently. The live site is currently v705; the repository contains the audited public source snapshot 617. Simulation readings are mathematical or geometric model outputs, not measurements from physical instruments.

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

### Recent work · 617

- Double slit: display the model intensity profile derived from the original same-frame screen and its varying fringe contrast.
- Galvanic cell: record three matched-parameter circuit conditions on the original chemistry bench, distinguishing theory and unavailable readings.
- Leaf-light experiment: genuine two-finger magnification of the existing scene without changing shade, A/B light or records.
- Friction: correct the original steel spring surface-normal seam without changing geometry or model forces.
- DC circuits: move the designated R2 return lead between D and E at the existing bench; compare an open switch and a conducting bypass.
- Cold fronts: drag the physical blue front marker in its original section while retaining the terrain, lift and condensation model.
- Curriculum directory: correct primary boiling and day/night, molecular-geometry source alignment, and animal oral epithelial cell discovery.
- Crystal structures: inspect nearest-neighbor coordination in NaCl, simple cubic, body-centered cubic, and face-centered cubic models with synchronized model geometry and guides.
- Molecular geometry: choose directions independently on both A/B models and compare their angles; reselecting one side preserves the other.
- Microscope: adjustable horizontal and vertical reticles tied to the original field of view, preserving simulated eyepiece images without the reticle overlay and records.
- Molecular geometry: select two directions on the original model to compare their angles; lone-pair directions are schematic.
- Rolling circle: measure the original 3D tire diameter from visible geometric endpoints; suppress readings when occluded.
- DC circuits: compare series and parallel on the same virtual bench, with actual model-linked wiring and voltage, current, and power readings.
- Optics: model-linked light spots and screen readings.
- Incline: actual force diagram, controls, and records stay consistent.
- Boiling: fine-grained heating-power adjustment preserves the original temperature/time model.
- Acceleration: sequential A/B trials using one cart, two-point slopes, and signed displacement.
- Pendulums: independent A/B release angles, keeping the original apparatus and timing records.
- Condensation: separate cup and thermometer observation, with unreadable rear-facing displays correctly rejected.
- Microscope: open structural lift and horizontal/vertical observation of the same instrument, with the original camera and records restored on exit.

See the [changelog](CHANGELOG.md) for details, and the [three-minute classroom demonstrations](docs/classroom-demos.en.md).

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

The public audit for runtime snapshot 617 covered HTTP byte verification of 766 static files, 1,313 local references, 544 JS/CJS files and 5 inline scripts, 5 independent model checks, and 10 compatibility checks. Double slits, galvanic cells, leaf light, friction and original directory, DC circuits, mass conservation and cold-front peers passed 24 controlled replays at 345px / 1280px. **These are not comprehensive tests in real Chrome/on GPUs, physical phones, actual laboratory instruments, or classrooms.**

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
