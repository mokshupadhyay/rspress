import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@e2e/test';
import {
  getPort,
  killProcess,
  runBuildCommand,
  runPreviewCommand,
} from '../../utils/runCommands';

test.describe('Shiki code blocks', async () => {
  let appPort: number;
  let app: unknown;
  test.beforeAll(async () => {
    const appDir = import.meta.dirname;
    appPort = await getPort();
    await runBuildCommand(appDir);
    app = await runPreviewCommand(appDir, appPort);
  });

  test.afterAll(async () => {
    if (app) {
      await killProcess(app);
    }
  });

  test('should render shiki code block successfully', async ({ page }) => {
    await page.goto(`http://localhost:${appPort}`, {
      waitUntil: 'networkidle',
    });
    const shikiDoms = page.locator('.rp-codeblock__content');
    await expect(shikiDoms).toHaveCount(7);

    await expect(shikiDoms.first().locator('.line.diff.remove')).toHaveCount(1);
    await expect(shikiDoms.first().locator('.line.diff.add')).toHaveCount(1);
    await expect(shikiDoms.nth(2).locator('.line.error')).toHaveCount(1);
    await expect(shikiDoms.nth(2).locator('.line.warning')).toHaveCount(1);
    await expect(shikiDoms.nth(3).locator('.line.focused')).toHaveCount(1);
    await expect(shikiDoms.nth(4).locator('.line.highlighted')).toHaveCount(3);

    await expect(shikiDoms.nth(6).locator('.highlighted-word')).toHaveText(
      'highlighted',
    );

    await expect(shikiDoms.nth(6).locator('.highlighted-word')).toHaveCSS(
      'background-color',
      'rgba(59, 130, 246, 0.1)',
    );

    const firstShikiDom = shikiDoms.first();

    expect(
      await firstShikiDom
        .locator('code')
        .evaluate(node =>
          node.computedStyleMap().get('white-space')?.toString(),
        ),
    ).toBe('pre');

    await firstShikiDom.locator('button[title="Toggle code wrap"]').click();
    expect(
      await firstShikiDom
        .locator('code')
        .evaluate(node =>
          node.computedStyleMap().get('white-space')?.toString(),
        ),
    ).toBe('pre-wrap');
  });

  test('langAlias', async ({ page }) => {
    await page.goto(`http://localhost:${appPort}/langAlias`, {
      waitUntil: 'networkidle',
    });
    const shikiDoms = page.locator('.rp-codeblock__content');
    await expect(shikiDoms).toHaveCount(1);
  });

  test('shows full paths with filename-specific tree-shakeable icons', async ({
    page,
  }) => {
    await page.goto(`http://localhost:${appPort}/filename`, {
      waitUntil: 'networkidle',
    });
    const titles = page.locator('.rp-codeblock__title');
    await expect(titles).toHaveText([
      'formatPrice.js',
      'src/index.ts',
      'src/shared utils/index.ts',
      'Cargo.toml',
      'config/example.unknown',
      'src/index.ts',
    ]);

    // Single-variant icons share deduplicated static SVG URLs (no inline base64).
    const jsIcon = titles.nth(0).locator('.rp-codeblock__title-icon img');
    const tsIcon1 = titles.nth(1).locator('.rp-codeblock__title-icon img');
    const tsIcon2 = titles.nth(2).locator('.rp-codeblock__title-icon img');
    const unknownIcon = titles.nth(4).locator('.rp-codeblock__title-icon img');

    const [jsSrc, tsSrc1, tsSrc2, unknownSrc] = await Promise.all([
      jsIcon.getAttribute('src'),
      tsIcon1.getAttribute('src'),
      tsIcon2.getAttribute('src'),
      unknownIcon.getAttribute('src'),
    ]);
    expect(jsSrc).toMatch(/\/static\/svg\/javascript\.[a-f0-9]+\.svg$/);
    expect(tsSrc1).toMatch(/\/static\/svg\/typescript\.[a-f0-9]+\.svg$/);
    expect(tsSrc1).toBe(tsSrc2);
    expect(unknownSrc).toMatch(/\/static\/svg\/file\.[a-f0-9]+\.svg$/);
    expect(new Set([jsSrc, tsSrc1, unknownSrc]).size).toBe(3);

    const loadedStates = await titles
      .locator('.rp-codeblock__title-icon img')
      .evaluateAll(imgs =>
        imgs.map(img => {
          const el = img as HTMLImageElement;
          return el.complete && el.naturalWidth > 0;
        }),
      );
    expect(loadedStates.every(Boolean)).toBe(true);

    // Dual-variant icons switch cleanly between light and dark themes.
    const tomlLight = titles.nth(3).locator('.rp-codeblock__title-icon--light');
    const tomlDark = titles.nth(3).locator('.rp-codeblock__title-icon--dark');
    await expect(tomlLight).toBeVisible();
    await expect(tomlDark).toBeHidden();
    expect(await tomlLight.locator('img').getAttribute('src')).toMatch(
      /\/static\/svg\/toml_light\.[a-f0-9]+\.svg$/,
    );
    expect(await tomlDark.locator('img').getAttribute('src')).toMatch(
      /\/static\/svg\/toml\.[a-f0-9]+\.svg$/,
    );

    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(tomlLight).toBeHidden();
    await expect(tomlDark).toBeVisible();

    // Plain title without filename renders no icon.
    await expect(
      titles.last().locator('.rp-codeblock__title-icon'),
    ).toHaveCount(0);
    await expect(page.locator('.rp-codeblock__content').nth(2)).toHaveClass(
      /--line-numbers/,
    );

    // Verify build output tree-shaking and zero inline base64 icon duplication.
    const buildDir = path.join(import.meta.dirname, 'doc_build');
    const emittedSvgs = readdirSync(
      path.join(buildDir, 'static', 'svg'),
    ).sort();
    expect(emittedSvgs).toHaveLength(5);
    expect(emittedSvgs.some(f => f.startsWith('javascript.'))).toBe(true);
    expect(emittedSvgs.some(f => f.startsWith('typescript.'))).toBe(true);
    expect(emittedSvgs.some(f => f.startsWith('toml_light.'))).toBe(true);
    expect(emittedSvgs.some(f => f.startsWith('toml.'))).toBe(true);
    expect(emittedSvgs.some(f => f.startsWith('file.'))).toBe(true);

    const filenameHtml = readFileSync(
      path.join(buildDir, 'filename.html'),
      'utf-8',
    );
    expect(filenameHtml).not.toContain('data:image/svg+xml');
  });

  test('should support lineNumbers and wrapCode meta attributes', async ({
    page,
  }) => {
    await page.goto(`http://localhost:${appPort}/metaAttributes`, {
      waitUntil: 'networkidle',
    });

    // First code block has lineNumbers meta - check if lineNumbers property is set
    const codeBlockWithLineNumbers = page
      .locator('.rp-codeblock__content')
      .first();
    await expect(codeBlockWithLineNumbers).toHaveClass(
      /rp-codeblock__content--line-numbers/,
    );
    await expect(codeBlockWithLineNumbers).not.toHaveClass(
      /rp-codeblock__content--wrap-code/,
    );

    // Second code block has no meta - check if no extra class is applied
    const codeBlockWithoutBoth = page.locator('.rp-codeblock__content').nth(1);
    await expect(codeBlockWithoutBoth).not.toHaveClass(
      /rp-codeblock__content--line-numbers/,
    );
    await expect(codeBlockWithoutBoth).not.toHaveClass(
      /rp-codeblock__content--wrap-code/,
    );

    // Third code block has wrapCode meta - check if wrapCode property is set and wrapping is applied
    const codeBlockWithWrap = page.locator('.rp-codeblock__content').nth(2);
    await expect(codeBlockWithWrap).not.toHaveClass(
      /rp-codeblock__content--line-numbers/,
    );
    await expect(codeBlockWithWrap).toHaveClass(
      /rp-codeblock__content--wrap-code/,
    );

    // Fifth code block has both attributes
    const codeBlockWithBoth = page.locator('.rp-codeblock__content').nth(4);
    await expect(codeBlockWithBoth).toHaveClass(
      /rp-codeblock__content--line-numbers/,
    );
    await expect(codeBlockWithBoth).toHaveClass(
      /rp-codeblock__content--wrap-code/,
    );
  });
});
