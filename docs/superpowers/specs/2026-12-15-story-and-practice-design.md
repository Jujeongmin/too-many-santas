# Story cutscene and practice rounds — design

Date: 2026-12-15. Shipped game: `index.html` + `preview/hunt-spike.ts`.

## Why

New players land in a lobby full of identical santas with no idea why, or what they are meant to do. The user wants
(1) a short story the first time someone opens the game, opening on Santa enjoying music, and (2) the player steered
into "혼자 하기", where a santa practice and then a kid practice teach the game before a real round.

## Goals

- First visit: a story cutscene plays once after loading, then the player is led to "혼자 하기".
- "혼자 하기" for a player who has not practised: santa practice (about 1 min) then kid practice (about 1 min).
  Both cannot be lost; each step is pointed at on screen.
- Story and practice can be replayed (settings), and skipped (a skip button on the cutscene, a skip on practice).
- KO / EN / JA text, PC and phone (portrait and landscape), iOS Safari sound.

## Non-goals

- No voice acting. No new 3D characters or animations beyond what the game has.
- No change to online rounds, the server, or real solo rounds (after practice, "혼자 하기" is the normal santa round).

## Anti-goals (failure even if it works)

- A cutscene that blocks or annoys a returning player (it must show once, and skip must be one tap).
- A long, wordy tutorial: one short sentence per step, learn by doing.
- Pictures that do not look like this game (plush felt santas, clay kids, snowy night town, warm windows).
- Head counts or Among Us in any text (store rule).

## Approaches

- **Practice: separate short rounds (chosen by the user)** vs. first real round as tutorial (rejected: a newcomer can
  lose it, and it does not feel like learning).
- **Cutscene: still pictures with captions (chosen)** — 5 painted 16:9 panels from Codex CLI, slow pan/zoom, captions,
  tap to go on, the dance song under it. Rejected: an in-engine 3D scene (costly, and the user asked for Codex art);
  a video file (several MB on first load, no language switch).

## Story (my proposal; the user approves the wording)

Christmas Eve. The real Santa has one weakness: when Christmas music plays, he cannot keep still. Tonight the town holds
a Santa festival, and everyone walks the streets in a santa suit. The kids heard that the real Santa is hiding among
them, and that whoever finds him (hits him with a snowball) gets a present from him. (User's concept, 2026-12-15.) Santa must do his secret present jobs and hang the
star on the town tree before the kids find him — without dancing where they can see.

Panels (each one caption, KO shown; EN/JA translated):
1. Santa at home with headphones, dancing to a song, eyes closed, happy. "크리스마스 이브. 진짜 산타는 노래만 나오면 몸이 들썩여요."
2. The town square at night, full of identical santas, lights and the tree. "오늘 밤 마을은 산타 축제. 모두가 산타 옷을 입었어요."
3. Three kids behind a snowman, snowballs and a whistle. "꼬마들은 소문을 들었어요. 진짜 산타를 찾으면 선물을 받을 수 있대요!"
4. Santa among the crowd, a present list in hand, one foot tapping to music from a window. "들키지 않게 선물 일을 하고 트리에 별을 달아야 해요. 춤은 몰래!"
5. Santa and a kid face to face, snowball raised (title card). "진짜 산타를 찾아라" + button "연습하러 가기" and a small "건너뛰기".

## Flow

1. Loading ends. If `localStorage['hunt-story']` is not set: the cutscene opens. Panel 1 shows "탭해서 시작" first,
   since sound needs a tap; that tap starts the dance song (through the existing WebAudio path, `songGet`) and the panels.
   Panels advance on tap or after about 5 s. "건너뛰기" at the corner at all times.
2. Cutscene ends (or is skipped): `hunt-story` is set, the lobby shows, and the "혼자 하기" button gets a pointing finger
   and a pulse until pressed (only while `hunt-practice` is not set).
3. "혼자 하기" while `hunt-practice` is not set starts **santa practice**, then **kid practice**, then an end card:
   "이제 진짜 판!" with "시작하기" (online) and "혼자 하기" (real solo). `hunt-practice` is set when the end card shows,
   or when practice is skipped.
4. Settings get "스토리 다시 보기" and "연습 다시 하기".

## Santa practice (scripted, cannot be lost)

A small round: me (santa), 8 bots, 1 AI kid that never throws at me, no round clock, no jail. One step at a time; each
step shows a coach tag (existing `#coach`) and points at its target (an arrow on screen edge or a ring on the ground):

1. Move: walk to a ring about 10 m away.
2. Mission: one near mission spot (the easiest kind) lights up; do it (the normal minigame).
3. Blend in: the kid walks over; "다른 산타처럼 천천히 걸어요" — walk past it without running (10 s, nothing can go wrong).
4. Dance: the gauge jumps to 90 and fills; "게이지가 차면 참을 수 없어요. 아무도 안 볼 때 몰래 춤춰서 비워요" — press dance
   (G / button); the gauge empties fast in practice.
5. Freeze: the kid blows the whistle; "모두 멈췄어요! 움직이면 눈 밟는 소리가 나요" — stand still until it ends.
6. Star: the meter fills to full; go to the tree and hang the star. Win banner "산타 연습 완료", then kid practice.

## Kid practice

Me (kid), 8 bots, one scripted real santa among them, no clock:

1. Move to a ring.
2. Throw: a bot is marked; throw a snowball at it — it is a bot, so I am dazed a moment: "봇을 맞히면 잠깐 멍해져요".
3. Whistle: blow the whistle; all santas freeze except the real one, which keeps walking (crunch sound); "움직이는 산타가 수상해요!"
4. Catch: throw at the moving one. Caught: "꼬마 연습 완료", then the end card.

If the throw misses, the step just stays; the real santa keeps strolling within sight.

## Pictures (Codex CLI)

Codex CLI makes the 5 panels only (no code from Codex). Style: same as the game's existing art (`docs/hunt-ui/out/role-santa.png`,
`role-kid.png`, `cover-hunt.jpg` as references): painted storybook, plush felt santa, clay kids, snowy blue night, warm
lights. 16:9, saved as `public/ui/story/story-1..5.webp`, about 1280×720, ≤150 KB each. On a portrait phone a panel is
shown cropped to its middle (cover), so the subject stays in the centre third. No text in the images.

## Constraints

- Release quality; checked with screenshots on PC and phone sizes.
- Sounds: VARCO clips / existing dance songs only; volume via GainNode (iOS).
- Memory: panel textures are plain `<img>` elements, removed after the cutscene; no new WebGL resources.
- Short-screen zoom rules (`zoom:.68/.84`) apply to the new overlays too.
- Test only on the Verse8 preview (5177). Push to GitHub and GitLab; deploy when the user says so.

## Settled after the builder check

- Practice runs in the same town as every round, reusing the solo round (`startSolo` / `begin` / `reset`: bots,
  mission spots, tree, meter and star all exist there) with a practice flag that shrinks the crowd, stops the clock
  and the jail, and drives the steps. Once `hunt-practice` is set, "혼자 하기" is the normal santa solo round.
- A playable kid already exists (online rounds, and `startSoloKid` in dev): throw F / `#tAct`, whistle Q /
  `#tWhistle`, a dazed kid after hitting a bot, freezes. Kid practice reuses it; only the scripted real santa
  (keeps walking in a freeze) is new.
- Skip (my call): one "연습 건너뛰기" button stays in a corner for the whole practice; it ends both parts and sets
  `hunt-practice`, then the end card shows.
- Order (my call): loading screen, then the cutscene over the town, then the lobby. If sound is blocked, the
  cutscene runs silent.
- Panels (my call): I make them with Codex CLI before wiring; plain coloured placeholders only while building.

## Left to the builder

- Exact placement of the step pointer, the ring look, step timings, and which mission kind is used in step 2.
- How practice reuses the round code (flags on the existing round vs. a separate module), as long as online and real
  solo rounds do not change.
