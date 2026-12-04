/** A small, allocation-bounded timeline; actors are painted by the existing 2D engine. */
export interface HandoverActor<T> {
  appearance: T;
  offsetX: number;
  offsetY: number;
  tilt: number;
  scale: number;
  incoming: boolean;
}

export function canHandover2D(fromId: string, toId: string, interrupted: boolean): boolean {
  return !interrupted && fromId !== toId && fromId !== 'dafeiyu' && toId !== 'dafeiyu';
}

export const HANDOVER_2D_DURATION_MS = 3000;
const CONTACT = 0.45;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };

export class Handover2D<T> {
  private scene: { from: T; to: T; start: number } | null = null;

  get active(): boolean { return this.scene !== null; }

  start(from: T, to: T, now: number): void {
    this.scene = { from, to, start: now };
  }

  cancel(): void { this.scene = null; }

  /** Coalesce rapid switches from the cat currently occupying the seat. */
  resident(now: number): T | undefined {
    const scene = this.scene;
    if (!scene) return undefined;
    return (now - scene.start) / HANDOVER_2D_DURATION_MS < CONTACT ? scene.from : scene.to;
  }

  sample(now: number, width: number): HandoverActor<T>[] | null {
    const scene = this.scene;
    if (!scene) return null;
    const p = clamp((now - scene.start) / HANDOVER_2D_DURATION_MS);
    if (p >= 1) { this.cancel(); return null; }
    const approach = smooth(p / CONTACT);
    const depart = smooth((p - CONTACT) / (1 - CONTACT));
    const distance = width * 0.95;
    const beside = width * 0.22;
    const bob = Math.abs(Math.sin(p * Math.PI * 10)) * 3;
    return [
      {
        appearance: scene.from, offsetX: -distance * depart,
        offsetY: p > CONTACT ? -bob * Math.sin(depart * Math.PI) : 0,
        tilt: -0.08 * Math.sin(depart * Math.PI), scale: 1, incoming: false,
      },
      {
        appearance: scene.to,
        offsetX: (distance + (beside - distance) * approach) * (1 - depart),
        offsetY: -bob * Math.sin(p * Math.PI),
        tilt: 0.035 * Math.sin(p * Math.PI * 10) * Math.sin(p * Math.PI),
        scale: 0.88 + 0.12 * smooth(p), incoming: true,
      },
    ];
  }
}
