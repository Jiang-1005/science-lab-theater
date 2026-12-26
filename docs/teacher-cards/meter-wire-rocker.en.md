# 3-minute classroom demo | Why don't the two meters connect to the same place?

**Physics · Virtual DC meter wiring**  
Start the local server and open `http://localhost:8000/circuits/meter-lab.html`. This is an on-screen simulation, not instructions for wiring a real power supply.

- **0:00 — Predict.** An ammeter measures current through a component; a voltmeter measures the potential difference across it. Where should each be connected?
- **0:30 — Operate.** Default virtual source 3.0 V and resistor 10 Ω. With the switch open, choose the top wiring view. Select these terminal pairs: battery + to ammeter 0.6 A; ammeter COM to resistor left; resistor right to battery −; resistor left to voltmeter 3 V; resistor right to voltmeter COM. Five virtual wires.
- **1:30 — Verify.** Press the original yellow rocker's I face, observe both needles, and reveal readings. The virtual model gives approximately 0.288 A and 2.885 V. Press O to open, then predict what changes; pressing the already-open O side again does not close it.
- **2:30 — Explain.** The ammeter is in series with the measured path; the voltmeter is parallel to the resistor. Finite instrument resistance is part of the simulated model; ideal 0.3 A and 3 V are not exact virtual meter readings.

**Follow-up:** Open the virtual switch, change the resistor to 20 Ω, predict, and close it to observe and check.

[Back to teaching cards](README.en.md) · [简体中文](meter-wire-rocker.zh.md)
