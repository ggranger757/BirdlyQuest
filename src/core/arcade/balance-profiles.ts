// Bot skill profiles for calibration. err: timing error (s) or steering noise; lapse: chance per second of looking
// away for half a second; react: seconds between decisions.
export const PROFILES = {
  novice: { err: 0.16, lapse: 0.3, react: 0.4 },
  average: { err: 0.11, lapse: 0.15, react: 0.25 },
  good: { err: 0.07, lapse: 0.06, react: 0.15 },
  expert: { err: 0.045, lapse: 0.02, react: 0.09 },
  perfect: { err: 0, lapse: 0, react: 0.05 },
} as const;
