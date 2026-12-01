import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Manifest } from 'material-icon-theme';
import type { ShikiTransformer } from 'shiki';
import { slash } from '../../../utils';
import { getCodeBlockMetaValue } from '../../codeBlockMeta';
import { SHIKI_TRANSFORMER_ADD_FILENAME } from './constants';

export { SHIKI_TRANSFORMER_ADD_FILENAME };

export const CODE_BLOCK_ICONS_ALIAS = '@rspress/code-block-icons';
export const INTERNAL_CODE_BLOCK_ICON_PROP = '__rspressCodeBlockIcon';

export interface ResolvedFilenameIcon {
  dark: string;
  light?: string;
}

interface IconManifestState {
  manifest: Manifest;
  distDir: string;
  iconsDir: string;
}

const require = createRequire(import.meta.url);
let cachedManifestState: IconManifestState | undefined;
const resolvedSvgCache = new Map<string, string | null>();

function getManifestState(): IconManifestState {
  if (!cachedManifestState) {
    const pkgDir = path.dirname(
      require.resolve('material-icon-theme/package.json'),
    );
    const { generateManifest } = require('material-icon-theme') as {
      generateManifest: () => Manifest;
    };
    cachedManifestState = {
      manifest: generateManifest(),
      distDir: path.join(pkgDir, 'dist'),
      iconsDir: path.join(pkgDir, 'icons'),
    };
  }
  return cachedManifestState;
}

function getOwnValue(
  record: Record<string, string> | undefined,
  key: string,
): string | undefined {
  if (record && Object.hasOwn(record, key)) {
    return record[key];
  }
  return undefined;
}

function resolveIconSvg(
  iconName: string | undefined,
  state: IconManifestState,
): string | undefined {
  if (!iconName) {
    return undefined;
  }

  const cached = resolvedSvgCache.get(iconName);
  if (cached !== undefined) {
    return cached ?? undefined;
  }

  const iconDef =
    state.manifest.iconDefinitions &&
    Object.hasOwn(state.manifest.iconDefinitions, iconName)
      ? state.manifest.iconDefinitions[iconName]
      : undefined;

  if (!iconDef?.iconPath) {
    resolvedSvgCache.set(iconName, null);
    return undefined;
  }

  const resolvedPath = path.resolve(state.distDir, iconDef.iconPath);
  const relativePath = path.relative(state.iconsDir, resolvedPath);

  if (
    relativePath.startsWith('..') ||
    path.isAbsolute(relativePath) ||
    !existsSync(resolvedPath)
  ) {
    resolvedSvgCache.set(iconName, null);
    return undefined;
  }

  const normalized = slash(relativePath);
  resolvedSvgCache.set(iconName, normalized);
  return normalized;
}

export function resolveFilenameIcon(filename: string): ResolvedFilenameIcon {
  const state = getManifestState();
  const { manifest } = state;
  const basename = path.win32.basename(filename).toLowerCase();

  let darkIconName: string | undefined;
  let lightIconName: string | undefined;

  const exactMatch = getOwnValue(manifest.fileNames, basename);
  if (exactMatch) {
    darkIconName = exactMatch;
    lightIconName = getOwnValue(manifest.light?.fileNames, basename);
  } else {
    for (
      let dot = basename.indexOf('.');
      dot !== -1;
      dot = basename.indexOf('.', dot + 1)
    ) {
      const extension = basename.slice(dot + 1);
      const extMatch = getOwnValue(manifest.fileExtensions, extension);
      if (extMatch) {
        darkIconName = extMatch;
        lightIconName = getOwnValue(manifest.light?.fileExtensions, extension);
        break;
      }
    }
  }

  if (!darkIconName) {
    darkIconName = manifest.file;
    lightIconName = manifest.light?.file;
  }

  const fallbackSvg = resolveIconSvg(manifest.file, state) ?? 'file.svg';
  const darkSvg = resolveIconSvg(darkIconName, state) ?? fallbackSvg;
  const lightSvg = resolveIconSvg(lightIconName, state);

  if (lightSvg && lightSvg !== darkSvg) {
    return {
      dark: darkSvg,
      light: lightSvg,
    };
  }

  return {
    dark: darkSvg,
  };
}

export function encodeCodeBlockIcon(icon: ResolvedFilenameIcon): string {
  return icon.light ? `${icon.light}|${icon.dark}` : icon.dark;
}

export function decodeCodeBlockIcon(
  encoded: string,
): ResolvedFilenameIcon | undefined {
  if (!encoded) {
    return undefined;
  }
  const separatorIndex = encoded.indexOf('|');
  if (separatorIndex === -1) {
    return { dark: encoded };
  }
  const light = encoded.slice(0, separatorIndex);
  const dark = encoded.slice(separatorIndex + 1);
  if (!dark) {
    return undefined;
  }
  return light && light !== dark ? { light, dark } : { dark };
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
        pre.properties = {
          ...pre.properties,
          title: filename,
          [INTERNAL_CODE_BLOCK_ICON_PROP]: encodeCodeBlockIcon(
            resolveFilenameIcon(filename),
          ),
        };
      }
    },
  };
}
