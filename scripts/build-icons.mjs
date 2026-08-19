/**
 * Build the browser tab icon, Apple touch icon and social preview card from
 * public/aibt-logo.png.
 *
 *   node scripts/build-icons.mjs
 *
 * Re-run this if the logo ever changes. Outputs go to src/app/, where Next picks
 * them up by filename convention — icon.png, apple-icon.png and
 * opengraph-image.png need no registration in code.
 *
 * Note on sharp: it applies operations in its own fixed order, not the order they
 * are called, and trim runs before extract. Cropping a square out of the logo
 * therefore has to happen in two passes — trim to a buffer, read its real size,
 * then extract — otherwise the crop is measured against an already-shrunk image
 * and fails with "bad extract area".
 */
import sharp from "sharp";

const LOGO = "public/aibt-logo.png";
const NAVY = "#0b2545";

// Pass one: trim, then measure what is actually left.
const trimmed = await sharp(LOGO).trim().toBuffer();
const { width, height } = await sharp(trimmed).metadata();

/**
 * Locate the globe by finding the bounding box of its blue pixels.
 *
 * Taking a fixed fraction of the logo does not work: a square measured from the
 * left edge swallows part of the tagline underneath and clips the wordmark's first
 * letter, which is what the first attempt produced. The globe is the only strongly
 * blue element, so its extent can be measured rather than estimated — and this
 * keeps working if the logo is ever re-exported at a different size.
 */
const { data, info } = await sharp(trimmed)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

let minX = info.width;
let minY = info.height;
let maxX = -1;
let maxY = -1;

for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * info.channels;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Strongly blue: blue dominant and well clear of the greys in the tagline.
    if (b > 140 && b - r > 60 && b - g > 60) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
}

if (maxX < 0) throw new Error("Could not find the globe: no blue pixels detected");

// Crop the globe itself, padded slightly so the swoosh crossing it survives.
//
// Deliberately NOT squared here. Forcing a square crop had to grow the region to
// the longest side, which reached down into the tagline and sideways into the "A"
// of the wordmark — both appeared as debris in the icon. The square canvas is
// produced later by letterboxing this onto white, which pads rather than includes.
const globeW = maxX - minX + 1;
const globeH = maxY - minY + 1;
const pad = Math.round(Math.max(globeW, globeH) * 0.05);

const left = Math.max(0, minX - pad);
const top = Math.max(0, minY - pad);
const cropW = Math.min(info.width - left, globeW + pad * 2);
const cropH = Math.min(info.height - top, globeH + pad * 2);

console.log(
  `  globe at ${minX},${minY} (${globeW}x${globeH}) — cropping ${cropW}x${cropH} at ${left},${top}`
);

const emblem = await sharp(trimmed)
  .extract({ left, top, width: cropW, height: cropH })
  .toBuffer();

/** Square icon on white, padded so rounded masks do not clip the artwork. */
async function icon(size, out, padRatio) {
  const inner = Math.round(size * (1 - padRatio * 2));
  const art = await sharp(emblem)
    .resize(inner, inner, { fit: "contain", background: "#ffffff" })
    .toBuffer();

  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
    .composite([{ input: art, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(out);

  const m = await sharp(out).metadata();
  console.log(`  ${out}  ${m.width}x${m.height}`);
}

await icon(512, "src/app/icon.png", 0.06);
await icon(180, "src/app/apple-icon.png", 0.1);

// Social preview. 1200x630 is the frame WhatsApp, LinkedIn, X and Facebook crop
// from. The logo centred on white with a navy footer band reads as AIBT in a feed
// rather than as a bare image, and matches the site's own header treatment.
const ogLogo = await sharp(trimmed).resize(820, null, { fit: "inside" }).toBuffer();

await sharp({ create: { width: 1200, height: 630, channels: 4, background: "#ffffff" } })
  .composite([
    { input: ogLogo, gravity: "center" },
    {
      input: { create: { width: 1200, height: 14, channels: 4, background: NAVY } },
      top: 616,
      left: 0,
    },
  ])
  .png({ compressionLevel: 9 })
  .toFile("src/app/opengraph-image.png");

const om = await sharp("src/app/opengraph-image.png").metadata();
console.log(`  src/app/opengraph-image.png  ${om.width}x${om.height}`);
