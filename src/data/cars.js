export const CARS = [
  {
    id: 'viper',
    name: 'Viper GT',
    classLabel: 'AMERICAN MUSCLE SUPERCAR',
    desc: 'Broad-shouldered V10 brute with twin racing stripes, huge mechanical grip, and thunderous midrange pull.',
    color: '#e52535',
    stripeColor: '#ffffff',
    rimColor: '#1e2430',
    glowColor: '#ff3b30',
    spoiler: 'gt',
    rimStyle: 'five',
    finish: 'gloss',
    stripe: true,
    stats: { topSpeed: 318, accel: 86, handling: 80, drift: 84, nitro: 86 },
    physics: { maxSpeed: 88, accel: 40, handling: 2.55, grip: 6.2, driftGrip: 2.1, nitroBoost: 24, weight: 1.05 },
    sound: { type: 'v10', baseFreq: 68, maxFreq: 280 },
    dimensions: { width: 2.15, length: 4.75, height: 1.18, wheelBase: 2.85, trackWidth: 1.88 }
  },
  {
    id: 'aether',
    name: 'Aether X9',
    classLabel: 'MID-ENGINE AERO HYPERCAR',
    desc: 'Sculpted wedge silhouette with butterfly intakes and relentless cornering downforce.',
    color: '#ff6b00',
    stripeColor: '#12161f',
    rimColor: '#d0d7e2',
    glowColor: '#00e5ff',
    spoiler: 'aero',
    rimStyle: 'multi',
    finish: 'metallic',
    stripe: false,
    stats: { topSpeed: 342, accel: 92, handling: 92, drift: 76, nitro: 90 },
    physics: { maxSpeed: 95, accel: 44, handling: 2.85, grip: 7.4, driftGrip: 2.4, nitroBoost: 26, weight: 0.92 },
    sound: { type: 'v8', baseFreq: 82, maxFreq: 340 },
    dimensions: { width: 2.22, length: 4.65, height: 1.08, wheelBase: 2.78, trackWidth: 1.94 }
  },
  {
    id: 'kuro',
    name: 'Kuro RS',
    classLabel: 'JDM WIDEBODY TUNER',
    desc: 'Flared arches, aggressive intercooler mouth, and playful tail-out balance built to dominate hairpins.',
    color: '#00c2ff',
    stripeColor: '#111827',
    rimColor: '#f5b942',
    glowColor: '#00f5d4',
    spoiler: 'gt',
    rimStyle: 'mesh',
    finish: 'gloss',
    stripe: true,
    stats: { topSpeed: 298, accel: 84, handling: 88, drift: 97, nitro: 88 },
    physics: { maxSpeed: 83, accel: 39, handling: 2.82, grip: 5.5, driftGrip: 1.65, nitroBoost: 25, weight: 0.95 },
    sound: { type: 'i6', baseFreq: 90, maxFreq: 380 },
    dimensions: { width: 2.12, length: 4.48, height: 1.24, wheelBase: 2.66, trackWidth: 1.86 }
  },
  {
    id: 'solstice',
    name: 'Solstice V12',
    classLabel: 'ITALIAN GRAND TOURER',
    desc: 'Flowing fastback elegance driven by a silk-smooth V12 engine and effortless high-speed stability.',
    color: '#f7c600',
    stripeColor: '#191919',
    rimColor: '#2a2e38',
    glowColor: '#ffb703',
    spoiler: 'lip',
    rimStyle: 'multi',
    finish: 'metallic',
    stripe: true,
    stats: { topSpeed: 330, accel: 89, handling: 85, drift: 82, nitro: 84 },
    physics: { maxSpeed: 91, accel: 42, handling: 2.68, grip: 6.7, driftGrip: 2.05, nitroBoost: 23, weight: 1.02 },
    sound: { type: 'v12', baseFreq: 76, maxFreq: 360 },
    dimensions: { width: 2.16, length: 4.82, height: 1.15, wheelBase: 2.92, trackWidth: 1.9 }
  },
  {
    id: 'voltrix',
    name: 'Voltrix EV',
    classLabel: 'ELECTRIC HYPER-COUPE',
    desc: 'Instant torque off the line, razor-clean aero fascia, and dual neon lightbars slicing through night circuits.',
    color: '#edf2f7',
    stripeColor: '#00e5ff',
    rimColor: '#111827',
    glowColor: '#00e5ff',
    spoiler: 'lip',
    rimStyle: 'aero',
    finish: 'gloss',
    stripe: true,
    stats: { topSpeed: 336, accel: 98, handling: 89, drift: 79, nitro: 95 },
    physics: { maxSpeed: 93, accel: 49, handling: 2.75, grip: 7.1, driftGrip: 2.2, nitroBoost: 28, weight: 1.08 },
    sound: { type: 'ev', baseFreq: 160, maxFreq: 780 },
    dimensions: { width: 2.18, length: 4.62, height: 1.14, wheelBase: 2.8, trackWidth: 1.92 }
  },
  {
    id: 'apex',
    name: 'Apex R1',
    classLabel: 'TRACK PROTOTYPE RACER',
    desc: 'Central shark fin, dive-planes, and colossal wing generate pure track-day supremacy at blistering velocity.',
    color: '#8b2cf5',
    stripeColor: '#00ffaa',
    rimColor: '#e2e8f0',
    glowColor: '#b5179e',
    spoiler: 'aero',
    rimStyle: 'aero',
    finish: 'matte',
    stripe: true,
    stats: { topSpeed: 356, accel: 95, handling: 96, drift: 74, nitro: 92 },
    physics: { maxSpeed: 98, accel: 46, handling: 3.05, grip: 8.1, driftGrip: 2.6, nitroBoost: 27, weight: 0.88 },
    sound: { type: 'proto', baseFreq: 105, maxFreq: 430 },
    dimensions: { width: 2.26, length: 4.78, height: 1.05, wheelBase: 2.9, trackWidth: 1.98 }
  }
];

export const PAINT_SWATCHES = [
  '#e52535', '#ff6b00', '#f7c600', '#00d97e',
  '#00c2ff', '#2563eb', '#8b2cf5', '#ff2d95',
  '#edf2f7', '#64748b', '#141820', '#7f1d1d'
];

export const RIM_SWATCHES = ['#1e2430', '#d0d7e2', '#f5b942', '#e52535', '#00e5ff', '#8b2cf5'];
export const STRIPE_SWATCHES = ['#ffffff', '#111827', '#00e5ff', '#f7c600', '#ff2d55', '#00ffaa'];
export const GLOW_SWATCHES = ['none', '#00e5ff', '#ff2d55', '#00ff99', '#a855f7', '#ffbe0b', '#ffffff'];

export function getCarById(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function getDefaultCustomization(car) {
  return {
    color: car.color,
    finish: car.finish,
    rimStyle: car.rimStyle,
    rimColor: car.rimColor,
    spoiler: car.spoiler,
    stripe: car.stripe,
    stripeColor: car.stripeColor,
    glowColor: car.glowColor,
    glowMode: 'pulse'
  };
}
