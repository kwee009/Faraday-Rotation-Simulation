1) AC Current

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

2) Background colour changer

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

