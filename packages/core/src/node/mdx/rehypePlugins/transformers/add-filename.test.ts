import { describe, expect, it } from '@rstest/core';
import { compile } from '../../processor';
import {
  CODE_BLOCK_ICON_THEME_SOURCE,
  INTERNAL_CODE_BLOCK_ICON_PROP,
  resolveFilenameIconExport,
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
      'IconCodeTypeScript',
    ],
    ['filename=src/types.d.ts', 'src/types.d.ts', 'IconCodeTypeScriptDef'],
    ['filename=`configs/package.json`', 'configs/package.json', 'IconCodeNode'],
    ['filename=rspress.config.ts', 'rspress.config.ts', 'IconCodeRstack'],
    ['filename=pnpm-workspace.yaml', 'pnpm-workspace.yaml', 'IconPnpm'],
    ['filename=Cargo.toml', 'Cargo.toml', 'IconCodeToml'],
  ])(
    'emits a tree-shakeable theme icon import for %s',
    async (meta, filename, iconExport) => {
      const output = await compileBlock(meta);
      expect(output).toContain(`filename: "${filename}"`);
      expect(output).toContain(
        `import {${iconExport} as _rpCodeIcon0} from "${CODE_BLOCK_ICON_THEME_SOURCE}";`,
      );
      expect(output).toContain('titleIcon: _rpCodeIcon0');
      expect(output).not.toContain('data:image/svg+xml');
      expect(output).not.toContain(INTERNAL_CODE_BLOCK_ICON_PROP);
      expect(output).not.toContain('IconCodeJavaScript');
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
        /import \{IconCodeTypeScript as _rpCodeIcon0\} from "@rspress\/core\/theme";/g,
      ) ?? [];
    expect(imports).toHaveLength(1);
    const titleIcons = output.match(/titleIcon: _rpCodeIcon0/g) ?? [];
    expect(titleIcons).toHaveLength(2);
  });

  it('omits compile-time titleIcon for unknown filenames so the UI layer falls back to IconCodeFile', async () => {
    const output = await compileBlock('filename=config/constructor');
    expect(output).toContain('filename: "config/constructor"');
    expect(output).not.toContain('titleIcon');
    expect(output).not.toContain('_rpCodeIcon');
    expect(output).not.toContain(INTERNAL_CODE_BLOCK_ICON_PROP);
  });

  it('resolves exact filename and pattern icons accurately', () => {
    expect(resolveFilenameIconExport('pyproject.toml')).toBe('IconCodePython');
    expect(resolveFilenameIconExport('Cargo.toml')).toBe('IconCodeToml');
    expect(resolveFilenameIconExport('tsconfig.app.json')).toBe(
      'IconCodeTsConfig',
    );
    expect(resolveFilenameIconExport('docker-compose.yml')).toBe(
      'IconCodeDocker',
    );
    expect(resolveFilenameIconExport('config/example.unknown')).toBeUndefined();
  });

  it.each([
    '',
    'filename=""',
    'filename="   "',
    'title="Example filename=src/index.ts here"',
  ])('does not emit filename or icon for %j', async meta => {
    const output = await compileBlock(meta);
    expect(output).not.toContain('filename:');
    expect(output).not.toContain('titleIcon');
    expect(output).not.toContain('_rpCodeIcon');
    expect(output).not.toContain(INTERNAL_CODE_BLOCK_ICON_PROP);
  });

  it('preserves title when filename is whitespace-only', async () => {
    const output = await compileBlock('title="Fallback" filename="   "');
    expect(output).toContain('title: "Fallback"');
    expect(output).not.toContain('filename:');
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
    expect(output).not.toContain('filename:');
    expect(output).not.toContain('titleIcon');
    expect(output).not.toContain('_rpCodeIcon');
  });
});
