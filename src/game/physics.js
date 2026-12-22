export function createVehicleState(spawn, carSpec) {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    heading: spawn.heading,
    steer: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    rpm: 0.15,
    gear: 1,
    nitro: 100,
    boosting: false,
    drifting: false,
    braking: false,
    grounded: true,
    surface: 'asphalt', // 'asphalt' | 'curb' | 'offroad' | 'ice'
    slipAngle: 0,
    drafting: false,
    roll: 0,
    pitch: 0,
    suspY: 0,
    suspVel: 0,
    wheelSpin: 0,
    trackIndex: spawn.trackIndex || 0,
    boostTimer: 0,
    driftScore: 0,
    driftCombo: 0,
    airTime: 0,
    carSpec
  };
}

export function stepVehicle(state, input, world, dt, frozen = false, otherStates = []) {
  const phys = state.carSpec.physics;
  const fwdX = Math.sin(state.heading);
  const fwdZ = Math.cos(state.heading);
  const rightX = Math.cos(state.heading);
  const rightZ = -Math.sin(state.heading);

  if (frozen) {
    state.vx *= 0.85;
    state.vz *= 0.85;
    state.rpm = 0.15 + Math.abs(input.throttle) * 0.55;
    state.speed = 0;
    state.braking = input.brake > 0.1 || input.handbrake;
    state.boosting = false;
    state.drifting = false;
    state.drafting = false;
    return { collided: false, strength: 0, surface: 'asphalt' };
  }

  // Detect surface under tires
  const surf = world.getSurface ? world.getSurface(state.x, state.z, state.trackIndex) : { type: 'asphalt', grip: 1.0, drag: 1.0 };
  state.surface = surf.type;

  // Slipstream / Drafting check behind other vehicles
  state.drafting = false;
  if (state.speed > 26 && otherStates.length > 0) {
    for (let i = 0; i < otherStates.length; i++) {
      const o = otherStates[i];
      if (!o || o === state) continue;
      const dx = o.x - state.x;
      const dz = o.z - state.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 6 && dist < 38) {
        const align = (dx * fwdX + dz * fwdZ) / dist;
        if (align > 0.94) {
          state.drafting = true;
          break;
        }
      }
    }
  }

  // Smooth speed-sensitive steering
  const targetSteer = input.steer;
  const steerResp = 9.0 + (state.drifting ? 2.5 : 0);
  state.steer += (targetSteer - state.steer) * Math.min(1, dt * steerResp);

  // Decompose current velocity into forward & lateral components
  let vFwd = state.vx * fwdX + state.vz * fwdZ;
  let vLat = state.vx * rightX + state.vz * rightZ;

  // Boost pad impulse timer
  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt);
  }

  // Nitro logic
  const wantsNitro = input.nitro && state.nitro > 1 && input.throttle >= 0;
  state.boosting = wantsNitro || state.boostTimer > 0;
  if (wantsNitro && state.boostTimer <= 0) {
    state.nitro = Math.max(0, state.nitro - 26 * dt);
  } else if (!wantsNitro) {
    const refill = (state.drifting ? 20 : 6) + (state.drafting ? 12 : 0);
    state.nitro = Math.min(100, state.nitro + refill * dt);
  }

  // Handbrake drift state
  state.drifting = input.handbrake && Math.abs(vFwd) > 10 && state.grounded;
  state.braking = (input.brake > 0.1 && vFwd > 2) || input.handbrake;

  // Aerodynamic drag & downforce scaling with speed²
  const speedRatio = Math.min(1.4, Math.abs(vFwd) / phys.maxSpeed);
  const downforceBonus = 1 + speedRatio * speedRatio * 0.42;
  const aeroDrag = 0.0022 * vFwd * Math.abs(vFwd) * (state.drafting ? 0.58 : 1.0);

  // Acceleration / braking with weight transfer
  const draftBonus = state.drafting ? 8.5 : 0;
  const maxSpd = (phys.maxSpeed + draftBonus + (state.boosting ? phys.nitroBoost : 0)) * (surf.type === 'offroad' ? Math.max(0.58, surf.drag) : 1.0);
  const accel = phys.accel * (state.boosting ? 1.58 : state.drafting ? 1.22 : 1.0) * (surf.type === 'ice' ? 0.72 : surf.type === 'offroad' ? 0.74 : 1.0);

  if (state.grounded) {
    if (input.throttle > 0) {
      const torqueCurve = Math.max(0.28, 1 - Math.pow(Math.max(0, vFwd) / (maxSpd * 1.08), 2.1));
      vFwd += accel * torqueCurve * input.throttle * dt;
    } else if (input.brake > 0) {
      if (vFwd > 1.5) {
        vFwd -= phys.accel * 1.55 * surf.grip * input.brake * dt;
      } else {
        vFwd -= phys.accel * 0.58 * input.brake * dt;
      }
    } else {
      vFwd *= Math.pow(0.48 * surf.drag, dt);
    }

    vFwd -= aeroDrag * dt;
    if (surf.type === 'offroad') {
      vFwd *= Math.pow(surf.drag, dt * 1.8);
    }
    if (input.handbrake) {
      vFwd *= Math.pow(0.38, dt);
    }
  } else {
    vFwd -= aeroDrag * 0.35 * dt;
  }

  if (vFwd > maxSpd) vFwd += (maxSpd - vFwd) * Math.min(1, dt * 3.8);
  if (vFwd < -28) vFwd = -28;

  // Steering angular response (weight transfer sharper turn-in on brake)
  const brakeTurnBonus = state.braking && !input.handbrake ? 1.15 : 1.0;
  const speedFactor = Math.min(1, Math.abs(vFwd) / 13);
  const highSpeedTame = 1 / (1 + Math.abs(vFwd) * 0.0095);
  const dirSign = vFwd >= -0.5 ? 1 : -1;
  const driftTurnBonus = state.drifting ? 1.48 : 1.0;
  const surfTurn = surf.type === 'ice' ? 0.78 : 1.0;
  const turnRate = state.steer * phys.handling * speedFactor * highSpeedTame * driftTurnBonus * brakeTurnBonus * surfTurn * dirSign;

  if (state.grounded || Math.abs(vFwd) > 4) {
    state.heading += turnRate * dt;
  }

  // Lateral grip with surface multiplier & aero downforce
  const baseGrip = state.drifting ? phys.driftGrip : phys.grip;
  const effectiveGrip = baseGrip * surf.grip * (state.grounded ? downforceBonus : 0.12);
  vLat *= Math.exp(-effectiveGrip * dt);

  state.slipAngle = Math.abs(vFwd) > 2 ? Math.atan2(vLat, Math.abs(vFwd)) : 0;

  const nFwdX = Math.sin(state.heading);
  const nFwdZ = Math.cos(state.heading);
  const nRightX = Math.cos(state.heading);
  const nRightZ = -Math.sin(state.heading);

  state.vx = nFwdX * vFwd + nRightX * vLat;
  state.vz = nFwdZ * vFwd + nRightZ * vLat;

  // Drift score tracking
  const slip = Math.abs(vLat);
  if (state.grounded && slip > 6.2 && Math.abs(vFwd) > 12) {
    state.driftCombo += slip * dt * 14 * (state.boosting ? 1.5 : 1);
  } else if (state.driftCombo > 0) {
    state.driftScore += Math.floor(state.driftCombo);
    state.driftCombo = 0;
  }

  // Move horizontally
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // Ground height & vertical ramp / gravity physics
  const prevY = state.y;
  const groundY = world.getGroundHeight(state.x, state.z, state.trackIndex);

  if (state.grounded) {
    const slope = (groundY - prevY) / Math.max(dt, 0.001);
    if (groundY < prevY - 0.58 && state.vy <= 0) {
      state.grounded = false;
      state.airTime = 0;
    } else {
      state.y = groundY;
      if (Math.abs(slope) > 2.5) {
        state.suspVel -= Math.max(-4, Math.min(4, slope * 0.14));
      }
      state.vy = Math.max(0, Math.min(26, slope * 0.88));
      if (state.vy > 11 && groundY > 1.4) {
        state.grounded = false;
        state.airTime = 0;
      }
    }
  }

  let landingImpact = 0;
  if (!state.grounded) {
    state.airTime += dt;
    state.vy -= 26.5 * dt;
    state.y += state.vy * dt;
    if (state.y <= groundY) {
      landingImpact = Math.min(1, Math.abs(state.vy) / 22);
      state.y = groundY;
      state.suspVel -= Math.min(3.2, Math.abs(state.vy) * 0.16);
      state.vy = 0;
      state.grounded = true;
    }
  }

  // Spring-damper suspension simulation (curb rumble + landings + bumps)
  if (surf.type === 'curb' && state.speed > 8) {
    state.suspVel += (Math.sin(performance.now() * 0.055) * 1.9) * dt * 10;
  }
  const springK = 85;
  const damperC = 11;
  state.suspVel += (-springK * state.suspY - damperC * state.suspVel) * dt;
  state.suspY = Math.max(-0.22, Math.min(0.22, state.suspY + state.suspVel * dt));

  // World barrier, building, tree, prop hitboxes
  const hit = world.constrainVehicle(state);
  if (hit.collided) {
    state.suspVel -= hit.strength * 1.2;
  }
  hit.landingImpact = landingImpact;
  hit.surface = surf.type;

  // Check boost pads
  if (world.boostPads) {
    for (let i = 0; i < world.boostPads.length; i++) {
      const pad = world.boostPads[i];
      const dx = state.x - pad.pos.x;
      const dz = state.z - pad.pos.z;
      if (dx * dx + dz * dz < pad.radius * pad.radius) {
        if (state.boostTimer < 0.8) {
          state.boostTimer = 1.35;
          state.nitro = Math.min(100, state.nitro + 35);
          state.vx += pad.tangent.x * 18;
          state.vz += pad.tangent.z * 18;
          hit.boostPad = true;
        }
      }
    }
  }

  // Telemetry & visuals
  state.forwardSpeed = vFwd;
  state.lateralSpeed = vLat;
  state.speed = Math.hypot(state.vx, state.vz);
  state.wheelSpin += vFwd * dt * 2.55;

  // Weight-transfer body roll & pitch
  const targetRoll = clamp(-vLat * 0.015 - state.steer * 0.048, -0.17, 0.17);
  const targetPitch = state.grounded
    ? clamp((state.braking ? 0.085 : input.throttle * -0.052) + (state.boosting ? -0.045 : 0), -0.11, 0.11)
    : clamp(-state.vy * 0.016, -0.26, 0.26);
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 8.5);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 8.5);

  // Virtual 6-speed gearbox & RPM
  const kmh = state.speed * 3.6;
  const maxKmh = state.carSpec.stats.topSpeed;
  const ratio = Math.min(1, kmh / maxKmh);
  state.gear = vFwd < -1 ? 'R' : kmh < 3 ? 'N' : Math.min(6, 1 + Math.floor(ratio * 5.99));
  const gearSlice = maxKmh / 6;
  const gearBase = typeof state.gear === 'number' ? (state.gear - 1) * gearSlice : 0;
  state.rpm = state.gear === 'N'
    ? 0.15 + input.throttle * 0.35
    : Math.min(1, Math.max(0.24, (kmh - gearBase) / gearSlice));

  return hit;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Mass-based elastic car-to-car collision
export function resolveCarCollision(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;
  const minDist = 3.2;
  if (distSq > 0.0001 && distSq < minDist * minDist) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const mA = a.carSpec?.physics?.weight || 1.0;
    const mB = b.carSpec?.physics?.weight || 1.0;
    const invA = 1 / mA;
    const invB = 1 / mB;
    const invSum = invA + invB;

    const overlap = minDist - dist;
    a.x -= nx * overlap * (invA / invSum);
    a.z -= nz * overlap * (invA / invSum);
    b.x += nx * overlap * (invB / invSum);
    b.z += nz * overlap * (invB / invSum);

    const rvx = b.vx - a.vx;
    const rvz = b.vz - a.vz;
    const velAlong = rvx * nx + rvz * nz;
    if (velAlong < 0) {
      const restitution = 0.42;
      const j = -(1 + restitution) * velAlong / invSum;
      a.vx -= nx * j * invA;
      a.vz -= nz * j * invA;
      b.vx += nx * j * invB;
      b.vz += nz * j * invB;
      a.suspVel -= 0.8;
      b.suspVel -= 0.8;
      return Math.min(1, Math.abs(velAlong) / 26);
    }
  }
  return 0;
}
