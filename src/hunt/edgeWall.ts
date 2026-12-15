import * as THREE from 'three';

/**
 * The town's edge, made visible: a curtain of frosted ice standing where the player is stopped (the fence square).
 * From afar it is a faint veil (so the town's bounds read at a glance); walking up to it it frosts over (crossed frost lines like on a window pane, snowflake glints, soft streaks fading upward), so the
 * stop reads as a wall and not as a bug. One mesh, one material, made once for the page and never disposed.
 */
export function makeEdgeWall(lo: number, hi: number, height = 4.2) {
  const pos: number[] = [], uv: number[] = [];
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az), y0 = -0.3, y1 = height;
    // u runs along the wall in metres (for the streaks and glints), v from the snow (0) to the rim (1)
    pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
    uv.push(0, 0, len, 0, len, 1, 0, 0, len, 1, 0, 1);
  };
  side(lo, lo, hi, lo); side(hi, lo, hi, hi); side(hi, hi, lo, hi); side(lo, hi, lo, lo);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uMe: { value: new THREE.Vector2(9999, 9999) }, uT: { value: 0 }, uFar: { value: 0.6 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uMe; uniform float uT; uniform float uFar;
      varying vec2 vUv; varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float near = 1.0 - smoothstep(3.0, 10.0, distance(vW.xz, uMe)); // how close I am to this bit of the ice
        float v = vUv.y, u = vUv.x;
        float fade = (1.0 - smoothstep(0.35, 1.0, v)) * smoothstep(0.0, 0.08, v);   // thick at the snow, gone at the top
        float streak = 0.55 + 0.45 * sin(u * 2.1 + sin(u * 0.37) * 3.0);             // frost running down the ice
        // snowflake glints: a sparse grid of little stars that twinkle
        vec2 g = vec2(u * 1.6, v * 6.0), c = floor(g), f = fract(g) - 0.5;
        float h = hash(c), star = step(0.82, h) * smoothstep(0.18, 0.0, length(f)) * (0.5 + 0.5 * sin(uT * 2.2 + h * 40.0));
        // frost crystals: two sets of thin diagonal lines that cross, like ice on a window pane
        float d1 = abs(fract((u + v * 4.2) * 0.9) - 0.5), d2 = abs(fract((u - v * 4.2) * 0.9) - 0.5);
        float lace = (smoothstep(0.035, 0.0, d1) + smoothstep(0.035, 0.0, d2)) * (1.0 - smoothstep(0.2, 0.75, v));
        float vis = mix(uFar, 1.0, near); // a faint veil from afar, the full frost close by
        float a = vis * (fade * 0.42 * streak + lace * 0.35 + star * 0.8 * fade);
        vec3 col = mix(vec3(0.55, 0.76, 1.0), vec3(0.95, 0.98, 1.0), clamp(star + lace * 0.6, 0.0, 1.0));
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.name = 'edgeWall';
  return {
    mesh,
    /** where I stand (the ice near me frosts over) and the clock (the glints) */
    update(x: number, z: number, t: number) { mat.uniforms.uMe.value.set(x, z); mat.uniforms.uT.value = t; },
  };
}
