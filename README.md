# Palinode

**A generative electronic musician for the browser · Version 1.1 · Palinode Project**

Palinode composes a piece, synthesises every sound and draws a moving engraving from the score. A short word and four numbers are enough to bring the piece back. You can listen offline, step inside the drawing or save a 48 kHz, 24-bit stereo WAV.

## First listen

1. Download and extract the project if you have it as a ZIP.
2. Open the **docs** folder and double-click **index.html**. If prompted, choose a recent desktop web browser.
3. Press **Play**. The first piece is *Early Letters*. You can press Play while the music is rendering.

That one HTML file contains the working instrument. No installation, server, account or internet connection is required. The source template in `src` is for rebuilding the player.

Choose **New composition** for a different piece. Open **Manual** for help with any control. A [printable listening guide](docs/Manual.html) and the [technical whitepaper](docs/Palinode-Technical-White-Paper.pdf) accompany the instrument.

## A listening experiment

A palinode is a poem that takes back something it said earlier. Listen to the opening of *Early Letters*. When **Refrain** begins around 1:10, try humming the opening over what you hear. Which part of the phrase do you still recognise? Where do you expect it to land?

This question comes from **Epistemic Surrealism**. An object, ritual or word can survive the disappearance of the circumstances that once made it intelligible. In Palinode, a melody can keep its outline as the harmony moves on, the drums place their accents elsewhere or an expected answer falls silent. The listener's memory of the first encounter becomes part of the composition.

To try the experiment again, leave the seed and target length alone. Turn **Fracture** down to zero and press **Compose changes**. Switch between **A** and **B** at the same point in the music. Listen for the moment the two versions begin to disagree.

## Playing and keeping a piece

| Control | What to listen or look for |
| --- | --- |
| Seed | A case-sensitive starting word. Enter a word and press **Compose changes**. |
| Target length | Aim for 2:00 to 5:30. The last phrase and its fading sounds determine the precise ending. |
| Fracture | How far the parts can drift from their shared pattern. |
| Pulse | How often the drums and other movements fill the gaps. |
| Bloom | How long sounds linger and overlap. |
| Stutter, Bit crush, Reverse echo | Accelerating repeats, grainier notes and swells that arrive before a sound. Each waits for particular events. |
| Loop 8s | Repeat a passage while comparing effects. Click the waveform to move the loop. |
| Still, Live, Enter 3D | See the engraving, follow the score or move through it. In 3D, drag to turn, scroll to travel or choose **Fly through**. |
| Export WAV | Save the full selected version with its active effects. Listening volume, loops and camera position do not affect the recording. |

To reproduce a piece, save the line below the player, including any effects, and use the same instrument version. Copy the **target** time from the settings. The playback clock shows the actual duration.

### Five reference renders

These settings are available in **Library**. The player generates them locally. The optional WAVs can be distributed separately as release assets.

| Piece | Seed | Target | Fracture | Pulse | Bloom | Effects |
| --- | --- | --- | --- | --- | --- | --- |
| Early Letters | `clay` | 3:24 | 64 | 54 | 50 | Off |
| Early Letters FX | `clay` | 3:24 | 64 | 54 | 50 | All three |
| Distant Letters | `thin ice` | 2:44 | 52 | 29 | 83 | Off |
| Ordinary Kingdom | `linen` | 3:24 | 91 | 79 | 44 | Off |
| Partial Maps | `sylvan` | 3:24 | 64 | 54 | 50 | Off |

The four recordings cited in reference [6] of the whitepaper correspond to the four rows with effects off. [verify.js](verify.js) contains checksums for all five.

## Inside the instrument

- [score.js](src/score.js) derives separate streams of repeatable decisions from a seed. A phrase, its reply, a cycle of chords and a drum pattern develop over eight sections. Separate streams let the rhythm change while the melodic material stays recognisable.
- [sound.js](src/sound.js) turns timed gestures into stereo samples. Eleven voice types use oscillators, filtered noise, resonators and fragments of sound already made during the piece. The renderer mixes, controls peaks and encodes the WAV.
- [effects.js](src/effects.js) marks events and captures short passages during synthesis. It can recombine them in eight ways without composing the piece again.
- [scene.js](src/scene.js) interprets the score as curves and motion. [player.js](src/player.js) coordinates the background render, Web Audio playback, comparisons, local history and export.

Palinode uses JavaScript, Canvas, a Web Worker and Web Audio. There are no sample downloads, model calls, third-party scripts, analytics or telemetry. A hosted copy needs the normal page request. A local copy works offline. The browser may store up to 24 recent settings on the same origin. Avoid private information in seeds, which also appear in exported filenames.

## Build and verify

Only these development commands need Node.js. They use built-in modules and were tested with Node.js 24. Run them from the project root.

```sh
node build.js
node test.js
node verify.js
```

The build combines the source files and the guide in `docs/Manual.html` into `docs/index.html`. The short test checks 144 scores, bundle consistency, audio, effects, visual cues and WAV encoding. The longer test renders the five complete references and compares SHA-256 hashes in memory. Neither test needs the recordings. Numerical rounding can differ across engines or platforms, so investigate any hash difference in the same runtime first.

To render from the command line, choose a new output filename. The arguments after the filename are seconds, Fracture, Pulse, Bloom and the effects number. Add 1 for Stutter, 2 for Bit crush and 4 for Reverse echo. Use 0 for a clean render.

```sh
node render.js "thin ice" example.wav 164 52 29 83 0
```

### Static hosting

The ready-built site is in `docs/`. For GitHub Pages, select branch deployment and the `/docs` folder on the release branch. The entry point is `index.html`. The manual and paper sit beside it. No build service, embedded domain or root-relative application path is required.

## Credits and licence

**Palinode Project** provided the artistic direction, philosophical premise and iterative feedback. OpenAI's ChatGPT and Codex contributed substantially to the composition algorithms, synthesis, interface, visualisation, implementation, testing, writing and release preparation. The instrument runs its own deterministic algorithms locally.

No software licence or separate terms for the documentation, artwork or reference recordings have been selected.
