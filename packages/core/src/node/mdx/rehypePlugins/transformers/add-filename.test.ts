import { describe, expect, it } from '@rstest/core';
import { compile } from '../../processor';
import {
  CODE_BLOCK_ICONS_ALIAS,
  INTERNAL_CODE_BLOCK_ICON_PROP,
  resolveFilenameIcon,
  SHIKI_TRANSFORMER_ADD_FILENAME,
} from './add-filename';

function compileSource(
  source: string,
  config: Parameters<typeof compile>[0]['config'] = null,
) {
  return compile({
    source,
    docDirectory: '/docs',
    filepath: '/docs/index.mdx',
    config,
    pluginDriver: null,
    routeService: null,
  });
}

function compileBlock(meta: string) {
  return compileSource(`~~~js ${meta}\nconst greeting = 'hello';\n~~~`);
}

describe('code block filename', () => {
  it.each([
    [
      "filename='src/My Folder/INDEX.TS'",
      'src/My Folder/INDEX.TS',
      'typescript.svg',
    ],
    ['filename=src/types.d.ts', 'src/types.d.ts', 'typescript-def.svg'],
    ['filename=`configs/package.json`', 'configs/package.json', 'nodejs.svg'],
    ['filename=rspress.config.ts', 'rspress.config.ts', 'rstack.svg'],
    ['filename=config/constructor', 'config/constructor', 'file.svg'],
  ])(
    'emits a tree-shakeable SVG URL import for %s',
    async (meta, filename, iconFile) => {
      const output = await compileBlock(meta);
      expect(output).toContain(`title: "${filename}"`);
      expect(output).toContain(
        `import _rpCodeIcon0 from "${CODE_BLOCK_ICONS_ALIAS}/${iconFile}?url";`,
      );
      expect(output).toContain('titleIcon: _rpCodeIcon0');
      expect(output).not.toContain('data:image/svg+xml');
      expect(output).not.toContain(INTERNAL_CODE_BLOCK_ICON_PROP);
      expect(output).not.toContain('javascript.svg');
      expect(output).not.toContain('material-icon-theme');
    },
  );

  it('deduplicates repeated icon imports within the same file', async () => {
    const output = await compileSource(`
\`\`\`ts filename="src/a.ts"
export const a = 1;
\`\`\`

\`\`\`ts filename="src/b.ts"
export const b = 2;
\`\`\`
`);
    const imports =
      output.match(
        /import _rpCodeIcon\d+ from "@rspress\/code-block-icons\/typescript\.svg\?url";/g,
      ) ?? [];
    expect(imports).toHaveLength(1);
    const titleIcons = output.match(/titleIcon: _rpCodeIcon0/g) ?? [];
    expect(titleIcons).toHaveLength(2);
  });

  it('emits light and dark icons when the manifest defines a light variant', async () => {
    const output = await compileBlock('filename="Cargo.toml"');
    expect(output).toContain('title: "Cargo.toml"');
    expect(output).toContain(
      `import _rpCodeIcon0 from "${CODE_BLOCK_ICONS_ALIAS}/toml_light.svg?url";`,
    );
    expect(output).toContain(
      `import _rpCodeIcon1 from "${CODE_BLOCK_ICONS_ALIAS}/toml.svg?url";`,
    );
    expect(output).toContain('light: _rpCodeIcon0');
    expect(output).toContain('dark: _rpCodeIcon1');
  });

  it('does not mix exact filename matches with unrelated light extension matches', () => {
    expect(resolveFilenameIcon('pyproject.toml')).toEqual({
      dark: 'python-misc.svg',
    });
    expect(resolveFilenameIcon('Cargo.toml')).toEqual({
      dark: 'toml.svg',
      light: 'toml_light.svg',
    });
    expect(resolveFilenameIcon('next.config.ts')).toEqual({
      dark: 'next.svg',
      light: 'next_light.svg',
    });
  });

  it.each([
    '',
    'filename=""',
    'filename="   "',
    'title="Example filename=src/index.ts here"',
  ])('does not emit an icon for %j', async meta => {
    const output = await compileBlock(meta);
    expect(output).not.toContain('titleIcon');
    expect(output).not.toContain(CODE_BLOCK_ICONS_ALIAS);
    expect(output).not.toContain(INTERNAL_CODE_BLOCK_ICON_PROP);
  });

  it('preserves title when filename is whitespace-only', async () => {
    const output = await compileBlock('title="Fallback" filename="   "');
    expect(output).toContain('title: "Fallback"');
    expect(output).not.toContain('titleIcon');
  });

  it('allows overriding or disabling via SHIKI_TRANSFORMER_ADD_FILENAME', async () => {
    const output = await compileSource(
      '```ts filename="src/index.ts" title="Keep Title"\nconst a = 1;\n```',
      {
        markdown: {
          shiki: {
            transformers: [
              {
                name: SHIKI_TRANSFORMER_ADD_FILENAME,
              },
            ],
          },
        },
      },
    );
    expect(output).toContain('title: "Keep Title"');
    expect(output).not.toContain('titleIcon');
    expect(output).not.toContain(CODE_BLOCK_ICONS_ALIAS);
  });
});
