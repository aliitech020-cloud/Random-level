# Random Levels 🎲 مراحل عشوائية

An Android game where **every level is a different, randomly chosen mini-game**, and the
difficulty keeps growing as you go. Arabic and English interface.

لعبة أندرويد: كل مرحلة لعبة مختلفة تُختار عشوائياً، والصعوبة تزداد كلما تقدمت.

## Stage types

| | Stage | What you do | Gets harder with |
|---|---|---|---|
| 🏹 | Tangled Arrows – الأسهم المتشابكة | Tap arrows to slide them out; only arrows with a free path can leave | bigger board, more, longer and bent arrows |
| 🔐 | Hidden Password – كلمة السر المخفية | Stack "static" cards in the frame until the password appears, then type it | more cards, upside-down cards, a fake card, longer words / numbers |
| 🧽 | Code Under the Dust – الرقم السري تحت الغبار | Scratch away the dust, find the numbered digits, type the code | longer code, thicker dust, smaller finger, decoy digits, sums like 3+4 |
| 🍬 | Sweet Match – تجميع الحلوى | Match 3+ candies to collect the goal candies before moves run out | more colours, fewer moves, more goals |
| 🚀 | Star Fighter – المركبة الفضائية | Arcade shooter: move your ship, destroy all alien waves | more waves, diving and shooting aliens, mothership boss |
| 🧩 | Crossword – كلمات متقاطعة | English picture/word-clue crossword (same words and generator as Crossy Words) | bigger grid, harder words, more word clues |
| 🖼️ | Scrambled Picture – الصورة المبعثرة | Drag squares onto each other to rebuild a picture | more squares, rotated squares, time limit |
| 🃏 | Memory Cards – بطاقات الذاكرة | Find all matching pairs | more pairs, fewer tries, no preview |
| 💡 | Light Sequence – تتابع الأضواء | Repeat the sequence of lights | more pads, longer, faster |
| 🔦 | Lights Out – أطفئ الأنوار | Each tap flips a lamp and its neighbours; switch all off | bigger board, more scrambled |
| 🚰 | Water Pipes – توصيل الأنابيب | Rotate pipes so water reaches every piece | bigger board |
| 🧱 | Brick Breaker – كسر الطوب | Keep the ball bouncing and break every brick | more rows, tough and steel bricks, faster ball |
| 🔍 | Odd One Out – جد المختلف | Spot the one that is different | bigger grids, closer colours, mirrored pictures, less time |

Every puzzle is generated randomly but is always solvable (arrow boards are built in reverse
removal order, lights-out boards by random taps, pipes from a random spanning tree…).

Each level gives 1–3 ⭐. Failing gives you a fresh puzzle; after 3 failures you may skip the level.
"Stage types" on the home screen lets you practise any stage.

## Download & install

1. Open the **Releases** page of this repository on your phone.
2. Download the latest `random-levels-XX.apk`.
3. Open it and allow installing from unknown sources if asked.

The APK is built automatically by GitHub Actions on every push (`.github/workflows/build-apk.yml`).

## Project layout

- `app/src/main/assets/` – the game (HTML/CSS/JS), works offline.
  - `core.js` – screens, saving, sounds, random level sequence, stage runner and shared helpers.
  - `stages/*.js` – one file per stage type. Each calls `App.register({ id, icon, name, short, help, create(ctx) })`.
  - `words.js`, `puzzle.js` – word list and crossword generator (from Crossy Words).
  - `fonts/` – Baloo Bhaijaan 2 font (Arabic + Latin, SIL Open Font License), bundled so the game works offline.
- `app/src/main/java/.../MainActivity.java` – Android WebView wrapper.
- `tools/check.js` – checks the scripts and generators: `node tools/check.js`.

To test one stage in a desktop browser open `app/src/main/assets/index.html?stage=arrows&d=0.5`
(`d` = difficulty from 0 to 1, add `&lang=en` for English).

### Adding a stage

Create `stages/mystage.js`, register it with `App.register`, add a `<script>` line to `index.html`.
`create(ctx)` gets `ctx.el` (the play area), `ctx.d` (difficulty 0..1), helpers such as `ctx.hud`,
`ctx.loop`, `ctx.drag`, `ctx.answerPad`, and must call `ctx.done({ win, stars })` at the end.
New stage types automatically join the random level sequence.

## Build locally

Requires the Android SDK and JDK 17:

```
./gradlew assembleRelease
```
