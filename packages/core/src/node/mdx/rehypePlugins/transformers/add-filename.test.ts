import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from '@rstest/core';
import { compile } from '../../processor';

function iconData(name: string) {
  const svg = fileURLToPath(
    import.meta.resolve(`material-icon-theme/icons/${name}.svg`),
  );
  return readFileSync(svg).toString('base64');
}

function compileBlock(meta: string) {
  return compile({
    source: `~~~js ${meta}\nconst greeting = 'hello';\n~~~`,
    docDirectory: '/docs',
    filepath: '/docs/index.mdx',
    config: null,
    pluginDriver: null,
    routeService: null,
  });
}

describe('code block filename', () => {
  it.each([
    [
      "filename='src/My Folder/INDEX.TS'",
      'src/My Folder/INDEX.TS',
      'typescript',
    ],
    ['filename=src/types.d.ts', 'src/types.d.ts', 'typescript-def'],
    ['filename=`configs/package.json`', 'configs/package.json', 'nodejs'],
    ['filename=config/constructor', 'config/constructor', 'file'],
  ])('emits only the selected icon for %s', async (meta, filename, icon) => {
    const output = await compileBlock(meta);
    expect(output).toContain(`title: "${filename}"`);
    expect(output).toContain(iconData(icon));
    expect(output).not.toContain(iconData('javascript'));
    expect(output).not.toContain('material-icon-theme');
  });

  it.each(['', 'filename=""', 'title="Example filename=src/index.ts here"'])(
    'does not emit an icon for %j',
    async meta => {
      expect(await compileBlock(meta)).not.toContain('titleIcon');
    },
  );
});
