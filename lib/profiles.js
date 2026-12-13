// Reporting profiles (intervals in minutes) and the battery model used by the simulator.
const PROFILES = {
  adaptive: { label: 'Adaptive (recommended)', moving: 60, stationary: 360, note: 'Hourly while moving, every 6 h when stationary, plus a report on motion start/stop' },
  fixed_1h: { label: 'Fixed: every 1 hour', moving: 60, stationary: 60, note: 'Predictable cadence; highest battery use of the standard profiles' },
  fixed_3h: { label: 'Fixed: every 3 hours', moving: 180, stationary: 180, note: 'Longest life; coarser visibility' },
  high: { label: 'High frequency (short journeys)', moving: 15, stationary: 120, note: 'For short, high-value journeys; reduced operating life' },
};

const profileInterval = (p, moving) => {
  const x = PROFILES[p] || PROFILES.adaptive;
  return moving ? x.moving : x.stationary;
};

// Battery model (indicative, same defaults as the Battery planner page):
// 650 mAh thin primary Li cell; per report = 25 s GNSS @ 20 mA (0.139 mAh) + LTE-M uplink 0.12 mAh;
// 8 µA PSM sleep = 0.19 mAh/day.
const BATTERY = { capacityMah: 650, mahPerReport: 0.26, sleepMahPerDay: 0.19 };

module.exports = { PROFILES, profileInterval, BATTERY };
