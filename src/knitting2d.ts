import { buildKnittingSnapshot, DEFAULT_KNITTING_PERSISTED, KNITTING_TARGET_SECONDS,
  KNITTING_MAX_SESSION_SECONDS, mergeKnittingPersisted, type KnittingPersistedState,
  type KnittingSnapshot } from './knittingState.ts';

export type KnittingReason = 'start' | 'progress' | 'stop' | 'unlocked' | 'hat';

/** The 2D engine's existing frame clock drives knitting; suspended frames earn no time. */
export class Knitting2D {
  state = { ...DEFAULT_KNITTING_PERSISTED };
  active = false;
  sessionSeconds = 0;
  private finishedThisIdle = false;
  private sinceEmit = 0;
  setState(state: KnittingPersistedState) { this.state = mergeKnittingPersisted(this.state, state); }
  skipIdle(): boolean { const wasActive = this.active; this.active = false; this.finishedThisIdle = true; return wasActive; }
  snapshot(): KnittingSnapshot { return buildKnittingSnapshot(this.state, { active: this.active, sessionSeconds: this.sessionSeconds }); }
  step(dt: number, idleMs: number, eligible: boolean): KnittingReason | null {
    if (idleMs < 18_000) this.finishedThisIdle = false;
    if (!eligible || !this.state.enabled || idleMs < 18_000 || this.finishedThisIdle) {
      if (!this.active) return null;
      this.active = false;
      return 'stop';
    }
    if (!this.active) {
      this.active = true;
      this.sessionSeconds = 0;
      this.state.sessionsCount++;
      return 'start';
    }
    const seconds = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
    this.sessionSeconds += seconds;
    this.state.totalSeconds += seconds;
    this.sinceEmit += seconds;
    if (!this.state.santaHatUnlocked && this.state.totalSeconds >= KNITTING_TARGET_SECONDS) {
      this.state = { ...this.state, santaHatUnlocked: true, wearSantaHat: true, santaHatBubbleDismissed: false };
      this.active = false;
      this.finishedThisIdle = true;
      return 'unlocked';
    }
    if (this.state.santaHatUnlocked && this.sessionSeconds >= KNITTING_MAX_SESSION_SECONDS) {
      this.active = false;
      this.finishedThisIdle = true;
      return 'stop';
    }
    if (this.sinceEmit >= 1) { this.sinceEmit = 0; return 'progress'; }
    return null;
  }
}

/** Canvas artwork stays in the cat actor transform; peripherals remain stationary. */
export function drawKnittingWork2D(c: CanvasRenderingContext2D, x: number, y: number, phase: number, progress: number) {
  c.save(); c.translate(x, y);
  const wiggle = Math.sin(phase * 5) * 5;
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(83, 22); c.bezierCurveTo(58, 35, 47, -15, 13, 10);
  c.strokeStyle = '#c43749'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#bc2840'; c.strokeStyle = '#7e2431'; c.lineWidth = 1.5;
  c.beginPath(); c.ellipse(86, 20, 17, 15, -.2, 0, Math.PI * 2); c.fill(); c.stroke();
  for (let i=-9;i<=9;i+=5) { c.beginPath(); c.ellipse(86+i*.5,20,7,14,.5,0,Math.PI*2); c.stroke(); }
  const height = 9 + Math.min(1, progress) * 24;
  c.fillStyle = '#d43c50'; c.beginPath(); c.moveTo(-20,0); c.lineTo(20,0);
  c.quadraticCurveTo(26,0,26,6); c.lineTo(26,height-5); c.quadraticCurveTo(26,height,20,height);
  c.lineTo(-20,height); c.quadraticCurveTo(-26,height,-26,height-5); c.lineTo(-26,6); c.quadraticCurveTo(-26,0,-20,0); c.fill();
  c.strokeStyle = '#f3a3a7'; c.lineWidth=1;
  for (let row=5;row<height;row+=5) for(let col=-21;col<24;col+=7) {
    c.beginPath(); c.moveTo(col-2,row-2); c.lineTo(col,row); c.lineTo(col+2,row-2); c.stroke();
  }
  c.strokeStyle = '#b99259'; c.lineWidth=4;
  for(const sign of [-1,1]) { c.beginPath(); c.moveTo(sign*45,10+sign*wiggle); c.lineTo(-sign*18,-23-sign*wiggle); c.stroke(); }
  c.strokeStyle='#ead6b1'; c.lineWidth=1.2;
  c.beginPath(); c.moveTo(-44,9-wiggle); c.lineTo(18,-24+wiggle); c.stroke();
  c.restore();
}
