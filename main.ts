// Melody in Frame — SYMPHONY Prelude "Your Melody" presentation.
//
// A single deterministic program: it draws one 1024x1024 PNG, entry.png,
// procedurally (own rasterizer + hand-coded 5x7 bitmap font) and writes it
// to $MAKEFUN_OUTPUT_DIR (or /output). Node 22 standard library only:
// node:fs, node:path, node:zlib. No network, no randomness, no dependencies.
// Two runs produce byte-identical output.
//
// The melody shown is Bayu's own, derived exactly the way the SYMPHONY
// Prelude site (symphony-opus.pages.dev, melody.js) derives it from a wallet
// address: h = keccak-256 of the 20 raw address bytes; note i (0..7) is
// SCALE[h[i] mod 10] with SCALE = [C4,D4,E4,G4,A4,C5,D5,E5,G5,A5]; note i
// lasts 0.5 beat when h[8+i] is even, 1 beat when odd.
// For wallet 0x781E7Bc556255930a047362AA94A928f3698bb53 that gives
// notes G5, C4, A4, G5, D4, E5, G5, C5 and beats 1, 0.5, 0.5, 0.5, 1, 1,
// 0.5, 0.5 (recomputed with pycryptodome keccak-256, never hashlib.sha3_256).
//
// Melody No: Bayu is NOT registered for Prelude (PreludeRegistry
// 0xeA2FC84d8B87cB8CbCd27bda65761625BB7dB678: isRegistered = false,
// passOf = 0), so no Pass number exists. The image therefore shows the
// site's own wording for this case, verbatim:
//   "Your Melody number is assigned when you register for Prelude."
// No Melody No is invented anywhere in this entry.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
type RGB = [number, number, number];
const BG: RGB = [11, 16, 38]; // deep navy, near-black
const PANEL: RGB = [17, 25, 56]; // staff panel, a touch lighter
const PANEL_EDGE: RGB = [122, 104, 52]; // dim gold panel border
const GOLD: RGB = [201, 162, 39]; // gold accents
const GOLD_BRIGHT: RGB = [232, 199, 90]; // note heads, stems, flags
const CREAM: RGB = [245, 239, 224]; // main text
const STAFF: RGB = [198, 202, 216]; // staff lines
const DIM: RGB = [148, 156, 188]; // secondary text
const FOOT: RGB = [190, 196, 214]; // footer text

// ------------------------------------------------------------- framebuffer
const fb = new Uint8Array(W * H * 3);
(function fillBackground(): void {
  for (let i = 0; i < W * H; i++) {
    fb[i * 3] = BG[0];
    fb[i * 3 + 1] = BG[1];
    fb[i * 3 + 2] = BG[2];
  }
})();

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0];
  fb[i + 1] = c[1];
  fb[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      fb[i] = c[0];
      fb[i + 1] = c[1];
      fb[i + 2] = c[2];
      i += 3;
    }
  }
}

function strokeRect(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let dy = -ry; dy <= ry; dy++) {
    const t = 1 - (dy * dy) / (ry * ry);
    if (t < 0) continue;
    const dx = Math.floor(rx * Math.sqrt(t));
    fillRect(cx - dx, cy + dy, dx * 2 + 1, 1, c);
  }
}

// Scanline polygon fill (convex or concave, non-self-intersecting).
function fillPolygon(pts: Array<[number, number]>, c: RGB): void {
  let ymin = H;
  let ymax = 0;
  for (const p of pts) {
    if (p[1] < ymin) ymin = p[1];
    if (p[1] > ymax) ymax = p[1];
  }
  ymin = Math.max(0, ymin);
  ymax = Math.min(H - 1, ymax);
  for (let y = ymin; y <= ymax; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.ceil(xs[k]);
      const x1 = Math.floor(xs[k + 1]);
      if (x1 >= x0) fillRect(x0, y, x1 - x0 + 1, 1, c);
    }
  }
}

// ------------------------------------------------- hand-coded 5x7 bitmap font
// Every glyph is 7 rows of 5 cells ('#' = ink). Covers A-Z, a-z, 0-9 and
// the punctuation this image needs. Written from scratch for this entry.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  a: [".....", ".....", ".###.", "....#", ".####", "#...#", ".####"],
  b: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "####."],
  c: [".....", ".....", ".###.", "#....", "#....", "#....", ".###."],
  d: ["....#", "....#", ".####", "#...#", "#...#", "#...#", ".####"],
  e: [".....", ".....", ".###.", "#...#", "#####", "#....", ".###."],
  f: ["..##.", ".#..#", ".#...", "####.", ".#...", ".#...", ".#..."],
  g: [".....", ".####", "#...#", "#...#", ".####", "....#", ".###."],
  h: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "#...#"],
  i: ["..#..", ".....", ".##..", "..#..", "..#..", "..#..", ".###."],
  j: ["...#.", ".....", "..##.", "...#.", "...#.", "...#.", "##..."],
  k: ["#....", "#....", "#..#.", "#.#..", "##...", "#.#..", "#..#."],
  l: [".##..", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  m: [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
  n: [".....", ".....", "####.", "#...#", "#...#", "#...#", "#...#"],
  o: [".....", ".....", ".###.", "#...#", "#...#", "#...#", ".###."],
  p: [".....", ".....", "####.", "#...#", "#...#", "####.", "#...."],
  q: [".....", ".....", ".####", "#...#", "#...#", ".####", "....#"],
  r: [".....", ".....", "#.##.", "##..#", "#....", "#....", "#...."],
  s: [".....", ".....", ".####", "#....", ".###.", "....#", "####."],
  t: [".#...", ".#...", "####.", ".#...", ".#...", ".#...", "..##."],
  u: [".....", ".....", "#...#", "#...#", "#...#", "#..##", ".##.#"],
  v: [".....", ".....", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  w: [".....", ".....", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  x: [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  y: [".....", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
  z: [".....", ".....", "#####", "...#.", "..#..", ".#...", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "=": [".....", ".....", ".###.", ".....", ".###.", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
};

function drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const rows = FONT[ch] ?? FONT[" "];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === "#") fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function textWidth(text: string, scale: number): number {
  return text.length === 0 ? 0 : text.length * 6 * scale - scale;
}

function drawText(
  text: string,
  cx: number,
  y: number,
  scale: number,
  c: RGB,
  align: "center" | "left" = "center",
): void {
  const w = textWidth(text, scale);
  let x = align === "center" ? Math.round(cx - w / 2) : cx;
  for (const ch of text) {
    drawGlyph(ch, x, y, scale, c);
    x += 6 * scale;
  }
}

// ------------------------------------------------------------------ melody
// Verified derivation (see header): wallet
// 0x781E7Bc556255930a047362AA94A928f3698bb53.
const NOTES: string[] = ["G5", "C4", "A4", "G5", "D4", "E5", "G5", "C5"];
const BEATS: number[] = [1, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5];
const WALLET = "0x781E7Bc556255930a047362AA94A928f3698bb53";

// Diatonic step of each pitch (C4 = 0). Treble staff lines, bottom to top,
// are E4 G4 B4 D5 F5, i.e. steps 2, 4, 6, 8, 10; one step = half a line gap.
const STEP: Record<string, number> = {
  C4: 0, D4: 1, E4: 2, G4: 4, A4: 5, C5: 7, D5: 8, E5: 9, G5: 11, A5: 12,
};

// Staff geometry. Bottom line (E4) at y = 472; line gap 28 px, so one
// diatonic step is 14 px.
const STAFF_LEFT = 120;
const STAFF_RIGHT = 904;
const LINE_GAP = 28;
const BOTTOM_LINE_Y = 472;
const NOTE_X0 = 190;
const NOTE_DX = 92;

function noteY(note: string): number {
  return BOTTOM_LINE_Y - (STEP[note] - 2) * (LINE_GAP / 2);
}

function noteX(i: number): number {
  return NOTE_X0 + i * NOTE_DX;
}

// A small decorative eighth-note motif (gold head + stem + flag).
function drawMiniNote(cx: number, cy: number, s: number): void {
  fillEllipse(cx, cy, Math.round(10 * s), Math.round(7 * s), GOLD);
  const sx = cx + Math.round(9 * s);
  fillRect(sx, cy - Math.round(38 * s), Math.round(3 * s), Math.round(38 * s), GOLD);
  fillPolygon(
    [
      [sx + Math.round(3 * s), cy - Math.round(38 * s)],
      [sx + Math.round(20 * s), cy - Math.round(28 * s)],
      [sx + Math.round(20 * s), cy - Math.round(8 * s)],
      [sx + Math.round(6 * s), cy - Math.round(24 * s)],
    ],
    GOLD,
  );
}

// A small gold diamond used on the divider rules.
function drawDiamond(cx: number, cy: number, r: number): void {
  fillPolygon(
    [
      [cx, cy - r],
      [cx + r, cy],
      [cx, cy + r],
      [cx - r, cy],
    ],
    GOLD,
  );
}

// ------------------------------------------------------------------- drawing
function draw(): void {
  // Double gold frame.
  strokeRect(28, 28, 968, 968, 3, GOLD);
  strokeRect(40, 40, 944, 944, 1, PANEL_EDGE);

  // Header: wordmark, decorative notes, subtitle.
  drawText("SYMPHONY", 512, 66, 7, CREAM);
  drawMiniNote(296, 92, 1);
  drawMiniNote(728, 92, 1);
  drawText("Rhapsody No. 1", 512, 134, 3, GOLD);
  fillRect(200, 182, 624, 2, PANEL_EDGE);
  drawDiamond(512, 183, 7);

  // "Your Melody" heading + caption.
  drawText("Your Melody", 512, 206, 6, CREAM);
  drawText("Your personal eight-note melody", 512, 258, 2, DIM);

  // Staff panel: the melody is the dominant element.
  fillRect(100, 300, 824, 380, PANEL);
  strokeRect(100, 300, 824, 380, 1, PANEL_EDGE);

  // Five staff lines.
  for (let l = 0; l < 5; l++) {
    const y = BOTTOM_LINE_Y - l * LINE_GAP;
    fillRect(STAFF_LEFT, y, STAFF_RIGHT - STAFF_LEFT, 2, STAFF);
  }
  // Barlines: single at the left, light-heavy at the right.
  fillRect(STAFF_LEFT, BOTTOM_LINE_Y - 4 * LINE_GAP, 3, 4 * LINE_GAP + 2, STAFF);
  fillRect(892, BOTTOM_LINE_Y - 4 * LINE_GAP, 2, 4 * LINE_GAP + 2, STAFF);
  fillRect(898, BOTTOM_LINE_Y - 4 * LINE_GAP, 6, 4 * LINE_GAP + 2, STAFF);

  // The eight notes: filled gold heads at their true pitches, stems up,
  // flags on the 0.5-beat (eighth) notes.
  for (let i = 0; i < 8; i++) {
    const x = noteX(i);
    const y = noteY(NOTES[i]);
    // Ledger line for C4 (middle C sits one ledger line below the staff).
    if (NOTES[i] === "C4") fillRect(x - 22, y - 1, 44, 2, STAFF);
    fillEllipse(x, y, 14, 10, GOLD_BRIGHT);
    // Stem up, 64 px long.
    fillRect(x + 11, y - 64, 3, 64, GOLD_BRIGHT);
    if (BEATS[i] === 0.5) {
      const sx = x + 14;
      const sy = y - 64;
      fillPolygon(
        [
          [sx, sy],
          [sx + 24, sy + 12],
          [sx + 24, sy + 32],
          [sx + 5, sy + 14],
        ],
        GOLD_BRIGHT,
      );
    }
  }

  // Note names in large type, one under each note head.
  for (let i = 0; i < 8; i++) {
    drawText(NOTES[i], noteX(i), 560, 5, CREAM);
  }
  // Beat value under each name.
  for (let i = 0; i < 8; i++) {
    drawText(BEATS[i] === 1 ? "1" : "0.5", noteX(i), 612, 3, GOLD);
  }
  drawText("1 = quarter note  -  0.5 = eighth note", 512, 650, 2, DIM);

  // Melody No section.
  fillRect(200, 694, 624, 2, PANEL_EDGE);
  drawDiamond(512, 695, 7);
  drawText("Melody No", 512, 716, 5, CREAM);
  // The site's own wording for an unregistered wallet, verbatim.
  drawText("Your Melody number is assigned when you", 512, 772, 3, CREAM);
  drawText("register for Prelude.", 512, 802, 3, CREAM);

  // Footer: wallet + source line.
  fillRect(280, 856, 464, 1, PANEL_EDGE);
  drawText(WALLET, 512, 876, 2, FOOT);
  drawText("Open Score - every note on-chain", 512, 906, 2, GOLD);
  drawText("symphony-opus.pages.dev", 512, 932, 2, DIM);
}

// -------------------------------------------------------------- PNG encoding
const CRC_TABLE: Uint32Array = (function buildCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolour RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Raw scanlines: filter byte 0 + RGB triplets, one row at a time.
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    const rowStart = y * (1 + W * 3);
    raw[rowStart] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), rowStart + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------- main
function main(): void {
  draw();
  const png = encodePng();
  const outDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}

main();
