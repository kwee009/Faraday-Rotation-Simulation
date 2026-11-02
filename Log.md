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



