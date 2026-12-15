// The practice rounds a newcomer plays from "혼자 하기": a santa part, then a kid part, one small thing at a time.
// Only the order and the rule that ends each step live here (headless, tested); the game sets up each step and fills
// in what happened (PracticeCtx) every frame.

export type PracticeStep = 'move' | 'mission' | 'blend' | 'dance' | 'freeze' | 'star' | 'kmove' | 'kbot' | 'kwhistle' | 'kcatch' | 'done';
export const SANTA_STEPS: PracticeStep[] = ['move', 'mission', 'blend', 'dance', 'freeze', 'star'];
export const KID_STEPS: PracticeStep[] = ['kmove', 'kbot', 'kwhistle', 'kcatch'];

/** what happened so far in the current step (the game resets what it counts when a step starts) */
export interface PracticeCtx {
  /** metres walked */ walked: number;
  /** missions finished */ missions: number;
  /** seconds into the kid's step (it ends after 5) */ blendT: number;
  danced: boolean; urge: number;
  /** a freeze ended without me moving */ frozenOk: boolean;
  starUp: boolean;
  /** my snowball hit a bot */ botHit: boolean;
  whistled: boolean;
  /** my snowball hit the real santa */ caught: boolean;
}

const DONE: Record<PracticeStep, (c: PracticeCtx) => boolean> = {
  move: (c) => c.walked >= 8, mission: (c) => c.missions >= 1, blend: (c) => c.blendT >= 5, dance: (c) => c.danced && c.urge < 20,
  freeze: (c) => c.frozenOk, star: (c) => c.starUp,
  kmove: (c) => c.walked >= 8, kbot: (c) => c.botHit, kwhistle: (c) => c.whistled, kcatch: (c) => c.caught, done: () => false,
};
const ORDER: PracticeStep[] = [...SANTA_STEPS, ...KID_STEPS, 'done'];

export class Practice {
  part: 'santa' | 'kid' | 'end' = 'santa';
  step: PracticeStep = 'move';
  /** seconds in this step */
  t = 0;
  /** one frame: true when the step changed (the game then sets the next one up) */
  next(ctx: PracticeCtx, dt: number): boolean {
    this.t += dt;
    if (!DONE[this.step](ctx)) return false;
    this.step = ORDER[ORDER.indexOf(this.step) + 1]; this.t = 0;
    this.part = this.step === 'done' ? 'end' : KID_STEPS.includes(this.step) ? 'kid' : 'santa';
    return true;
  }
}
