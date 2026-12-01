import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Manifest } from 'material-icon-theme';
import type { ShikiTransformer } from 'shiki';
import { getCodeBlockMetaValue } from '../../codeBlockMeta';

const require = createRequire(import.meta.url);
const manifestPath = 'material-icon-theme/dist/material-icons.json';
const icons = new Map<string, string>();

function getFilenameIcon(filename: string) {
  const manifest: Required<Manifest> = require(manifestPath);
  const basename = path.win32.basename(filename).toLowerCase();
  let icon = manifest.file;
  if (Object.hasOwn(manifest.fileNames, basename)) {
    icon = manifest.fileNames[basename];
  } else {
    for (
      let dot = basename.indexOf('.');
      dot !== -1;
      dot = basename.indexOf('.', dot + 1)
    ) {
      const extension = basename.slice(dot + 1);
      if (Object.hasOwn(manifest.fileExtensions, extension)) {
        icon = manifest.fileExtensions[extension];
        break;
      }
    }
  }

  let url = icons.get(icon);
  if (!url) {
    const svg = readFileSync(
      path.resolve(
        path.dirname(require.resolve(manifestPath)),
        manifest.iconDefinitions[icon].iconPath,
      ),
    );
    url = `data:image/svg+xml;base64,${svg.toString('base64')}`;
    icons.set(icon, url);
  }
  return url;
}

export function transformerAddFilename(): ShikiTransformer {
  return {
    name: 'shiki-transformer:add-filename',
    pre(pre) {
      const filename = getCodeBlockMetaValue(
        this.options.meta?.__raw,
        'filename',
      );
      if (filename) {
        pre.properties.title = filename;
        pre.properties.titleIcon = getFilenameIcon(filename);
      }
    },
  };
}
