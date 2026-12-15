// Dance mixing, headless: how long each clip holds, and that the pick does not come back soon.
import assert from 'node:assert/strict';
import { holdFor, pickFresh } from '../src/hunt/danceMix.ts';

let pass = 0;
const test = (name: string, fn: () => void) => { fn(); pass++; console.log('ok', name); };

test('a short clip plays through at least twice before a change, a long one is cut', () => {
  assert.equal(holdFor(1), 3); // 1 s loop: three times (at least 2.5 s)
  assert.equal(holdFor(1.4), 2.8);
  assert.equal(holdFor(3.2), 3.2); // once
  assert.equal(holdFor(14.5), 8); // capped
});
test('a pick never repeats any of the last few clips', () => {
  const recent: number[] = []; let r = 0.123;
  const rand = () => (r = (r * 9301 + 49297) % 233280 / 233280);
  for (let i = 0; i < 500; i++) {
    const c = pickFresh(19, recent, rand);
    assert.ok(c >= 0 && c < 19);
    assert.ok(!recent.slice(-6).includes(c), `clip ${c} came back within 6`);
    recent.push(c);
  }
});
test('with few clips it still picks something other than the last', () => {
  const recent = [1]; for (let i = 0; i < 50; i++) { const c = pickFresh(2, recent); assert.notEqual(c, recent[recent.length - 1]); recent.push(c); }
  assert.equal(pickFresh(1, [0]), 0);
});
console.log(`${pass} passed`);
