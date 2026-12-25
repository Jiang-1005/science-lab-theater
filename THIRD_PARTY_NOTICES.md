# Third-party notices / 第三方声明

The following local runtime distributions are preserved without modification. Versions were read from the included executing distribution, and the original license text is retained alongside each file.

| Component | Bundled version | File | License and notice |
|---|---|---|---|
| Three.js | r160 (`THREE.REVISION`) | [three.min.js](dist/exhibits/vendor/three.min.js) | [MIT license, copyright 2010–2023 Three.js authors](dist/exhibits/vendor/THREE-LICENSE.txt); the distribution itself includes its MIT SPDX and copyright notice |
| Rapier JS/WASM | 0.19.3 (`version()` after local initialization) | [rapier.js](dist/sandbox/vendor/rapier.js) | [Apache License 2.0, copyright 2020 Dimforge EURL](dist/sandbox/vendor/RAPIER-LICENSE.txt) |

Official project references: [Three.js](https://github.com/mrdoob/three.js), [Rapier](https://github.com/dimforge/rapier.js). The Rapier distribution contains its WASM payload; no separate WASM download is required. Its original optional development source-map annotation remains, but the upstream source map was not part of this runtime snapshot. This notice is not a full dependency bill of materials or audit of all upstream transitive components; any redistribution should preserve applicable notices and check upstream licensing for additional distribution requirements.

## External references and assets

- The curriculum paths include citations to public educational sources and links to public graph projects. The authored route data declares that the graph links are references, not imported datasets. No third-party graph repository, textbook PDF, external image set or video is included.
- Scientific/teaching links remain links to their sources; no license or endorsement is implied.
- Original raster preview provenance could not be confirmed for redistribution. Those assets are omitted. `dist/media/public-preview/` contains new self-authored SVG illustrations; they explicitly do not claim to be screenshots of experiments or measurements.
- No voice recordings, cloned voice outputs, avatar videos, private audit results, proprietary datasets or authentication material are included.

The licenses above apply to the named third-party files; they do not assign a project-wide license to new source.
