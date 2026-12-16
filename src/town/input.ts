// Controls. Keyboard and mouse: WASD, mouse look (pointer lock), Space jump, Shift sprint, E use, F sleigh, click
// drop a gift. Touch: a stick that appears under the left thumb, drag anywhere else to look, buttons on the right.
export type Press = 'jump' | 'use' | 'sleigh' | 'drop' | 'back' | 'map' | 'e1' | 'e2' | 'e3' | 'dance';

/** a touchmove that moves a finger further than this (px) is checked for the Verse8 Android shift */
const SHIFT_PX = 100;
/** the most one touchmove may turn the view by (px of finger travel) */
const LOOK_STEP_PX = 80;
export class Input {
  mx = 0; my = 0; sprint = false; jumpHeld = false; fire = false; downHeld = false;
  /** seconds since the player last moved the view */
  idle = 0;
  yaw = 0; pitch = -0.25; sens = 1;
  touch = matchMedia('(pointer: coarse)').matches;
  readonly keys = new Set<string>();
  private pressed = new Set<Press>();
  private canvas: HTMLCanvasElement;
  private touchPos = new Map<number, { x: number; y: number }>();
  private stickId = -1; private lookId = -1; private sx = 0; private sy = 0; private lx = 0; private ly = 0;
  stickEl: HTMLElement | null = null; knobEl: HTMLElement | null = null;
  lookWanted = false;
  /** look by dragging with the left button when the mouse is not locked (the hunt locks only on Tab) */
  dragLook = false;
  /** how far the mouse moved while the button was down (a drag, not a click) */
  dragged = 0;
  /** the held button went down on the game canvas (a drag on a window or slider above it never turns the view) */
  private downOnCanvas = false;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.pressed.add('jump');
      if (e.code === 'KeyE') this.pressed.add('use');
      if (e.code === 'KeyF') this.pressed.add('sleigh');
      if (e.code === 'Digit1') this.pressed.add('e1');
      if (e.code === 'Digit2') this.pressed.add('e2');
      if (e.code === 'Digit3') this.pressed.add('e3');
      if (e.code === 'KeyG') this.pressed.add('dance');
      if (e.code === 'Escape') this.pressed.add('back');
      if (e.code === 'KeyM' || e.code === 'Tab') { this.pressed.add('map'); e.preventDefault(); }
      if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fire = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (this.touch) return;
      this.dragged = 0; this.downOnCanvas = true;
      if (this.lookWanted && document.pointerLockElement !== canvas) { this.lock(); return; }
      if (e.button === 0) { this.fire = true; this.pressed.add('drop'); }
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) { this.fire = false; this.downOnCanvas = false; } });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) {
        if (!this.dragLook || this.touch || !this.downOnCanvas || !(e.buttons & 1)) return;
        this.dragged += Math.abs(e.movementX) + Math.abs(e.movementY); this.look(e.movementX * 0.004, e.movementY * 0.004); return;
      }
      this.look(e.movementX * 0.0022, e.movementY * 0.0022);
    });
    // touch: each finger keeps the role it got on touchstart (stick on the left, look on the right) until its own end.
    // Three traps, all seen on phones (the same fix as POP! BATTLE's TouchInput):
    //  - a lost touchend leaves a role on a finger number that is gone; Android hands that number to the next finger, so
    //    its first move is measured from the old finger's last spot (a jump of hundreds of px). Roles of fingers no
    //    longer on the screen end on every event, and a new finger with a used number starts afresh.
    //  - the Verse8 Android app (WebView) with two or more fingers down, when the lowest-numbered finger is not the one
    //    it first caught, shifts every touchmove coordinate by the same amount (touchstart / touchend are right): stick,
    //    look and a button at once turns the camera by ~90 degrees. Each finger's last real spot is kept, and a move that
    //    jumps more than SHIFT_PX is tried with each candidate shift taken back; the one that fits is used.
    //  - a look step is still capped, so nothing else can spin the view in one event
    canvas.addEventListener('touchstart', (e) => {
      this.dropLost(e.touches);
      for (const t of Array.from(e.changedTouches)) {
        this.endTouch(t.identifier);
        this.touchPos.set(t.identifier, { x: t.clientX, y: t.clientY });
        if (t.clientX < innerWidth * 0.42 && this.stickId < 0) {
          this.stickId = t.identifier; this.sx = t.clientX; this.sy = t.clientY;
          if (this.stickEl) { this.stickEl.className = ''; this.stickEl.style.left = this.sx + 'px'; this.stickEl.style.top = this.sy + 'px'; }
        } else if (this.lookId < 0) { this.lookId = t.identifier; this.lx = t.clientX; this.ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      this.dropLost(e.touches);
      const pos = this.realPositions(e.touches);
      for (const t of Array.from(e.changedTouches)) {
        const c = pos.get(t.identifier); if (!c) continue;
        if (t.identifier === this.stickId) {
          const dx = c.x - this.sx, dy = c.y - this.sy, l = Math.hypot(dx, dy), R = 56, k = Math.min(1, l / R);
          this.mx = l > 4 ? (dx / l) * k : 0; this.my = l > 4 ? (-dy / l) * k : 0;
          this.sprint = k > 0.96;
          if (this.knobEl) this.knobEl.style.transform = `translate(${(dx / Math.max(l, 1)) * Math.min(l, R)}px, ${(dy / Math.max(l, 1)) * Math.min(l, R)}px)`;
        } else if (t.identifier === this.lookId) {
          const cap = (v: number) => Math.max(-LOOK_STEP_PX, Math.min(LOOK_STEP_PX, v));
          this.look(cap(c.x - this.lx) * 0.006, cap(c.y - this.ly) * 0.005); this.lx = c.x; this.ly = c.y;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) { this.touchPos.delete(t.identifier); this.endTouch(t.identifier); }
    };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
    // a finger lifted off a button or outside the canvas still ends here, so its number never keeps a role
    addEventListener('touchend', (e) => { if (!e.touches.length) { this.touchPos.clear(); this.dropLost(e.touches); } }, { passive: true });
  }
  /** end the role of this finger number (stick or look), if it has one */
  private endTouch(id: number) {
    if (id === this.stickId) { this.stickId = -1; this.mx = this.my = 0; this.sprint = false; if (this.stickEl) { this.stickEl.className = 'home'; this.stickEl.style.left = this.stickEl.style.top = ''; } if (this.knobEl) this.knobEl.style.transform = ''; }
    if (id === this.lookId) this.lookId = -1;
  }
  /** end the roles of fingers no longer on the screen (their end event was lost) */
  private dropLost(touches: TouchList) {
    for (const id of [this.stickId, this.lookId]) {
      if (id < 0) continue;
      let down = false; for (const t of Array.from(touches)) if (t.identifier === id) down = true;
      if (!down) this.endTouch(id);
    }
  }
  /** each finger's real spot in a touchmove: the reported one, or the reported one less the Verse8 Android shift */
  private realPositions(touches: TouchList) {
    const list = Array.from(touches), out = new Map<number, { x: number; y: number }>();
    let raw = 0, known = 0, first: Touch | null = null;
    for (const t of list) {
      out.set(t.identifier, { x: t.clientX, y: t.clientY });
      const last = this.touchPos.get(t.identifier);
      if (last) { known++; raw = Math.max(raw, Math.hypot(t.clientX - last.x, t.clientY - last.y)); }
      if (!first || t.identifier < first.identifier) first = t;
    }
    if (first && list.length >= 2 && known === list.length && raw > SHIFT_PX) {
      let best = Infinity, sx = 0, sy = 0;
      for (const a of list) {
        if (a === first) continue;
        const ax = a.clientX - first.clientX, ay = a.clientY - first.clientY; let err = 0;
        for (const t of list) { const last = this.touchPos.get(t.identifier)!; err = Math.max(err, Math.hypot(t.clientX - ax - last.x, t.clientY - ay - last.y)); }
        if (err < best) { best = err; sx = ax; sy = ay; }
      }
      if (best < raw / 3) for (const c of out.values()) { c.x -= sx; c.y -= sy; }
    }
    for (const id of this.touchPos.keys()) if (!out.has(id)) this.touchPos.delete(id);
    for (const [id, c] of out) this.touchPos.set(id, c);
    return out;
  }
  look(dx: number, dy: number) {
    if (Math.abs(dx) + Math.abs(dy) > 0.0005) this.idle = 0;
    this.yaw -= dx * this.sens; this.pitch = Math.max(-1.25, Math.min(0.75, this.pitch - dy * this.sens));
  }
  /** a touch button: press on touchstart, `hold` keeps a flag while it is down */
  button(el: HTMLElement, kind: Press, hold?: 'jumpHeld' | 'fire') {
    el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.pressed.add(kind); if (hold) this[hold] = true; el.classList.add('on'); }, { passive: false });
    const up = (e: TouchEvent) => { e.preventDefault(); if (hold) this[hold] = false; el.classList.remove('on'); };
    el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
  }
  lock() { if (!this.touch) this.canvas.requestPointerLock?.()?.catch?.(() => {}); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  get locked() { return document.pointerLockElement === this.canvas; }
  poll() {
    if (this.touch) return;
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    const l = Math.hypot(x, y) || 1; this.mx = x / l; this.my = y / l;
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    this.jumpHeld = k.has('Space');
    this.downHeld = k.has('KeyC') || k.has('ControlLeft');
  }
  take() { const p = new Set(this.pressed); this.pressed.clear(); return p; }
  press(p: Press) { this.pressed.add(p); }
}
