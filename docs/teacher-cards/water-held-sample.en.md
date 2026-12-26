# Three minutes | The water level changed. Why is the pump still off?

**High-school technology · Open- and closed-loop control.** [Open the standalone experiment](../../dist/technology/water-feedback-lab.html). This card uses the standalone physical sample display introduced in source 756. The hall controller in source 761 also displays held samples and times; use this standalone page for the exact disturbance and disconnect controls in the exercise.

1. Restore the example (恢复示例), set disturbance time to **8.1 s** and retain initial/target levels of 50 cm with a 10 cm withdrawal. Apply. Open the view and playback settings. While paused, select the physical sample display on the feedback side (or focus the canvas and press Enter) to inspect it, then return to the original view.
2. Jump to 8.09, 8.11 and 8.25 s, clicking 跳转 after each input. At 8.09 s both tanks are still 50 cm. At 8.11 s the feedback tank is already 40 cm, yet the sensor display still reads **50.00 cm @ 8.00 s** and the pump is off. At 8.25 s a fresh sample reads **40.00 cm @ 8.25 s** and the pump turns on. Ask: did the controller know the current level or the last sample?
3. Enable the simulated sensor disconnect in the advanced settings, set the fault time to 8.2 s, apply and jump to 8.25 s. The two sample values are **—** and the pump is off. Compare unknown with a known zero-centimetre reading.

![Close view of the same physical sample display](../images/water-sampled-controller-756.png)

This is a software render of the actual source model retaining a 50.00 cm sample at 8.00 s, not a browser screenshot or physical instrument.

**One-minute extension: does an identical trace prove feedback?** Restore the example. Open the advanced settings, set the timed pump start to 8 s and duration to 5 s, then apply. Use the exact-time jump to compare both tanks. Change only the withdrawal to 16 cm, apply and compare again:

| Withdrawal | 8 s | 13 s | 16 s |
| --- | --- | --- | --- |
| 10 cm | both 40 cm | both 50 cm | both 50 cm |
| 16 cm | both 34 cm | both 44 cm | timed 44 cm, feedback 50 cm |

Ask: are matching traces in the first trial sufficient evidence that both pumps sense level? Changing only the disturbance exposes the distinction: the timed pump still stops at 13 s, while feedback continues to the target.

**Model limits:** Sampling occurs every 0.25 s. Stopping the pump on disconnect is a rule of this simulation, not a universal hardware prescription or wiring design.

[Back to teaching cards](README.en.md) · [简体中文](water-held-sample.zh.md)
