# Story cutscene and practice rounds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen: native). Steps use checkbox (`- [ ]`) syntax.

**Goal:** First-visit story cutscene, then "혼자 하기" leads a newcomer through a santa practice and a kid practice.

**Architecture:** Pure step logic in `src/hunt/practice.ts` (tested headless); the cutscene overlay in `src/hunt/story.ts`
(DOM only); wiring in `preview/hunt-spike.ts`, which runs practice as the solo round with a `practice` flag.

**Tech Stack:** TypeScript, three.js, plain DOM/CSS, node test scripts (`test/*.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-15-story-and-practice-design.md`

## Global Constraints

- KO / EN / JA for every new line (`src/hunt/i18n.ts`); no head counts, no Among Us.
- `localStorage` keys: `hunt-story` (cutscene seen), `hunt-practice` (practice done or skipped).
- Panels: `public/ui/story/story-1..5.webp`, ≤150 KB each, shown `object-fit: cover`.
- Sound only through the existing WebAudio path (GainNode); no `<audio>.volume`.
- Online rounds and the real solo round unchanged once `hunt-practice` is set.
- New overlays join the short-screen `zoom:.68/.84` lists.

## Review Focus

- Returning player (both keys set): no cutscene, no finger, "혼자 하기" is the normal round.
- Skip pressed mid-step (minigame open, freeze on, dancing): everything stops cleanly, end card shows, no stuck lock.
- Language switched during the cutscene or practice: text follows.
- Phone portrait/landscape: panel subject stays visible, buttons reachable, skip not under the joystick.
- Leaving to menu mid-practice, then "혼자 하기" again: practice restarts from step 1 (keys not set).

---

### Task 1: practice steps (pure)

**Files:** Create `src/hunt/practice.ts`; Create `test/practice.test.ts`; Modify `package.json` test script (add `node test/practice.test.ts`).

**Interfaces — Produces:**
- `type PracticeStep = 'move' | 'mission' | 'blend' | 'dance' | 'freeze' | 'star' | 'kmove' | 'kbot' | 'kwhistle' | 'kcatch' | 'done'`
- `SANTA_STEPS` / `KID_STEPS: PracticeStep[]` in that order (santa: move…star; kid: kmove…kcatch).
- `interface PracticeCtx { walked: number; missions: number; blendT: number; danced: boolean; urge: number; frozenOk: boolean; starUp: boolean; botHit: boolean; whistled: boolean; caught: boolean }`
- `class Practice { part: 'santa' | 'kid' | 'end'; step: PracticeStep; t: number; next(ctx: PracticeCtx, dt: number): boolean }` — `next` returns true when the step changed; after `star` the part becomes `'kid'` at `kmove`; after `kcatch` part `'end'`, step `'done'`.
- Done rules: move `walked >= 8`; mission `missions >= 1`; blend `blendT >= 8`; dance `danced && urge < 20`; freeze `frozenOk`; star `starUp`; kmove `walked >= 8`; kbot `botHit`; kwhistle `whistled`; kcatch `caught`.

- [ ] Step 1: test `practice walks every santa step then every kid step` — feed a ctx that satisfies each rule in turn; assert the sequence of `step` values equals `[...SANTA_STEPS, ...KID_STEPS, 'done']` and `part` ends `'end'`.
- [ ] Step 2: test `a step waits until its rule holds` — ctx all false, 100 calls of `next(ctx, 0.1)`: step stays `'move'`; `walked = 8`: next returns true, step `'mission'`.
- [ ] Step 3: run `node test/practice.test.ts` → FAIL (module missing).
- [ ] Step 4: implement `src/hunt/practice.ts`.
- [ ] Step 5: run → PASS; `npm test` green. Commit.

### Task 2: story cutscene overlay

**Files:** Create `src/hunt/story.ts`; Modify `index.html` (markup `#story`, CSS); Modify `src/hunt/i18n.ts` (`story: { tap, skip, go, lines: string[5] }`); add `public/ui/story/story-1..5.webp`.

**Interfaces — Produces:** `playStory(opts: { lines: string[]; tap: string; skip: string; go: string; onSound(): void; onEnd(practice: boolean): void }): void` — first screen "tap to start" (its tap calls `onSound`), 5 panels with slow pan, tap or 5 s advances, skip anytime → `onEnd(false)`; last panel's button → `onEnd(true)`. Removes its `<img>`s on end.

- [ ] Step 1: write `story.ts`, markup, CSS (panel `object-fit: cover`, caption band at bottom, skip top-right, safe-area insets).
- [ ] Step 2: browser check at 1280×720, 740×360, 390×844: screenshots of panel 1, 3 and 5; caption readable; skip reachable.
- [ ] Step 3: commit.

### Task 3: wire practice into the game

**Files:** Modify `preview/hunt-spike.ts`, `index.html`, `src/hunt/i18n.ts` (`practice: { skip, steps: Record<PracticeStep, string>, doneSanta, doneKid, endTitle, endPlay, endSolo }`).

- [ ] Step 1: boot: after loading, if no `hunt-story`, `playStory`; `onSound` starts dance song 0 through the music bus; `onEnd` sets `hunt-story`, shows the lobby; `#hSolo` gets class `nudge` (finger + pulse) while no `hunt-practice`.
- [ ] Step 2: `#hSolo` click with no `hunt-practice` → `startPractice()`: solo round, `practice = new Practice()`, `nBodies = 9`, `nKids = 1`, clock and jail off, AI kid never throws at me, `#pSkip` shown.
- [ ] Step 3: santa steps — coach tag shows `W.practice.steps[step]`; move: ring 10 m ahead; mission: one `wrap` spot dealt near me, arrow to it; blend: AI kid walks to me (no throws); dance: `urge = 90`, practice drain ×3; freeze: AI kid `startFreeze` at me, `frozenOk` when the freeze ends without me moving (if I move, restart the freeze); star: `meter = 100`, arrow to tree.
- [ ] Step 4: switch to kid: `myRole = 'kid'`, new round with 8 bots and one scripted real santa (slot r) that keeps walking in a freeze; kbot marks a near bot; kwhistle needs my whistle; kcatch = my ball hits slot r.
- [ ] Step 5: end card (`#pEnd`): title, "시작하기" → `startOnline`, "혼자 하기" → `startSolo`; sets `hunt-practice`. `#pSkip` → same end card. `toMenu` mid-practice clears practice.
- [ ] Step 6: settings: "스토리 다시 보기" (`playStory`), "연습 다시 하기" (clear `hunt-practice`, `startPractice`).
- [ ] Step 7: browser run-through of both parts on PC and 740×360; screenshots of each step; `npm test`, vite build; commit; copy to Verse8 folder; push GitHub + `verse8_checkpoint`.
