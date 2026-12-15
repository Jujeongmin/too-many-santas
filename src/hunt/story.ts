// The first-visit story: five painted panels with a caption each, a slow pan, tap (or 5 s) to go on, skip at any time.
// The first screen asks for a tap, which is also what lets the song start (sound needs a gesture). DOM only: the
// panels are <img> elements made here and removed when it ends (nothing stays in memory, nothing on the GPU).

export interface StoryOpts {
  lines: string[]; tap: string; skip: string; go: string;
  /** the first tap: start the song */
  onSound(): void;
  /** over: true from the last panel's button (go practise), false from skip */
  onEnd(practice: boolean): void;
}

const PANEL_SEC = 5;
/** where each panel's slow move starts and ends (scale, x %, y %): a little life in a still picture */
const PAN: [number, number, number, number, number, number][] = [
  [1.12, -2, 1, 1.02, 2, -1], [1.02, 2, 0, 1.12, -2, 0], [1.1, 0, 2, 1.02, 0, -1], [1.02, -1, -1, 1.12, 1, 1], [1.12, 0, 0, 1.03, 0, 0],
];

export function playStory(o: StoryOpts) {
  const root = document.getElementById('story')!;
  root.replaceChildren();
  const imgs = o.lines.map((_, i) => {
    const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.src = `ui/story/story-${i + 1}.webp`;
    root.append(im); return im;
  });
  const cap = document.createElement('div'); cap.className = 'cap';
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'skip'; skip.textContent = o.skip;
  const go = document.createElement('button'); go.type = 'button'; go.className = 'go'; go.textContent = o.go;
  const dots = document.createElement('div'); dots.className = 'dots'; dots.innerHTML = o.lines.map(() => '<i></i>').join('');
  const tap = document.createElement('div'); tap.className = 'tap'; tap.textContent = o.tap;
  root.append(cap, dots, go, skip, tap);
  root.className = 'show start';

  let at = -1, timer = 0, done = false;
  const show = (i: number) => {
    at = i; clearTimeout(timer);
    imgs.forEach((im, k) => {
      im.classList.toggle('on', k === i);
      if (k === i) { // the move runs from its start to its end over the panel's time
        const [s0, x0, y0, s1, x1, y1] = PAN[k % PAN.length];
        im.style.transition = 'none'; im.style.transform = `scale(${s0}) translate(${x0}%, ${y0}%)`;
        void im.offsetWidth;
        im.style.transition = `transform ${PANEL_SEC + 1.5}s linear, opacity .8s ease`; im.style.transform = `scale(${s1}) translate(${x1}%, ${y1}%)`;
      }
    });
    const last = i === o.lines.length - 1;
    cap.textContent = o.lines[i]; cap.classList.toggle('title', last);
    cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
    dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    root.classList.toggle('last', last);
    if (!last) timer = window.setTimeout(() => show(i + 1), PANEL_SEC * 1000);
  };
  const end = (practice: boolean) => {
    if (done) return; done = true; clearTimeout(timer);
    root.classList.add('out');
    window.setTimeout(() => { root.className = ''; root.replaceChildren(); for (const im of imgs) im.src = ''; }, 600);
    o.onEnd(practice);
  };
  root.onclick = (e) => {
    if (e.target === skip || e.target === go) return;
    if (at < 0) { root.classList.remove('start'); o.onSound(); show(0); return; }
    if (at < o.lines.length - 1) show(at + 1);
  };
  skip.onclick = (e) => { e.stopPropagation(); if (at < 0) o.onSound(); end(false); };
  go.onclick = (e) => { e.stopPropagation(); end(true); };
  return { relabel(lines: string[], tapW: string, skipW: string, goW: string) { o.lines = lines; tap.textContent = tapW; skip.textContent = skipW; go.textContent = goW; if (at >= 0) cap.textContent = lines[at]; } };
}
