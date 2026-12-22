import js from '@eslint/js';
import type { Linter } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Layering: `domain` is pure and depends on nothing else in `src`;
 * `storage`, `ui` and `server` may depend on `domain` only; `app` is the
 * composition root of the web app and wires everything but `server`.
 */
const restrictImports = (
  forbidden: { group: string[]; message: string }[],
): Linter.RulesRecord => ({
  '@typescript-eslint/no-restricted-imports': [
    'error',
    {
      patterns: forbidden.map((pattern) => ({
        ...pattern,
        caseSensitive: true,
      })),
    },
  ],
});

const layer = (name: string) => [`**/${name}`, `**/${name}/**`];

export default defineConfig(
  globalIgnores(['dist', 'coverage']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      // `const { omitted: _, ...rest } = value` is the idiomatic way to drop a field.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/server/**'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/server/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: restrictImports([
      {
        group: [
          ...layer('ui'),
          ...layer('storage'),
          ...layer('server'),
          ...layer('app'),
        ],
        message:
          'Domain code must not depend on the UI, storage, server or app layers.',
      },
      {
        group: [
          'react',
          'react-*',
          'react/**',
          'i18next',
          'react-i18next',
          'dexie',
          'node:*',
        ],
        message:
          'Domain code must stay free of UI, storage and Node libraries.',
      },
    ]),
  },
  {
    files: ['src/storage/**/*.ts'],
    rules: restrictImports([
      {
        group: [...layer('ui'), ...layer('server'), ...layer('app')],
        message: 'Storage code may depend on the domain layer only.',
      },
    ]),
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: restrictImports([
      {
        group: [
          ...layer('storage'),
          ...layer('server'),
          ...layer('app'),
          'dexie',
        ],
        message:
          'UI code reaches storage through domain interfaces wired in the app layer.',
      },
    ]),
  },
  {
    files: ['src/server/**/*.ts'],
    rules: restrictImports([
      {
        group: [...layer('ui'), ...layer('storage'), ...layer('app')],
        message: 'Server code may depend on the domain layer only.',
      },
      {
        group: ['react', 'react-*', 'react/**', 'i18next', 'dexie'],
        message: 'Server code must stay free of UI and storage libraries.',
      },
    ]),
  },
  {
    files: ['src/app/**/*.{ts,tsx}'],
    rules: restrictImports([
      {
        group: layer('server'),
        message:
          'The web app talks to the Proxy over HTTP, never by importing it.',
      },
    ]),
  },
  prettier,
);
