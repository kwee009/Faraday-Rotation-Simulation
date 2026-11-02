Original prompt

For this project, set up a basic Vite + HTML5 + Three.js environment.

I want to build a 3D Faraday Rotation physics simulator for my undergraduate lab class, similar to the interactive visualization on MySimulator. Please create a Three.js scene containing:
A translucent cylinder representing a glass rod.

A wireframe helix representing the electromagnet coil around the rod.

A laser beam passing through the center. Represent the linearly polarized laser using a ribbon of instanced 3D arrows that continuously twist as they propagate through the rod.

Add HTML UI sliders for: Magnetic Field Strength (B), Rod Length (L), Verdet Constant (V), and Wavelength (λ).

Make sure the laser arrows dynamically twist based on the formula θ = V · B · L. If B is negative, the twist should reverse.
