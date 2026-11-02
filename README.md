Interactive 3D Faraday Rotation Simulator

1. Introduction and Purpose

This document specifies an interactive, WebGL-based three-dimensional simulation of the Faraday effect (magneto-optical rotation), built with Vite and Three.js and released under the MIT License. It is intended for Year 2 undergraduate physics laboratory courses.

Students use the simulation as a pre-laboratory module. It lets them visualise the rotation of a linearly polarised laser beam passing through a magnetised medium inside a solenoid before they operate the physical optical bench and electromagnet.

2. System Features
   
2.1 Three-Dimensional Laser and Wavefront Visualisation

• Polarisation vector ribbon. Instanced three-dimensional arrows show the continuous spatial rotation of the electric field vector E(z) along the propagation axis z.

• Translucent optical rod and solenoid. The central glass rod is rendered inside a wireframe electromagnet.

• Optical isolator (mirror) mode. A toggleable mirror reflects the laser back through the medium, demonstrating non-reciprocity.

2.2 Physical Solenoid Parameter Engine

The simulator treats the magnetic flux density B as a quantity derived from the physical coil, not as an arbitrary constant. The user configures three coil properties, solenoid length, number of wire layers and number of wire turns per layer. The field is computed in real time over a range of −100 mT to +100 mT, adjustable to three decimal places (resolution 0.001 mT).

3. User Interface
   
Every adjustable parameter is bound in both directions to two controls: an interactive HTML5 slider and a numeric text box. Students can therefore either explore a parameter continuously or enter an exact experimental value, and each control updates the other.

4. Installation and Setup
   
4.1 Prerequisites

• Node.js, version 18.x or later recommended

• npm or yarn

4.2 Local Setup

Clone the repository and change into its directory. The repository address below is a placeholder from the source and should be replaced with the actual one.

git clone https://github.com/your-username/faraday-rotation-simulation.git

cd faraday-rotation-simulation

The source README ends at this step, so any further instructions (installing dependencies and starting the Vite development server) are not included here.
