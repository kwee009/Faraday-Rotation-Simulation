1) Background colour changer

Please implement a theme background color slider in our application, allowing users to transition the visual canvas background seamlessly from light to dark. Follow these requirements:

1. Add a Background Color Slider:
   - In a collapsible "UI Settings" or "Simulation Theme" panel, add a slider titled "Background Color (Contrast)".
   - Set the slider range from 0 to 100 with a step size of 1.
   - At 0, the theme should be fully White (light mode).
   - At 100, the theme should be fully Black (dark mode).
   - Values between 0 and 100 should represent a smooth, linear grayscale interpolation (e.g., at 50, the color is mid-gray `#808080`).

2. Update Three.js Renderer and DOM Elements:
   - When the slider value changes, dynamically update the background color of the Three.js WebGL renderer canvas (using `renderer.setClearColor()` or updating `scene.background` with the calculated hexadecimal gray color).
   - Dynamically adjust the background CSS of any container overlays or the entire application layout to match the selected gray value.

3. Implement Dynamic Text and UI Contrast:
   - To maintain readability, automatically adjust the color of text, icons, and control labels on the screen based on the background value:
     - If the slider is closer to black (values > 50), set overlay text/label CSS colors to white or light gray.
     - If the slider is closer to white (values <= 50), set overlay text/label CSS colors to black or dark gray.

After modifying the files, run a local build and verify in the built-in browser that dragging the slider from 0 to 100 smoothly changes the canvas background from fully white to fully black, and confirm that all parameter labels and text remain perfectly readable across the entire contrast range.

2) Accurate Physics

Please implement these advanced physics, instrument behavior, and noise updates to our Faraday Rotation simulation to align it with real-world advanced laboratory equipment:

1. Implement Wavelength Dispersion of the Verdet Constant (V):
   - Add a Laser Source selector with three preset wavelengths:
     * Red (632.8 nm) -> Set Verdet Constant V = 23.0 rad/(T*m)
     * Green (532 nm) -> Set Verdet Constant V = 35.5 rad/(T*m)
     * Blue (405 nm) -> Set Verdet Constant V = 72.0 rad/(T*m)
   - Dynamically update the color of the 3D laser line in the Three.js scene (Red, Green, or Blue) to match the selected wavelength.

2. Add Lock-In Amplifier Sensitivity and Time-Lag Controls:
   - Add a "Lock-In Sensitivity" dropdown with options: [10 uV, 100 uV, 1 mV, 10 mV]. If the calculated AC output voltage exceeds the selected sensitivity, display a flashing red "OVERLOAD" warning text on the voltmeter panel.
   - Add a "Time Constant (tau)" dropdown with options: [100 ms, 1 s, 3 s].
   - Implement exponential smoothing (low-pass filter lag) in the update loop of the simulated Lock-In Voltmeter so that the reading gradually and realistically glides to the final value instead of jumping instantly.

3. Introduce Imperfect Polarizers and Ambient Noise:
   - Add an adjustable "Ambient Noise Level" slider (0% to 5%) that adds a continuous, live, pseudo-random Gaussian flicker to the Photodetector Voltage readout.
   - Modify the Malus's Law intensity formula to include a polarizer extinction leakage term (I_min = 0.01 * I_0), ensuring that light intensity at perfect extinction (crossed at 90°) never falls to exactly 0, teaching students the limitations of non-ideal optical polarizers.

After modifying the files, run a local build and open the built-in browser to verify that the blue laser rotates visibly more than the red laser for the same magnetic field, and that changing the lock-in time constant introduces a visible, physical delay to the voltmeter's response.
