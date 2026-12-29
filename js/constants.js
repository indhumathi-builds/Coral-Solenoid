// Game configuration, palette, and polarity constants for Coral Solenoid

const POLARITY = {
  SOUTH: 'south', // Cyan
  NORTH: 'north', // Coral
};

const COLORS = {
  south: '#38bdf8',
  southGlow: 'rgba(56, 189, 248, 0.35)',
  southSoft: '#bae6fd',
  north: '#ff6b6b',
  northGlow: 'rgba(255, 107, 107, 0.35)',
  northSoft: '#fecaca',
  gold: '#fbbf24',
  goldGlow: 'rgba(251, 191, 36, 0.45)',
  jelly: '#c084fc',
  jellyGlow: 'rgba(192, 132, 252, 0.35)',
};

const CONFIG = {
  player: {
    radius: 18,
    accel: 1950,
    maxSpeed: 390,
    drag: 0.90,
    magnetRadius: 215,
    maxShield: 3,
    invulnTime: 1.35,
  },
  pulse: {
    radius: 260,
    chargePerPearl: 14,
    chargePerGold: 28,
    duration: 0.42,
  },
  combo: {
    window: 2.8,
    maxMultiplier: 8,
  },
  storageKey: 'coral_solenoid_best_v1',
};
