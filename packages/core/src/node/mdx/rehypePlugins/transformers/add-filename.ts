import path from 'node:path';
import type { ShikiTransformer } from 'shiki';
import { getCodeBlockMetaValue } from '../../codeBlockMeta';
import { SHIKI_TRANSFORMER_ADD_FILENAME } from './constants';

export { SHIKI_TRANSFORMER_ADD_FILENAME };

export const CODE_BLOCK_ICON_THEME_SOURCE = '@rspress/core/theme';
export const INTERNAL_CODE_BLOCK_ICON_PROP = '__rspressCodeBlockIcon';

const FILENAME_ICON_MAP: Record<string, string> = {
  'package.json': 'IconCodeNode',
  'package-lock.json': 'IconCodeNode',
  '.nvmrc': 'IconCodeNode',
  '.node-version': 'IconCodeNode',
  '.npmrc': 'IconNpm',
  'pnpm-lock.yaml': 'IconPnpm',
  'pnpm-workspace.yaml': 'IconPnpm',
  '.pnpmfile.cjs': 'IconPnpm',
  'yarn.lock': 'IconYarn',
  '.yarnrc': 'IconYarn',
  '.yarnrc.yml': 'IconYarn',
  'bun.lock': 'IconBun',
  'bun.lockb': 'IconBun',
  'bunfig.toml': 'IconBun',
  'deno.json': 'IconDeno',
  'deno.jsonc': 'IconDeno',
  'deno.lock': 'IconDeno',
  'tsconfig.json': 'IconCodeTsConfig',
  'jsconfig.json': 'IconCodeTsConfig',
  dockerfile: 'IconCodeDocker',
  '.dockerignore': 'IconCodeDocker',
  'docker-compose.yml': 'IconCodeDocker',
  'docker-compose.yaml': 'IconCodeDocker',
  'compose.yml': 'IconCodeDocker',
  'compose.yaml': 'IconCodeDocker',
  '.gitignore': 'IconCodeGit',
  '.gitattributes': 'IconCodeGit',
  '.gitmodules': 'IconCodeGit',
  '.gitconfig': 'IconCodeGit',
  '.env': 'IconCodeEnv',
  'biome.json': 'IconCodeBiome',
  'biome.jsonc': 'IconCodeBiome',
  '.eslintrc': 'IconCodeEslint',
  '.eslintrc.js': 'IconCodeEslint',
  '.eslintrc.cjs': 'IconCodeEslint',
  '.eslintrc.mjs': 'IconCodeEslint',
  '.eslintrc.json': 'IconCodeEslint',
  '.eslintrc.yml': 'IconCodeEslint',
  '.eslintrc.yaml': 'IconCodeEslint',
  '.eslintignore': 'IconCodeEslint',
  '.prettierrc': 'IconCodePrettier',
  '.prettierrc.js': 'IconCodePrettier',
  '.prettierrc.cjs': 'IconCodePrettier',
  '.prettierrc.mjs': 'IconCodePrettier',
  '.prettierrc.json': 'IconCodePrettier',
  '.prettierrc.yml': 'IconCodePrettier',
  '.prettierrc.yaml': 'IconCodePrettier',
  '.prettierignore': 'IconCodePrettier',
  'go.mod': 'IconCodeGo',
  'go.sum': 'IconCodeGo',
  'pyproject.toml': 'IconCodePython',
  'requirements.txt': 'IconCodePython',
  'cargo.lock': 'IconCodeRust',
};

const FILENAME_PATTERN_ICON_LIST: Array<[RegExp, string]> = [
  [
    /^(?:rspress|rspack|rsbuild|rslib|rstest|rstack|rsdoctor)\.config\./,
    'IconCodeRstack',
  ],
  [/^(?:tsconfig|jsconfig)\..+\.json$/, 'IconCodeTsConfig'],
  [/^vite\.config\./, 'IconCodeVite'],
  [/^webpack\.config\./, 'IconCodeWebpack'],
  [/^tailwind\.config\./, 'IconCodeTailwind'],
  [/^svelte\.config\./, 'IconCodeSvelte'],
  [/^astro\.config\./, 'IconCodeAstro'],
  [/^eslint\.config\./, 'IconCodeEslint'],
  [/^prettier\.config\./, 'IconCodePrettier'],
  [/^\.env\..+$/, 'IconCodeEnv'],
  [/^dockerfile\./, 'IconCodeDocker'],
];

const EXTENSION_ICON_MAP: Record<string, string> = {
  'd.ts': 'IconCodeTypeScriptDef',
  'd.mts': 'IconCodeTypeScriptDef',
  'd.cts': 'IconCodeTypeScriptDef',
  ts: 'IconCodeTypeScript',
  mts: 'IconCodeTypeScript',
  cts: 'IconCodeTypeScript',
  js: 'IconCodeJavaScript',
  mjs: 'IconCodeJavaScript',
  cjs: 'IconCodeJavaScript',
  jsx: 'IconCodeReact',
  tsx: 'IconCodeReactTs',
  json: 'IconCodeJson',
  jsonc: 'IconCodeJson',
  json5: 'IconCodeJson',
  html: 'IconCodeHtml',
  htm: 'IconCodeHtml',
  css: 'IconCodeCss',
  scss: 'IconCodeSass',
  sass: 'IconCodeSass',
  less: 'IconCodeLess',
  md: 'IconCodeMarkdown',
  markdown: 'IconCodeMarkdown',
  mdx: 'IconCodeMdx',
  vue: 'IconCodeVue',
  svelte: 'IconCodeSvelte',
  astro: 'IconCodeAstro',
  yml: 'IconCodeYaml',
  yaml: 'IconCodeYaml',
  toml: 'IconCodeToml',
  sh: 'IconCodeShell',
  bash: 'IconCodeShell',
  zsh: 'IconCodeShell',
  fish: 'IconCodeShell',
  ps1: 'IconCodeShell',
  bat: 'IconCodeShell',
  cmd: 'IconCodeShell',
  rs: 'IconCodeRust',
  go: 'IconCodeGo',
  py: 'IconCodePython',
  pyi: 'IconCodePython',
  java: 'IconCodeJava',
  c: 'IconCodeC',
  h: 'IconCodeC',
  cpp: 'IconCodeCpp',
  cc: 'IconCodeCpp',
  cxx: 'IconCodeCpp',
  hpp: 'IconCodeCpp',
  hh: 'IconCodeCpp',
  dockerfile: 'IconCodeDocker',
  env: 'IconCodeEnv',
  svg: 'IconCodeSvg',
  graphql: 'IconCodeGraphql',
  gql: 'IconCodeGraphql',
  sql: 'IconCodeSql',
  xml: 'IconCodeXml',
};

/**
 * Resolve a built-in `@rspress/core/theme` icon export name for a filename.
 * Returns `undefined` when unrecognized so the UI layer falls back to `IconCodeFile`
 * (or a user-provided custom mapping in `codeBlockIcons`).
 */
export function resolveFilenameIconExport(
  filename: string,
): string | undefined {
  const basename = path.win32.basename(filename).toLowerCase();

  if (Object.hasOwn(FILENAME_ICON_MAP, basename)) {
    return FILENAME_ICON_MAP[basename];
  }

  for (const [pattern, iconExport] of FILENAME_PATTERN_ICON_LIST) {
    if (pattern.test(basename)) {
      return iconExport;
    }
  }

  for (
    let dot = basename.indexOf('.');
    dot !== -1;
    dot = basename.indexOf('.', dot + 1)
  ) {
    const extension = basename.slice(dot + 1);
    if (Object.hasOwn(EXTENSION_ICON_MAP, extension)) {
      return EXTENSION_ICON_MAP[extension];
    }
  }

  return undefined;
}

/**
 * @private compile-time only
 */
export function transformerAddFilename(): ShikiTransformer {
  return {
    name: SHIKI_TRANSFORMER_ADD_FILENAME,
    pre(pre) {
      const filename = getCodeBlockMetaValue(
        this.options.meta?.__raw,
        'filename',
      )?.trim();
      if (filename) {
        const iconExport = resolveFilenameIconExport(filename);
        pre.properties = {
          ...pre.properties,
          filename,
          ...(iconExport
            ? { [INTERNAL_CODE_BLOCK_ICON_PROP]: iconExport }
            : {}),
        };
      }
    },
  };
}
