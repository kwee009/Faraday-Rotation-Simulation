# 3D Faraday Rotation Interactive Physics Simulator

An interactive, high-fidelity 3D simulation for Year 2 undergraduate physics laboratory students.
Built with **Vite + HTML5 + Three.js**.

---

## 🌟 Expanded Simulation Features

### 1. High-Precision Magnetic Flux Density ($B$)
- **Range**: $-100.000\,\text{mT}$ to $+100.000\,\text{mT}$ (3 decimal places precision, step `0.001`).
- **Bi-directional Binding**: Both slider and numeric input field allow precision adjustment down to $1\,\mu\text{T}$ ($0.001\,\text{mT}$).

### 2. Multi-Layer Electromagnet Physics Model
The static magnetic field is modeled physically by an adjustable multi-layer solenoid:
$$B = \mu_0 \cdot \left(\frac{N_{\text{layers}} \cdot N_{\text{turns/layer}}}{L_{\text{solenoid}}}\right) \cdot I$$
- **Solenoid Length ($L_{\text{solenoid}}$)**: Range $0.05\,\text{m}$ to $0.30\,\text{m}$ ($5\,\text{cm}$ to $30\,\text{cm}$). Rescales the 3D coil geometry in real-time.
- **Number of Wire Layers ($N_{\text{layers}}$)**: Range $1$ to $10$ layers. Dynamically thickens the 3D wireframe coil.
- **Turns per Layer ($N_{\text{turns/layer}}$)**: Range $50$ to $1000$ turns.
- **Excitation Current ($I$)**: Range $-5.000\,\text{A}$ to $+5.000\,\text{A}$.
- **Coupled Engine**: Adjusting current, turns, layers, or length dynamically recalculates $B$; adjusting $B$ automatically calculates the required current $I$.

### 3. DC Mode vs. AC Dynamic Field Toggle
- **`⎓ DC Mode`**:
  - Displays the static $B$ and $I$ controls alongside solenoid parameters.
  - Generates a steady magnetic flux density and constant polarization rotation angle $\theta$.
- **`∿ AC Mode`**:
  - Hides static DC field controls and activates dynamic AC modulation controls.
  - Fluctuates the magnetic flux density sinusoidally in real time:
    $$B(t) = B_{\text{max}} \cdot \sin(2\pi f \cdot t)$$
    where $B_{\text{max}}$ is scaled proportionally by $V_{pp}$ from the solenoid parameters.

### 4. AC Controls (Frequency & Peak-to-Peak Voltage)
- **AC Frequency ($f$)**: Range $0\,\text{Hz}$ to $1000\,\text{Hz}$ (step `1`, integer precision) with quick preset chips ($1\,\text{Hz}$, $5\,\text{Hz}$, $20\,\text{Hz}$, $60\,\text{Hz}$, $1\,\text{kHz}$).
- **Voltage Peak-to-Peak ($V_{pp}$)**: Range $0.0$ to $1.0$ (step `0.1`, 1 decimal place).

### 5. Real-Time 3D Laser Oscillation
- In AC mode, the 3D instanced polarization arrows, twisted ribbon, and end-on protractor needle oscillate continuously back and forth at frequency $f$.
- The solenoid coil glow pulses smoothly between positive (amber gold) and reversed (red) current states.
- The live formula callout and detector transmission $I(t)/I_0 = \cos^2(\theta(t) - \varphi)$ dynamically update in real time with zero frame-rate lag.

---

## 🚀 Running the Project

### Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Production Build
```bash
npm run build
npm run preview
```

### Automated Verification Test
```bash
node test-browser.js
```
Runs a headless Edge browser test verifying bi-directional binding, solenoid formula calculations, AC oscillation, and 0 console errors.

