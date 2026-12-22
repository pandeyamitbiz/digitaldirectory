// Draws every app icon from mark.svg, over the same file names Flutter created.
// Needs Playwright: node tool/icons/render.js
const { chromium } = require('playwright');
const { readFileSync, readdirSync } = require('fs');
const { join, resolve } = require('path');

const app = resolve(__dirname, '../..');
const mark = readFileSync(join(__dirname, 'mark.svg'), 'utf8');
const ios = 'ios/Runner/Assets.xcassets';
const android = 'android/app/src/main/res';

/** [file, size, part of the square the mark fills, corner radius as a part of the size] */
const jobs = [
  ['web/favicon.png', 32, 0.86, 0.2],
  ['web/icons/Icon-192.png', 192, 0.72, 0.2],
  ['web/icons/Icon-512.png', 512, 0.72, 0.2],
  ['web/icons/Icon-maskable-192.png', 192, 0.56, 0],
  ['web/icons/Icon-maskable-512.png', 512, 0.56, 0],
  // Android 7 only. Later versions use drawable/ic_launcher_foreground.xml.
  ...Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }).map(
    ([density, size]) => [`${android}/mipmap-${density}/ic_launcher.png`, size, 0.72, 0.2],
  ),
  ...readdirSync(join(app, ios, 'AppIcon.appiconset'))
    .filter((name) => name.endsWith('.png'))
    .map((name) => {
      const [, points, scale] = name.match(/([\d.]+)x[\d.]+@(\d)x/);
      return [`${ios}/AppIcon.appiconset/${name}`, points * scale, 0.72, 0];
    }),
  ...[1, 2, 3].map((scale) => [
    `${ios}/LaunchImage.imageset/LaunchImage${scale === 1 ? '' : `@${scale}x`}.png`,
    120 * scale,
    1,
    null,
  ]),
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [file, size, fill, radius] of jobs) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>
      body { margin: 0; background: transparent }
      div { width: ${size}px; height: ${size}px; display: grid; place-items: center;
            background: ${radius === null ? 'transparent' : '#142D38'};
            border-radius: ${(radius ?? 0) * size}px }
      svg { width: ${size * fill}px }
    </style><div>${mark}</div>`);
    // The App Store refuses icons with transparency.
    await page.screenshot({ path: join(app, file), omitBackground: radius !== 0 });
  }
  await browser.close();
})();
