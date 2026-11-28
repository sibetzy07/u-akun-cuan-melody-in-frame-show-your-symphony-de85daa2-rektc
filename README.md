[![make.fun · u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![rank](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/sibetzy07/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2-rektc/rank.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)
[![reward](https://make.fun/badge/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2/sibetzy07/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2-rektc/reward.svg)](https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2?utm_source=github&utm_medium=readme&utm_campaign=u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2)

Play the bounty: https://make.fun/bounty/u-akun-cuan-melody-in-frame-show-your-symphony-de85daa2

# Melody in Frame — Show Your SYMPHONY Prelude Notes

A single deterministic program (`main.ts`, Node 22 standard library only)
that draws one 1024×1024 image of Bayu's **Your Melody** section from
SYMPHONY Prelude and writes it to `entry.png`.

## The melody

SYMPHONY Prelude derives "Your Melody" from a wallet address alone:
`h = keccak-256` of the 20 raw address bytes; note `i` is
`SCALE[h[i] mod 10]` with `SCALE = [C4, D4, E4, G4, A4, C5, D5, E5, G5, A5]`;
note `i` lasts 0.5 beat when `h[8+i]` is even, 1 beat when odd.

For wallet `0x781E7Bc556255930a047362AA94A928f3698bb53` that gives:

- **Notes:** G5, C4, A4, G5, D4, E5, G5, C5
- **Beats:** 1, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5

(Recomputed in-session with pycryptodome keccak-256 — never
`hashlib.sha3_256`, which is the wrong hash.)

## Melody No

Bayu is **not** registered for Prelude (PreludeRegistry
`0xeA2FC84d8B87cB8CbCd27bda65761625BB7dB678`: `isRegistered = false`,
`passOf = 0`), so no Pass number exists and none is invented. The image
shows the site's own wording for this case, verbatim:

> Your Melody number is assigned when you register for Prelude.

## The image

An elegant dark orchestral frame — deep navy, gold accents — with the
SYMPHONY wordmark, a five-line staff carrying the eight notes at their
true pitches (filled gold heads, stems up, flags on the eighth notes),
the note names in large type with their beat values underneath, then the
Melody No line, and the wallet in the footer. Everything is drawn
procedurally by `main.ts` with its own rasterizer and a hand-coded 5×7
bitmap font; no image assets, no network, no randomness — two runs
produce byte-identical output.

## Run

```sh
node main.ts            # writes entry.png to /output
MAKEFUN_OUTPUT_DIR=out node main.ts   # or to a directory of your choice
```

## Files

- `main.ts` — the whole entry: rasterizer, font, staff layout, PNG encoder
- `README.md` — this file
- `LICENSE` — MIT

## License

MIT — see `LICENSE`.
