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

  test('shows full paths with filename-specific icons', async ({ page }) => {
    await page.goto(`http://localhost:${appPort}/filename`);
    const titles = page.locator('.rp-codeblock__title');
    await expect(titles).toHaveText([
      'formatPrice.js',
      'src/index.ts',
      'src/shared utils/index.ts',
      'config/example.unknown',
      'src/index.ts',
    ]);
    const icons = titles.locator('[aria-hidden="true"]');
    await expect(icons).toHaveCount(4);
    const backgrounds = await icons.evaluateAll(elements =>
      elements.map(element => getComputedStyle(element).backgroundImage),
    );
    expect(backgrounds[0]).toContain('data:image/svg+xml');
    expect(backgrounds[1]).toBe(backgrounds[2]);
    expect(new Set(backgrounds).size).toBe(3);
    await expect(
      titles.last().locator('.rp-codeblock__title-icon'),
    ).toHaveCount(0);
    await expect(page.locator('.rp-codeblock__content').nth(2)).toHaveClass(
      /--line-numbers/,
    );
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
