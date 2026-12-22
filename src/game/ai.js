export const BOT_NAMES = [
  'Nova', 'Kestrel', 'Blaze', 'Echo', 'Phantom', 'Vortex', 'Riven', 'Pulse'
];

export function computeBotInput(bot, world, difficulty = 'medium', playerProgress = 0) {
  const samples = world.samples;
  const n = samples.length;
  const state = bot.state;

  const closest = world.getClosestSample(state.x, state.z, state.trackIndex);
  state.trackIndex = closest.index;

  const lookAhead = world.type === 'track' ? 10 : 7;
  const targetIdx = (closest.index + lookAhead) % n;
  const farIdx = (closest.index + lookAhead + 8) % n;
  const targetSample = samples[targetIdx];
  const farSample = samples[farIdx];

  // Add slight lateral lane offset so bots spread naturally
  const tx = targetSample.pos.x + targetSample.right.x * bot.laneOffset;
  const tz = targetSample.pos.z + targetSample.right.z * bot.laneOffset;

  const toX = tx - state.x;
  const toZ = tz - state.z;
  const desiredHeading = Math.atan2(toX, toZ);

  let angleDiff = desiredHeading - state.heading;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, angleDiff * 2.1));

  // Corner curvature detection for braking
  const dot = targetSample.tangent.x * farSample.tangent.x + targetSample.tangent.z * farSample.tangent.z;
  const sharpCorner = dot < 0.86;

  // Difficulty & gentle rubber-banding
  let basePace = difficulty === 'hard' ? 1.0 : difficulty === 'easy' ? 0.74 : 0.88;
  basePace *= bot.skill;

  if (world.type === 'track') {
    const gap = playerProgress - bot.raceProgress;
    if (gap > 0.08) basePace += 0.09; // Slightly catch up
    else if (gap < -0.14) basePace -= 0.07; // Give close races
  }

  let throttle = sharpCorner ? basePace * 0.62 : basePace;
  let brake = sharpCorner && state.speed > 56 ? 0.55 : 0;
  let handbrake = dot < 0.72 && state.speed > 44;

  // Occasional nitro on long straights
  const nitro = !sharpCorner && dot > 0.985 && state.nitro > 45 && bot.skill > 0.94;

  // Clamp throttle
  throttle = Math.max(0.2, Math.min(1, throttle));

  return {
    throttle,
    brake,
    steer,
    handbrake,
    nitro
  };
}
