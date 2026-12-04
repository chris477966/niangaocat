const clamp = (x: number) => Math.max(0, Math.min(1, x));
const phase = (p: number, start: number, end: number) => {
  const t = clamp((p - start) / (end - start));
  return t * t * (3 - 2 * t);
};

/** Stagger the joints using the existing reversible sleep blend, without extra timers. */
export type SleepLieStyle = 'prone' | 'side';

export class SleepPoseChoice {
  private sleeping = false;
  private style: SleepLieStyle = 'prone';
  private readonly random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }
  update(sleeping: boolean): SleepLieStyle {
    if (sleeping && !this.sleeping) this.style = this.random() < 0.5 ? 'prone' : 'side';
    this.sleeping = sleeping;
    return this.style;
  }
}

export function sampleSleepLieDown2D(sleepAmount: number, style: SleepLieStyle = 'prone') {
  const p = clamp(sleepAmount);
  const roll = style === 'side' ? phase(p, 0.35, 0.98) : 0;
  return {
    roll: -Math.PI / 2 * roll,
    shiftX: 0.35 * roll,
    shiftY: -0.285 * roll,
    forelegStretch: style === 'side' ? phase(p, 0.48, 0.97) : 0,
    pawTuck: phase(p, 0.02, 0.48),
    chestLower: phase(p, 0.18, 0.88) * (style === 'side' ? 0.12 : 1),
    headRest: phase(p, 0.55, 0.99) * (style === 'side' ? 0.10 : 1),
  };
}

export type SleepLieDownPose = ReturnType<typeof sampleSleepLieDown2D>;

/** Translate the whole head intact, then shorten the torso while keeping the hips grounded. */
export function sleepSpineOffset2D(pose: SleepLieDownPose, t: number, height: number): number {
  const supported = clamp((1 - t) / 0.60);
  return height * (0.50 * pose.chestLower + 0.025 * pose.headRest) * supported;
}

export function transformSleepPoint2D(pose: SleepLieDownPose, x: number, y: number,
  centerX: number, baseY: number, height: number) {
  const dx = x - centerX, dy = y - baseY;
  const c = Math.cos(pose.roll), s = Math.sin(pose.roll);
  return {
    x: centerX + height * pose.shiftX + dx * c - dy * s,
    y: baseY + height * pose.shiftY + dx * s + dy * c,
  };
}
