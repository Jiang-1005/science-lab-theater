# 3-minute walkthrough | Does the greatest current mean the greatest load power?
**Open:** Zinc–copper galvanic cell (`http://localhost:8000/chemistry/galvanic-cell-lab.html`).

1. Select **恢复示例** (restore example), expand **浓度与电阻** (concentration and resistance), keep both virtual concentrations at 0.1 mol/L, and set **模型内阻** (model internal resistance) to 10 Ω and **外接负载** (external load) to 1 Ω. Select **应用参数** (apply). With the external wire open, theoretical EMF is 1.1 V and there is no sustained model current. The load-voltage display says **未取得读数** (reading unavailable), not a measured zero volts.
2. Select **外导线** (external wire) to close the virtual path; leave the salt bridge connected. Expand **接线图与记录** (wiring diagram and records). Change only the model load to 1, 10 and 30 Ω; after each Apply, select **存本次接法** (record this connection). Restore example keeps the journal; if a group is already recorded, compare the existing row. Compare the readings:

| Load (Ω) | Current (A) | Load voltage (V) | Model load power (W, approx.) |
| ---: | ---: | ---: | ---: |
| 1 | 0.1 | 0.1 | 0.010 |
| 10 | 0.055 | 0.55 | 0.03025 |
| 30 | 0.0275 | 0.825 | 0.02269 |

3. The 1 Ω group has the greatest current, the 30 Ω group the greatest load voltage, and the 10 Ω group the greatest load power. Select **盐桥** (salt bridge) to detach the virtual bridge: direction symbols disappear, model current becomes 0 A, and load-voltage and power readings are unavailable.

**Ask:** Why does the greatest current not produce the greatest load power in this fixed-internal-resistance virtual model? Use P=UI to explain the three results.
**Limits:** An ideal steady-state virtual model at 25°C. Theoretical EMF is not a measured value; symbol count and animation speed are not physical flux. No real battery wiring, chemistry preparation or operating directions.

[Back to teaching cards](README.en.md) · [简体中文](galvanic-load-power.zh.md)
