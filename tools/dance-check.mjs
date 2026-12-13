// node tools/dance-check.mjs [dir]: for each baked dance clip, the largest jump (metres) a hand, foot or head makes from one
// frame to the next (30 fps), and the jump at the loop's wrap. A smooth clip stays near its normal pace (~0.1 m)
import fs from 'fs'; import * as THREE from 'three';
const SANTA = [['hips', null, [0, 0.5, 0]], ['spine', 'hips', [0, 0.72, 0]], ['head', 'spine', [0, 1.215, 0]],
  ['upperArmL', 'spine', [0.56, 1.13, -0.02]], ['foreArmL', 'upperArmL', [0.92, 1.105, -0.02]], ['handL', 'foreArmL', [1.22, 1.085, 0]],
  ['upperArmR', 'spine', [-0.56, 1.13, -0.02]], ['foreArmR', 'upperArmR', [-0.92, 1.105, -0.02]], ['handR', 'foreArmR', [-1.22, 1.085, 0]],
  ['thighL', 'hips', [0.33, 0.42, 0]], ['shinL', 'thighL', [0.34, 0.27, 0.01]], ['footL', 'shinL', [0.35, 0.08, 0.02]],
  ['thighR', 'hips', [-0.33, 0.42, 0]], ['shinR', 'thighR', [-0.34, 0.27, 0.01]], ['footR', 'shinR', [-0.35, 0.08, 0.02]]];
const SP = Object.fromEntries(SANTA.map(([n, , p]) => [n, new THREE.Vector3(...p)]));
const dir = process.argv[2] || 'src/hunt/char/dances';
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const c = JSON.parse(fs.readFileSync(dir + '/' + f)); const n = c.frames.length;
  const ends = (fi) => { const F = c.frames[fi], W = {}, P = {};
    for (const [b, par] of SANTA) { const bi = c.bones.indexOf(b), q = bi >= 0 ? new THREE.Quaternion().fromArray(F, bi * 4) : new THREE.Quaternion();
      if (!par) { W[b] = q; P[b] = SP[b].clone().add(new THREE.Vector3(...c.hip[fi])); continue; }
      W[b] = W[par].clone().multiply(q); P[b] = P[par].clone().add(SP[b].clone().sub(SP[par]).applyQuaternion(W[par])); }
    return ['handL', 'handR', 'footL', 'footR', 'head'].map((k) => P[k]); };
  let m = 0, at = 0, wrap = 0; const E = [...Array(n).keys()].map(ends);
  for (let i = 0; i < n; i++) { const a = E[i], b = E[(i + 1) % n]; const d = Math.max(...a.map((p, k) => p.distanceTo(b[k]))); if (i === n - 1) wrap = d; if (d > m) { m = d; at = i; } }
  console.log(f.padEnd(36), 'max', m.toFixed(3), '@' + at + '/' + n, 'wrap', wrap.toFixed(3));
}
