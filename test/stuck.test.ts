// No body gets inside a thing: for every low solid in the hunt's town (props, trunks, chimneys at ground, house walls),
// a santa walks and jumps at it from 12 sides with the hunt's own settings (no climbing, a 6.8 jump), and must never
// end up with its middle inside a box below that box's top (inside a woodpile, a snowman, a shed).
import assert from 'node:assert/strict';
import { makeTown, filled, floorAt } from '../src/town/world.ts';
import { Player } from '../src/town/player.ts';

const t = makeTown(1224, { x: -23, z: -23 });
const LO = -83, HI = 27; // the hunt's fence
const low = t.solids.filter((s) => s.bottom === 0 && s.kind !== 'roof' && s.x1 > LO && s.x0 < HI && s.z1 > LO && s.z0 < HI);
let bad: string[] = [], runs = 0;
for (const s of low) {
  const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, rad = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 2 + 1.6;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, sx = cx + Math.sin(a) * rad, sz = cz + Math.cos(a) * rad;
    // start on open snow (not under an eave, where place() would put it up on the roof: the hunt has no way up there)
    if (sx < LO || sx > HI || sz < LO || sz > HI || filled(t, sx, sz, 0.1, 1.4) || floorAt(t, sx, sz) > 0.3) continue;
    const p = new Player(t); p.climb = false; p.jumpV = 6.8; p.place(sx, sz);
    const yaw = Math.atan2(cx - sx, cz - sz); runs++;
    for (let f = 0; f < 150; f++) {
      p.step(1 / 60, 0, 1, yaw, f % 40 < 20, f % 25 === 3); // run in, jumping again and again
      p.events.length = 0;
    }
    for (const q of t.solids) {
      if (q.bottom !== 0 || q.kind === 'roof') continue;
      if (p.x > q.x0 + 0.05 && p.x < q.x1 - 0.05 && p.z > q.z0 + 0.05 && p.z < q.z1 - 0.05 && p.y < q.y - 0.3 && q.kind !== 'wall') {
        bad.push(`${q.kind} at ${((q.x0 + q.x1) / 2).toFixed(1)},${((q.z0 + q.z1) / 2).toFixed(1)} top ${q.y.toFixed(2)}: body at y ${p.y.toFixed(2)}`);
      }
    }
  }
}
bad = [...new Set(bad)];
assert.equal(bad.length, 0, `stuck inside:\n${bad.slice(0, 12).join('\n')}`);
console.log(`ok stuck: ${runs} run-and-jump tries at ${low.length} things, none ends inside one`);
