// Bake a dance clip from a glTF humanoid onto the plush santa's rig.
//
//   node tools/dance-bake.mjs <file.glb> <clip name> <out id> [fps] [amp]
//
// Writes src/hunt/char/dances/<out id>.json: the santa's bone rotations (local quaternions, hips / spine / head /
// arms / legs) for every frame, plus the hips' offset. Limbs copy the source bone's direction (so a source with other
// proportions or another rest pose still points its arms and legs the same way); the trunk and head copy the source
// bone's turn from its own rest pose. Both rigs stand Y up, facing +Z, left hand on +X.
//
// Bone names are matched by the presets below (the CC0 Quaternius robot; Mixamo-style "mixamorig:" names; the
// Unreal-style names Quaternius' Universal Animation Library uses). Add a preset for another rig.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const [file, clipName, outId, fpsArg, ampArg] = process.argv.slice(2);
// amp: each bone's swing away from its average pose over the clip is scaled by this (1 = as captured; 1.5 = bigger,
// sillier; the base pose stays put, so arms that hang stay hanging, they just swing further)
const AMP = +(ampArg || 1);
const ampQ = (q) => { if (AMP === 1) return q; if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const a = 2 * Math.acos(Math.min(1, q.w)), s = Math.sqrt(Math.max(0, 1 - q.w * q.w)); if (s < 1e-6) return q; return q.setFromAxisAngle(new THREE.Vector3(q.x / s, q.y / s, q.z / s), Math.min(Math.PI * 0.95, a * AMP)); };
if (!file || !clipName || !outId) { console.error('usage: node tools/dance-bake.mjs <file.glb> <clip> <out id> [fps] [amp]'); process.exit(1); }
const FPS = Number(fpsArg) || 30;

// ---------------------------------------------------------------- read the glb
const buf = fs.readFileSync(file);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const COMP = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array, 5122: Int16Array, 5120: Int8Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function accessor(i) {
  const a = gltf.accessors[i], bv = gltf.bufferViews[a.bufferView], T = COMP[a.componentType], n = NC[a.type];
  const off = binStart + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float32Array(a.count * n);
  const src = new T(buf.buffer.slice(buf.byteOffset + off, buf.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT));
  const norm = a.normalized ? (T === Int16Array ? 32767 : T === Int8Array ? 127 : T === Uint16Array ? 65535 : 255) : 1;
  for (let k = 0; k < out.length; k++) out[k] = src[k] / norm;
  return out;
}

// ---------------------------------------------------------------- the source scene as Object3Ds
const objs = gltf.nodes.map((n) => {
  const o = new THREE.Object3D(); o.name = n.name || '';
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
  o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() };
  return o;
});
gltf.nodes.forEach((n, i) => (n.children || []).forEach((c) => objs[i].add(objs[c])));
const root = new THREE.Object3D();
for (const i of gltf.scenes[gltf.scene || 0].nodes) root.add(objs[i]);
const byName = (nm) => objs.find((o) => o.name === nm || o.name.endsWith(':' + nm) || o.name.replace(/^mixamorig:?/, '') === nm);

const clip = gltf.animations.find((a) => a.name === clipName);
if (!clip) { console.error('clips:', gltf.animations.map((a) => a.name).join(', ')); process.exit(1); }
const tracks = clip.channels.map((c) => {
  const s = clip.samplers[c.sampler];
  return { o: objs[c.target.node], path: c.target.path, t: accessor(s.input), v: accessor(s.output), step: s.interpolation === 'STEP' };
}).filter((t) => t.path !== 'weights');
const dur = Math.max(...tracks.map((t) => t.t[t.t.length - 1]));

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function pose(time) {
  for (const o of objs) { const r = o.userData.rest; o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.copy(r.s); }
  for (const tr of tracks) {
    const { t, v } = tr, n = tr.path === 'rotation' ? 4 : 3;
    let i = 0; while (i < t.length - 2 && t[i + 1] <= time) i++;
    const k = tr.step || t.length < 2 ? 0 : Math.max(0, Math.min(1, (time - t[i]) / Math.max(1e-6, t[i + 1] - t[i])));
    const a = v.subarray(i * n, i * n + n), b = v.subarray(Math.min(t.length - 1, i + 1) * n, Math.min(t.length - 1, i + 1) * n + n);
    if (tr.path === 'rotation') { qa.fromArray(a); qb.fromArray(b); tr.o.quaternion.copy(qa.slerp(qb, k)); }
    else { const tgt = tr.path === 'translation' ? tr.o.position : tr.o.scale; tgt.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); }
  }
  root.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- presets: santa bone <- source
// trunk / head: { delta: joint }; limbs: { from: joint, to: joint } or { from: joint, axis: 'y' } (the bone's own axis)
const PRESETS = {
  robot: {
    test: 'UpperArm.L',
    hips: { delta: 'Body' }, spine: { delta: 'Torso' }, head: { delta: 'Head' },
    upperArmL: { from: 'UpperArm.L', to: 'LowerArm.L' }, foreArmL: { from: 'LowerArm.L', to: 'Palm2.L' },
    upperArmR: { from: 'UpperArm.R', to: 'LowerArm.R' }, foreArmR: { from: 'LowerArm.R', to: 'Palm2.R' },
    thighL: { from: 'UpperLeg.L', to: 'LowerLeg.L' }, shinL: { from: 'LowerLeg.L', axis: 'y' },
    thighR: { from: 'UpperLeg.R', to: 'LowerLeg.R' }, shinR: { from: 'LowerLeg.R', axis: 'y' },
    hipJoint: 'Body',
  },
  mixamo: {
    test: 'LeftArm',
    hips: { delta: 'Hips' }, spine: { delta: 'Spine2' }, head: { delta: 'Head' },
    upperArmL: { from: 'LeftArm', to: 'LeftForeArm' }, foreArmL: { from: 'LeftForeArm', to: 'LeftHand' },
    upperArmR: { from: 'RightArm', to: 'RightForeArm' }, foreArmR: { from: 'RightForeArm', to: 'RightHand' },
    thighL: { from: 'LeftUpLeg', to: 'LeftLeg' }, shinL: { from: 'LeftLeg', to: 'LeftFoot' },
    thighR: { from: 'RightUpLeg', to: 'RightLeg' }, shinR: { from: 'RightLeg', to: 'RightFoot' },
    hipJoint: 'Hips',
  },
  ue: {
    test: 'upperarm_l',
    hips: { delta: 'pelvis' }, spine: { delta: 'spine_03' }, head: { delta: 'Head' },
    upperArmL: { from: 'upperarm_l', to: 'lowerarm_l' }, foreArmL: { from: 'lowerarm_l', to: 'hand_l' },
    upperArmR: { from: 'upperarm_r', to: 'lowerarm_r' }, foreArmR: { from: 'lowerarm_r', to: 'hand_r' },
    thighL: { from: 'thigh_l', to: 'calf_l' }, shinL: { from: 'calf_l', to: 'foot_l' },
    thighR: { from: 'thigh_r', to: 'calf_r' }, shinR: { from: 'calf_r', to: 'foot_r' },
    hipJoint: 'pelvis',
  },
};
const preset = Object.values(PRESETS).find((p) => byName(p.test));
if (!preset) { console.error('no preset matches; bones:', objs.map((o) => o.name).join(', ')); process.exit(1); }
const J = (nm) => { const o = byName(nm); if (!o) throw new Error('missing bone ' + nm); return o; };

// ---------------------------------------------------------------- the santa rig (sdfSanta.ts BONES, rest = identity)
const SANTA = [
  ['hips', null, [0, 0.5, 0]], ['spine', 'hips', [0, 0.72, 0]], ['head', 'spine', [0, 1.215, 0]],
  ['upperArmL', 'spine', [0.56, 1.13, -0.02]], ['foreArmL', 'upperArmL', [0.92, 1.105, -0.02]], ['handL', 'foreArmL', [1.22, 1.085, 0]],
  ['upperArmR', 'spine', [-0.56, 1.13, -0.02]], ['foreArmR', 'upperArmR', [-0.92, 1.105, -0.02]], ['handR', 'foreArmR', [-1.22, 1.085, 0]],
  ['thighL', 'hips', [0.33, 0.42, 0]], ['shinL', 'thighL', [0.34, 0.27, 0.01]], ['footL', 'shinL', [0.35, 0.08, 0.02]],
  ['thighR', 'hips', [-0.33, 0.42, 0]], ['shinR', 'thighR', [-0.34, 0.27, 0.01]], ['footR', 'shinR', [-0.35, 0.08, 0.02]],
];
const SP = Object.fromEntries(SANTA.map(([n, , p]) => [n, new THREE.Vector3(...p)]));
const PARENT = Object.fromEntries(SANTA.map(([n, p]) => [n, p]));
const CHILD = { upperArmL: 'foreArmL', foreArmL: 'handL', upperArmR: 'foreArmR', foreArmR: 'handR', thighL: 'shinL', shinL: 'footL', thighR: 'shinR', shinR: 'footR' };
const BAKE = ['hips', 'spine', 'head', 'upperArmL', 'foreArmL', 'upperArmR', 'foreArmR', 'thighL', 'shinL', 'thighR', 'shinR'];
// santa hip height above the soles (GROUND_Y = -0.245)
const SANTA_HIP = 0.5 + 0.245;

// source rest (node defaults): world rotations of the delta joints, the hip height
pose(-1); // nothing applied: every track samples its first key, so use the true rest below instead
for (const o of objs) { const r = o.userData.rest; o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.copy(r.s); }
root.updateMatrixWorld(true);
const restW = {};
for (const n of BAKE) if (preset[n].delta) restW[n] = J(preset[n].delta).getWorldQuaternion(new THREE.Quaternion());
const hipRest = J(preset.hipJoint).getWorldPosition(new THREE.Vector3());
let ground = Infinity; for (const o of objs) { const p = o.getWorldPosition(new THREE.Vector3()); ground = Math.min(ground, p.y); }
const srcHip = Math.max(1e-6, hipRest.y - ground), scale = SANTA_HIP / srcHip;

const frames = [], hipOff = [];
const W = {}, lastW = {}, lastDir = {}, r0 = new THREE.Quaternion(), dq = new THREE.Quaternion(), wq = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), restDir = new THREE.Vector3();
const n = Math.max(2, Math.round(dur * FPS));
for (let f = 0; f < n; f++) {
  pose((f / n) * dur);
  const out = [];
  for (const b of BAKE) {
    const m = preset[b];
    if (m.delta) wq.copy(J(m.delta).getWorldQuaternion(new THREE.Quaternion())).multiply(restW[b].clone().invert());
    else {
      const from = J(m.from); from.getWorldPosition(pa);
      if (m.to) J(m.to).getWorldPosition(pb).sub(pa); else pb.set(0, 1, 0).applyQuaternion(from.getWorldQuaternion(new THREE.Quaternion()));
      pb.normalize();
      // carried on from the last frame (the turn from its direction then to now), not worked out from rest each time:
      // a limb pointing nearly opposite its rest (legs up in a freeze, an arm across the chest) has no steady shortest
      // turn from rest, and the elbow / knee would flip over between two frames
      restDir.copy(SP[CHILD[b]]).sub(SP[b]).normalize(); r0.setFromUnitVectors(restDir, pb);
      if (lastW[b]) {
        wq.setFromUnitVectors(lastDir[b], pb).multiply(lastW[b]);
        // carried on, the twist about the limb drifts; where the turn from rest is steady (well short of half round)
        // it is eased back a few degrees a frame to it, so the same pose comes out the same each time round
        if (restDir.angleTo(pb) < 2.4) {
          dq.copy(r0).multiply(wq.clone().invert()); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
          const th = 2 * Math.acos(Math.min(1, dq.w)), sn = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
          if (th > 1e-4 && sn > 1e-6) { const ax = new THREE.Vector3(dq.x / sn, dq.y / sn, dq.z / sn); wq.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, Math.min(th, 0.14))); }
        }
      } else wq.copy(r0);
      lastW[b] = wq.clone(); lastDir[b] = pb.clone();
    }
    W[b] = wq.clone();
    const par = PARENT[b], pw = par && W[par] ? W[par] : par && !W[par] ? W[PARENT[par]] ?? new THREE.Quaternion() : new THREE.Quaternion();
    const loc = pw.clone().invert().multiply(wq);
    out.push(...loc.toArray());
  }
  frames.push(out);
  const hp = J(preset.hipJoint).getWorldPosition(new THREE.Vector3()).sub(hipRest).multiplyScalar(scale);
  hipOff.push([hp.x, hp.y, hp.z].map((x) => Math.round(x * 1e4) / 1e4));
}
if (AMP !== 1) for (let bi = 0; bi < BAKE.length; bi++) {
  const qs = frames.map((f) => new THREE.Quaternion().fromArray(f, bi * 4)), mean = new THREE.Quaternion(0, 0, 0, 0);
  for (const q of qs) { const d = q.x * qs[0].x + q.y * qs[0].y + q.z * qs[0].z + q.w * qs[0].w, k = d < 0 ? -1 : 1; mean.set(mean.x + q.x * k, mean.y + q.y * k, mean.z + q.z * k, mean.w + q.w * k); }
  mean.normalize(); const inv = mean.clone().invert();
  qs.forEach((q, fi) => { const d = ampQ(inv.clone().multiply(q)); mean.clone().multiply(d).toArray(frames[fi], bi * 4); });
}
// a seamless loop: many clips (a freeze, a footwork run) are not loops, so the jump from the last frame back to the first
// would show as a snap each time round. Judged by what shows (where his hands, feet and head are), the loop is cut
// between the two frames that look most alike, and the last few frames blend over into the ones just before its start
{
  const ENDS5 = ['handL', 'handR', 'footL', 'footR', 'head'];
  const look = (F, hip) => {
    const W = {}, P = {}, q = (n) => { const bi = BAKE.indexOf(n); return bi >= 0 ? new THREE.Quaternion().fromArray(F, bi * 4) : new THREE.Quaternion(); };
    for (const [n, par] of SANTA) {
      if (!par) { W[n] = q(n); P[n] = SP[n].clone().add(new THREE.Vector3(...hip)); continue; }
      W[n] = W[par].clone().multiply(q(n)); P[n] = P[par].clone().add(SP[n].clone().sub(SP[par]).applyQuaternion(W[par]));
    }
    return ENDS5.map((k) => P[k]);
  };
  const gap = (A, Bp) => Math.max(...A.map((p, k) => p.distanceTo(Bp[k])));
  const N0 = frames.length, L = frames.map((f, i) => look(f, hipOff[i]));
  // the loop's ends: b - 1 runs on into a (a in the first third, the loop at least half the clip); a little is counted
  // for each frame left out, so as much is kept as fits
  let ba = 0, bb = N0, bd = gap(L[N0 - 1], L[0]);
  for (let a = 0; a < Math.floor(N0 / 3); a++) for (let b = a + Math.ceil(N0 / 2); b <= N0; b++) {
    const d = gap(L[b - 1], L[a]) + 0.0005 * (N0 - (b - a));
    if (d < bd) { bd = d; ba = a; bb = b; }
  }
  // the seam blend: every length up to 0.45 s is tried (blending towards the frames before a, or towards the loop's own
  // first frames, cut off then, when there are none before a); the one whose worst jump between frames is least wins
  const slerpF = (f, g, k) => { const out = f.slice(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(); for (let bi = 0; bi < BAKE.length; bi++) { qa.fromArray(f, bi * 4); qb.fromArray(g, bi * 4); qa.slerp(qb, k).toArray(out, bi * 4); } return out; };
  const build = (X) => {
    const usePre = ba >= X; let F = frames.slice(ba, bb), H = hipOff.slice(ba, bb).map((h) => h.slice()), pre = frames.slice(ba - X, ba), hPre = hipOff.slice(ba - X, ba);
    if (!usePre) { pre = F.splice(0, X); hPre = H.splice(0, X); }
    const m = F.length;
    for (let i = 0; i < X; i++) {
      const w = (i + 1) / (X + 1), k = w * w * (3 - 2 * w);
      F[m - X + i] = slerpF(F[m - X + i], pre[i], k); const h = H[m - X + i]; for (let c = 0; c < 3; c++) h[c] += (hPre[i][c] - h[c]) * k;
    }
    let worst = 0; const Lk = F.map((f, i) => look(f, H[i]));
    for (let i = 0; i < m; i++) worst = Math.max(worst, gap(Lk[i], Lk[(i + 1) % m]));
    return { F, H, worst };
  };
  let best = null, bx = 0;
  for (let X = 0; X <= Math.min(Math.round(0.45 * FPS), Math.floor((bb - ba) / 4)); X++) { const r = build(X); if (!best || r.worst < best.worst - 1e-4) { best = r; bx = X; } }
  frames.length = 0; frames.push(...best.F); hipOff.length = 0; hipOff.push(...best.H);
  console.log(`loop ${ba}..${bb} of ${N0}, ${bx} frames blended at the seam, worst jump ${best.worst.toFixed(3)} m`);
}
// on the ground, in place: the santa's legs are short and the rigs differ, so a crouch, a lean or a floor move (hands or
// head down) can push him under the snow, or leave him floating. Each frame the hips go up or down so the lowest of his
// feet, hands and head stands where the feet stand at rest. Sideways the hips stay within a small circle of their
// middle (a floor move's root motion would carry him off his spot, away from where the game thinks he is)
{
  const bi = (b) => BAKE.indexOf(b);
  const local = (f, b) => (bi(b) >= 0 ? new THREE.Quaternion().fromArray(f, bi(b) * 4) : new THREE.Quaternion());
  const ENDS = { footL: 0, footR: 0, handL: 0.06, handR: 0.06, head: 0.62 }; // how far each end reaches below / above its joint
  const lowest = (f, hip) => {
    const W = {}, P = {};
    for (const [n, par] of SANTA) {
      if (!par) { W[n] = local(f, n); P[n] = SP[n].clone().add(new THREE.Vector3(...hip)); continue; }
      W[n] = W[par].clone().multiply(local(f, n)); P[n] = P[par].clone().add(SP[n].clone().sub(SP[par]).applyQuaternion(W[par]));
    }
    let low = Infinity;
    for (const [n, r] of Object.entries(ENDS)) {
      if (n === 'head') { const top = new THREE.Vector3(0, r, 0).applyQuaternion(W.head).add(P.head); low = Math.min(low, top.y - 0.05, P.head.y - 0.1); }
      else low = Math.min(low, P[n].y - r);
    }
    return low;
  };
  const mx = hipOff.reduce((a, h) => a + h[0], 0) / hipOff.length, mz = hipOff.reduce((a, h) => a + h[2], 0) / hipOff.length, R = 0.3;
  let lift = 0;
  frames.forEach((f, fi) => {
    const h = hipOff[fi]; h[0] -= mx; h[2] -= mz; const r = Math.hypot(h[0], h[2]); if (r > R) { h[0] *= R / r; h[2] *= R / r; }
    const dy = SP.footL.y - lowest(f, h); h[1] += dy; lift = Math.max(lift, Math.abs(dy));
    for (let k = 0; k < 3; k++) h[k] = Math.round(h[k] * 1e4) / 1e4;
  });
  console.log(`on the ground (largest hip correction ${lift.toFixed(3)})`);
}
for (const f of frames) for (let i = 0; i < f.length; i++) f[i] = Math.round(f[i] * 1e4) / 1e4;
const dir = path.join('src', 'hunt', 'char', 'dances');
fs.mkdirSync(dir, { recursive: true });
const outDur = frames.length / FPS;
fs.writeFileSync(path.join(dir, outId + '.json'), JSON.stringify({ id: outId, src: path.basename(file), clip: clipName, amp: AMP, fps: FPS, dur: outDur, bones: BAKE, frames, hip: hipOff }));
console.log(`${outId}: ${frames.length} frames, ${outDur.toFixed(2)} s, preset ${Object.keys(PRESETS).find((k) => PRESETS[k] === preset)}, hip scale ${scale.toFixed(2)}`);
