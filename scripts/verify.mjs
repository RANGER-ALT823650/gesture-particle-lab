import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const targetUrl = process.env.TARGET_URL ?? 'http://127.0.0.1:5173/';
const outputDir = new URL('../output/playwright/', import.meta.url);
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });

try {
  const desktop = await inspectViewport({
    width: 1440,
    height: 900,
    screenshot: new URL('gesture-particle-desktop.png', outputDir),
  });
  const mobile = await inspectViewport({
    width: 390,
    height: 844,
    screenshot: new URL('gesture-particle-mobile.png', outputDir),
  });

  const result = { targetUrl, desktop, mobile };
  const failed = [desktop, mobile].some(
    (entry) => entry.litRatio < 0.004 || entry.motionRatio < 0.001 || entry.overlaps,
  );

  console.log(JSON.stringify(result, null, 2));

  if (failed) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}

async function inspectViewport({ width, height, screenshot }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  const firstSample = await sampleCanvas(page);
  await page.waitForTimeout(700);
  const secondSample = await sampleCanvas(page);
  await page.screenshot({ path: screenshot.pathname, fullPage: false });

  const layout = await page.evaluate(() => {
    const canvas = document.querySelector('#stage');
    const left = document.querySelector('.hud-left').getBoundingClientRect();
    const right = document.querySelector('.hud-right').getBoundingClientRect();
    const bottom = document.querySelector('.bottom-strip').getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    const panelOverlap = !(
      left.right < right.left ||
      right.right < left.left ||
      left.bottom < right.top ||
      right.bottom < left.top
    );
    const bottomHitsLeft = !(
      bottom.right < left.left ||
      left.right < bottom.left ||
      bottom.bottom < left.top ||
      left.bottom < bottom.top
    );
    const bottomHitsRight = !(
      bottom.right < right.left ||
      right.right < bottom.left ||
      bottom.bottom < right.top ||
      right.bottom < bottom.top
    );

    return {
      title: document.title,
      canvasWidth: Math.round(canvasRect.width),
      canvasHeight: Math.round(canvasRect.height),
      activePattern: document.querySelector('.pattern-button.is-active')?.textContent?.trim(),
      particleReadout: document.querySelector('#particleReadout')?.textContent?.trim(),
      panelOverlap,
      bottomOverlap: bottomHitsLeft || bottomHitsRight,
    };
  });

  await page.close();

  return {
    viewport: `${width}x${height}`,
    screenshot: screenshot.pathname,
    litRatio: secondSample.litRatio,
    motionRatio: compareSamples(firstSample.pixels, secondSample.pixels),
    overlaps: layout.panelOverlap || layout.bottomOverlap,
    errors,
    ...layout,
  };
}

async function sampleCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('#stage');
    const sample = document.createElement('canvas');
    sample.width = 96;
    sample.height = 96;
    const context = sample.getContext('2d', { willReadFrequently: true });
    context.drawImage(canvas, 0, 0, sample.width, sample.height);
    const data = context.getImageData(0, 0, sample.width, sample.height).data;
    const pixels = [];
    let lit = 0;

    for (let index = 0; index < data.length; index += 4) {
      const value = data[index] + data[index + 1] + data[index + 2];
      pixels.push(value);
      if (value > 34) {
        lit += 1;
      }
    }

    return {
      litRatio: Number((lit / pixels.length).toFixed(5)),
      pixels,
    };
  });
}

function compareSamples(first, second) {
  let changed = 0;
  for (let index = 0; index < first.length; index += 1) {
    if (Math.abs(first[index] - second[index]) > 10) {
      changed += 1;
    }
  }
  return Number((changed / first.length).toFixed(5));
}
