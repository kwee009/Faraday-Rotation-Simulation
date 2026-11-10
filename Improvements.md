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

