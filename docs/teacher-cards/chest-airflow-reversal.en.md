# 3-minute walkthrough | Does a smaller chest always mean outward airflow?
**Middle school biology · Chest movement and breathing**  
**Open:** `http://localhost:8000/biology/chest-breathing-lab.html` (standalone lab).

1. Open **条件与机位** (conditions and view), select **恢复示例** (restore example: chamber 450, compliance 5, time constant 1), and check **显示气流箭头** (show airflow arrows). Choose **外腔密封** (sealed outer chamber), set **胸廓 ΔV** to 120 (use arrow keys for fine steps). Without continuous playback, click **推进 0.25 秒** (advance 0.25 s) once: bag volume is 173.225 model mL. Immediately lower ΔV to 100. Volume is unchanged and airflow is still inward, at 37.121 model mL/s.
2. Switch to **外腔通气** (vented outer chamber): 160 model mL, no net airway flow. Switch back to sealed without restarting. At ΔV=100, advance four more 0.25 s steps (1 model second in this segment). Volume reaches about 196.69 model mL. Lower ΔV to 30: the arrow reverses, indicating outward flow of 21.037 model mL/s.
3. Advance twice more; volume falls to 188.413 model mL. Select **等到平衡** (go to equilibrium). The bags remain larger than initially (175.653 model mL), but net flow and arrows vanish. This jumps to equilibrium, not through elapsed simulation time.

**Ask:** Why do the two reductions in chest displacement give opposite flow directions? Relate the current bag state to the airway pressure relative to ambient.  
**Limits:** Ideal bell-jar simulation, not human lung measurements. Venting the outer chamber is not blocking the airway.

[Back to teaching cards](README.en.md) · [简体中文](chest-airflow-reversal.zh.md)
