// Practice rounds, headless: the order of the steps and when each one is done.
import assert from 'node:assert/strict';
import { KID_STEPS, Practice, SANTA_STEPS, type PracticeCtx, type PracticeStep } from '../src/hunt/practice.ts';

let pass = 0;
const test = (name: string, fn: () => void) => { fn(); pass++; console.log('ok', name); };
const none = (): PracticeCtx => ({ walked: 0, missions: 0, blendT: 0, danced: false, urge: 100, frozenOk: false, starUp: false, botHit: false, whistled: false, caught: false });
const ok: Record<PracticeStep, Partial<PracticeCtx>> = {
  move: { walked: 8 }, mission: { missions: 1 }, blend: { blendT: 8 }, dance: { danced: true, urge: 10 }, freeze: { frozenOk: true }, star: { starUp: true },
  kmove: { walked: 8 }, kbot: { botHit: true }, kwhistle: { whistled: true }, kcatch: { caught: true }, done: {},
};

test('practice walks every santa step then every kid step', () => {
  const p = new Practice(), seen: PracticeStep[] = [p.step];
  for (let i = 0; i < 20 && p.step !== 'done'; i++) { assert.equal(p.next({ ...none(), ...ok[p.step] }, 0.1), true); seen.push(p.step); }
  assert.deepEqual(seen, [...SANTA_STEPS, ...KID_STEPS, 'done']);
  assert.equal(p.part, 'end');
});
test('a step waits until its rule holds', () => {
  const p = new Practice();
  for (let i = 0; i < 100; i++) assert.equal(p.next(none(), 0.1), false);
  assert.equal(p.step, 'move');
  assert.equal(p.next({ ...none(), walked: 8 }, 0.1), true);
  assert.equal(p.step, 'mission');
});
test('the part changes from santa to kid after the star', () => {
  const p = new Practice();
  for (const s of SANTA_STEPS) { assert.equal(p.part, 'santa'); p.next({ ...none(), ...ok[s] }, 0.1); }
  assert.equal(p.part, 'kid'); assert.equal(p.step, 'kmove'); assert.equal(p.t, 0);
});
console.log(`${pass} practice tests passed`);
