/**
 * Turn the supplied screenshots into shipped assets.
 *
 * Sources are ~2900px PNGs at up to 1.9MB each — fine as captures, far too
 * heavy to serve. This emits AVIF, WebP and a JPEG fallback at the widths the
 * layout actually renders, so a phone downloads a phone-sized file.
 *
 * Widths are derived from the layout, not guessed: the record's right column is
 * ~740 CSS px at the 1240px content cap, and the two-up sub-slots are half that.
 * 2x covers retina.
 *
 *   node tools/build-images.mjs
 */
import { mkdir, readdir, stat } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'originals');
const OUT = join(ROOT, 'public', 'img', 'work');

/**
 * slug -> { file, redact }
 *
 * `redact` blurs regions of the SOURCE before any variant is written, so no
 * shipped file at any width has ever contained the original pixels.
 *
 * The freight board is a live operations screen: its BL Number and Consignee
 * columns carry a real client's shipment references and customer list, and the
 * record it illustrates states "client anonymised". Column headers are left
 * legible so the screen still reads as what it is; only the data is removed.
 * Coordinates are measured against the 2879x1611 capture.
 */
const SOURCES = {
  'rainbreeze-home': { file: 'Rainbreeze.png' },
  // The Arabic and English homepages of the same build, cropped from the design
  // environment. Shown as a pair: the RTL claim in the case study is that the
  // Arabic layout is mirrored rather than translated, and one capture alone
  // cannot show that.
  // sahalgs.com, captured from the live site at full page height. The light and
  // dark captures have the same layout, so one can be wiped over the other.
  'sahal-site-desk-light': { file: 'sahal-site-desk-light.png' },
  'sahal-site-desk-dark': { file: 'sahal-site-desk-dark.png' },
  'sahal-site-phone-light': { file: 'sahal-site-phone-light.png' },
  'sahal-site-phone-dark': { file: 'sahal-site-phone-dark.png' },
  // Sahal brand case study. Supplied as a prepared asset pack at 2400 px with
  // its own alt text and captions — see the logo case study PDF. Line art on a
  // flat ground, so it survives the AVIF/WebP ladder well.
  // The ebook's own product page, captured from the live site at 2x.
  'wtpw-home': { file: 'wtpw-home.png' },
  // The sales page in both themes, for the light/dark divider.
  'wtpw-light': { file: 'wtpw-light.png' },
  'wtpw-dark': { file: 'wtpw-dark.png' },
  // The photograph from Rain Breeze's home page, for Exhibit 01.
  'rainbreeze-hero': { file: 'rb-hero.jpg' },
  'sahal-01-hero': { file: 'sahal-01-hero.png' },
  'sahal-02-evolution': { file: 'sahal-02-evolution.png' },
  'sahal-03-wordmark-construction': { file: 'sahal-03-wordmark-construction.png' },
  'sahal-04-vehicle-icons': { file: 'sahal-04-vehicle-icons.png' },
  'sahal-05-lockup-specs': { file: 'sahal-05-lockup-specs.png' },
  'sahal-06-palette': { file: 'sahal-06-palette.png' },
  'sahal-07-sizes': { file: 'sahal-07-sizes.png' },
  'rainbreeze-ar': { file: 'rainbreeze-ar.png' },
  'rainbreeze-en': { file: 'rainbreeze-en.png' },
  'khutwa-landing': { file: 'Khutwa.png' },
  'khutwa-dark': { file: 'KhutwaDarkMode.png' },
  'wafito-home': { file: 'Wafito.png' },
  'freight-board': {
    file: 'frieght system.png',
    redact: [
      { left: 585, top: 895, width: 300, height: 716 }, // BL numbers
      { left: 1098, top: 895, width: 390, height: 716 }, // consignee names
      // The client's own mark and name. Record 04 states "client anonymised";
      // leaving the brand legible would have made that line untrue on a page
      // whose whole argument is that it does not overstate.
      { left: 40, top: 28, width: 292, height: 72 },
    ],
  },
};

/** Blur the given rectangles into a copy of the source. */
async function redacted(path, regions) {
  if (!regions?.length) return sharp(path);
  const base = sharp(path);
  const { width, height } = await base.metadata();
  const patches = await Promise.all(
    regions.map(async (r) => ({
      input: await sharp(path).extract(r).blur(18).toBuffer(),
      left: r.left,
      top: r.top,
    }))
  );
  const buf = await sharp(path).composite(patches).png().toBuffer();
  console.log(`  redacted ${regions.length} region(s) of ${width}x${height}`);
  return sharp(buf);
}

const WIDTHS = [480, 740, 1000, 1480];

const exists = (p) => stat(p).then(() => true).catch(() => false);

async function main() {
  if (!(await exists(SRC))) {
    throw new Error(`No originals/ directory. Put the source screenshots in ${SRC}`);
  }
  await mkdir(OUT, { recursive: true });

  const manifest = {};
  let total = 0;

  for (const [slug, { file, redact }] of Object.entries(SOURCES)) {
    const path = join(SRC, file);
    if (!(await exists(path))) {
      console.log(`  skip ${slug} — ${file} not found`);
      continue;
    }

    const meta = await sharp(path).metadata();
    manifest[slug] = { width: meta.width, height: meta.height, ratio: +(meta.width / meta.height).toFixed(4) };
    console.log(`\n${slug}  (source ${meta.width}x${meta.height})`);

    // Redact once, then derive every variant from the redacted pixels.
    const clean = await (await redacted(path, redact)).png().toBuffer();

    for (const w of WIDTHS) {
      if (w > meta.width) continue;
      const base = sharp(clean).resize({ width: w, withoutEnlargement: true });

      // AVIF first — roughly half the bytes of WebP on flat UI screenshots.
      const a = await base.clone().avif({ quality: 62, effort: 6 }).toFile(join(OUT, `${slug}-${w}.avif`));
      const b = await base.clone().webp({ quality: 78 }).toFile(join(OUT, `${slug}-${w}.webp`));
      // mozjpeg fallback for anything that supports neither.
      const c = await base.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(join(OUT, `${slug}-${w}.jpg`));

      total += a.size + b.size + c.size;
      console.log(
        `  ${String(w).padStart(4)}px  avif ${String(Math.round(a.size / 1024)).padStart(4)}kB` +
          `  webp ${String(Math.round(b.size / 1024)).padStart(4)}kB` +
          `  jpg ${String(Math.round(c.size / 1024)).padStart(4)}kB`
      );
    }
  }

  console.log(`\ntotal emitted: ${(total / 1024 / 1024).toFixed(2)} MB across all formats and widths`);
  console.log('manifest:', JSON.stringify(manifest, null, 1));
}

main().catch((e) => {
  console.error(`\n${e.message}\n`);
  process.exitCode = 1;
});
