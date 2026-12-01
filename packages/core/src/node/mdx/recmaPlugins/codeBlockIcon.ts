import type { Plugin } from 'unified';
import {
  CODE_BLOCK_ICON_THEME_SOURCE,
  INTERNAL_CODE_BLOCK_ICON_PROP,
} from '../rehypePlugins/transformers/add-filename';

interface EstreeIdentifier {
  type: 'Identifier';
  name: string;
}

interface EstreeLiteral {
  type: 'Literal';
  value: string;
  raw?: string;
}

interface EstreeProperty {
  type: 'Property';
  method: boolean;
  shorthand: boolean;
  computed: boolean;
  kind: 'init';
  key: EstreeIdentifier | EstreeLiteral | { type: string };
  value: EstreeIdentifier | EstreeLiteral | { type: string };
}

interface EstreeObjectExpression {
  type: 'ObjectExpression';
  properties: Array<EstreeProperty | { type: string }>;
}

interface EstreeImportSpecifier {
  type: 'ImportSpecifier';
  imported: EstreeIdentifier;
  local: EstreeIdentifier;
}

interface EstreeImportDeclaration {
  type: 'ImportDeclaration';
  attributes: [];
  specifiers: EstreeImportSpecifier[];
  source: EstreeLiteral;
}

interface EstreeProgram {
  type: 'Program';
  body: unknown[];
}

function isProperty(
  node: EstreeProperty | { type: string },
): node is EstreeProperty {
  return node.type === 'Property';
}

function getPropertyKeyName(prop: EstreeProperty): string | undefined {
  if (prop.computed) {
    return undefined;
  }
  if (prop.key.type === 'Identifier' && 'name' in prop.key) {
    return prop.key.name;
  }
  if (
    prop.key.type === 'Literal' &&
    'value' in prop.key &&
    typeof prop.key.value === 'string'
  ) {
    return prop.key.value;
  }
  return undefined;
}

function createIdentifierProp(key: string, localName: string): EstreeProperty {
  return {
    type: 'Property',
    method: false,
    shorthand: false,
    computed: false,
    kind: 'init',
    key: {
      type: 'Identifier',
      name: key,
    },
    value: {
      type: 'Identifier',
      name: localName,
    },
  };
}

function walkEstree(
  node: unknown,
  onObject: (obj: EstreeObjectExpression) => void,
) {
  if (!node || typeof node !== 'object') {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      walkEstree(item, onObject);
    }
    return;
  }
  const record = node as Record<string, unknown>;
  if (record.type === 'ObjectExpression') {
    onObject(node as EstreeObjectExpression);
  }
  for (const value of Object.values(record)) {
    if (value && typeof value === 'object') {
      walkEstree(value, onObject);
    }
  }
}

export const recmaCodeBlockIcon: Plugin<[], EstreeProgram> = () => {
  return tree => {
    const iconImports = new Map<string, string>();

    const getOrAddIconIdentifier = (iconExport: string): string => {
      let localName = iconImports.get(iconExport);
      if (!localName) {
        localName = `_rpCodeIcon${iconImports.size}`;
        iconImports.set(iconExport, localName);
      }
      return localName;
    };

    walkEstree(tree, obj => {
      const markerIndex = obj.properties.findIndex(
        prop =>
          isProperty(prop) &&
          getPropertyKeyName(prop) === INTERNAL_CODE_BLOCK_ICON_PROP,
      );
      if (markerIndex === -1) {
        return;
      }

      const markerProp = obj.properties[markerIndex] as EstreeProperty;
      const hasExplicitTitleIcon = obj.properties.some(
        prop => isProperty(prop) && getPropertyKeyName(prop) === 'titleIcon',
      );

      if (
        hasExplicitTitleIcon ||
        markerProp.value.type !== 'Literal' ||
        !('value' in markerProp.value) ||
        typeof markerProp.value.value !== 'string' ||
        !markerProp.value.value
      ) {
        obj.properties.splice(markerIndex, 1);
        return;
      }

      const iconIdent = getOrAddIconIdentifier(markerProp.value.value);
      obj.properties[markerIndex] = createIdentifierProp(
        'titleIcon',
        iconIdent,
      );
    });

    if (iconImports.size > 0) {
      const specifiers: EstreeImportSpecifier[] = [];
      for (const [iconExport, localName] of iconImports) {
        specifiers.push({
          type: 'ImportSpecifier',
          imported: {
            type: 'Identifier',
            name: iconExport,
          },
          local: {
            type: 'Identifier',
            name: localName,
          },
        });
      }

      const importNode: EstreeImportDeclaration = {
        type: 'ImportDeclaration',
        attributes: [],
        specifiers,
        source: {
          type: 'Literal',
          value: CODE_BLOCK_ICON_THEME_SOURCE,
          raw: JSON.stringify(CODE_BLOCK_ICON_THEME_SOURCE),
        },
      };

      tree.body.unshift(importNode);
    }
  };
};
