import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Physical Constant: Permeability of Free Space (T * m / A)
const MU_0 = 4 * Math.PI * 1e-7;

// --- State and Physics Parameters ---
const state = {
  // Field Mode: 'DC' or 'AC'
  fieldMode: 'DC',

  // DC Magnetic Flux Density (mT) & Current (A)
  B: 20.000,           // mT (-100.000 to +100.000)
  current_I: 1.811,    // Amperes (-15.000 to +15.000) [calibrated for finite multi-layer solenoid]

  // Solenoid Physics Parameters (Lab Manual Specifications)
  L_solenoid: 0.150,      // Solenoid length in meters (0.15 m / 150 mm)
  N_layers: 10,           // Number of wire layers (10 layers)
  N_turns_per_layer: 140, // Turns per layer (140 turns/layer, 1400 total)

  // AC Mode Parameters
  acFrequency: 5,         // Hz (0 to 1000)
  acVpp: 1.0,             // 0.0 to 1.0 (Peak-to-Peak Voltage Scale)
  visualTimeScale: 0.05,  // Visual speed scaling factor for high-frequency anti-aliasing

  // Optical Medium & Laser Parameters (Lab Manual Specifications)
  L: 0.100,         // Glass Rod Length in meters (0.10 m / 10 cm)
  V_base: 23.0,     // Verdet constant in rad / (T * m) (23.0 rad/T*m)
  lambda: 633,      // Laser Wavelength in nm
  enableDispersion: true,
  mirrorMode: false, // Non-Reciprocal Double-Pass Mirror Mode (2 * theta)

  // Laser Power & Background Noise Parameters
  laserPower: true,     // Laser diode emission state (ON: V0 = 5.0 V, OFF: V0 = 0.0 V)
  v_0: 5.0,             // Laser maximum signal voltage (5.0 V)
  v_bg: 0.020,          // Ambient background signal voltage in Volts (0.000 to 0.100 V)

  // Malus's Law Analyzer Parameter
  analyzerAngle: 0.0, // Analyzer transmission axis angle alpha in degrees (0 to 360, step 0.5)

  // Lock-In Detection Instrument Parameters
  lockinPhase: 0.0,     // Reference phase shift delta_phi in degrees (0 to 360)
  inputPhase: 0.0,      // Input carrier reference phase in degrees (0.0)
  lockinGain: 10.0,     // Lock-in preamplifier gain G_LIA

  // 3D Visual Options
  waveAnimation: true,
  showRibbon: true,
  wireframeCoil: true,
  showBFieldLines: true,
  slowMo: false,
  arrowCount: 60,   // Polarization Arrow Density (10 to 100, step 10)
  bgLightness: 5,   // Scene Background Brightness (0 = pure black, 100 = pure white)

  // Electrical & Thermal specs (calibrated for finite multi-layer defaults)
  coil_R: 5.71,
  power_W: 18.7,

  // Simulation Constants
  lambda0: 633,     // nm reference
  scaleZ: 40.0,     // World units per meter
  beamLength: 14.5, // Total optical bench span
};

// --- Optical Element Longitudinal Positions ---
function getRodExitZ() {
  return (state.L * state.scaleZ) / 2;
}

function getSolenoidExitZ() {
  return (state.L_solenoid * state.scaleZ) / 2;
}

function getAnalyzerZ() {
  // Always clear BOTH the glass rod exit face and the solenoid end flange
  return Math.max(getRodExitZ(), getSolenoidExitZ()) + 0.95;
}

function getDetectorZ() {
  return getAnalyzerZ() + 2.2;
}

// --- Overlapping Active Interaction Length ---
// L_coincide = min(L_rod, L_coil)
function getOverlapLength() {
  return Math.min(state.L, state.L_solenoid);
}

// --- Structural Constraint Validation Messages ---
let validationTimeout = null;

function showRodValidation(message) {
  const validationEl = document.getElementById('rod-length-validation');
  const validationText = document.getElementById('rod-validation-text');
  if (validationEl) {
    validationEl.classList.remove('hidden');
    if (validationText && message) validationText.textContent = message;
    if (validationTimeout) clearTimeout(validationTimeout);
    validationTimeout = setTimeout(() => {
      if (validationEl && state.L < state.L_solenoid - 0.001) {
        validationEl.classList.add('hidden');
      }
    }, 4000);
  }
}

function hideRodValidation() {
  const validationEl = document.getElementById('rod-length-validation');
  if (validationEl) {
    validationEl.classList.add('hidden');
  }
  if (validationTimeout) clearTimeout(validationTimeout);
}

// --- Electromagnet Physics Calculations (Finite Multi-Layer Solenoid) ---

// Geometric on-axis scaling factor kappa_geom = (1 / N_lay) * sum [ L_sol / sqrt(L_sol^2 + 4 * r_i^2) ]
function getSolenoidGeometricFactor(L_sol, N_lay) {
  if (L_sol <= 0 || N_lay <= 0) return 1.0;
  const r_inner = 0.022; // 22mm solenoid bore radius
  const d_wire = 0.00095; // 0.95mm copper wire diameter
  let sumKappa = 0;
  for (let i = 1; i <= N_lay; i++) {
    const r_i = r_inner + (i - 0.5) * d_wire;
    const kappa_i = L_sol / Math.sqrt(L_sol * L_sol + 4 * r_i * r_i);
    sumKappa += kappa_i;
  }
  return sumKappa / N_lay;
}

// Calculate B (in mT) at solenoid center from current I and physical dimensions:
// B_center = mu0 * (N_total / L_sol) * I * kappa_geom
function calculateB_mT(I, L_sol, N_lay, N_turns) {
  const totalTurns = N_lay * N_turns;
  const n = totalTurns / L_sol;
  const kappa = getSolenoidGeometricFactor(L_sol, N_lay);
  const B_Tesla = MU_0 * n * I * kappa;
  return B_Tesla * 1000;
}

// Calculate Current I (in A) required to produce target B (in mT) at solenoid center
function calculateCurrent_A(B_mT, L_sol, N_lay, N_turns) {
  const totalTurns = N_lay * N_turns;
  const n = totalTurns / L_sol;
  if (n <= 0) return 0;
  const kappa = getSolenoidGeometricFactor(L_sol, N_lay);
  if (kappa <= 0) return 0;
  const B_Tesla = B_mT / 1000;
  return B_Tesla / (MU_0 * n * kappa);
}

let limitTimeout = null;
function showSolenoidLimitValidation(message) {
  const el = document.getElementById('solenoid-limit-validation');
  const txt = document.getElementById('solenoid-limit-text');
  if (el) {
    el.classList.remove('hidden');
    if (txt && message) txt.textContent = message;
    if (limitTimeout) clearTimeout(limitTimeout);
    limitTimeout = setTimeout(() => {
      if (el) el.classList.add('hidden');
    }, 4500);
  }
}

function hideSolenoidLimitValidation() {
  const el = document.getElementById('solenoid-limit-validation');
  if (el) el.classList.add('hidden');
  if (limitTimeout) clearTimeout(limitTimeout);
}

// First-kind Bessel function J_1(x) for exact Jacobi-Anger 1f lock-in harmonic demodulation
function besselJ1(x) {
  const ax = Math.abs(x);
  if (ax < 1e-12) return 0.0;
  if (ax < 8.0) {
    // Rapidly convergent power series: J_1(x) = sum_{k=0}^inf (-1)^k / (k!(k+1)!) * (x/2)^(2k+1)
    let term = x / 2;
    let sum = term;
    const xHalfSq = (x * x) / 4;
    for (let k = 1; k <= 18; k++) {
      term *= -xHalfSq / (k * (k + 1));
      sum += term;
      if (Math.abs(term) < 1e-12 * Math.abs(sum)) break;
    }
    return sum;
  }
  const sign = x < 0 ? -1 : 1;
  return sign * Math.sqrt(2 / (Math.PI * ax)) * Math.cos(ax - 0.75 * Math.PI);
}

// Calculate Solenoid Coil Resistance, Self-Inductance, AC Impedance, and Power Dissipation
function calculateCoilSpecs(I, L_sol, N_lay, N_turns, f_Hz = 0) {
  const totalTurns = N_lay * N_turns;
  // Standard laboratory electromagnet wire (approx 0.95 mm diameter copper wire, AWG 19/20)
  const d_wire = 0.00095; // 0.95 mm
  const r_wire = d_wire / 2;
  const A_wire = Math.PI * r_wire * r_wire;
  const r_inner = 0.022; // 22mm solenoid bore radius
  // Exact average layer radius across concentric winding layers
  const r_mean = r_inner + (N_lay / 2) * d_wire;
  const L_wire = 2 * Math.PI * r_mean * totalTurns;
  const rho_Cu = 1.72e-8; // Copper resistivity (Ohm * m at 20°C)
  const R = rho_Cu * (L_wire / A_wire);
  const P = Math.pow(I, 2) * R;
  // Self-inductance L_ind = mu0 * N^2 * A_mean / L_sol (in Henrys)
  const A_mean = Math.PI * r_mean * r_mean;
  const L_ind = L_sol > 0 ? (MU_0 * totalTurns * totalTurns * A_mean) / L_sol : 0;
  const X_L = 2 * Math.PI * f_Hz * L_ind;
  const Z = Math.sqrt(R * R + X_L * X_L);
  const maxTurnsPerLayer = Math.floor(L_sol / d_wire);
  return { R, P, L_wire, totalTurns, L_ind, X_L, Z, maxTurnsPerLayer };
}

// Effective Verdet constant with optional chromatic dispersion: V(lambda) propto 1/lambda^2
function getEffectiveVerdet() {
  if (!state.enableDispersion) return state.V_base;
  const ratio = state.lambda0 / state.lambda;
  return state.V_base * ratio * ratio;
}

// Continuous AC Peak Magnetic Flux Density B_max in mT (current-regulated AC drive, no discontinuous jump at I=0)
function getACPeakB_mT() {
  const basePeak = Math.abs(calculateB_mT(state.current_I, state.L_solenoid, state.N_layers, state.N_turns_per_layer));
  return Math.min(100.0, basePeak * state.acVpp);
}

// Instantaneous magnetic flux density B(t) in mT
// isVisual: true for 3D visual scene (uses accumulated glitch-free visualPhaseOverride when supplied)
//           false for unscaled physical time equation B(t) = B_max * sin(2*pi*f*t)
function getInstantaneousB(absoluteTime, isVisual = false, visualPhaseOverride = null) {
  if (state.fieldMode === 'DC') {
    return state.B;
  } else {
    const B_max = getACPeakB_mT();

    if (isVisual) {
      if (visualPhaseOverride !== null) {
        return B_max * Math.sin(visualPhaseOverride);
      }
      const f = state.acFrequency;
      const vScale = state.visualTimeScale || 0.05;
      const visualFreq = f <= 50 ? f * vScale : 2.5 + ((f - 50) / 950) * 1.0;
      return B_max * Math.sin(2 * Math.PI * visualFreq * absoluteTime);
    } else {
      return B_max * Math.sin(2 * Math.PI * state.acFrequency * absoluteTime);
    }
  }
}

// Normalized geometric Biot-Savart axial integral helper for multi-layer finite solenoid
// G(z) = (1 / (2 * N_lay)) * sum [ sqrt((L_sol/2 + z)^2 + r_i^2) - sqrt((L_sol/2 - z)^2 + r_i^2) ]
function getBiotSavartIntegralZ(z_meters, L_sol, N_lay) {
  if (L_sol <= 0 || N_lay <= 0) return z_meters;
  const r_inner = 0.022; // 22mm solenoid bore radius
  const d_wire = 0.00095; // 0.95mm copper wire diameter
  const halfL = L_sol / 2;
  let sum = 0;
  for (let i = 1; i <= N_lay; i++) {
    const r_i = r_inner + (i - 0.5) * d_wire;
    const r_sq = r_i * r_i;
    const term1 = Math.sqrt((halfL + z_meters) * (halfL + z_meters) + r_sq);
    const term2 = Math.sqrt((halfL - z_meters) * (halfL - z_meters) + r_sq);
    sum += (term1 - term2) * 0.5;
  }
  return sum / N_lay;
}

// Effective integrated magnetic path length through the medium:
// L_eff = ( integral_{-L_rod/2}^{+L_rod/2} B_z(z') dz' ) / B_center
function getEffectivePathLength(L_rod = state.L, L_sol = state.L_solenoid, N_lay = state.N_layers) {
  const kappa = getSolenoidGeometricFactor(L_sol, N_lay);
  if (kappa <= 0) return 0;
  const halfRod = L_rod / 2;
  const integralG = 2 * getBiotSavartIntegralZ(halfRod, L_sol, N_lay);
  return integralG / kappa;
}

// Single-pass Faraday rotation across the medium via closed-form Biot-Savart path integration:
// theta_1 = V_eff * integral_{rod} B_z(z') dz' = V_eff * B_center * L_eff
function getSinglePassRotation(bField_mT = state.B) {
  const V_eff = getEffectiveVerdet();
  const B_Tesla = bField_mT / 1000;
  const L_eff = getEffectivePathLength(state.L, state.L_solenoid, state.N_layers);
  return V_eff * B_Tesla * L_eff;
}

// Total Faraday rotation (1x single-pass, or 2x in Non-Reciprocal Double-Pass Mirror Mode)
function getTotalRotation(bField_mT = state.B) {
  return (state.mirrorMode ? 2 : 1) * getSinglePassRotation(bField_mT);
}

// Forward pass local rotation along optical axis (k_hat = +z), from 0 at -L_rod/2 to theta_1 at +L_rod/2
function getForwardAngleAtZ(z, bField_mT = state.B) {
  const halfRodBench = (state.L * state.scaleZ) / 2;
  const zStart = -halfRodBench;
  const zEnd = halfRodBench;
  const singleTheta = getSinglePassRotation(bField_mT);

  if (z <= zStart) {
    return 0.0;
  } else if (z >= zEnd) {
    return singleTheta;
  } else {
    const z_meters = z / state.scaleZ;
    const halfRodMeters = state.L / 2;
    const gHalf = getBiotSavartIntegralZ(halfRodMeters, state.L_solenoid, state.N_layers);
    const num = getBiotSavartIntegralZ(z_meters, state.L_solenoid, state.N_layers) + gHalf;
    const denom = 2 * gHalf;
    const fraction = denom > 1e-7 ? num / denom : (z - zStart) / (zEnd - zStart);
    return singleTheta * Math.max(0.0, Math.min(1.0, fraction));
  }
}

// Reflected backward pass local rotation (k_hat = -z):
// By magneto-optical non-reciprocity (dtheta = V * (B · k_hat) * ds), rotation continues
// accumulating in the IDENTICAL right-handed sense about +B from theta_1 at mirror (+L_rod/2)
// up to 2 * theta_1 upon exiting at (-L_rod/2).
function getBackwardAngleAtZ(z, bField_mT = state.B) {
  const singleTheta = getSinglePassRotation(bField_mT);
  return 2 * singleTheta - getForwardAngleAtZ(z, bField_mT);
}

function getAngleAtZ(z, bField_mT = state.B) {
  return getForwardAngleAtZ(z, bField_mT);
}

// --- Solenoid Electrical & Thermal Specs Update ---
let lastSafetyState = null;
function updateElectricalAndThermalSpecs() {
  const isAC = state.fieldMode === 'AC';
  let current_I = state.current_I;
  let effective_I = Math.abs(current_I);
  const f_Hz = isAC ? state.acFrequency : 0;

  const packingEl = document.getElementById('coil-packing-validation');
  const packingText = document.getElementById('coil-packing-text');
  const impedanceRow = document.getElementById('spec-ac-impedance-row');
  const specImpedance = document.getElementById('spec-ac-impedance');

  if (isAC) {
    const B_max = getACPeakB_mT();
    const I_peak = calculateCurrent_A(B_max, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
    const I_rms = I_peak / Math.SQRT2;
    effective_I = I_rms;

    const specs = calculateCoilSpecs(I_peak, state.L_solenoid, state.N_layers, state.N_turns_per_layer, f_Hz);
    const R = specs.R;
    const P = Math.pow(I_rms, 2) * R;
    state.coil_R = R;
    state.power_W = P;

    const specTurns = document.getElementById('spec-total-turns');
    const specR = document.getElementById('spec-coil-R');
    const specI = document.getElementById('spec-current-I');
    const specP = document.getElementById('spec-power-P');

    if (specTurns) specTurns.textContent = `${specs.totalTurns} turns (${(specs.L_ind * 1000).toFixed(1)} mH)`;
    if (specR) specR.textContent = `${R.toFixed(2)} Ω`;
    if (specI) specI.textContent = `${I_peak.toFixed(2)} A (pk) / ${I_rms.toFixed(2)} A (rms)`;
    if (specP) specP.textContent = `${P.toFixed(1)} W (avg)`;
    if (impedanceRow) impedanceRow.style.display = 'flex';
    if (specImpedance) {
      const V_pk_req = I_peak * specs.Z;
      specImpedance.textContent = `${specs.Z.toFixed(2)} Ω / ${V_pk_req.toFixed(1)} V (pk)`;
    }

    if (packingEl && packingText) {
      if (state.N_turns_per_layer > specs.maxTurnsPerLayer) {
        packingEl.classList.remove('hidden');
        packingText.textContent = `${state.N_turns_per_layer} turns of 0.95 mm wire exceeds close-packed single-layer capacity (${specs.maxTurnsPerLayer} turns for ${(state.L_solenoid * 100).toFixed(1)} cm).`;
      } else {
        packingEl.classList.add('hidden');
      }
    }
  } else {
    const specs = calculateCoilSpecs(current_I, state.L_solenoid, state.N_layers, state.N_turns_per_layer, 0);
    state.coil_R = specs.R;
    state.power_W = specs.P;

    const specTurns = document.getElementById('spec-total-turns');
    const specR = document.getElementById('spec-coil-R');
    const specI = document.getElementById('spec-current-I');
    const specP = document.getElementById('spec-power-P');

    if (specTurns) specTurns.textContent = `${specs.totalTurns} turns (${(specs.L_ind * 1000).toFixed(1)} mH)`;
    if (specR) specR.textContent = `${specs.R.toFixed(2)} Ω`;
    if (specI) specI.textContent = `${Math.abs(current_I).toFixed(2)} A`;
    if (specP) specP.textContent = `${specs.P.toFixed(1)} W`;
    if (impedanceRow) impedanceRow.style.display = 'none';

    if (packingEl && packingText) {
      if (state.N_turns_per_layer > specs.maxTurnsPerLayer) {
        packingEl.classList.remove('hidden');
        packingText.textContent = `${state.N_turns_per_layer} turns of 0.95 mm wire exceeds close-packed single-layer capacity (${specs.maxTurnsPerLayer} turns for ${(state.L_solenoid * 100).toFixed(1)} cm).`;
      } else {
        packingEl.classList.add('hidden');
      }
    }
  }

  const safetyBanner = document.getElementById('safety-warning-banner');
  if (safetyBanner) {
    const isBurnout = (isAC ? effective_I : Math.abs(current_I)) > 2.500;
    const newSafetyState = `${isAC}_${isBurnout}_${effective_I.toFixed(2)}`;
    if (lastSafetyState !== newSafetyState) {
      lastSafetyState = newSafetyState;
      if (isBurnout) {
        safetyBanner.className = 'safety-banner warning';
        safetyBanner.innerHTML = `<span class="safety-icon">⚠️</span> <span class="safety-text">⚠️ Warning: Solenoid current exceeds 2.5 A. Operating at this current in the physical laboratory will burn out the solenoid coil!</span>`;
      } else {
        safetyBanner.className = 'safety-banner safe';
        safetyBanner.innerHTML = `<span class="safety-icon">✅</span> <span class="safety-text">Operating within safe laboratory thermal limits (I ≤ 2.5 A).</span>`;
      }
    }
  }
}

// --- Wavelength to RGB Conversion ---
function wavelengthToRGB(wavelength) {
  let r = 0, g = 0, b = 0;
  if (wavelength >= 380 && wavelength < 440) {
    r = -(wavelength - 440) / (440 - 380);
    g = 0.0;
    b = 1.0;
  } else if (wavelength >= 440 && wavelength < 490) {
    r = 0.0;
    g = (wavelength - 440) / (490 - 440);
    b = 1.0;
  } else if (wavelength >= 490 && wavelength < 510) {
    r = 0.0;
    g = 1.0;
    b = -(wavelength - 510) / (510 - 490);
  } else if (wavelength >= 510 && wavelength < 580) {
    r = (wavelength - 510) / (580 - 510);
    g = 1.0;
    b = 0.0;
  } else if (wavelength >= 580 && wavelength < 645) {
    r = 1.0;
    g = -(wavelength - 645) / (645 - 580);
    b = 0.0;
  } else if (wavelength >= 645 && wavelength <= 780) {
    r = 1.0;
    g = 0.0;
    b = 0.0;
  }

  let factor = 1.0;
  if (wavelength >= 380 && wavelength < 420) {
    factor = 0.3 + 0.7 * (wavelength - 380) / (420 - 380);
  } else if (wavelength >= 700 && wavelength <= 780) {
    factor = 0.3 + 0.7 * (780 - wavelength) / (780 - 700);
  }

  const red = Math.max(0, Math.min(1, r * factor));
  const green = Math.max(0, Math.min(1, g * factor));
  const blue = Math.max(0, Math.min(1, b * factor));

  const toHex = (c) => {
    const h = Math.round(c * 255).toString(16);
    return h.length === 1 ? '0' + h : h;
  };

  return {
    r: red,
    g: green,
    b: blue,
    hex: `#${toHex(red)}${toHex(green)}${toHex(blue)}`
  };
}

// --- Three.js Scene Setup ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0d14);
scene.fog = new THREE.FogExp2(0x0a0d14, 0.028);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
// 3/4 Isometric Perspective view
camera.position.set(10.0, 5.0, 8.5);

let hasWebGL = false;
let fallbackCanvas = null;
let fallbackCtx = null;
let lastRenderedB = state.B;

function createSafeRenderer() {
  const attempts = [
    { antialias: true, powerPreference: 'high-performance' },
    { antialias: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    { antialias: false, failIfMajorPerformanceCaveat: false }
  ];

  for (const opts of attempts) {
    try {
      const r = new THREE.WebGLRenderer(opts);
      r.setSize(window.innerWidth, window.innerHeight);
      r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.15;
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(r.domElement);
      hasWebGL = true;
      return r;
    } catch (_) {
      // Try next softer WebGL configuration
    }
  }

  // Graceful 2D Optical Bench Canvas Fallback when browser WebGL is completely disabled
  hasWebGL = false;
  fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.style.width = '100%';
  fallbackCanvas.style.height = '100%';
  fallbackCanvas.style.display = 'block';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fallbackCanvas.width = Math.round(window.innerWidth * dpr);
  fallbackCanvas.height = Math.round(window.innerHeight * dpr);
  fallbackCtx = fallbackCanvas.getContext('2d');
  container.appendChild(fallbackCanvas);

  const notice = document.createElement('div');
  notice.id = 'webgl-fallback-notice';
  notice.style.cssText = 'position:absolute;bottom:14px;left:53%;transform:translateX(-50%);z-index:25;max-width:calc(100vw - 760px);min-width:260px;text-align:center;background:rgba(15,23,42,0.92);border:1px solid rgba(245,158,11,0.5);color:#fde68a;padding:6px 14px;border-radius:999px;font-size:11px;font-family:var(--font-sans);pointer-events:auto;backdrop-filter:blur(10px);box-shadow:0 8px 20px rgba(0,0,0,0.5);';
  notice.textContent = 'WebGL unavailable — 2D Optical Bench active (enable Graphics Acceleration for 3D)';
  container.appendChild(notice);

  return {
    domElement: fallbackCanvas,
    setSize(w, h) {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      fallbackCanvas.width = Math.round(w * scale);
      fallbackCanvas.height = Math.round(h * scale);
    },
    render() {
      drawFallback2DBench(lastRenderedB);
    }
  };
}

function drawFallback2DBench(currentB = state.B) {
  if (!fallbackCtx || !fallbackCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = fallbackCanvas.width / dpr;
  const h = fallbackCanvas.height / dpr;
  const ctx = fallbackCtx;

  ctx.save();
  ctx.scale(dpr, dpr);
  // Background fill (matches Background Color slider)
  const bgHex = getBackgroundHex(state.bgLightness);
  const isLightBg = state.bgLightness > 55;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Center optical bench between left sidebar (~400px) and right HUD (~335px)
  const leftMargin = w > 1050 ? 415 : 40;
  const rightMargin = w > 1050 ? 335 : 40;
  const benchW = Math.max(300, w - leftMargin - rightMargin);
  const cx = leftMargin + benchW * 0.5;
  const cy = h * 0.54;
  const scalePx = benchW / 19.5;

  const toX = (zWorld) => cx + zWorld * scalePx;
  const railY = cy + 72;

  // Optical rail
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(toX(-8.5), railY, 17 * scalePx, 14);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(toX(-8.5), railY, 17 * scalePx, 14);

  const laserX = toX(-state.beamLength / 2 - 0.7);
  const startBeamX = toX(-state.beamLength / 2);
  const rodHalfW = ((state.L * state.scaleZ) / 2) * scalePx;
  const solHalfW = ((state.L_solenoid * state.scaleZ) / 2) * scalePx;
  const analyzerX = toX(getAnalyzerZ());
  const detectorX = toX(getDetectorZ());
  const mirrorX = toX(getRodExitZ() + 0.16);

  const rgb = cachedRGB || wavelengthToRGB(state.lambda);
  const thetaRad = getTotalRotation(currentB);
  const alphaRad = (state.analyzerAngle * Math.PI) / 180;
  const transmission = state.laserPower ? Math.pow(Math.cos(alphaRad - thetaRad), 2) : 0;

  // Posts
  ctx.fillStyle = '#475569';
  [laserX, cx - rodHalfW, cx + rodHalfW, analyzerX, detectorX].forEach(px => {
    ctx.fillRect(px - 4, cy + 20, 8, railY - (cy + 20));
  });

  // Upstream laser beam (terminates at mirror in Mirror Mode)
  if (state.laserPower) {
    const fwdEndX = state.mirrorMode ? mirrorX : analyzerX;
    ctx.strokeStyle = rgb.hex;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(startBeamX, cy);
    ctx.lineTo(fwdEndX, cy);
    ctx.stroke();

    ctx.strokeStyle = isLightBg ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(startBeamX, cy);
    ctx.lineTo(fwdEndX, cy);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Reflected non-reciprocal return beam in Mirror Mode
    if (state.mirrorMode) {
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.65;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(mirrorX, cy + 7);
      ctx.lineTo(startBeamX, cy + 7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Transmitted segment (Malus's Law)
    if (transmission > 0.01) {
      ctx.strokeStyle = rgb.hex;
      ctx.lineWidth = Math.max(1, 5 * Math.sqrt(transmission));
      ctx.globalAlpha = Math.max(0.08, transmission * 0.9);
      ctx.beginPath();
      ctx.moveTo(analyzerX, cy);
      ctx.lineTo(detectorX - 18, cy);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Glass rod
  ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(cx - rodHalfW, cy - 22, rodHalfW * 2, 44);
  ctx.strokeRect(cx - rodHalfW, cy - 22, rodHalfW * 2, 44);

  // Solenoid coil windings
  const turnsDraw = Math.max(12, Math.round(state.L_solenoid * 120));
  ctx.strokeStyle = currentB < -0.05 ? '#ef4444' : '#f59e0b';
  ctx.lineWidth = 2.5;
  for (let i = 0; i <= turnsDraw; i++) {
    const x = (cx - solHalfW) + (i / turnsDraw) * (solHalfW * 2);
    ctx.beginPath();
    ctx.moveTo(x, cy - 34);
    ctx.lineTo(x + 4, cy + 34);
    ctx.stroke();
  }

  // B-field direction arrow inside solenoid
  if (state.showBFieldLines && Math.abs(currentB) > 0.05) {
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = '#38bdf8';
    ctx.lineWidth = 2;
    const dir = currentB >= 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx - 32 * dir, cy - 46);
    ctx.lineTo(cx + 32 * dir, cy - 46);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 36 * dir, cy - 46);
    ctx.lineTo(cx + 24 * dir, cy - 51);
    ctx.lineTo(cx + 24 * dir, cy - 41);
    ctx.closePath();
    ctx.fill();
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`B = ${currentB >= 0 ? '+' : ''}${currentB.toFixed(1)} mT`, cx, cy - 56);
  }

  // Mirror stage (if Mirror Mode active)
  if (state.mirrorMode) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(mirrorX - 3, cy - 28, 6, 56);
    ctx.strokeRect(mirrorX - 3, cy - 28, 6, 56);
  }

  // Polarization vector projection arrows along beam
  if (state.laserPower) {
    const fwdEndZ = state.mirrorMode ? getRodExitZ() : getAnalyzerZ();
    const nPts = Math.min(24, Math.max(8, Math.round(state.arrowCount / 3)));
    for (let i = 0; i < nPts; i++) {
      const zW = -state.beamLength / 2 + (i / (nPts - 1)) * (fwdEndZ + state.beamLength / 2);
      const px = toX(zW);
      const t = getForwardAngleAtZ(zW, currentB);
      const amp = 18 * Math.cos(t);
      ctx.strokeStyle = rgb.hex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, cy - amp);
      ctx.lineTo(px, cy + amp);
      ctx.stroke();
    }
    if (state.mirrorMode) {
      for (let i = 0; i < nPts; i++) {
        const zW = getRodExitZ() - (i / (nPts - 1)) * (getRodExitZ() + state.beamLength / 2);
        const px = toX(zW);
        const tB = getBackwardAngleAtZ(zW, currentB);
        const amp = 14 * Math.cos(tB);
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, cy + 7 - amp);
        ctx.lineTo(px, cy + 7 + amp);
        ctx.stroke();
      }
    }
  }

  // Laser Source Housing
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.fillRect(laserX - 36, cy - 22, 68, 44);
  ctx.strokeRect(laserX - 36, cy - 22, 68, 44);

  // Analyzer Polarizer
  ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.fillRect(analyzerX - 5, cy - 34, 10, 68);
  ctx.strokeRect(analyzerX - 5, cy - 34, 10, 68);
  ctx.strokeStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(analyzerX, cy - 26 * Math.cos(alphaRad));
  ctx.lineTo(analyzerX, cy + 26 * Math.cos(alphaRad));
  ctx.stroke();

  // Photodetector
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.fillRect(detectorX - 20, cy - 26, 40, 52);
  ctx.strokeRect(detectorX - 20, cy - 26, 40, 52);

  // Component labels (adaptive contrast for light/dark background)
  ctx.fillStyle = isLightBg ? '#1e293b' : '#94a3b8';
  ctx.font = '10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Laser', laserX, railY + 28);
  ctx.fillText('Glass Rod & Solenoid', cx, railY + 28);
  ctx.fillText('Analyzer', analyzerX, railY + 28);
  ctx.fillText('Detector', detectorX, railY + 28);

  ctx.restore();
}

const renderer = createSafeRenderer();

const controls = hasWebGL
  ? new OrbitControls(camera, renderer.domElement)
  : {
      enableDamping: true,
      dampingFactor: 0.05,
      maxDistance: 28,
      minDistance: 1.5,
      target: new THREE.Vector3(0, 0, 0),
      update() {}
    };

if (hasWebGL) {
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxDistance = 28;
  controls.minDistance = 1.5;
  controls.target.set(0, 0, 0);
}

window.__three = { scene, camera, controls, state, hasWebGL };

// --- Illumination ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
keyLight.position.set(8, 12, 9);
keyLight.castShadow = true;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
rimLight.position.set(-8, 5, -8);
scene.add(rimLight);

const rodPointGlow = new THREE.PointLight(0xff2a2a, 1.2, 7);
rodPointGlow.position.set(0, 0, 0);
scene.add(rodPointGlow);

// --- Optical Bench / Platform ---
const benchGroup = new THREE.Group();
scene.add(benchGroup);

const railMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  metalness: 0.85,
  roughness: 0.25
});
const railMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 17.5), railMat);
railMesh.position.set(0, -1.8, 0);
railMesh.receiveShadow = true;
benchGroup.add(railMesh);

const slotMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.25, 0.1, 17.5),
  new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.1 })
);
slotMesh.position.set(0, -1.67, 0);
benchGroup.add(slotMesh);

// Post geometry for optical mounts
const postGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.25, 24);
const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 });

// --- Laser Housing (Upstream Source) ---
const laserGroup = new THREE.Group();
laserGroup.position.set(0, 0, -state.beamLength / 2 - 0.7);
scene.add(laserGroup);

const laserBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.55, 2.0, 32),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.28 })
);
laserBody.rotation.x = Math.PI / 2;
laserGroup.add(laserBody);

const aperture = new THREE.Mesh(
  new THREE.TorusGeometry(0.24, 0.05, 16, 32),
  new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 })
);
aperture.position.set(0, 0, 1.0);
laserGroup.add(aperture);

const ledMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.065, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0x22c55e })
);
ledMesh.position.set(0, 0.46, 0.5);
laserGroup.add(ledMesh);

const laserPost = new THREE.Mesh(postGeo, postMat);
laserPost.position.set(0, -0.92, 0);
laserGroup.add(laserPost);

// --- 1. Analyzer Polarizer Stage (Immediately after exit face of glass rod) ---
const analyzerGroup = new THREE.Group();
analyzerGroup.position.set(0, 0, getAnalyzerZ());
scene.add(analyzerGroup);

// Analyzer Outer Mounting Ring (Rotary Stage)
const analyzerRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.85, 0.08, 16, 32),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.2 })
);
analyzerGroup.add(analyzerRing);

// Analyzer Circular Polarizing Filter Disc
const analyzerDisc = new THREE.Mesh(
  new THREE.CylinderGeometry(0.84, 0.84, 0.035, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    transmission: 0.65,
    opacity: 0.75,
    transparent: true,
    roughness: 0.15
  })
);
analyzerDisc.rotation.x = Math.PI / 2;
analyzerGroup.add(analyzerDisc);

// Visible transmission axis (angle alpha) indicator: bright yellow/white line & arrows
const axisGroup = new THREE.Group();
const axisLineMat = new THREE.MeshBasicMaterial({ color: 0xfef08a }); // bright yellow/white transmission axis

const axisLineMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.045, 1.48, 0.02),
  axisLineMat
);
axisLineMesh.position.set(0, 0, 0.025);
axisGroup.add(axisLineMesh);

// Arrowheads at both ends indicating transmission direction
const arrowHeadGeo = new THREE.ConeGeometry(0.08, 0.16, 12);
const topArrow = new THREE.Mesh(arrowHeadGeo, axisLineMat);
topArrow.position.set(0, 0.68, 0.025);
axisGroup.add(topArrow);

const bottomArrow = new THREE.Mesh(arrowHeadGeo, axisLineMat);
bottomArrow.rotation.z = Math.PI;
bottomArrow.position.set(0, -0.68, 0.025);
axisGroup.add(bottomArrow);

// Center pivot hub
const hubMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16),
  new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 })
);
hubMesh.rotation.x = Math.PI / 2;
hubMesh.position.set(0, 0, 0.025);
axisGroup.add(hubMesh);

analyzerGroup.add(axisGroup);

const analyzerPost = new THREE.Mesh(postGeo, postMat);
analyzerPost.position.set(0, -0.95, 0);
analyzerGroup.add(analyzerPost);

// --- 2. Photodetector Stage (Behind the analyzer) ---
const detectorGroup = new THREE.Group();
detectorGroup.position.set(0, 0, getDetectorZ());
scene.add(detectorGroup);

// Photodetector Chassis Box
const detectorBody = new THREE.Mesh(
  new THREE.BoxGeometry(1.25, 1.25, 0.60),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 })
);
detectorGroup.add(detectorBody);

// Aperture Bezel Ring
const detectorBezel = new THREE.Mesh(
  new THREE.TorusGeometry(0.40, 0.05, 16, 32),
  new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.25 })
);
detectorBezel.position.set(0, 0, -0.305);
detectorGroup.add(detectorBezel);

// Active Photodiode Sensor Target (Facing towards analyzer)
const sensorMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.85 });
const sensorScreen = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), sensorMat);
sensorScreen.position.set(0, 0, -0.31);
sensorScreen.rotation.y = Math.PI;
detectorGroup.add(sensorScreen);

// Small status LED on top of detector
const detLed = new THREE.Mesh(
  new THREE.SphereGeometry(0.045, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
detLed.position.set(0, 0.63, 0);
detectorGroup.add(detLed);

const detectorPost = new THREE.Mesh(postGeo, postMat);
detectorPost.position.set(0, -0.95, 0);
detectorGroup.add(detectorPost);

// --- 3. Transmitted Laser Segment (Between Analyzer and Photodetector) ---
const transmittedBeamGroup = new THREE.Group();
scene.add(transmittedBeamGroup);

const transCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
const transSheathMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.35 });

let transCoreMesh = null;
let transSheathMesh = null;

function rebuildTransmittedLaserSegment() {
  if (transCoreMesh) {
    transmittedBeamGroup.remove(transCoreMesh);
    transCoreMesh.geometry.dispose();
  }
  if (transSheathMesh) {
    transmittedBeamGroup.remove(transSheathMesh);
    transSheathMesh.geometry.dispose();
  }

  const aZ = getAnalyzerZ();
  const dZ = getDetectorZ();
  const transLength = Math.max(0.1, dZ - aZ);
  const midZ = (aZ + dZ) / 2;

  transCoreMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, transLength, 16),
    transCoreMat
  );
  transCoreMesh.rotation.x = Math.PI / 2;
  transmittedBeamGroup.add(transCoreMesh);

  transSheathMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, transLength, 16),
    transSheathMat
  );
  transSheathMesh.rotation.x = Math.PI / 2;
  transmittedBeamGroup.add(transSheathMesh);

  transmittedBeamGroup.position.set(0, 0, midZ);
}
rebuildTransmittedLaserSegment();

// --- Translucent Glass Rod ---
const rodGroup = new THREE.Group();
scene.add(rodGroup);

const rodRadius = 0.55;
let currentRodLength3D = state.L * state.scaleZ;

const rodMat = new THREE.MeshPhysicalMaterial({
  color: 0xc9eeff,
  transmission: 0.90,
  opacity: 0.85,
  transparent: true,
  roughness: 0.04,
  ior: 1.72,
  reflectivity: 0.65,
  metalness: 0.04,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04
});

let rodMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(rodRadius, rodRadius, currentRodLength3D, 48),
  rodMat
);
rodMesh.rotation.x = Math.PI / 2;
rodMesh.castShadow = true;
rodGroup.add(rodMesh);

const flangeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 });
const flangeGeo = new THREE.TorusGeometry(rodRadius + 0.03, 0.05, 16, 32);
const flangeFront = new THREE.Mesh(flangeGeo, flangeMat);
const flangeBack = new THREE.Mesh(flangeGeo, flangeMat);
flangeFront.position.set(0, 0, currentRodLength3D / 2);
flangeBack.position.set(0, 0, -currentRodLength3D / 2);
rodGroup.add(flangeFront);
rodGroup.add(flangeBack);

const mountGeo = new THREE.BoxGeometry(0.3, 0.7, 0.2);
const mountMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
const mountFront = new THREE.Mesh(mountGeo, mountMat);
const mountBack = new THREE.Mesh(mountGeo, mountMat);
mountFront.position.set(0, -1.2, currentRodLength3D / 2);
mountBack.position.set(0, -1.2, -currentRodLength3D / 2);
rodGroup.add(mountFront);
rodGroup.add(mountBack);

// --- Wireframe Electromagnet Solenoid Coil ---
const solenoidGroup = new THREE.Group();
scene.add(solenoidGroup);

class SolenoidHelixCurve extends THREE.Curve {
  constructor(radius, length, turns) {
    super();
    this.radius = radius;
    this.length = length;
    this.turns = turns;
  }
  getPoint(t, optionalTarget = new THREE.Vector3()) {
    const angle = 2 * Math.PI * this.turns * t;
    const x = this.radius * Math.cos(angle);
    const y = this.radius * Math.sin(angle);
    const z = this.length * (t - 0.5);
    return optionalTarget.set(x, y, z);
  }
}

let coilMesh = null;
let coilCoreLine = null;
const coilWireRadius = 0.038;

const coilMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  wireframe: true,
  wireframeLinewidth: 1.5,
  metalness: 0.85,
  roughness: 0.3,
  emissive: 0xd97706,
  emissiveIntensity: 0.4
});

const coilLineMat = new THREE.LineBasicMaterial({
  color: 0xfbbf24,
  linewidth: 2,
  transparent: true,
  opacity: 0.8
});

// Hollow end flange rings for the solenoid casing (open bore for optical path)
const coreRingGeo = new THREE.TorusGeometry(rodRadius + 0.18, 0.09, 16, 32);
const coreRingMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 });
const coilRingLeft = new THREE.Mesh(coreRingGeo, coreRingMat);
const coilRingRight = new THREE.Mesh(coreRingGeo, coreRingMat);
coilRingLeft.rotation.x = 0;
coilRingRight.rotation.x = 0;
solenoidGroup.add(coilRingLeft);
solenoidGroup.add(coilRingRight);

function rebuildSolenoidCoil() {
  if (coilMesh) {
    solenoidGroup.remove(coilMesh);
    coilMesh.geometry.dispose();
  }
  if (coilCoreLine) {
    solenoidGroup.remove(coilCoreLine);
    coilCoreLine.geometry.dispose();
  }

  const currentCoilLength3D = state.L_solenoid * state.scaleZ;
  const coilLength = currentCoilLength3D * 0.95;
  const coilRadius = rodRadius + 0.12 + (state.N_layers - 1) * 0.015;
  const turns = Math.max(10, Math.round(coilLength * 3.5));
  const helix = new SolenoidHelixCurve(coilRadius, coilLength, turns);

  const coilGeo = new THREE.TubeGeometry(helix, 450, coilWireRadius, 8, false);
  coilMesh = new THREE.Mesh(coilGeo, coilMat);
  solenoidGroup.add(coilMesh);

  const points = helix.getPoints(500);
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  coilCoreLine = new THREE.Line(lineGeo, coilLineMat);
  solenoidGroup.add(coilCoreLine);

  coilRingLeft.position.set(0, 0, -currentCoilLength3D * 0.475);
  coilRingRight.position.set(0, 0, currentCoilLength3D * 0.475);
}
rebuildSolenoidCoil();

// Magnetic Field (B-Field) Arrows inside the solenoid bore
const bFieldGroup = new THREE.Group();
scene.add(bFieldGroup);

const bArrowGeo = new THREE.ConeGeometry(0.075, 0.25, 12);
const bArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const bArrowMeshes = [];
const B_ARROW_COUNT = 7;
for (let i = 0; i < B_ARROW_COUNT; i++) {
  const m = new THREE.Mesh(bArrowGeo, bArrowMat);
  bFieldGroup.add(m);
  bArrowMeshes.push(m);
}

function updateBFieldArrows(bField_mT) {
  const currentCoilLength3D = state.L_solenoid * state.scaleZ;
  const visible = state.showBFieldLines && Math.abs(bField_mT) > 0.05;
  bFieldGroup.visible = visible;
  if (!visible) return;

  const isPositive = bField_mT >= 0;
  const rotZ = isPositive ? 0 : Math.PI;

  for (let i = 0; i < B_ARROW_COUNT; i++) {
    const fraction = (i + 1) / (B_ARROW_COUNT + 1) - 0.5;
    const z = fraction * (currentCoilLength3D * 0.85);
    bArrowMeshes[i].position.set(0, rodRadius + 0.22, z);
    bArrowMeshes[i].rotation.set(0, 0, rotZ);
    bArrowMeshes[i].rotation.x = Math.PI / 2;
  }
}

// --- Instanced 3D Polarization Arrows (Linearly Polarized Wave) ---
function createDoubleArrowGeometry() {
  const geometries = [];

  const stemRadius = 0.022;
  const stemHeight = 0.82;
  const halfStem = stemHeight / 2;

  const topStem = new THREE.CylinderGeometry(stemRadius, stemRadius, halfStem, 12);
  topStem.translate(0, halfStem / 2, 0);
  geometries.push(topStem);

  const bottomStem = new THREE.CylinderGeometry(stemRadius, stemRadius, halfStem, 12);
  bottomStem.translate(0, -halfStem / 2, 0);
  geometries.push(bottomStem);

  const coneRadius = 0.07;
  const coneHeight = 0.22;
  const topConeGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 12);
  topConeGeo.translate(0, halfStem + coneHeight / 2, 0);
  geometries.push(topConeGeo);

  const bottomConeGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 12);
  bottomConeGeo.rotateX(Math.PI);
  bottomConeGeo.translate(0, -(halfStem + coneHeight / 2), 0);
  geometries.push(bottomConeGeo);

  let totalVerts = 0;
  let totalIdx = 0;
  geometries.forEach(g => {
    totalVerts += g.attributes.position.count;
    if (g.index) totalIdx += g.index.count;
  });

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const idxArr = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;

  geometries.forEach(g => {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      posArr[(vOffset + i) * 3] = pos.getX(i);
      posArr[(vOffset + i) * 3 + 1] = pos.getY(i);
      posArr[(vOffset + i) * 3 + 2] = pos.getZ(i);

      if (norm) {
        normArr[(vOffset + i) * 3] = norm.getX(i);
        normArr[(vOffset + i) * 3 + 1] = norm.getY(i);
        normArr[(vOffset + i) * 3 + 2] = norm.getZ(i);
      }
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        idxArr[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    }
    vOffset += pos.count;
  });

  const combined = new THREE.BufferGeometry();
  combined.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  combined.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (totalIdx > 0) combined.setIndex(new THREE.BufferAttribute(idxArr, 1));
  return combined;
}

const arrowGeometry = createDoubleArrowGeometry();
const arrowMaterial = new THREE.MeshStandardMaterial({
  color: 0xff2a2a,
  roughness: 0.25,
  metalness: 0.45,
  emissive: 0xff2a2a,
  emissiveIntensity: 0.35
});

let instancedArrows = null;
let returnArrows = null;
const returnArrowMaterial = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  roughness: 0.25,
  metalness: 0.45,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.45
});

function createInstancedArrows() {
  if (instancedArrows) {
    scene.remove(instancedArrows);
    instancedArrows.dispose();
  }
  if (returnArrows) {
    scene.remove(returnArrows);
    returnArrows.dispose();
  }
  instancedArrows = new THREE.InstancedMesh(arrowGeometry, arrowMaterial, state.arrowCount);
  instancedArrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(instancedArrows);

  returnArrows = new THREE.InstancedMesh(arrowGeometry, returnArrowMaterial, state.arrowCount);
  returnArrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  returnArrows.visible = false;
  scene.add(returnArrows);
}
createInstancedArrows();

// --- Continuous Twisted Ribbon Mesh ---
const RIBBON_SLICES = 240;
const ribbonWidth = 0.45;

function createRibbonGeometry() {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((RIBBON_SLICES + 1) * 2 * 3);
  const normals = new Float32Array((RIBBON_SLICES + 1) * 2 * 3);
  const indices = new Uint32Array(RIBBON_SLICES * 6);

  let idx = 0;
  for (let i = 0; i < RIBBON_SLICES; i++) {
    const base = i * 2;
    indices[idx++] = base;
    indices[idx++] = base + 1;
    indices[idx++] = base + 2;

    indices[idx++] = base + 1;
    indices[idx++] = base + 3;
    indices[idx++] = base + 2;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

const ribbonMat = new THREE.MeshStandardMaterial({
  color: 0xff2a2a,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.38,
  roughness: 0.2,
  metalness: 0.1,
  emissive: 0xff2a2a,
  emissiveIntensity: 0.25
});
const ribbonMesh = new THREE.Mesh(createRibbonGeometry(), ribbonMat);
scene.add(ribbonMesh);

const returnRibbonMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.34,
  roughness: 0.2,
  metalness: 0.1,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.28
});
const returnRibbonMesh = new THREE.Mesh(createRibbonGeometry(), returnRibbonMat);
returnRibbonMesh.visible = false;
scene.add(returnRibbonMesh);

// --- Non-Reciprocal Double-Pass Retro-Mirror Stage ---
const mirrorGroup = new THREE.Group();
mirrorGroup.position.set(0, 0, getRodExitZ() + 0.16);
mirrorGroup.visible = false;
scene.add(mirrorGroup);

const mirrorBezel = new THREE.Mesh(
  new THREE.TorusGeometry(0.68, 0.045, 16, 32),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.9, roughness: 0.2 })
);
mirrorGroup.add(mirrorBezel);

const mirrorDisc = new THREE.Mesh(
  new THREE.CylinderGeometry(0.65, 0.65, 0.025, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    metalness: 0.85,
    roughness: 0.05,
    transparent: true,
    opacity: 0.36
  })
);
mirrorDisc.rotation.x = Math.PI / 2;
mirrorGroup.add(mirrorDisc);

// --- Upstream Central Beam Core & Glow Sheath (Laser to Analyzer) ---
const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
const beamCoreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 10, 16), beamCoreMat);
beamCoreMesh.rotation.x = Math.PI / 2;
scene.add(beamCoreMesh);

const beamSheathMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.22 });
const beamSheathMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 10, 16), beamSheathMat);
beamSheathMesh.rotation.x = Math.PI / 2;
scene.add(beamSheathMesh);

function rebuildUpstreamLaserBeam() {
  const startZ = -state.beamLength / 2;
  // In Mirror Mode, terminate forward beam cleanly at the retro-mirror face
  const endZ = state.mirrorMode ? getRodExitZ() + 0.14 : getAnalyzerZ();
  const len = Math.max(0.1, endZ - startZ);
  const midZ = (startZ + endZ) / 2;

  beamCoreMesh.geometry.dispose();
  beamCoreMesh.geometry = new THREE.CylinderGeometry(0.02, 0.02, len, 16);
  beamCoreMesh.position.set(0, 0, midZ);

  beamSheathMesh.geometry.dispose();
  beamSheathMesh.geometry = new THREE.CylinderGeometry(0.1, 0.1, len, 16);
  beamSheathMesh.position.set(0, 0, midZ);
}
rebuildUpstreamLaserBeam();

function getBackgroundHex(lightnessPct) {
  const pct = Math.max(0, Math.min(100, Math.round(lightnessPct)));
  if (pct === 5) return '#0a0d14';
  const v = Math.round((pct / 100) * 255);
  const hex = v.toString(16).padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

function applyBackgroundColor(lightnessPct) {
  state.bgLightness = Math.max(0, Math.min(100, Math.round(lightnessPct)));
  const hex = getBackgroundHex(state.bgLightness);
  const hexNum = parseInt(hex.replace('#', '0x'), 16);
  scene.background.setHex(hexNum);
  scene.fog.color.setHex(hexNum);
  const isLight = state.bgLightness > 55;
  // Keep beam core, rod, and solenoid legible across pure black to pure white
  beamCoreMat.color.setHex(isLight ? 0x0f172a : 0xffffff);
  transCoreMat.color.setHex(isLight ? 0x0f172a : 0xffffff);
  rodMat.color.setHex(isLight ? 0x38bdf8 : 0xc9eeff);
  rodMat.transmission = isLight ? 0.55 : 0.90;
  rodMat.opacity = isLight ? 0.45 : 0.85;
  coilLineMat.color.setHex(isLight ? 0xb45309 : 0xfbbf24);
  axisLineMat.color.setHex(isLight ? 0xca8a04 : 0xfef08a);
  ambientLight.intensity = isLight ? 0.95 : 0.65;
  const valBg = document.getElementById('val-bg-color');
  if (valBg) valBg.textContent = `${state.bgLightness}% (${hex})`;
  if (!hasWebGL) drawFallback2DBench(lastRenderedB);
}

// --- Dynamic Color Updates for Wavelength ---
let cachedRGB = wavelengthToRGB(state.lambda);
function updateLaserColor() {
  cachedRGB = wavelengthToRGB(state.lambda);
  const rgb = cachedRGB;
  const hexNum = parseInt(rgb.hex.replace('#', '0x'), 16);

  arrowMaterial.color.setHex(hexNum);
  arrowMaterial.emissive.setHex(hexNum);
  ribbonMat.color.setHex(hexNum);
  ribbonMat.emissive.setHex(hexNum);
  beamSheathMat.color.setHex(hexNum);
  transSheathMat.color.setHex(hexNum);
  sensorMat.color.setHex(hexNum);
  rodPointGlow.color.setHex(hexNum);

  document.documentElement.style.setProperty('--laser-color', rgb.hex);
}
updateLaserColor();

// --- Dynamic 3D Dimensions Update for Glass Rod & Downstream Stage ---
function updateRodDimensions() {
  currentRodLength3D = state.L * state.scaleZ;

  rodMesh.geometry.dispose();
  rodMesh.geometry = new THREE.CylinderGeometry(rodRadius, rodRadius, currentRodLength3D, 48);

  flangeFront.position.set(0, 0, currentRodLength3D / 2);
  flangeBack.position.set(0, 0, -currentRodLength3D / 2);

  mountFront.position.set(0, -1.2, currentRodLength3D / 2);
  mountBack.position.set(0, -1.2, -currentRodLength3D / 2);

  // Reposition Retro-Mirror, Analyzer Polarizer, and Photodetector
  mirrorGroup.position.set(0, 0, getRodExitZ() + 0.16);
  analyzerGroup.position.set(0, 0, getAnalyzerZ());
  detectorGroup.position.set(0, 0, getDetectorZ());

  // Dynamically resize optical rail so Photodetector never overhangs
  const railLen = Math.max(18.5, getDetectorZ() * 2 + 2.2);
  railMesh.geometry.dispose();
  railMesh.geometry = new THREE.BoxGeometry(1.4, 0.28, railLen);
  slotMesh.geometry.dispose();
  slotMesh.geometry = new THREE.BoxGeometry(0.25, 0.1, railLen);

  // Rebuild laser beams bridging to and from analyzer (or mirror)
  rebuildUpstreamLaserBeam();
  rebuildTransmittedLaserSegment();
}

// --- Frame Loop: Update Arrows, Ribbon, Solenoid, and Transmission ---
const dummy = new THREE.Object3D();

function updateArrowsAndRibbon(time, currentB) {
  const startZ = -state.beamLength / 2;
  const mirrorZ = getRodExitZ();
  // Terminate forward arrows and ribbon at mirror face in Mirror Mode
  const endZ = state.mirrorMode ? mirrorZ : getAnalyzerZ();
  const totalSpan = Math.max(0.1, endZ - startZ);
  const mirrorSpan = Math.max(0.1, mirrorZ - startZ);
  const speed = state.slowMo ? 1.0 : 3.0;

  const waveShift = state.waveAnimation ? (time * speed) % (totalSpan / state.arrowCount) : 0;
  const returnWaveShift = state.waveAnimation ? (time * speed) % (mirrorSpan / state.arrowCount) : 0;
  const forwardYOffset = state.mirrorMode ? 0.09 : 0.0;
  const returnYOffset = -0.14;

  // 1. Update Instanced 3D Arrows (Forward pass k_hat = +z)
  // POSITIVE ROTATION IS STRICTLY RIGHT-HANDED ABOUT +B (CCW looking upstream from Eyepiece View)
  instancedArrows.visible = state.laserPower;
  if (state.laserPower) {
    for (let i = 0; i < state.arrowCount; i++) {
      let z = startZ + (i / state.arrowCount) * totalSpan + waveShift;
      if (z > endZ) z -= totalSpan;

      const theta = getForwardAngleAtZ(z, currentB);

      dummy.position.set(0, forwardYOffset, z);
      dummy.rotation.set(0, 0, theta);
      dummy.scale.set(0.85, 0.85, 0.85);
      dummy.updateMatrix();

      instancedArrows.setMatrixAt(i, dummy.matrix);
    }
    instancedArrows.instanceMatrix.needsUpdate = true;
  }

  // 1b. Update Return Reflected Arrows (Double-Pass Mirror Mode, k_hat = -z, rotation accumulates to 2*theta)
  mirrorGroup.visible = state.mirrorMode;
  returnArrows.visible = state.laserPower && state.mirrorMode;
  if (state.laserPower && state.mirrorMode) {
    for (let i = 0; i < state.arrowCount; i++) {
      let z = mirrorZ - (i / state.arrowCount) * mirrorSpan - returnWaveShift;
      if (z < startZ) z += mirrorSpan;

      const thetaBack = getBackwardAngleAtZ(z, currentB);

      dummy.position.set(0, returnYOffset, z);
      dummy.rotation.set(0, 0, thetaBack);
      dummy.scale.set(0.76, 0.76, 0.76);
      dummy.updateMatrix();

      returnArrows.setMatrixAt(i, dummy.matrix);
    }
    returnArrows.instanceMatrix.needsUpdate = true;
  }

  // 2. Update Continuous Twisted Ribbon (Forward pass, zero allocations)
  ribbonMesh.visible = state.laserPower && state.showRibbon;
  if (state.laserPower && state.showRibbon) {
    const posArr = ribbonMesh.geometry.attributes.position.array;
    const normArr = ribbonMesh.geometry.attributes.normal.array;
    let pIdx = 0;
    let nIdx = 0;

    for (let i = 0; i <= RIBBON_SLICES; i++) {
      const z = startZ + (i / RIBBON_SLICES) * totalSpan;
      const theta = getForwardAngleAtZ(z, currentB);

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const vx = -sinT * ribbonWidth;
      const vy = cosT * ribbonWidth;

      posArr[pIdx++] = vx;
      posArr[pIdx++] = forwardYOffset + vy;
      posArr[pIdx++] = z;

      posArr[pIdx++] = -vx;
      posArr[pIdx++] = forwardYOffset - vy;
      posArr[pIdx++] = z;

      normArr[nIdx++] = cosT;
      normArr[nIdx++] = sinT;
      normArr[nIdx++] = 0;

      normArr[nIdx++] = cosT;
      normArr[nIdx++] = sinT;
      normArr[nIdx++] = 0;
    }

    ribbonMesh.geometry.attributes.position.needsUpdate = true;
    ribbonMesh.geometry.attributes.normal.needsUpdate = true;
  }

  // 2b. Update Reflected Return Ribbon (Double-Pass Mirror Mode)
  returnRibbonMesh.visible = state.laserPower && state.showRibbon && state.mirrorMode;
  if (state.laserPower && state.showRibbon && state.mirrorMode) {
    const posArr = returnRibbonMesh.geometry.attributes.position.array;
    const normArr = returnRibbonMesh.geometry.attributes.normal.array;
    let pIdx = 0;
    let nIdx = 0;
    const retWidth = ribbonWidth * 0.85;

    for (let i = 0; i <= RIBBON_SLICES; i++) {
      const z = startZ + (i / RIBBON_SLICES) * mirrorSpan;
      const thetaBack = getBackwardAngleAtZ(z, currentB);

      const sinT = Math.sin(thetaBack);
      const cosT = Math.cos(thetaBack);

      const vx = -sinT * retWidth;
      const vy = cosT * retWidth;

      posArr[pIdx++] = vx;
      posArr[pIdx++] = returnYOffset + vy;
      posArr[pIdx++] = z;

      posArr[pIdx++] = -vx;
      posArr[pIdx++] = returnYOffset - vy;
      posArr[pIdx++] = z;

      normArr[nIdx++] = cosT;
      normArr[nIdx++] = sinT;
      normArr[nIdx++] = 0;

      normArr[nIdx++] = cosT;
      normArr[nIdx++] = sinT;
      normArr[nIdx++] = 0;
    }

    returnRibbonMesh.geometry.attributes.position.needsUpdate = true;
    returnRibbonMesh.geometry.attributes.normal.needsUpdate = true;
  }

  // Laser beam core & sheath visibilities
  beamCoreMesh.visible = state.laserPower;
  beamSheathMesh.visible = state.laserPower;
  rodPointGlow.intensity = state.laserPower ? 0.8 : 0.0;

  // 3. Update Analyzer Orientation & Transmitted Laser Segment (Malus's Law)
  const analyzerRad = (state.analyzerAngle * Math.PI) / 180;
  analyzerGroup.rotation.z = analyzerRad;

  const totalTheta = getTotalRotation(currentB);
  const deltaAngle = analyzerRad - totalTheta;
  const transmission = Math.pow(Math.cos(deltaAngle), 2);

  if (transCoreMesh) transCoreMesh.visible = state.laserPower;
  if (transSheathMesh) transSheathMesh.visible = state.laserPower;

  if (state.laserPower) {
    // Dynamically adjust transmitted laser segment opacity, brightness, and thickness
    transCoreMat.opacity = Math.max(0, transmission * 0.90);
    transSheathMat.opacity = Math.max(0, transmission * 0.42);

    // Thickness proportional to transmission intensity
    const beamThickness = Math.max(0.001, Math.sqrt(transmission));
    if (transCoreMesh) transCoreMesh.scale.set(beamThickness, 1, beamThickness);
    if (transSheathMesh) transSheathMesh.scale.set(beamThickness, 1, beamThickness);

    // Sensor screen spot on photodetector
    sensorMat.opacity = Math.max(0.05, transmission * 0.95);
    const sScale = Math.max(0.15, 0.25 + 0.75 * Math.sqrt(transmission));
    sensorScreen.scale.set(sScale, sScale, 1);
  } else {
    sensorMat.opacity = 0.04;
    sensorScreen.scale.set(0.15, 0.15, 1);
  }

  // 4. Update Solenoid Coil emissive glow reflecting current/field
  const bNorm = Math.abs(currentB) / 100;
  coilMat.emissiveIntensity = 0.2 + Math.min(1.0, bNorm) * 0.65;
  if (currentB < -0.05) {
    coilMat.emissive.setHex(0xef4444);
  } else {
    coilMat.emissive.setHex(0xd97706);
  }

  // 5. Update B-field vector arrows inside bore
  updateBFieldArrows(currentB);
}

// --- 2D Circular Polarization Protractor Dial (Bottom Right) ---
const dialCanvas = document.getElementById('dial-canvas');
const dialCtx = dialCanvas ? dialCanvas.getContext('2d') : null;

function drawDial(currentB = state.B) {
  if (!dialCtx) return;
  const w = dialCanvas.width;
  const h = dialCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = w * 0.42;

  dialCtx.clearRect(0, 0, w, h);

  // Outer protractor circle
  dialCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  dialCtx.lineWidth = 1;
  dialCtx.beginPath();
  dialCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  dialCtx.stroke();

  // Degree ticks every 30 deg (CCW from top matching 3D Eyepiece View looking upstream)
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const tickLen = isMajor ? 8 : 4;
    const x1 = cx - (radius - tickLen) * Math.sin(rad);
    const y1 = cy - (radius - tickLen) * Math.cos(rad);
    const x2 = cx - radius * Math.sin(rad);
    const y2 = cy - radius * Math.cos(rad);

    dialCtx.strokeStyle = isMajor ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.18)';
    dialCtx.lineWidth = isMajor ? 1.5 : 1;
    dialCtx.beginPath();
    dialCtx.moveTo(x1, y1);
    dialCtx.lineTo(x2, y2);
    dialCtx.stroke();
  }

  // Initial vertical polarization axis (0 deg)
  dialCtx.strokeStyle = '#94a3b8';
  dialCtx.lineWidth = 2;
  dialCtx.setLineDash([4, 4]);
  dialCtx.beginPath();
  dialCtx.moveTo(cx, cy - radius * 0.88);
  dialCtx.lineTo(cx, cy + radius * 0.88);
  dialCtx.stroke();
  dialCtx.setLineDash([]);

  // Analyzer transmission axis (alpha): rotated CCW (+z right-handed in Eyepiece View)
  const alphaRad = (state.analyzerAngle * Math.PI) / 180;
  const ax1 = cx - Math.sin(alphaRad) * (radius * 0.88);
  const ay1 = cy - Math.cos(alphaRad) * (radius * 0.88);
  const ax2 = cx + Math.sin(alphaRad) * (radius * 0.88);
  const ay2 = cy + Math.cos(alphaRad) * (radius * 0.88);

  dialCtx.strokeStyle = '#fef08a';
  dialCtx.lineWidth = 2.2;
  dialCtx.setLineDash([3, 3]);
  dialCtx.beginPath();
  dialCtx.moveTo(ax1, ay1);
  dialCtx.lineTo(ax2, ay2);
  dialCtx.stroke();
  dialCtx.setLineDash([]);

  // Rotated Polarization Vector (theta): rotated CCW (+z right-handed in Eyepiece View)
  const theta = getTotalRotation(currentB);
  const rx1 = cx - Math.sin(theta) * (radius * 0.88);
  const ry1 = cy - Math.cos(theta) * (radius * 0.88);
  const rx2 = cx + Math.sin(theta) * (radius * 0.88);
  const ry2 = cy + Math.cos(theta) * (radius * 0.88);

  const rgb = wavelengthToRGB(state.lambda);
  dialCtx.strokeStyle = rgb.hex;
  dialCtx.lineWidth = 3.5;
  dialCtx.shadowColor = rgb.hex;
  dialCtx.shadowBlur = 8;
  dialCtx.beginPath();
  dialCtx.moveTo(rx1, ry1);
  dialCtx.lineTo(rx2, ry2);
  dialCtx.stroke();
  dialCtx.shadowBlur = 0;

  dialCtx.fillStyle = '#ffffff';
  dialCtx.beginPath();
  dialCtx.arc(rx1, ry1, 3.5, 0, Math.PI * 2);
  dialCtx.arc(rx2, ry2, 3.5, 0, Math.PI * 2);
  dialCtx.fill();

  // Rotation Arc indicator (CCW sweep when theta > 0)
  dialCtx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  dialCtx.lineWidth = 1.5;
  dialCtx.beginPath();
  const startArc = -Math.PI / 2;
  const endArc = -Math.PI / 2 - theta;
  dialCtx.arc(cx, cy, radius * 0.45, startArc, endArc, theta > 0);
  dialCtx.stroke();
}

// --- Live 2D Malus's Law Plot: y = cos^2(x - theta) ---
const malusCanvas = document.getElementById('malus-canvas');
const malusCtx = malusCanvas ? malusCanvas.getContext('2d') : null;
let malusWidth = 280;
let malusHeight = 110;

function updateMalusDimensions() {
  if (!malusCanvas) return;
  const rect = malusCanvas.getBoundingClientRect();
  malusWidth = rect.width || 280;
  malusHeight = rect.height || 110;
  const dpr = window.devicePixelRatio || 1;
  malusCanvas.width = Math.round(malusWidth * dpr);
  malusCanvas.height = Math.round(malusHeight * dpr);
}
updateMalusDimensions();

function drawMalusPlot(currentThetaRad, currentAlphaRad) {
  if (!malusCtx || !malusCanvas) return;

  const dpr = window.devicePixelRatio || 1;
  const w = malusWidth;
  const h = malusHeight;

  malusCtx.save();
  malusCtx.scale(dpr, dpr);
  malusCtx.clearRect(0, 0, w, h);

  const leftPad = 28;
  const rightPad = 12;
  const topPad = 14;
  const bottomPad = 20;

  const plotW = Math.max(10, w - leftPad - rightPad);
  const plotH = Math.max(10, h - topPad - bottomPad);

  // Background grid lines
  malusCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  malusCtx.lineWidth = 1;

  // Horizontal grid lines (0%, 50%, 100%)
  const yLevels = [0.0, 0.5, 1.0];
  malusCtx.fillStyle = '#64748b';
  malusCtx.font = '9px "JetBrains Mono", monospace';
  malusCtx.textAlign = 'right';
  malusCtx.textBaseline = 'middle';

  yLevels.forEach(lvl => {
    const yPx = topPad + plotH * (1 - lvl);
    malusCtx.beginPath();
    malusCtx.moveTo(leftPad, yPx);
    malusCtx.lineTo(leftPad + plotW, yPx);
    malusCtx.stroke();
    malusCtx.fillText(`${Math.round(lvl * 100)}%`, leftPad - 4, yPx);
  });

  // Vertical grid lines (0°, 45°, 90°, 135°, 180°)
  malusCtx.textAlign = 'center';
  malusCtx.textBaseline = 'top';
  const xDegs = [0, 45, 90, 135, 180];
  xDegs.forEach(deg => {
    const xPx = leftPad + (deg / 180) * plotW;
    malusCtx.beginPath();
    malusCtx.moveTo(xPx, topPad);
    malusCtx.lineTo(xPx, topPad + plotH);
    malusCtx.stroke();
    malusCtx.fillText(`${deg}°`, xPx, topPad + plotH + 3);
  });

  // Plot Malus's Law Theoretical Curve: y = cos^2(x - theta) for x in [0°, 180°]
  const rgb = cachedRGB || wavelengthToRGB(state.lambda);
  const strokeColor = rgb.hex;

  // Subtle gradient fill under curve
  const grad = malusCtx.createLinearGradient(0, topPad, 0, topPad + plotH);
  grad.addColorStop(0, `${rgb.hex}38`);
  grad.addColorStop(1, `${rgb.hex}00`);

  malusCtx.beginPath();
  malusCtx.moveTo(leftPad, topPad + plotH);

  for (let deg = 0; deg <= 180; deg += 1) {
    const xRad = (deg * Math.PI) / 180;
    const yVal = Math.pow(Math.cos(xRad - currentThetaRad), 2);
    const xPx = leftPad + (deg / 180) * plotW;
    const yPx = topPad + plotH * (1 - yVal);
    malusCtx.lineTo(xPx, yPx);
  }

  malusCtx.lineTo(leftPad + plotW, topPad + plotH);
  malusCtx.closePath();
  malusCtx.fillStyle = grad;
  malusCtx.fill();

  // Stroke theoretical curve line (dimmed when laser is OFF)
  malusCtx.save();
  if (!state.laserPower) malusCtx.globalAlpha = 0.32;
  malusCtx.beginPath();
  for (let deg = 0; deg <= 180; deg += 1) {
    const xRad = (deg * Math.PI) / 180;
    const yVal = Math.pow(Math.cos(xRad - currentThetaRad), 2);
    const xPx = leftPad + (deg / 180) * plotW;
    const yPx = topPad + plotH * (1 - yVal);
    if (deg === 0) malusCtx.moveTo(xPx, yPx);
    else malusCtx.lineTo(xPx, yPx);
  }
  malusCtx.strokeStyle = strokeColor;
  malusCtx.lineWidth = 2.2;
  malusCtx.shadowColor = strokeColor;
  malusCtx.shadowBlur = 6;
  malusCtx.stroke();
  malusCtx.shadowBlur = 0;
  malusCtx.restore();

  // Highlighted Operating Point Marker (based on slider value alpha)
  const alphaDeg = state.analyzerAngle;
  const alphaNorm180 = ((alphaDeg % 180) + 180) % 180;
  const currentIntensity = state.laserPower ? Math.pow(Math.cos(currentAlphaRad - currentThetaRad), 2) : 0.0;

  const markerX = leftPad + (alphaNorm180 / 180) * plotW;
  const markerY = topPad + plotH * (1 - currentIntensity);

  // Vertical guideline from baseline to marker
  malusCtx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
  malusCtx.lineWidth = 1.2;
  malusCtx.setLineDash([3, 3]);
  malusCtx.beginPath();
  malusCtx.moveTo(markerX, topPad + plotH);
  malusCtx.lineTo(markerX, markerY);
  malusCtx.stroke();
  malusCtx.setLineDash([]);

  // Glowing dot marker
  malusCtx.beginPath();
  malusCtx.arc(markerX, markerY, 7, 0, Math.PI * 2);
  malusCtx.fillStyle = 'rgba(254, 240, 138, 0.28)';
  malusCtx.fill();

  malusCtx.beginPath();
  malusCtx.arc(markerX, markerY, 4.5, 0, Math.PI * 2);
  malusCtx.fillStyle = '#fef08a';
  malusCtx.shadowColor = '#fef08a';
  malusCtx.shadowBlur = 7;
  malusCtx.fill();
  malusCtx.shadowBlur = 0;

  malusCtx.beginPath();
  malusCtx.arc(markerX, markerY, 2, 0, Math.PI * 2);
  malusCtx.fillStyle = '#ffffff';
  malusCtx.fill();

  // Peak badge readout
  const thetaDeg = (currentThetaRad * 180) / Math.PI;
  const peakDeg = ((thetaDeg % 180) + 180) % 180;
  const peakBadge = document.getElementById('malus-peak-badge');
  if (peakBadge) {
    peakBadge.textContent = `Peak: ${peakDeg.toFixed(1)}°`;
  }

  malusCtx.restore();
}

// --- HUD, Readouts, and Formula Synchronization ---
function updateHUD(currentB, time = 0, physicalB = null) {
  const thetaRad = getTotalRotation(currentB);
  const thetaDeg = (thetaRad * 180) / Math.PI;
  const V_eff = getEffectiveVerdet();
  const B_Tesla = currentB / 1000;
  const L_coincide = getOverlapLength();
  const L_eff_path = getEffectivePathLength(state.L, state.L_solenoid, state.N_layers);
  const passCount = state.mirrorMode ? 2 : 1;

  const coincideEl = document.getElementById('val-L-coincide');
  const effEl = document.getElementById('val-L-eff');
  if (coincideEl) coincideEl.textContent = `${(L_coincide * 100).toFixed(1)} cm (${L_coincide.toFixed(3)} m)`;
  if (effEl) effEl.textContent = `${(L_eff_path * 100).toFixed(2)} cm (${L_eff_path.toFixed(4)} m)`;

  const displayThetaDeg = document.getElementById('display-theta-deg');
  const displayThetaRad = document.getElementById('display-theta-rad');
  const dirBadge = document.getElementById('rotation-direction-badge');
  const formulaBreakdown = document.getElementById('formula-breakdown');

  const sign = thetaDeg >= 0 ? '+' : '';
  if (displayThetaDeg) displayThetaDeg.textContent = `${sign}${thetaDeg.toFixed(2)}°`;
  if (displayThetaRad) displayThetaRad.textContent = `${thetaRad.toFixed(3)} rad`;

  if (state.fieldMode === 'AC') {
    const B_pk = getACPeakB_mT();
    const B_phys_inst = physicalB !== null ? physicalB : currentB;
    const I_pk = calculateCurrent_A(B_pk, state.L_solenoid, state.N_layers, state.N_turns_per_layer);

    if (dirBadge) {
      dirBadge.textContent = state.mirrorMode
        ? `AC (${state.acFrequency} Hz) [2× Mirror Non-Reciprocal]`
        : `AC Oscillation (${state.acFrequency} Hz) [Non-Reciprocal]`;
      dirBadge.className = 'badge badge-pos';
    }

    const valAcLive = document.getElementById('val-ac-B-live');
    const barFill = document.getElementById('ac-level-bar-fill');
    if (valAcLive) {
      valAcLive.textContent = `Visual B(t): ${currentB >= 0 ? '+' : ''}${currentB.toFixed(2)} mT | Peak: ±${B_pk.toFixed(2)} mT (±${I_pk.toFixed(2)} A)`;
    }
    if (barFill) {
      const pct = Math.max(0, Math.min(100, (currentB / 100 + 1) * 50));
      barFill.style.width = `${pct.toFixed(1)}%`;
    }

    if (formulaBreakdown) {
      formulaBreakdown.textContent =
        `AC (f = ${state.acFrequency} Hz): B_phys = ${(B_phys_inst >= 0 ? '+' : '')}${B_phys_inst.toFixed(2)} mT | Visual θ = ${(thetaDeg >= 0 ? '+' : '')}${thetaDeg.toFixed(2)}° (${passCount}× pass, L_eff = ${L_eff_path.toFixed(4)} m)`;
    }
  } else {
    if (dirBadge) {
      const mirrorSuffix = state.mirrorMode ? ' [2× Mirror]' : '';
      if (Math.abs(thetaDeg) < 0.005) {
        dirBadge.textContent = `No Rotation (0°)${mirrorSuffix}`;
        dirBadge.className = 'badge badge-zero';
      } else if (thetaDeg > 0) {
        dirBadge.textContent = `Right-Handed about +B (+θ)${mirrorSuffix}`;
        dirBadge.className = 'badge badge-pos';
      } else {
        dirBadge.textContent = `Left-Handed about +B (−θ)${mirrorSuffix}`;
        dirBadge.className = 'badge badge-neg';
      }
    }

    if (formulaBreakdown) {
      const passPrefix = state.mirrorMode ? '2 × ' : '';
      formulaBreakdown.textContent =
        `θ = ${passPrefix}(${V_eff.toFixed(1)} rad/T·m) · (${currentB >= 0 ? '+' : ''}${currentB.toFixed(3)} mT [${(B_Tesla >= 0 ? '+' : '')}${B_Tesla.toFixed(4)} T]) · (${L_eff_path.toFixed(4)} m [eff. path]) = ${thetaRad.toFixed(3)} rad (${thetaDeg.toFixed(2)}°)`;
    }
  }

  // --- Malus's Law Computations: I / I_0 = cos^2(alpha - theta) ---
  const alphaRad = (state.analyzerAngle * Math.PI) / 180;
  const deltaRad = alphaRad - thetaRad;
  const transmissionRatio = Math.pow(Math.cos(deltaRad), 2);
  const transmissionPct = state.laserPower ? transmissionRatio * 100 : 0.0;

  // Acute polarization-axis relative angle using 180° nematic symmetry ([0°, 90°])
  const diffMod180 = (((state.analyzerAngle - thetaDeg) % 180) + 180) % 180;
  const relDeg = diffMod180 > 90 ? 180 - diffMod180 : diffMod180;

  // Photodetector Voltage Output: V_pd = V_bg + V_0 * cos^2(alpha - theta)
  const v0 = state.laserPower ? state.v_0 : 0.0;
  const vBg = state.v_bg;
  const vPd = vBg + v0 * transmissionRatio;

  // Update Section 4 Live Readouts
  const malusPctEl = document.getElementById('malus-transmission-pct');
  const malusBarEl = document.getElementById('malus-bar-fill');
  const malusRelAngleEl = document.getElementById('malus-relative-angle');
  const malusVoltageEl = document.getElementById('malus-voltage-out');
  const malusPdBreakdown = document.getElementById('malus-pd-breakdown');

  if (malusPctEl) {
    malusPctEl.textContent = state.laserPower ? `${transmissionPct.toFixed(1)}%` : '0.0% (Laser Off)';
  }
  if (malusBarEl) malusBarEl.style.width = `${transmissionPct.toFixed(1)}%`;
  if (malusRelAngleEl) malusRelAngleEl.textContent = `${relDeg.toFixed(2)}°`;
  if (malusVoltageEl) malusVoltageEl.textContent = `${vPd.toFixed(3)} V`;
  if (malusPdBreakdown) {
    malusPdBreakdown.textContent =
      `V_pd = ${vBg.toFixed(3)} V + ${v0.toFixed(3)} V · cos²(${state.analyzerAngle.toFixed(1)}° − ${thetaDeg.toFixed(2)}°) = ${vPd.toFixed(3)} V`;
  }

  // --- Physical 1f Lock-In Detection Instrument ---
  // Exact 1f harmonic amplitude of modulated Malus's Law (SIGNED so V < 0 flips 1f phase by 180 deg):
  // V_1f_amp = G_LIA * V_0 * sin(2*alpha) * J_1(2 * theta_ac)
  const isAC = state.fieldMode === 'AC';
  const B_ac_peak_mT = isAC ? getACPeakB_mT() : 0.0;
  const thetaAcRad = isAC ? getTotalRotation(B_ac_peak_mT) : 0.0;
  const v1fAmp = state.laserPower
    ? state.lockinGain * state.v_0 * Math.sin(2 * alphaRad) * besselJ1(2 * thetaAcRad)
    : 0.0;

  const deltaPhiRad = ((state.lockinPhase - state.inputPhase) * Math.PI) / 180;
  const cosFactor = Math.cos(deltaPhiRad);
  const vLockin = v1fAmp * cosFactor;

  // Auto-ranging full-scale meter (±2.5V, ±5V, ±10V, ±25V, ±50V) to prevent needle pegging
  const peakMag = Math.max(Math.abs(v1fAmp), Math.abs(vLockin));
  let fullScale = 2.5;
  if (peakMag > 25) fullScale = 50;
  else if (peakMag > 10) fullScale = 25;
  else if (peakMag > 5) fullScale = 10;
  else if (peakMag > 2.5) fullScale = 5;

  const valLockinVoltage = document.getElementById('val-lockin-voltage');
  const valLockinSub = document.getElementById('val-lockin-sub');
  const statusPill = document.getElementById('voltmeter-status-pill');
  const meterNeedle = document.getElementById('meter-needle');
  const meterScaleLabels = document.getElementById('meter-scale-labels');
  const lockinFormulaEl = document.getElementById('lockin-formula-breakdown');

  if (valLockinVoltage) {
    valLockinVoltage.textContent = `${vLockin >= 0 ? '+' : ''}${vLockin.toFixed(3)} V`;
  }
  if (valLockinSub) {
    valLockinSub.textContent = isAC
      ? `1f Amp: ${v1fAmp >= 0 ? '+' : ''}${v1fAmp.toFixed(3)} V | Range: ±${fullScale}V | cos(δ_φ−φ_in) = ${cosFactor >= 0 ? '+' : ''}${cosFactor.toFixed(3)}`
      : `DC Mode (No AC carrier: θ_ac = 0 rad)`;
  }
  if (meterScaleLabels) {
    const half = fullScale / 2;
    const fmt = (v) => (Number.isInteger(v) ? `${v}V` : `${v.toFixed(2)}V`);
    meterScaleLabels.innerHTML = `<span>-${fmt(fullScale)}</span><span>-${fmt(half)}</span><span>0V</span><span>+${fmt(half)}</span><span>+${fmt(fullScale)}</span>`;
  }
  if (meterNeedle) {
    const needlePct = Math.max(0, Math.min(100, (vLockin / fullScale + 1) * 50));
    meterNeedle.style.left = `${needlePct.toFixed(1)}%`;
  }
  if (statusPill) {
    if (!state.laserPower) {
      statusPill.className = 'voltmeter-status-pill off';
      statusPill.textContent = '● LASER OFF (NO CARRIER)';
    } else if (!isAC) {
      statusPill.className = 'voltmeter-status-pill off';
      statusPill.textContent = '● DC MODE (SWITCH TO AC MODE)';
    } else if (B_ac_peak_mT < 1e-4) {
      statusPill.className = 'voltmeter-status-pill null';
      statusPill.textContent = '● ZERO FIELD (B_max = 0 mT)';
    } else if (Math.abs(v1fAmp) < 0.01) {
      statusPill.className = 'voltmeter-status-pill null';
      statusPill.textContent = '● ANALYZER EXTREMUM (Set α ≈ 45° for 1f)';
    } else if (Math.abs(cosFactor) < 0.02) {
      statusPill.className = 'voltmeter-status-pill null';
      statusPill.textContent = '● QUADRATURE ZERO-POINT (90° Null)';
    } else if (cosFactor > 0.98) {
      statusPill.className = 'voltmeter-status-pill in-phase';
      statusPill.textContent = '● IN-PHASE MAXIMUM (+1.00)';
    } else if (cosFactor < -0.98) {
      statusPill.className = 'voltmeter-status-pill inverted';
      statusPill.textContent = '● INVERTED MAXIMUM (-1.00)';
    } else {
      statusPill.className = 'voltmeter-status-pill';
      statusPill.textContent = `● Phase Lock: ${(cosFactor * 100).toFixed(0)}%`;
    }
  }
  if (lockinFormulaEl) {
    lockinFormulaEl.textContent =
      `V_lockin = ${state.lockinGain.toFixed(0)}·${v0.toFixed(1)}V·sin(2·${state.analyzerAngle.toFixed(1)}°)·J₁(${(2 * thetaAcRad).toFixed(3)})·cos(${state.lockinPhase.toFixed(0)}°−${state.inputPhase.toFixed(0)}°) = ${vLockin >= 0 ? '+' : ''}${vLockin.toFixed(3)} V`;
  }

  // Update Polar Dial Card Readouts
  const transVal = document.getElementById('transmission-val');
  const transBar = document.getElementById('transmission-bar-fill');
  if (transVal) {
    transVal.textContent = state.laserPower ? `${transmissionPct.toFixed(1)}%` : '0.0% (Laser Off)';
  }
  if (transBar) transBar.style.width = `${transmissionPct.toFixed(1)}%`;

  drawDial(currentB);
  drawMalusPlot(thetaRad, alphaRad);
  updateElectricalAndThermalSpecs();
}

// --- Setup User Interface Event Listeners ---
function setupEventListeners() {
  // Field Mode Switcher (DC vs AC)
  const btnModeDc = document.getElementById('btn-mode-dc');
  const btnModeAc = document.getElementById('btn-mode-ac');
  const dcControlsWrapper = document.getElementById('dc-mode-controls');
  const acControlsWrapper = document.getElementById('ac-mode-controls');

  function setFieldMode(mode) {
    state.fieldMode = mode;
    if (mode === 'DC') {
      btnModeDc.classList.add('active');
      btnModeAc.classList.remove('active');
      dcControlsWrapper.style.display = 'block';
      acControlsWrapper.style.display = 'none';
    } else {
      btnModeAc.classList.add('active');
      btnModeDc.classList.remove('active');
      dcControlsWrapper.style.display = 'none';
      acControlsWrapper.style.display = 'flex';
      acControlsWrapper.style.flexDirection = 'column';
      acControlsWrapper.style.gap = '8px';
    }
    updateHUD(state.B);
  }

  btnModeDc.addEventListener('click', () => setFieldMode('DC'));
  btnModeAc.addEventListener('click', () => setFieldMode('AC'));

  // 1. Magnetic Flux Density (B) [-100.000 to +100.000 mT, step 0.001]
  const sliderB = document.getElementById('slider-B');
  const inputB = document.getElementById('input-B');
  const valB = document.getElementById('val-B');

  // Excitation Current (I) [-15.000 to +15.000 A, step 0.001]
  const sliderI = document.getElementById('slider-I');
  const inputI = document.getElementById('input-I');
  const valI = document.getElementById('val-I');

  // Solenoid Physics Parameters
  const sliderLSol = document.getElementById('slider-L-solenoid');
  const inputLSol = document.getElementById('input-L-solenoid');
  const valLSol = document.getElementById('val-L-solenoid');

  const sliderNLayers = document.getElementById('slider-N-layers');
  const inputNLayers = document.getElementById('input-N-layers');
  const valNLayers = document.getElementById('val-N-layers');

  const sliderNTurns = document.getElementById('slider-N-turns');
  const inputNTurns = document.getElementById('input-N-turns');
  const valNTurns = document.getElementById('val-N-turns');

  // AC Controls
  const sliderFreq = document.getElementById('slider-frequency');
  const inputFreq = document.getElementById('input-frequency');
  const valFreq = document.getElementById('val-frequency');

  const sliderVpp = document.getElementById('slider-vpp');
  const inputVpp = document.getElementById('input-vpp');
  const valVpp = document.getElementById('val-vpp');

  // Synchronization helpers (enforces strict B = mu0 * n * kappa * I without silent decoupling)
  function syncB_fromCurrent() {
    const computedB = calculateB_mT(state.current_I, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
    if (Math.abs(computedB) > 100.0) {
      state.B = Math.sign(computedB) * 100.000;
      const clampedI = calculateCurrent_A(state.B, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
      state.current_I = Math.round(clampedI * 1000) / 1000;
      sliderI.value = state.current_I.toFixed(3);
      inputI.value = state.current_I.toFixed(3);
      valI.textContent = `${state.current_I >= 0 ? '+' : ''}${state.current_I.toFixed(3)} A`;
      showSolenoidLimitValidation(`Flux density limit (±100.000 mT): I adjusted to ${state.current_I >= 0 ? '+' : ''}${state.current_I.toFixed(3)} A to preserve B = μ₀nκI.`);
    } else {
      state.B = Math.round(computedB * 1000) / 1000;
      hideSolenoidLimitValidation();
    }
    sliderB.value = state.B.toFixed(3);
    inputB.value = state.B.toFixed(3);
    valB.textContent = `${state.B >= 0 ? '+' : ''}${state.B.toFixed(3)} mT`;
    updateHUD(state.B);
  }

  function syncCurrent_fromB() {
    const computedI = calculateCurrent_A(state.B, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
    if (Math.abs(computedI) > 15.0) {
      state.current_I = Math.sign(computedI) * 15.000;
      const clampedB = calculateB_mT(state.current_I, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
      state.B = Math.round(clampedB * 1000) / 1000;
      sliderB.value = state.B.toFixed(3);
      inputB.value = state.B.toFixed(3);
      valB.textContent = `${state.B >= 0 ? '+' : ''}${state.B.toFixed(3)} mT`;
      showSolenoidLimitValidation(`Current supply limit (±15.000 A): B clamped to ${state.B >= 0 ? '+' : ''}${state.B.toFixed(3)} mT to preserve B = μ₀nκI.`);
    } else {
      state.current_I = Math.round(computedI * 1000) / 1000;
      hideSolenoidLimitValidation();
    }
    sliderI.value = state.current_I.toFixed(3);
    inputI.value = state.current_I.toFixed(3);
    valI.textContent = `${state.current_I >= 0 ? '+' : ''}${state.current_I.toFixed(3)} A`;
    updateHUD(state.B);
  }

  // B Slider & Input
  function onBInput(val, source) {
    const requestedB = Math.max(-100.000, Math.min(100.000, Math.round(val * 1000) / 1000));
    const computedI = calculateCurrent_A(requestedB, state.L_solenoid, state.N_layers, state.N_turns_per_layer);

    if (Math.abs(computedI) > 15.0) {
      state.current_I = Math.sign(computedI) * 15.000;
      const achievableB = calculateB_mT(state.current_I, state.L_solenoid, state.N_layers, state.N_turns_per_layer);
      state.B = Math.round(achievableB * 1000) / 1000;
      sliderB.value = state.B.toFixed(3);
      inputB.value = state.B.toFixed(3);
      showSolenoidLimitValidation(`Current limit reached (±15.000 A): B clamped to ${state.B >= 0 ? '+' : ''}${state.B.toFixed(3)} mT.`);
    } else {
      state.B = requestedB;
      state.current_I = Math.round(computedI * 1000) / 1000;
      if (source !== 'slider') sliderB.value = state.B.toFixed(3);
      if (source !== 'input') inputB.value = state.B.toFixed(3);
      hideSolenoidLimitValidation();
    }

    valB.textContent = `${state.B >= 0 ? '+' : ''}${state.B.toFixed(3)} mT`;
    sliderI.value = state.current_I.toFixed(3);
    inputI.value = state.current_I.toFixed(3);
    valI.textContent = `${state.current_I >= 0 ? '+' : ''}${state.current_I.toFixed(3)} A`;
    updateHUD(state.B);
  }

  sliderB.addEventListener('input', (e) => onBInput(parseFloat(e.target.value), 'slider'));
  inputB.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '-') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) onBInput(val, 'input');
  });
  inputB.addEventListener('change', () => {
    let val = parseFloat(inputB.value);
    if (isNaN(val)) val = 20.000;
    onBInput(val, 'both');
  });

  // Current I Slider & Input
  function onIInput(val, source) {
    state.current_I = Math.max(-15.000, Math.min(15.000, Math.round(val * 1000) / 1000));
    if (source !== 'slider') sliderI.value = state.current_I.toFixed(3);
    if (source !== 'input') inputI.value = state.current_I.toFixed(3);
    valI.textContent = `${state.current_I >= 0 ? '+' : ''}${state.current_I.toFixed(3)} A`;
    syncB_fromCurrent();
  }

  sliderI.addEventListener('input', (e) => onIInput(parseFloat(e.target.value), 'slider'));
  inputI.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '-') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) onIInput(val, 'input');
  });
  inputI.addEventListener('change', () => {
    let val = parseFloat(inputI.value);
    if (isNaN(val)) val = 1.811;
    onIInput(val, 'both');
  });

  // Solenoid Length (L_solenoid)
  function onLSolInput(val, source) {
    state.L_solenoid = Math.max(0.05, Math.min(0.30, Math.round(val * 1000) / 1000));
    if (source !== 'slider') sliderLSol.value = state.L_solenoid.toFixed(3);
    if (source !== 'input') inputLSol.value = state.L_solenoid.toFixed(3);
    valLSol.textContent = `${(state.L_solenoid * 100).toFixed(1)} cm (${state.L_solenoid.toFixed(3)} m)`;

    // Check if L_rod exceeds new L_solenoid
    if (state.L > state.L_solenoid + 0.0001) {
      state.L = state.L_solenoid;
      sliderL.value = state.L.toFixed(3);
      inputL.value = state.L.toFixed(3);
      valL.textContent = `${(state.L * 100).toFixed(1)} cm (${state.L.toFixed(3)} m)`;
      showRodValidation(`Rod length clamped down to coil length: L_rod ≤ L_coil (${(state.L_solenoid * 100).toFixed(1)} cm).`);
      updateRodDimensions();
    } else if (state.L < state.L_solenoid - 0.002) {
      hideRodValidation();
    }

    const coincideEl = document.getElementById('val-L-coincide');
    const L_coincide = getOverlapLength();
    if (coincideEl) {
      coincideEl.textContent = `${(L_coincide * 100).toFixed(1)} cm (${L_coincide.toFixed(3)} m)`;
    }

    rebuildSolenoidCoil();
    updateRodDimensions();
    syncB_fromCurrent();
  }

  sliderLSol.addEventListener('input', (e) => onLSolInput(parseFloat(e.target.value), 'slider'));
  inputLSol.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '.') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) onLSolInput(val, 'input');
  });
  inputLSol.addEventListener('change', () => {
    let val = parseFloat(inputLSol.value);
    if (isNaN(val)) val = 0.150;
    onLSolInput(val, 'both');
  });

  // Number of Wire Layers (N_layers)
  function onNLayersInput(val, source) {
    state.N_layers = Math.max(1, Math.min(10, Math.round(val)));
    if (source !== 'slider') sliderNLayers.value = state.N_layers;
    if (source !== 'input') inputNLayers.value = state.N_layers;
    valNLayers.textContent = `${state.N_layers} layers`;
    rebuildSolenoidCoil();
    updateRodDimensions();
    syncB_fromCurrent();
  }

  sliderNLayers.addEventListener('input', (e) => onNLayersInput(parseInt(e.target.value, 10), 'slider'));
  inputNLayers.addEventListener('input', (e) => {
    if (e.target.value === '') return;
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) onNLayersInput(val, 'input');
  });
  inputNLayers.addEventListener('change', () => {
    let val = parseInt(inputNLayers.value, 10);
    if (isNaN(val)) val = 10;
    onNLayersInput(val, 'both');
  });

  // Turns per Layer (N_turns_per_layer) [Capped at 500 max]
  function onNTurnsInput(val, source) {
    state.N_turns_per_layer = Math.max(50, Math.min(500, Math.round(val)));
    if (source !== 'slider') sliderNTurns.value = state.N_turns_per_layer;
    if (source !== 'input') inputNTurns.value = state.N_turns_per_layer;
    const total = state.N_layers * state.N_turns_per_layer;
    valNTurns.textContent = `${state.N_turns_per_layer} turns (${total} total)`;
    syncB_fromCurrent();
  }

  sliderNTurns.addEventListener('input', (e) => onNTurnsInput(parseInt(e.target.value, 10), 'slider'));
  inputNTurns.addEventListener('input', (e) => {
    if (e.target.value === '') return;
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) onNTurnsInput(val, 'input');
  });
  inputNTurns.addEventListener('change', () => {
    let val = parseInt(inputNTurns.value, 10);
    if (isNaN(val)) val = 140;
    onNTurnsInput(val, 'both');
  });

  // AC Frequency (f) [0 to 1000 Hz, step 1]
  function onFreqInput(val, source) {
    state.acFrequency = Math.max(0, Math.min(1000, Math.round(val)));
    if (state.acFrequency === 0) acVisualPhase = 0.0;
    if (source !== 'slider') sliderFreq.value = state.acFrequency;
    if (source !== 'input') inputFreq.value = state.acFrequency;
    valFreq.textContent = `${state.acFrequency} Hz`;

    document.querySelectorAll('.chip-freq').forEach(chip => {
      chip.classList.toggle('active', parseInt(chip.dataset.freq, 10) === state.acFrequency);
    });
    if (state.fieldMode === 'AC') updateHUD(state.acFrequency === 0 ? 0 : state.B);
  }

  sliderFreq.addEventListener('input', (e) => onFreqInput(parseInt(e.target.value, 10), 'slider'));
  inputFreq.addEventListener('input', (e) => {
    if (e.target.value === '') return;
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) onFreqInput(val, 'input');
  });
  inputFreq.addEventListener('change', () => {
    let val = parseInt(inputFreq.value, 10);
    if (isNaN(val)) val = 5;
    onFreqInput(val, 'both');
  });

  document.querySelectorAll('.chip-freq').forEach(chip => {
    chip.addEventListener('click', () => {
      const f = parseInt(chip.dataset.freq, 10);
      onFreqInput(f, 'both');
    });
  });

  // AC Drive Amplitude Scale [0.0 to 1.0, step 0.1]
  function onVppInput(val, source) {
    state.acVpp = Math.max(0.0, Math.min(1.0, Math.round(val * 10) / 10));
    if (source !== 'slider') sliderVpp.value = state.acVpp.toFixed(1);
    if (source !== 'input') inputVpp.value = state.acVpp.toFixed(1);
    const pct = Math.round(state.acVpp * 100);
    valVpp.textContent = `${state.acVpp.toFixed(2)} (${pct}%)`;
    if (state.fieldMode === 'AC') updateHUD(state.B);
  }

  sliderVpp.addEventListener('input', (e) => onVppInput(parseFloat(e.target.value), 'slider'));
  inputVpp.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '.') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) onVppInput(val, 'input');
  });
  inputVpp.addEventListener('change', () => {
    let val = parseFloat(inputVpp.value);
    if (isNaN(val)) val = 1.0;
    onVppInput(val, 'both');
  });

  // 2. Rod Length (L) with Clamp Constraint: L_rod <= L_coil
  const sliderL = document.getElementById('slider-L');
  const inputL = document.getElementById('input-L');
  const valL = document.getElementById('val-L');

  function syncL(val, source) {
    let desired = Math.round(val * 1000) / 1000;
    desired = Math.max(0.05, Math.min(0.30, desired));

    let wasClamped = false;
    if (desired > state.L_solenoid + 0.0001) {
      desired = state.L_solenoid;
      wasClamped = true;
    }
    state.L = desired;

    if (source !== 'slider') sliderL.value = state.L.toFixed(3);
    if (source !== 'input') inputL.value = state.L.toFixed(3);
    valL.textContent = `${(state.L * 100).toFixed(1)} cm (${state.L.toFixed(3)} m)`;

    const coincideEl = document.getElementById('val-L-coincide');
    const L_coincide = getOverlapLength();
    if (coincideEl) {
      coincideEl.textContent = `${(L_coincide * 100).toFixed(1)} cm (${L_coincide.toFixed(3)} m)`;
    }

    if (wasClamped) {
      showRodValidation(`Rod length clamped to coil length: L_rod ≤ L_coil (${(state.L_solenoid * 100).toFixed(1)} cm).`);
    } else if (state.L < state.L_solenoid - 0.002) {
      hideRodValidation();
    }

    updateRodDimensions();
    updateHUD(state.B);
  }

  // Non-Reciprocal Double-Pass Mirror Mode Toggle
  const checkMirrorMode = document.getElementById('check-mirror-mode');
  if (checkMirrorMode) {
    checkMirrorMode.addEventListener('change', (e) => {
      state.mirrorMode = !!e.target.checked;
      rebuildUpstreamLaserBeam();
      updateArrowsAndRibbon(performance.now() / 1000.0, state.B);
      updateHUD(state.B);
    });
  }

  sliderL.addEventListener('input', (e) => syncL(parseFloat(e.target.value), 'slider'));
  inputL.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '.') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) syncL(val, 'input');
  });
  inputL.addEventListener('change', () => {
    let val = parseFloat(inputL.value);
    if (isNaN(val)) val = 0.100;
    syncL(val, 'both');
  });

  // 3. Verdet Constant (V) [-150 to +150 rad/T·m, step 1]
  const sliderV = document.getElementById('slider-V');
  const inputV = document.getElementById('input-V');
  const valV = document.getElementById('val-V');

  function syncV(val, source) {
    state.V_base = Math.round(val * 10) / 10;
    if (source !== 'slider') sliderV.value = state.V_base;
    if (source !== 'input') inputV.value = state.V_base;
    valV.textContent = `${state.V_base.toFixed(1)} rad/T·m`;
    updateHUD(state.B);
  }

  sliderV.addEventListener('input', (e) => syncV(parseFloat(e.target.value), 'slider'));
  inputV.addEventListener('input', (e) => {
    if (e.target.value === '' || e.target.value === '-') return;
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) syncV(Math.max(-150, Math.min(150, val)), 'input');
  });
  inputV.addEventListener('change', () => {
    let val = parseFloat(inputV.value);
    if (isNaN(val)) val = 23;
    val = Math.max(-150, Math.min(150, val));
    syncV(val, 'both');
  });

  // 4. Laser Wavelength (lambda) [400 nm to 750 nm, step 1]
  const sliderLambda = document.getElementById('slider-lambda');
  const inputLambda = document.getElementById('input-lambda');
  const valLambda = document.getElementById('val-lambda');

  function syncLambda(val, source) {
    state.lambda = Math.round(val);
    if (source !== 'slider') sliderLambda.value = state.lambda;
    if (source !== 'input') inputLambda.value = state.lambda;
    valLambda.textContent = `${state.lambda} nm`;

    document.querySelectorAll('.btn-laser').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.wl, 10) === state.lambda);
    });

    updateLaserColor();
    updateHUD(state.B);
  }

  sliderLambda.addEventListener('input', (e) => syncLambda(parseInt(e.target.value, 10), 'slider'));
  inputLambda.addEventListener('input', (e) => {
    if (e.target.value === '') return;
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) syncLambda(Math.max(380, Math.min(780, val)), 'input');
  });
  inputLambda.addEventListener('change', () => {
    let val = parseInt(inputLambda.value, 10);
    if (isNaN(val)) val = 633;
    val = Math.max(400, Math.min(750, val));
    syncLambda(val, 'both');
  });

  document.querySelectorAll('.btn-laser').forEach(btn => {
    btn.addEventListener('click', () => {
      const wl = parseInt(btn.dataset.wl, 10);
      syncLambda(wl, 'both');
    });
  });

  // Dispersion Checkbox
  const checkDispersion = document.getElementById('check-dispersion');
  checkDispersion.addEventListener('change', (e) => {
    state.enableDispersion = e.target.checked;
    updateHUD(state.B);
  });

  // 5. Analyzer Polarizer Angle (alpha) [0.0° to 360.0°, step 0.5°]
  const sliderAnalyzer = document.getElementById('slider-analyzer');
  const inputAnalyzer = document.getElementById('input-analyzer');
  const valAnalyzer = document.getElementById('val-analyzer');

  function syncAnalyzerAngle(val, source) {
    let deg = parseFloat(val);
    if (isNaN(deg)) deg = 0.0;
    // Keep in [0, 360] range with 0.5° precision
    deg = Math.max(0.0, Math.min(360.0, Math.round(deg * 2) / 2));
    state.analyzerAngle = deg;

    if (source !== 'slider' && sliderAnalyzer) sliderAnalyzer.value = state.analyzerAngle.toFixed(1);
    if (source !== 'input' && inputAnalyzer) inputAnalyzer.value = state.analyzerAngle.toFixed(1);
    if (valAnalyzer) valAnalyzer.textContent = `${state.analyzerAngle.toFixed(1)}°`;

    updateHUD(state.B);
  }

  if (sliderAnalyzer) {
    sliderAnalyzer.addEventListener('input', (e) => syncAnalyzerAngle(e.target.value, 'slider'));
  }
  if (inputAnalyzer) {
    inputAnalyzer.addEventListener('input', (e) => {
      if (e.target.value === '' || e.target.value === '.') return;
      const v = parseFloat(e.target.value);
      if (!isNaN(v)) syncAnalyzerAngle(v, 'input');
    });
    inputAnalyzer.addEventListener('change', () => {
      let v = parseFloat(inputAnalyzer.value);
      if (isNaN(v)) v = 0.0;
      syncAnalyzerAngle(v, 'both');
    });
  }

  // Quick Align Buttons: [Set to 0°], [Crossed / 90°], [Max Sensitivity / 45°]
  const btnSet0 = document.getElementById('btn-set-0');
  if (btnSet0) {
    btnSet0.addEventListener('click', () => syncAnalyzerAngle(0.0, 'both'));
  }

  const btnSet90 = document.getElementById('btn-set-90');
  if (btnSet90) {
    btnSet90.addEventListener('click', () => syncAnalyzerAngle(90.0, 'both'));
  }

  const btnSet45 = document.getElementById('btn-set-45');
  if (btnSet45) {
    btnSet45.addEventListener('click', () => syncAnalyzerAngle(45.0, 'both'));
  }

  // Align with current Faraday rotation theta (Max Transmission)
  const btnAlignTheta = document.getElementById('btn-align-analyzer');
  if (btnAlignTheta) {
    btnAlignTheta.addEventListener('click', () => {
      const totalDeg = (getTotalRotation(state.B) * 180) / Math.PI;
      const normDeg = ((totalDeg % 360) + 360) % 360;
      syncAnalyzerAngle(normDeg, 'both');
    });
  }

  // Cross with current Faraday rotation theta (Extinction / Zero Transmission)
  const btnCrossTheta = document.getElementById('btn-cross-analyzer');
  if (btnCrossTheta) {
    btnCrossTheta.addEventListener('click', () => {
      const totalDeg = (getTotalRotation(state.B) * 180) / Math.PI;
      const normDeg = ((totalDeg + 90) % 360 + 360) % 360;
      syncAnalyzerAngle(normDeg, 'both');
    });
  }

  // 6. Background Noise Signal (V_bg) [0.0 V to 0.1 V, step 0.001 V]
  const sliderVbg = document.getElementById('slider-v-bg');
  const inputVbg = document.getElementById('input-v-bg');
  const valVbg = document.getElementById('val-v-bg');

  function syncBackgroundVoltage(val, source) {
    let v = parseFloat(val);
    if (isNaN(v)) v = 0.020;
    v = Math.max(0.000, Math.min(0.100, Math.round(v * 1000) / 1000));
    state.v_bg = v;

    if (source !== 'slider' && sliderVbg) sliderVbg.value = state.v_bg.toFixed(3);
    if (source !== 'input' && inputVbg) inputVbg.value = state.v_bg.toFixed(3);
    if (valVbg) valVbg.textContent = `${state.v_bg.toFixed(3)} V`;

    updateHUD(state.B);
  }

  if (sliderVbg) {
    sliderVbg.addEventListener('input', (e) => syncBackgroundVoltage(e.target.value, 'slider'));
  }
  if (inputVbg) {
    inputVbg.addEventListener('input', (e) => {
      if (e.target.value === '' || e.target.value === '.') return;
      const v = parseFloat(e.target.value);
      if (!isNaN(v)) syncBackgroundVoltage(v, 'input');
    });
    inputVbg.addEventListener('change', () => {
      let v = parseFloat(inputVbg.value);
      if (isNaN(v)) v = 0.020;
      syncBackgroundVoltage(v, 'both');
    });
  }

  // 7. Laser Power Toggle (ON / OFF)
  const checkLaserPower = document.getElementById('check-laser-power');
  const valLaserPower = document.getElementById('val-laser-power');
  const lblLaserStatus = document.getElementById('lbl-laser-status');

  function setLaserPower(isOn) {
    state.laserPower = !!isOn;
    if (checkLaserPower) checkLaserPower.checked = state.laserPower;
    if (valLaserPower) {
      valLaserPower.textContent = state.laserPower ? 'ON (V₀ = 5.0 V)' : 'OFF (V₀ = 0.0 V)';
      valLaserPower.className = state.laserPower ? 'val-badge badge-pos' : 'val-badge badge-zero';
    }
    if (lblLaserStatus) {
      lblLaserStatus.textContent = state.laserPower ? 'Active (5.0 V)' : 'Inactive (0.0 V)';
    }

    updateArrowsAndRibbon(performance.now() / 1000.0, state.B);
    updateHUD(state.B);
  }

  if (checkLaserPower) {
    checkLaserPower.addEventListener('change', (e) => setLaserPower(e.target.checked));
  }

  // 8. Lock-In Detection Reference Phase Shift (delta_phi) [0° to 360°, step 1°]
  const sliderLockinPhase = document.getElementById('slider-lockin-phase');
  const inputLockinPhase = document.getElementById('input-lockin-phase');
  const valLockinPhase = document.getElementById('val-lockin-phase');

  function syncLockinPhase(val, source) {
    let deg = parseFloat(val);
    if (isNaN(deg)) deg = 0;
    deg = Math.max(0, Math.min(360, Math.round(deg)));
    state.lockinPhase = deg;

    if (source !== 'slider' && sliderLockinPhase) sliderLockinPhase.value = state.lockinPhase;
    if (source !== 'input' && inputLockinPhase) inputLockinPhase.value = state.lockinPhase;
    if (valLockinPhase) valLockinPhase.textContent = `${state.lockinPhase}°`;

    updateHUD(state.B);
  }

  if (sliderLockinPhase) {
    sliderLockinPhase.addEventListener('input', (e) => syncLockinPhase(e.target.value, 'slider'));
  }
  if (inputLockinPhase) {
    inputLockinPhase.addEventListener('input', (e) => {
      if (e.target.value === '') return;
      const v = parseFloat(e.target.value);
      if (!isNaN(v)) syncLockinPhase(v, 'input');
    });
    inputLockinPhase.addEventListener('change', () => {
      let v = parseFloat(inputLockinPhase.value);
      if (isNaN(v)) v = 0;
      syncLockinPhase(v, 'both');
    });
  }

  // Quick Phase Buttons: [Max (0°)], [Zero Null (90°)], [Inverted (180°)], [Zero Null (270°)]
  const btnPhase0 = document.getElementById('btn-phase-0');
  if (btnPhase0) btnPhase0.addEventListener('click', () => syncLockinPhase(0, 'both'));

  const btnPhase90 = document.getElementById('btn-phase-90');
  if (btnPhase90) btnPhase90.addEventListener('click', () => syncLockinPhase(90, 'both'));

  const btnPhase180 = document.getElementById('btn-phase-180');
  if (btnPhase180) btnPhase180.addEventListener('click', () => syncLockinPhase(180, 'both'));

  const btnPhase270 = document.getElementById('btn-phase-270');
  if (btnPhase270) btnPhase270.addEventListener('click', () => syncLockinPhase(270, 'both'));

  // 9. Visualization Toggles
  document.getElementById('check-wave-animation').addEventListener('change', (e) => {
    state.waveAnimation = e.target.checked;
  });
  document.getElementById('check-ribbon').addEventListener('change', (e) => {
    state.showRibbon = e.target.checked;
  });
  document.getElementById('check-wireframe-coil').addEventListener('change', (e) => {
    state.wireframeCoil = e.target.checked;
    coilMat.wireframe = state.wireframeCoil;
  });
  document.getElementById('check-bfield-lines').addEventListener('change', (e) => {
    state.showBFieldLines = e.target.checked;
    updateBFieldArrows(state.B);
  });
  document.getElementById('check-slow-mo').addEventListener('change', (e) => {
    state.slowMo = e.target.checked;
  });

  // Background Color Slider (Black to White)
  const sliderBgColor = document.getElementById('slider-bg-color');
  if (sliderBgColor) {
    sliderBgColor.addEventListener('input', (e) => {
      applyBackgroundColor(parseInt(e.target.value, 10));
    });
  }

  // 7. Arrow Density Control [10 to 100, step 10]
  const sliderArrows = document.getElementById('slider-arrow-count');
  const inputArrows = document.getElementById('input-arrow-count');
  const valArrows = document.getElementById('val-arrow-count');

  function syncArrowCount(val, source) {
    state.arrowCount = Math.max(10, Math.min(100, Math.round(val / 10) * 10));
    if (source !== 'slider' && sliderArrows) sliderArrows.value = state.arrowCount;
    if (source !== 'input' && inputArrows) inputArrows.value = state.arrowCount;
    if (valArrows) valArrows.textContent = `${state.arrowCount} arrows`;
    createInstancedArrows();
  }

  if (sliderArrows) {
    sliderArrows.addEventListener('input', (e) => syncArrowCount(parseInt(e.target.value, 10), 'slider'));
  }
  if (inputArrows) {
    inputArrows.addEventListener('input', (e) => {
      if (e.target.value === '') return;
      const v = parseInt(e.target.value, 10);
      if (!isNaN(v)) syncArrowCount(v, 'input');
    });
    inputArrows.addEventListener('change', () => {
      let v = parseInt(inputArrows.value, 10);
      if (isNaN(v)) v = 60;
      syncArrowCount(v, 'both');
    });
  }

  // Reset defaults (Lab Manual Specifications)
  document.getElementById('btn-reset-params').addEventListener('click', () => {
    setFieldMode('DC');

    onLSolInput(0.150, 'both');
    onNLayersInput(10, 'both');
    onNTurnsInput(140, 'both');
    onIInput(1.811, 'both');
    onFreqInput(5, 'both');
    onVppInput(1.0, 'both');

    syncL(0.100, 'both');
    syncV(23.0, 'both');
    syncLambda(633, 'both');
    syncArrowCount(60, 'both');

    syncAnalyzerAngle(0.0, 'both');
    syncBackgroundVoltage(0.020, 'both');
    setLaserPower(true);
    syncLockinPhase(0.0, 'both');
    state.mirrorMode = false;
    if (checkMirrorMode) checkMirrorMode.checked = false;
    applyBackgroundColor(5);
    if (sliderBgColor) sliderBgColor.value = '5';

    updateRodDimensions();
    rebuildSolenoidCoil();
    updateHUD(state.B);
  });

  // Camera presets
  const btnPerspective = document.getElementById('btn-camera-perspective');
  const btnEndOn = document.getElementById('btn-camera-endon');
  const btnSide = document.getElementById('btn-camera-side');
  const btnTop = document.getElementById('btn-camera-top');

  function setCameraActive(activeBtn) {
    [btnPerspective, btnEndOn, btnSide, btnTop].forEach(b => b.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  btnPerspective.addEventListener('click', () => {
    setCameraActive(btnPerspective);
    animateCameraTo(new THREE.Vector3(10.0, 5.0, 8.5), new THREE.Vector3(0, 0, 0));
  });

  btnEndOn.addEventListener('click', () => {
    setCameraActive(btnEndOn);
    // Position camera downstream of the Analyzer and in front of the Photodetector casing
    // so it NEVER sits inside the glass rod or solenoid even at max L_rod / L_coil
    const camZ = getAnalyzerZ() + 1.55;
    animateCameraTo(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, 0));
  });

  btnSide.addEventListener('click', () => {
    setCameraActive(btnSide);
    animateCameraTo(new THREE.Vector3(12.5, 0, 0), new THREE.Vector3(0, 0, 0));
  });

  btnTop.addEventListener('click', () => {
    setCameraActive(btnTop);
    animateCameraTo(new THREE.Vector3(0, 13.5, 0), new THREE.Vector3(0, 0, 0));
  });

  // Theory Modal
  const modal = document.getElementById('theory-modal');
  document.getElementById('btn-help-modal').addEventListener('click', () => {
    modal.classList.remove('hidden');
  });
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  document.getElementById('btn-close-modal-footer').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
}

// --- Smooth Camera Transitions ---
let cameraTween = null;
function animateCameraTo(targetPos, targetLookAt, duration = 1000) {
  const startPos = camera.position.clone();
  const startLookAt = controls.target.clone();
  const startTime = performance.now();

  if (cameraTween) cancelAnimationFrame(cameraTween);

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1.0, elapsed / duration);
    // Smooth easeInOutCubic
    const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;

    camera.position.lerpVectors(startPos, targetPos, ease);
    controls.target.lerpVectors(startLookAt, targetLookAt, ease);
    controls.update();

    if (progress < 1.0) {
      cameraTween = requestAnimationFrame(step);
    } else {
      cameraTween = null;
    }
  }
  cameraTween = requestAnimationFrame(step);
}

// --- Window Resize Handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateMalusDimensions();
  const now = performance.now() / 1000.0;
  const thetaRad = getTotalRotation(getInstantaneousB(now, true));
  const alphaRad = (state.analyzerAngle * Math.PI) / 180;
  drawMalusPlot(thetaRad, alphaRad);
});

// --- Initialize and Render Loop ---
setupEventListeners();
updateRodDimensions();
updateHUD(state.B);

let acVisualPhase = 0.0;
let lastAnimTime = null;

function animate(timestamp) {
  requestAnimationFrame(animate);

  // Absolute high-precision elapsed time in seconds from requestAnimationFrame timestamp or performance.now()
  const absoluteTime = (typeof timestamp === 'number' ? timestamp : performance.now()) / 1000.0;
  const dt = lastAnimTime !== null ? Math.min(0.05, Math.max(0.0, absoluteTime - lastAnimTime)) : 0.0;
  lastAnimTime = absoluteTime;

  controls.update();

  let visualB = state.B;
  let physicalB = state.B;
  if (state.fieldMode === 'AC') {
    const f = state.acFrequency;
    if (f === 0) {
      acVisualPhase = 0.0;
      visualB = 0.0;
      physicalB = 0.0;
    } else {
      const vScale = state.visualTimeScale || 0.05;
      const visualFreq = f <= 50 ? f * vScale : 2.5 + ((f - 50) / 950) * 1.0;
      acVisualPhase = (acVisualPhase + 2 * Math.PI * visualFreq * dt) % (2 * Math.PI);
      visualB = getInstantaneousB(absoluteTime, true, acVisualPhase);
      physicalB = getInstantaneousB(absoluteTime, false);
    }
  }

  lastRenderedB = visualB;
  updateArrowsAndRibbon(absoluteTime, visualB);

  // In AC Mode, update live visual & physical readouts and Malus curve in real time
  if (state.fieldMode === 'AC') {
    updateHUD(visualB, absoluteTime, physicalB);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
