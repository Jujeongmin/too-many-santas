// The bad-word filter, headless: chat and names, in Korean, English and Japanese.
import assert from 'node:assert/strict';
import { hasBad, maskBad } from '../server/src/badwords.ts';

let pass = 0;
const test = (name: string, fn: () => void) => { fn(); pass++; console.log('ok', name); };

test('Korean swears are masked, also split by spaces, dots or initials', () => {
  assert.equal(maskBad('씨발 진짜'), '** 진짜');
  assert.equal(maskBad('시.발'), '*.*');
  assert.equal(maskBad('ㅅㅂ'), '**');
  assert.equal(maskBad('너 병 신이냐'), '너 * *이냐');
  assert.ok(hasBad('개새끼'));
  assert.ok(hasBad('존나 웃기네'));
});
test('English ones, any case, with leet letters', () => {
  assert.equal(maskBad('what the FUCK'), 'what the ****');
  assert.equal(maskBad('sh1t happens'), '**** happens');
  assert.ok(hasBad('B!tch'));
});
test('Japanese ones', () => { assert.ok(hasBad('しね')); assert.ok(hasBad('死ね')); assert.equal(maskBad('クソ野郎'), '**野郎'); });
test('ordinary words stay', () => {
  for (const t of ['산타 찾았다!', '시발점에서 만나', 'Hello Santa', 'class assignment', 'Scunthorpe', 'cockpit', 'メリークリスマス', '새해 복 많이']) assert.equal(hasBad(t), false, t);
});
console.log(`${pass} passed`);
