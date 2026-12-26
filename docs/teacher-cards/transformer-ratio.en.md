# Four times as many secondary turns: four times the secondary RMS voltage?
**Teacher follow-along · About 3 minutes · Ideal unloaded AC model**  
Open `http://localhost:8000/electromagnetism/transformer-turns-lab.html` (绕几匝，差几伏？ / Turns and volts).

1. **Change the secondary turns only (60 sec).** Use the side-panel 原线圈 and 副线圈 turn sliders to set 350 and 100 (50-turn steps). Choose 6 V in 输入. If the switch shows 已断电, click it to show 已供电. Settings apply immediately; the illustrated insulating tabs work only while the virtual supply is off. Choose 近看副线圈 in the 近看部件 dropdown, observe four groups and click 记录读数. Move only the secondary slider to 400 and record again; the close view now has sixteen groups, each representing 25 turns. The secondary changes from **approximately 1.71 V to 6.86 V**, exactly fourfold in the unrounded model.
2. **Change the primary turns only (45 sec).** Click 接线 to return to the full model and expand 对照记录 (comparison records). Keep the secondary at 400 turns and input at 6 V; move only the primary slider from 350 to 100 turns. The secondary now displays **24.00 V**. Ask students to check $U_2/U_1=N_2/N_1=400/100$. Record the reading.
3. **Separate turns, input and supply (75 sec).** Keep the 100/400 turns and choose 2 V in 输入. The secondary reads **8.00 V**. Click 已供电 to switch to 已断电; both readings become zero. While virtually off, use the side sliders for 400 primary turns and 150 secondary turns and select 4 V in 输入. Click 已断电 to restore virtual supply; the model reads **4.00 V / 1.50 V**. Several settings changed in this last step, so it is not a single-variable turns comparison. Zero readings while off are not evidence for the turns ratio.

**Optional close inspection:** Choose 近看输入旋钮 (input selector) in the same 近看部件 menu to see and operate the original 2/4/6 V virtual markings. Press Esc or select 返回原视角 (return to previous view) to restore the prior camera before comparing the secondary RMS values.

**Optional comparison: does the same 4 V output mean the conditions were identical?** Keep the secondary at 200 turns. Set the primary to 100, 200 and 300 turns, respectively, with input 2, 4 and 6 V. Record each. All three virtual secondary readings are 4 V, but the turns ratios are 2, 1 and 2/3; the primary readings and records distinguish the three conditions. Ask students to predict first. This is not a single-variable comparison.

**Takeaway:** For this ideal energized, unloaded AC model, $U_2=U_1N_2/N_1$. The secondary RMS voltage is proportional to the secondary turns when primary turns and input stay fixed, and inversely proportional to primary turns when secondary turns and input stay fixed.

**Model limits:** This is entirely on-screen. The helical groups are compressed illustrations, not actual individual windings. Frequency, phase, load, iron loss and switching transients are not modeled. **Not a procedure for real electrical connection, physical winding or empirical measurement.**

[Back to teaching cards](README.en.md) · [简体中文](transformer-ratio.zh.md)
