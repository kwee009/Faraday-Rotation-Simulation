Interactive 3D Faraday Rotation Simulator: Technical Specification
Nov 2, 2026 · @Keane
1. Introduction and Purpose
This document specifies an interactive, WebGL-based three-dimensional simulation of the Faraday effect (magneto-optical rotation), built with Vite and Three.js and released under the MIT License. It is intended for Year 2 undergraduate physics laboratory courses.
Students use the simulation as a pre-laboratory module. It lets them visualise the rotation of a linearly polarised laser beam passing through a magnetised medium inside a solenoid before they operate the physical optical bench and electromagnet.
2. Theoretical Background
The Faraday effect is a magneto-optical phenomenon in which an external magnetic field induces circular birefringence in an optically isotropic material, such as a glass rod. The plane of linear polarisation rotates by an angle given by the following relation.
\theta = V \, B \, L
The symbols are defined as follows.
Symbol
Quantity
Unit
θ
Angle of rotation of the polarisation plane
radian (rad)
V
Verdet constant of the material; depends on the laser wavelength λ
rad · T⁻¹ · m⁻¹
B
Axial magnetic flux density
tesla (T)
L
Path length through the active optical medium
metre (m)
2.1 Non-Reciprocity and Optical Isolators
Unlike natural optical activity (for example in sugar solutions), the Faraday effect is non-reciprocal. If the beam is reflected back through the medium, the rotation accumulates instead of cancelling. For a single pass the rotation is θ, and for a round trip the total rotation is twice that value.
\theta_{\text{round trip}} = 2\theta = 2 \, V \, B \, L
This principle underlies optical isolators, which protect high-power laser cavities from back-reflections.
3. System Features
3.1 Three-Dimensional Laser and Wavefront Visualisation
• Polarisation vector ribbon. Instanced three-dimensional arrows show the continuous spatial rotation of the electric field vector E(z) along the propagation axis z.
• Translucent optical rod and solenoid. The central glass rod is rendered inside a wireframe electromagnet.
• Optical isolator (mirror) mode. A toggleable mirror reflects the laser back through the medium, demonstrating non-reciprocity.
Within the medium (0 ≤ z ≤ L), the polarisation angle grows linearly with distance, and the transverse field components follow from it, where E₀ is the field amplitude.
\theta(z) = V \, B \, z, \qquad 0 \le z \le L
E_x(z) = E_0 \cos\theta(z), \qquad E_y(z) = E_0 \sin\theta(z)
At the exit face (z = L) the angle equals the total rotation θ = V B L from Section 2. In mirror mode the beam returns over a further length L with the same sense of rotation, so the accumulated angle reaches 2 V B L.
3.2 Physical Solenoid Parameter Engine
The simulator treats the magnetic flux density B as a quantity derived from the physical coil, not as an arbitrary constant. The user configures three coil properties.
Parameter
Symbol
Solenoid length
L_solenoid
Number of wire layers
N_layers
Number of wire turns per layer
N_turns
The field is computed in real time over a range of −100 mT to +100 mT, adjustable to three decimal places (resolution 0.001 mT). In SI units this corresponds to the following.
-0.100\ \text{T} \le B \le +0.100\ \text{T}, \qquad \Delta B = 1.000 \times 10^{-6}\ \text{T}
For reference, the standard ideal-solenoid relations connecting the coil parameters to the axial field are given below, where μ₀ is the vacuum permeability (4π × 10⁻⁷ T · m · A⁻¹), I is the coil current, N is the total number of turns and n is the turn density. These are the textbook relations; the source README does not state which expression the simulator implements.
N = N_{\text{layers}} \times N_{\text{turns}}
n = \frac{N}{L_{\text{solenoid}}}
B = \mu_0 \, n \, I = \frac{\mu_0 \, N_{\text{layers}} \, N_{\text{turns}} \, I}{L_{\text{solenoid}}}
4. Magnetic Field Modes
The simulator supports a static (DC) field and a time-dependent (AC) field.
4.1 DC Mode
In DC mode the field is static and its direction can be reversed (±B). The rotation is constant in time.
\theta = V \, B_{\text{DC}} \, L, \qquad -100\ \text{mT} \le B_{\text{DC}} \le +100\ \text{mT}
4.2 AC Mode
In AC mode the field varies sinusoidally with time, where B_max is the peak field amplitude, f is the frequency and t is time.
B(t) = B_{\text{max}} \sin(2\pi f t)
Because the rotation is proportional to the field, the polarisation angle oscillates at the same frequency.
\theta(t) = V \, L \, B_{\text{max}} \sin(2\pi f t)
The AC parameters and their ranges are listed below.
Parameter
Symbol
Range
Precision
Frequency
f
0 Hz to 1000 Hz
Integer (1 Hz)
Peak-to-peak voltage
V_pp
0.0 V to 1.0 V
0.1 V
The peak-to-peak voltage and the peak amplitude of the drive are related by the standard expression for a sinusoid.
V_{\text{amplitude}} = \frac{V_{pp}}{2}
The real-time render loop makes the three-dimensional polarisation ribbon oscillate dynamically, mirroring the AC field modulation.
5. User Interface
Every adjustable parameter is bound in both directions to two controls: an interactive HTML5 slider and a numeric text box. Students can therefore either explore a parameter continuously or enter an exact experimental value, and each control updates the other.
6. Installation and Setup
6.1 Prerequisites
• Node.js, version 18.x or later recommended
• npm or yarn
6.2 Local Setup
Clone the repository and change into its directory. The repository address below is a placeholder from the source and should be replaced with the actual one.
git clone https://github.com/your-username/faraday-rotation-simulation.git
cd faraday-rotation-simulation
The source README ends at this step, so any further instructions (installing dependencies and starting the Vite development server) are not included here.
