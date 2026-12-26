# Three minutes | Why does the same light eject electrons from one material but not another?

**High-school physics · Photoelectric effect (stage-level classification)**  
**Open:** [Photoelectric-effect apparatus](../../dist/electromagnetism/photoelectric-lab.html), or `http://localhost:8000/electromagnetism/photoelectric-lab.html` after starting the local server.

1. **Compare materials.** Open 材料、通量与对照 (material, flux and comparison), and clear earlier records if present. Set 850 THz, 0 V reverse bias, 80% flux and a 2.1 eV work function. Apply the exact values, save the condition and enable the ideal formula and reference lines. Change only the work function to 2.7 eV; apply and save. Photon energy stays constant, while maximum kinetic energy falls by 0.600 eV.
2. **Find the boundary.** Keep the 2.7 eV material and apply 600 THz. There is light but no emitted electron with positive kinetic energy. Change only the material back to 2.1 eV and apply: electrons can reach the collector again. Compare the two theoretical starting frequencies: about 507.778 THz for 2.1 eV and 652.857 THz for 2.7 eV.
3. **Check which curve is the reference.** Reapply the 2.7 eV material, then select 调至阈频 (set exactly to threshold). The hollow theoretical endpoint is not a measured data point. The dotted reference legend identifies φ=2.1 eV. In step 2, applying the 2.1 eV case already changed the comparison identity to 2.7 eV, the most recently saved different material.

| Frequency | Work function φ | Photon energy (approx.) | Maximum kinetic energy (approx.) |
| ---: | ---: | ---: | --- |
| 850 THz | 2.1 eV | 3.515 eV | 1.415 eV |
| 850 THz | 2.7 eV | 3.515 eV | 0.815 eV |
| 600 THz | 2.7 eV | 2.481 eV | No reading; no emission |
| 600 THz | 2.1 eV | 2.481 eV | 0.381 eV |

![Two original frequency–maximum-kinetic-energy graphs for the 2.7 eV material with the 2.1 eV reference](../images/photoelectric-material-963.png)

*Software render of original apparatus SVGs: 850 THz on the left has a current model point; 600 THz on the right has none; its diamond is the earlier saved 850 THz reading. Blue dashed line: current material. Brown dotted line: saved comparison material. Hollow endpoints are theoretical, not measured. Not photographs, browser screenshots or physical data.*

**Ask:** Why does a change in material, rather than photon energy, decide whether 600 THz light produces electrons with positive kinetic energy? Explain with \(E=hf\) and \(K_{\max}=hf-\phi\) above threshold.

**Model limits:** Ideal single-photon simulation of abstract materials, not specific real metals. It does not calculate emission rate, photocurrent or device performance. Flux is a relative percentage.

[Teacher card index](README.en.md) · [简体中文](photoelectric-work-function.zh.md)
