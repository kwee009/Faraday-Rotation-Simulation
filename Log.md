**ORIGINAL PROMPT**

For this project, set up a basic Vite + HTML5 + Three.js environment.

I want to build a 3D Faraday Rotation physics simulator for my undergraduate lab class, similar to the interactive visualization on MySimulator. Please create a Three.js scene containing:
A translucent cylinder representing a glass rod.

A wireframe helix representing the electromagnet coil around the rod.

A laser beam passing through the center. Represent the linearly polarized laser using a ribbon of instanced 3D arrows that continuously twist as they propagate through the rod.

Add HTML UI sliders for: Magnetic Field Strength (B), Rod Length (L), Verdet Constant (V), and Wavelength (λ).

Make sure the laser arrows dynamically twist based on the formula θ = V · B · L. If B is negative, the twist should reverse.

1) First update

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

2) Second update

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

3) Third update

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

4) Fourth update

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

5) Fifth update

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

6) Sixth update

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

7) Seventh update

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




