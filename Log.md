**ORIGINAL PROMPT**

For this project, set up a basic Vite + HTML5 + Three.js environment.

I want to build a 3D Faraday Rotation physics simulator for my undergraduate lab class, similar to the interactive visualization on MySimulator. Please create a Three.js scene containing:
A translucent cylinder representing a glass rod.

A wireframe helix representing the electromagnet coil around the rod.

A laser beam passing through the center. Represent the linearly polarized laser using a ribbon of instanced 3D arrows that continuously twist as they propagate through the rod.

Add HTML UI sliders for: Magnetic Field Strength (B), Rod Length (L), Verdet Constant (V), and Wavelength (λ).

Make sure the laser arrows dynamically twist based on the formula θ = V · B · L. If B is negative, the twist should reverse.

1) First update (Gemini)

Please make the following front-end and parameter-handling updates to our Faraday Rotation simulation files. Ensure you update both the HTML UI elements and the underlying JavaScript event listeners to support these changes:

1. Update Magnetic Flux Density Slider:
   - Change the range of the Magnetic Flux Density (B) slider to go from -500 mT to 500 mT.
   - Set the slider step size to 1 (integer precision) so the value can only be adjusted to the ones place (no decimals).

2. Remove Presets:
   - Completely remove the preset UI buttons/dropdowns and any associated code for "Magnetic Flux Density".
   - Completely remove the preset UI buttons/dropdowns and any associated code for the "Verdet Constant".

3. Add Numerical Inputs:
   - For all simulation parameters (Magnetic Flux Density, Verdet Constant, Rod Length, Wavelength), add a numeric text input field (`<input type="number">`) next to their respective sliders.
   - Bi-directionally bind the sliders and the numeric text input fields: typing a value in the input field must update the slider and the 3D simulation, and moving the slider must update the value in the input field.

After writing the code, please run a local build, open the built-in browser to verify that the bi-directional binding works, and confirm that there are no console errors when typing or sliding.

2) Second update (Gemini)

Please make the following updates to the Faraday Rotation simulation files. This involves changing the parameter ranges, updating the UI inputs, and expanding the underlying electromagnet physics model.

1. Update Magnetic Flux Density Range & Precision:
   - Change the range of the Magnetic Flux Density (B) slider/input to go from -100 mT to 100 mT.
   - Set the adjustment step size to 0.001 to allow students to input or slide to exactly 3 decimal places.

2. Expand Electromagnet Physics Model (Solenoid Parameters):
   - Replace the static electromagnet/magnetic field control with three individual physical parameters for the solenoid:
     a) Solenoid Length (L_solenoid)
     b) Number of Wire Layers (N_layers)
     c) Number of Wire Turns per layer (N_turns_per_layer)
   - Add responsive HTML UI sliders and numeric text inputs for each of these three new parameters.
   - Update the mathematical engine so that the total Magnetic Flux Density (B) of the solenoid is dynamically calculated and displayed in the UI using the updated physics parameters. (Use the multi-layer finite solenoid formula or the approximation B ≈ μ₀ * (N_layers * N_turns_per_layer / L_solenoid) * I, introducing an adjustable Current (I) slider if necessary to control the field).

3. Add a DC / AC Magnetic Field Toggle:
   - Create a clearly labeled toggle button (or radio button group) to switch between "DC Mode" and "AC Mode".
   - When "DC Mode" is active:
     - Keep the static Magnetic Flux Density (B) or solenoid controls visible.
     - Hide the AC-specific UI controls (Frequency and Vpp).
   - When "AC Mode" is active:
     - Hide or disable the static DC Magnetic Flux Density control.
     - Show the new Frequency and Vpp controls.

4. Add AC-Specific Controls (Frequency & Vpp):
   - Add a "Frequency (f)" slider and a bi-directionally bound numeric text input box:
     - Set the range to 0 Hz to 1000 Hz.
     - Set the step size to 1 (integer precision, adjusting to the ones place).
   - Add a "Voltage Peak-to-Peak (Vpp)" slider and a bi-directionally bound numeric text input box:
     - Set the range to 0.0 to 1.0.
     - Set the step size to 0.1 (adjusting to 1 decimal place).

5. Update the Physics & Animation Engine for AC Mode:
   - Modify the JavaScript animation render loop (requestAnimationFrame) so that when "AC Mode" is active, the magnetic flux density B fluctuates as a sinusoidal function of time:
     B(t) = B_max * sin(2 * pi * f * t)
     Where B_max is scaled proportionally by Vpp, f is the user-defined frequency, and t is the elapsed time.
   - Ensure the 3D visualization (both the physical representation of the wave twisting and any numerical rotation-angle readouts) dynamically oscillates back and forth in real-time to match the frequency and amplitude of the AC field.

After modifying the code, please run a local build, open the built-in browser to verify the interactive sliders, and confirm that changing the solenoid parameters dynamically updates both the calculated magnetic flux density and the 3D laser rotation. Also verify that the 3D laser oscillation corresponds correctly to the frequency and Vpp values without causing any frame-rate lag or console errors.

3) Third update (Gemini)

Please make the following physical, logical, and UI updates to our Faraday Rotation simulation files:

1. Update Physics Definition (Direction of Rotation):
   - Define positive polarization rotation strictly as right-handed about the +B vector (which is the same angular direction/sense as the current flowing through the solenoid coil).
   - Ensure this rotation convention is independent of the optical beam direction (propagating forward or reflected backward) to accurately model magneto-optical non-reciprocity.

2. Implement Rod vs. Coil Length Constraint:
   - In the Faraday rotation formula (theta = V * B * L), replace the total rod length (L_rod) with the overlapping length where the rod and coil physically coincide (L_coincide = min(L_rod, L_coil)). 
   - Assume a uniform magnetic field strictly inside this overlapping region.
   - Add a structural constraint in the UI: the length of the rod (L_rod) must never exceed the length of the coil (L_coil). If a user adjusts the rod length to be larger than the current coil length, clamp L_rod to L_coil and display a minor validation message.

3. Turn Limits & Arrow Density Controls:
   - Set the maximum limit for the number of solenoid wire turns (N_turns_per_layer) to 500 in both the slider and input constraints.
   - Add a slider and numeric input to control "Polarization Arrow Density" along the laser beam.
   - Set the arrow density range from 10 to 100, with a step size of 10.

4. Current Calculations & Laboratory Safety Warnings:
   - Calculate the electrical current (I) in Amperes required to produce the chosen Magnetic Flux Density (B) using the solenoid geometry: B = mu_0 * n * I (where n is the turns per unit length, factoring in layers).
   - Calculate the approximate power dissipation (P = I^2 * R), assuming standard copper wire resistance for the given number of turns and layers.
   - Implement a dynamic warning banner in the UI:
     - If the calculated current (I) exceeds 10 Amperes, or if the power (P) exceeds a safe threshold (e.g., 100 Watts), display a yellow warning: "⚠️ Warning: High current/power required. Experimental coil may overheat without active cooling."

5. Implement Collapsible UI Sections:
   - Organize the parameters in the control panel into distinct thematic tabs/sections (e.g., "Solenoid Configuration", "Laser Parameters", "AC/DC Field Settings").
   - Make each of these parameter sections collapsible/expandable (using HTML <details> or simple toggle state) so the UI remains clean and accessible on smaller screens.

After updating the codebase, please run the local build, open the built-in browser, and test:
  1. That L_rod automatically clamps to L_coil when exceeded.
  2. That the safety warning triggers dynamically when high B-fields are requested.

4) Fourth update (Gemini)

Please implement Malus's Law and an analyzer/photodetector stage downstream of the Faraday rotator. Follow these visual, physics, and UI requirements:

1. Add 3D Analyzer and Detector Elements:
   - In the Three.js scene, place a circular disc representing an "Analyzer Polarizer" immediately after the exit face of the glass rod.
   - Render a visible white/yellow line or arrow across the disc indicating its transmission axis (angle alpha).
   - Behind the analyzer, add a small box representing the "Photodetector".
   - The laser segment between the analyzer and the photodetector must dynamically adjust its visual opacity, brightness, and thickness proportional to the normalized transmitted intensity: I / I_0 = cos^2(alpha - theta).

2. Add Interactive Analyzer Controls:
   - In a new collapsible UI tab titled "Analyzer & Photodetector (Malus's Law)":
     - Add a slider and numeric input for "Analyzer Angle (alpha)" ranging from 0° to 360° (step size 0.5°).
     - Add a "Quick Align" button row: [Set to 0°], [Crossed / 90°], [Max Sensitivity / 45°].
     - Display live numerical readouts:
       * Transmitted Intensity Ratio: I / I_0 (as a percentage, e.g., "78.4%")
       * Relative Angle: |alpha - theta| (in degrees)
       * Photodetector Voltage: V_out = V_max * cos^2(alpha - theta) (assuming V_max = 5.0 V)

3. Add a Live 2D Malus's Law Plot:
   - Below or beside the controls, embed a small 2D canvas plotting the theoretical Malus's curve: y = cos^2(x - theta) for x from 0° to 180°.
   - Render a bright highlighted marker/dot on the curve showing the current operating point based on the slider value of alpha.
   - When the magnetic field B changes (changing theta), the entire curve should shift laterally in real-time, showing how the rotation displaces the transmission peak and extinction angles.


After coding, run the local build, verify in the browser that rotating alpha from 0° to 90° transitions intensity smoothly from 100% to 0% at B = 0, and verify that turning on a positive B field shifts the extinction angle.

5) Fifth update (Gemini)

Please refactor the AC oscillation render loop in our simulation to eliminate the erratic fluctuations and stuttering in the AC current calculation. Apply these specific programmatic updates:

1. Use Absolute High-Precision Elapsed Time (Instead of Delta Time):
   - Do NOT use 'getDelta()' or volatile frame-by-frame time steps to calculate the AC sine wave phase.
   - Use 'performance.now()' or the high-precision 'timestamp' parameter automatically passed into the requestAnimationFrame callback.
   - Convert this absolute timestamp to seconds: absoluteTime = timestamp / 1000.0.
   - Use this continuously running, system-stabilized absoluteTime variable inside the physics equation:
     B_t = B_max * Math.sin(2 * Math.PI * frequency * absoluteTime)

2. Implement a Physics Speed-Multiplier for High Frequencies (To Avoid Aliasing):
   - Real 1000 Hz oscillation cannot be rendered smoothly on a 60Hz monitor because of the Nyquist limit.
   - Introduce a visual scaling factor (e.g., 'visualTimeScale = 0.05') to slow down the 3D visual oscillation of the wave on screen so students can visually track the alternating current smoothly, while displaying the mathematically correct, unscaled "numerical frequency" in the text readouts.

3. Optimize the Three.js Render Loop:
   - Ensure we are not creating new object instances, new vectors, or executing expensive calculations inside the animate() loop. 
   - Update only the existing vector positions/attributes of our polarization ribbon using pre-allocated arrays to keep the frame rate pinned at a smooth 60 FPS.

After implementing this refactor, test the AC simulation at both low (e.g., 5 Hz) and high (e.g., 500 Hz) frequencies, and verify that the current oscillates mathematically and visually with absolute smoothness.

6) Sixth update (Gemini)

Please make the following physical parameters, lock-in instrumentation, and noise upgrades to our Faraday Rotation simulation files:

1. Update Solenoid Physics to Match Lab Manual:
   - Set the default Solenoid Length to 0.15 m (150 mm).
   - Set the default Number of Layers to 10.
   - Set the default Number of Turns per Layer to 140.
   - Set the default Glass Rod Length to 0.10 m (10 cm).
   - Set the default Verdet Constant to 23.0 rad/(T*m).
   - Restrict the solenoid current warning threshold: If the calculated current (I) exceeds 2.5 Amperes, display a prominent red warning banner: "⚠️ Warning: Solenoid current exceeds 2.5 A. Operating at this current in the physical laboratory will burn out the solenoid coil!"

2. Add Background Noise & Laser Power Toggle:
   - Add a toggle switch for "Laser Power" (ON/OFF).
   - Add a slider for "Background Signal (V_bg)" from 0.0 V to 0.1 V (default 0.02 V).
   - Update the photodetector voltage output formula to: V_pd = V_bg + V_0 * cos^2(alpha - theta) (assuming V_0 = 5.0 V when Laser is ON, and V_0 = 0.0 V when Laser is OFF).

3. Add Lock-In Amplifier and Phase Shifter Panel:
   - Add a collapsible UI section titled "Lock-In Detection Instrument".
   - Add an interactive slider for "Reference Phase Shift (delta_phi)" ranging from 0° to 360° (step size 1°).
   - Display a simulated "DC Voltmeter" reading that is proportional to: V_lockin = Amplitude_constant * cos(delta_phi - input_phase).
   - When delta_phi is adjusted, the simulated voltmeter must dynamically update, allowing students to visually practice finding the zero-point (90° difference) and the maximum signal (+90° shift).

After writing the code, run a local build, open the browser to verify the math updates, and confirm that the lock-in phase adjustments and solenoid limits behave accurately.

7) Seventh update (Gemini)

Please apply the following UI, camera positioning, and default layout fixes to our Faraday Rotation simulation codebase:

1. Fix Sidebar Flexbox Crushing (CSS Fix):
   - Locate the CSS file (or stylesheet blocks) managing our control panel sidebar layout.
   - For the '.collapsible-section' class (the container elements for our seven collapsible <details> panels residing within '.controls-sidebar .panel-scroll-area'), apply:
     flex-shrink: 0;
   - Ensure the '.panel-scroll-area' container is correctly configured with:
     overflow-y: auto;
   - This must allow the sidebar to scroll naturally when multiple sections are expanded, preventing the browser from squishing the cards and clipping the input boxes, 2D plots, or voltmeter dials.

2. Fix Eyepiece View Camera Occlusion (Three.js Fix):
   - Locate the camera preset handler or the event listener for the 'Eyepiece View' button (typically linked to ID '#btn-camera-endon' or similar).
   - When this preset is selected, the camera currently positions at (0, 0, 10.2) looking down the optical axis, which occludes the view with the solid black rear casing of the photodetector (positioned at z ≈ 5.05).
   - Please implement the following programmatic solution:
     * Position the camera *inside* the bench downstream of the analyzer, forward of the photodetector casing (e.g., move the camera position to z ≈ 4.8 looking along the negative z-axis: (0, 0, 4.8) looking towards (0, 0, 0)).
  
3. Optimize Initial Cognitive Load (HTML / State Fix):
   - Locate the main HTML file (typically index.html or the core component rendering our collapsible sections).
   - Review the seven collapsible <details> panels in our control sidebar.
   - Remove the 'open' attribute from the <details> tags of optional or advanced diagnostic panels so they default to collapsed on page load. Specifically, collapse:
     * "Lock-In Detection Instrument"
     * "Laser Specifications / Polarization Options"
     * "3D Visualization Options"
     * "UI Settings / Simulation Theme"
   - Keep ONLY the core experimental sections open by default on launch (e.g., "Solenoid Configuration", "Analyzer & Photodetector (Malus's Law)").

After applying these fixes, please run a local build, open the built-in browser, and verify:
  1. That you can expand all panels and scroll the sidebar smoothly without any layout crushing.
  2. That selecting the 'Eyepiece View' gives a clear, unobstructed line of sight straight through the solenoid bore.
  3. That only the essential parameters are visible on initial launch.

8) Eighth update (Antigravity)

To bring the simulation to research-grade pedagogical accuracy without compromising real-time 60 FPS performance, implement the following four corrections in your codebase (primarily in src/main.js and index.html):

🔧 Correction 1: Finite Multi-Layer Solenoid Field Correction Factor (κ_(geom))
Problem: The current simulator uses the formula for an infinitely long solenoid (B = μ₀ n I), overestimating the central magnetic field by ≈ 5.8%.
Mathematical Formulation
Replace the infinite solenoid formula with the finite multi-layer geometry correction by pre-calculating a dimensionless geometric reduction factor, κ_(geom):
$$\kappa_{\text{geom}} = \frac{1}{N_{\text{layers}}} \sum_{i=1}^{N_{\text{layers}}} \frac{L_{\text{coil}}}{\sqrt{L_{\text{coil}}^2 + 4 R_i^2}}$$

Where the radius of each layer i is calculated as:
Rᵢ = Rᵢₙ + (i - 1/2)Δr

Δr = (R_(out) - Rᵢₙ)/(N_(layers))

Implementation Plan
Using the default laboratory dimensions (L_(coil) = 0.15 m, Rᵢₙ = 0.022 m, R_(out) = 0.0315 m):
Pre-calculate κ_(geom) ≈ 0.942 upon initialization (or dynamically re-calculate if solenoid dimensions change).

Update the central on-axis magnetic flux density (B₀) formula in updatePhysicsFromCurrent() to:
B₀ = μ₀ · ((N_(total))/(L_(coil))) · I · κ_(geom)

🔧 Correction 2: Path-Integrated Faraday Rotation
Problem: The current code assumes a uniform step-function field profile inside the coil. In a finite solenoid, the magnetic field drops off near the edges and continues as a fringing field outside. Simply multiplying B₀ · L_(coincide) overestimates integrated rotation by ≈ 9.6% for a 10 cm glass rod.
Mathematical Formulation
Instead of multiplying static center-field B₀ · L_(coincide), calculate the exact analytical path integral of the axial field B_z(z) along the glass rod from -L_(rod)/2 to +L_(rod)/2:
θ_(total) = V · B_(effective) · L_(coincide)

Where the analytically integrated effective magnetic field B_(effective) is:
$$B_{\text{effective}} = \frac{1}{L_{\text{rod}}} \int_{-L_{\text{rod}}/2}^{+L_{\text{rod}}/2} B_z(z) dz = B_{\text{inf}} \cdot \left[ \frac{\sqrt{\left(\frac{L_{\text{coil}} + L_{\text{rod}}}{2}\right)^2 + R^2} - \sqrt{\left(\frac{L_{\text{coil}} - L_{\text{rod}}}{2}\right)^2 + R^2}}{L_{\text{rod}}} \right]$$

Implementation Plan
Evaluate this closed-form equation in src/main.js. Because it is analytical, it runs in O(1) arithmetic time and introduces zero overhead to the animation render loop, while reducing calculations to <0.1% error compared to physical calibration benches.

🔧 Correction 3: Non-Reciprocal Backward Optical Path Formulation
Problem: There is currently no reverse-propagation physics logic implemented in src/main.js, meaning "Mirror Mode" (optical isolator) will falsely cancel out rotation on the return trip if implemented naively.
Mathematical Formulation
Faraday rotation is fundamentally non-reciprocal. Formulate the rotation using the signed wavevector dot product along the ray path:
$$\theta(s) = \int_0^s V \left(\vec{B}(\vec{r}(s')) \cdot \hat{k}(s')\right) ds'$$

where $\hat{k}$ is the unit propagation vector (+z for forward, -z for backward):
Forward beam ($\hat{k} = +\hat{z}$): $d\vec{l} = +dz \hat{z} \implies \Delta\theta_{\text{forward}} = +VBL$

Backward reflected beam ($\hat{k} = -\hat{z}$): $d\vec{l} = -dz \hat{z} \implies \Delta\theta_{\text{backward}} = +VBL$ (since both propagation direction and path integration direction invert, the double-negative maintains a positive sign relative to the magnetic field vector).

Implementation Plan
In Mirror/Isolator Mode, ensure the return path adds to the cumulative rotation instead of subtracting it:
θ_(final) = θ_(forward) + θ_(backward) = 2 · V · B · L

🔧 Correction 4: Notation & Theory Alignment
Problem: Discrepancies exist between standard notations on the 2D dial and the theory modals, causing confusion.
Implementation Plan
Update index.html (line 813) to replace the confusing φφ symbol with αα to align with the analyzer transmission angle:
I = I₀ cos²(α - θ)

Explicitly annotate the 2D polar dial in the UI with: "Eyepiece Perspective (Looking Downstream)" to establish coordinate chirality clearly.

9) Ninth update (Antigravity)

Implemented Physics & Mathematical Fixes

#### 1. Physical $1f$ Lock-In Demodulation (`F-01`)
*   **Fundamental Harmonic Integration:** Implemented Bessel function $J_1(x)$ (using a high-precision polynomial approximation of the first kind) and replaced the static `lockinAmplitude = 2.5` mockup in `updateHUD` (`src/main.js`) with the analytical **Jacobi–Anger** fundamental harmonic response:
    
    $$V_{\text{lockin}} = G_{\text{LIA}} \cdot V_0 \cdot \sin(2\alpha) \cdot J_1(2\theta_{\text{ac}}) \cdot \cos(\delta_\phi - \phi_{\text{in}})$$

*   **Mode Behaviors:** 
    *   In **DC Mode** or when the laser is deactivated, $V_{\text{lockin}}$ defaults to reading `+0.000 V` with an explicit status flag (`● DC MODE (SWITCH TO AC MODE)` or `● LASER OFF (NO CARRIER)`).
    *   In **AC Mode** (with $B_{\max} = 20\text{ mT}$):
        *   At analyzer angle $\alpha = 0^\circ \implies V_{\text{lockin}} = +0.000\text{ V}$.
        *   At maximum sensitivity alignment $\alpha = 45^\circ \implies V_{\text{lockin}} = +2.225\text{ V}$ at reference phase $\delta_\phi = 0^\circ$.
        *   Adjusting the phase shifts output to `+0.000 V` at $90^\circ$ (null point), and `-2.225 V` at $180^\circ$ (full phase inversion), matching experimental bench characteristics.

#### 2. 3D Eyepiece View & 2D Polar Dial Chirality Alignment (`F-02`)
*   **Chirality Match:** Corrected the `drawDial` function in `src/main.js` so that positive angles ($\theta$ and $\alpha$) rotate **counter-clockwise** (`cx - Math.sin(angle) * r`), matching the 3D right-handed rotation about $+\vec{B}$ when viewed directly from the **Eyepiece View** (looking upstream along the $-\hat{z}$ axis).
*   **Interface Labeling:** Updated the dial subtitle in `index.html` to clearly state: `Eyepiece Perspective (Looking Upstream)`.

#### 3. AC Time-Base, Phase Continuity, & Impedance Modeling (`F-03`)
*   **Continuous Phase Tracking:** Replaced time-step multiplication with continuous phase integration (`acVisualPhase`) in the `animate` loop in `src/main.js` to eliminate visual phase jumps when adjusting frequency. Surfaced `physicalB` in the AC HUD formulas alongside the time-scaled visual wave.
*   **Dynamic Impedance Solver:** Replaced static zero-current defaults with `getACPeakB_mT()` and updated UI variables. Integrated solenoid self-inductance ($L_{\text{ind}}$), real-time AC impedance ($|Z| = \sqrt{R^2 + X_L^2}$), and compliance voltage ($V_{\text{pk}}$) into the `calculateCoilSpecs` and `updateElectricalAndThermalSpecs` handlers.

#### 4. Strict Ampère's Law Coupling & Wire Packing Safety Checks (`F-04`, `F-07`)
*   **Physical Co-dependence:** Fully coupled the physical calculations in `syncB_fromCurrent`, `syncCurrent_fromB`, and `onBInput`. Clamping either current ($\pm 15.000\text{ A}$) or magnetic flux density ($\pm 100.000\text{ mT}$) immediately triggers a recalibration of the other to maintain physical consistency:
    $$B = \mu_0 n \kappa_{\text{geom}} I$$
*   **Safety Over-Limit Warning:** Added `#solenoid-limit-validation` and a physical `#coil-packing-validation` warning overlay when the configured `N_turns_per_layer` exceeds the physical wire close-packing density threshold:
    $$\lfloor L_{\text{solenoid}} / 0.00095 \rfloor$$

#### 5. Non-Reciprocal Double-Pass Mirror Mode (`F-05`)
*   **Optical Isolator Physics:** Added a toggleable `#check-mirror-mode` (`state.mirrorMode`) in `index.html`. 
*   **Retro-Reflection Logic:** Programmed forward-path (`getForwardAngleAtZ`) and backward-path (`getBackwardAngleAtZ`) calculations to represent cumulative rotation:
    $$\theta_{\text{back}}(z) = 2\theta_1 - \theta_{\text{fwd}}(z)$$
*   **3D Assets:** Rendered a translucent mirror glass mesh (`mirrorGroup`) and added reflected backward-traveling wave ribbons (`returnArrows` / `returnRibbonMesh`) in `src/main.js`. 
*   **Visual Proof:** Verified that double-pass activation successfully doubles total rotation on the polar dial from `+2.55°` to `+5.11°` (`[2× Mirror]`).

#### 6. Notation Unification & Static Defaults (`F-06`, `F-08`)
*   **Geometric Coincidence vs. Effective Path:** Section 3 of the HUD now displays both the geometric overlap ($L_{\text{coincide}}$) and the Biot-Savart integrated effective path ($L_{\text{eff}}$).
*   **Symmetry and Clamping:** Wrapped the relative analyzer angle output `relDeg` to the physical $[0^\circ, 90^\circ]$ sector using $180^\circ$ polarization-axis symmetry (e.g., yielding `2.55°` at $\alpha = 180^\circ$ and `99.8%` optical transmission).
*   **Electrical Defaults:** Aligned static HTML layouts and initial states to reflect correct baseline values:
    *   Coil Resistance: `5.71 Ω`
    *   Coil Current: `1.81 A`
    *   Power Dissipation: `18.7 W`
    *   Voltage: `5.010 V`

10) Tenth update (Antigravity)

### Priority 1 — Physics Fixes (`C-01`, `H-02`, `H-04`)

1. **Lock-In $1f$ Sign Preservation & Auto-Ranging Voltmeter (`C-01`)** — `src/main.js`, `index.html`
   * Removed `Math.abs(...)` from `thetaAcRad` so flipping $V$ from `+23` to `-23` correctly flips the $1f$ lock-in voltage polarity (`+2.225 V` → `-2.225 V`).
   * Added auto-ranging full-scale selection (`±2.5V`, `±5V`, `±10V`, `±25V`, `±50V`) with live `#meter-scale-labels` updates. At $B = 100\text{ mT}$, $V = 150\text{ rad/T}\cdot\text{m}$, $\alpha = 45^\circ$, the meter scales to `±25V` and displays `+18.668 V` with the needle at `87.3%` instead of pegging off-scale.

2. **Mirror Mode Beam Termination (`H-02`)** — `src/main.js`
   * In Mirror Mode, the forward laser beam, arrows, and ribbon now terminate cleanly at the retro-mirror (`mirrorZ = getRodExitZ()`) in both the 3D scene and the 2D fallback canvas, rather than passing through into the downstream analyzer.
   * Added the reflected cyan return beam and polarization arrows to `drawFallback2DBench()` so 2D fallback mode also displays double-pass reflection.

3. **AC Zero-Frequency Reset & Drive Label (`H-04`)** — `src/main.js`, `index.html`
   * Setting AC frequency to `0 Hz` now resets `acVisualPhase = 0` so `Visual B(t)` reads `+0.00 mT` (matching `physicalB`) instead of freezing at an arbitrary phase angle.
   * Updated the AC callout header to `AC Dynamic Field B(t) — Current-Regulated` to match the constant-current compliance model.

### Priority 2 — 3D Bench & Visual Fixes (`H-01`, `M-01`, `H-03`)

1. **Dynamic Bench Geometry & Safe Eyepiece View (`H-01`)** — `src/main.js`
   * `getAnalyzerZ()` now uses `Math.max(getRodExitZ(), getSolenoidExitZ()) + 0.95` so the analyzer and photodetector never sit inside the solenoid coil (verified at $L_{\text{coil}} = 0.300\text{ m}$, $L_{\text{rod}} = 0.050\text{ m}$).
   * `railMesh` and `slotMesh` resize dynamically (`Math.max(18.5, getDetectorZ() * 2 + 2.2)`) and update on both rod and solenoid length changes so the photodetector never overhangs the rail.
   * **Eyepiece View** now positions the camera at `getAnalyzerZ() + 1.55` (verified `camZ = 8.5` at max $L_{\text{rod}} = L_{\text{coil}} = 0.300\text{ m}$), staying downstream of the analyzer and rod exit and in front of the photodetector casing.

2. **Polar Dial Legend Color Fix (`M-01`)** — `src/style.css`
   * Changed `.dot-analyzer` from `#38bdf8` (cyan) to `#fef08a` (yellow) to match the 3D and 2D analyzer axes.

3. **Background Color Slider & Adaptive Contrast (`H-03`)** — `index.html`, `src/main.js`
   * Added a **Background Color (Black → White)** slider (`#slider-bg-color`, `0%` = `#000000` to `100%` = `#ffffff`, default `5%` = `#0a0d14`) inside **3D Visualization**.
   * Automatically adjusts `scene.background`, `scene.fog`, beam core color, rod transparency/color, coil line color, ambient lighting, and 2D fallback labels so the setup stays legible across pure black to pure white.







