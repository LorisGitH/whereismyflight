import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import config from './eslint.config.ts';

const RULE = '@typescript-eslint/no-restricted-imports';

// Type-aware linting only accepts files that exist, so lint with the layer entries of the
// real config alone: the import restrictions don't need type information.
const eslint = new ESLint({
  cwd: import.meta.dirname,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ['**/*.{ts,tsx}'],
      languageOptions: { parser: tseslint.parser },
      plugins: { '@typescript-eslint': tseslint.plugin },
    },
    ...config.filter((entry) => entry.rules?.[RULE] !== undefined),
  ],
});

/** Lints `code` as if it lived at `filePath` and returns the layer violations. */
async function layerViolations(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === RULE || message.fatal)
    .map((message) => message.message);
}

const importing = (specifier: string) =>
  `import * as imported from '${specifier}';\nexport const value = imported;\n`;

describe('layer rules', () => {
  it.each([
    ['src/domain/flight.ts', '../ui/App'],
    ['src/domain/flight.ts', '../storage/database'],
    ['src/domain/flight.ts', '../server/proxy'],
    ['src/domain/flight.ts', 'react'],
    ['src/domain/flight.ts', 'node:fs'],
    ['src/storage/database.ts', '../ui/App'],
    ['src/storage/database.ts', '../server/proxy'],
    ['src/ui/Home.tsx', '../storage/database'],
    ['src/ui/Home.tsx', '../server/proxy'],
    ['src/server/proxy.ts', '../ui/App'],
    ['src/server/proxy.ts', '../storage/database'],
    ['src/server/proxy.ts', 'react'],
    ['src/app/main.tsx', '../server/proxy'],
  ])('%s may not import %s', async (filePath, specifier) => {
    const violations = await layerViolations(filePath, importing(specifier));
    expect(violations).toHaveLength(1);
    expect(violations[0]).not.toMatch(/parsing error/i);
  });

  it.each([
    ['src/storage/database.ts', '../domain/flight'],
    ['src/ui/Home.tsx', '../domain/flight'],
    ['src/server/proxy.ts', '../domain/flight'],
    ['src/server/proxy.ts', 'node:http'],
    ['src/app/main.tsx', '../storage/database'],
    ['src/app/main.tsx', '../ui/App'],
  ])('%s may import %s', async (filePath, specifier) => {
    expect(await layerViolations(filePath, importing(specifier))).toEqual([]);
  });
});
