// Full-duration regression check. No downloads, recordings or packages needed.
"use strict";
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const compose = require("./src/score");
const { perform, wav24 } = require("./src/sound");
const { markEffects, treat, mixEffects } = require("./src/effects");

// Hashes of the complete 48 kHz, 24-bit stereo reference WAVs, including dither.
const references = [
  ["clay", 204, 64, 54, 50, [
    [0, "47001822247114a668a59fedfd9c5405f27a5a9de60e54b725bc860293810a86"],
    [7, "4314671bb1ad53f1b8da5264e1910acba40b815cc1b185b91199d9856d0c5e6a"]
  ]],
  ["thin ice", 164, 52, 29, 83, [[0, "bac8cb7564e6e7849bbd4414a661ab22d87e48edc789220efa3143acccecdd22"]]],
  ["linen", 204, 91, 79, 44, [[0, "f929c8fcd0473d9911c42d8f447d5fa819d4afdbc2019ec1ed2eb3c8f8f250eb"]]],
  ["sylvan", 204, 64, 54, 50, [[0, "1746bbd8641bc837cf7ef0ef4c5dbf380ad47209a3fe64f77dbb0ab2f72ca43c"]]]
];

function check([seed, seconds, fracture, pulse, bloom, mixes]) {
  const score = markEffects(compose({ seed, seconds, fracture, pulse, bloom }));
  const master = perform(score, undefined, treat);
  for (const [mask, expected] of mixes) {
    const audio = mixEffects(master, mask);
    assert(audio.left.every(Number.isFinite) && audio.right.every(Number.isFinite));
    const hash = createHash("sha256").update(new Uint8Array(wav24(audio))).digest("hex");
    assert.equal(hash, expected, score.title + " FX" + mask + " differs from the reference render");
    console.log(score.title, "FX" + mask, hash);
  }
}
references.forEach(check);
