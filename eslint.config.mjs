// @ts-check
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactPlugin from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    plugins: {
      react: reactPlugin,
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactPlugin.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      // react-hooks 7 compiler rules: each fix needs a behavioral rewrite; re-enable in #590
      'react-hooks/refs': 'off', // 7 findings
      'react-hooks/set-state-in-effect': 'off', // 9 findings
      'react-hooks/immutability': 'off', // 1 finding (split-text)
      'react-hooks/preserve-manual-memoization': 'off', // 1 finding (week-calendar-view)
      'react-hooks/incompatible-library': 'off', // 1 warning (data-table, TanStack useReactTable)
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/no-unknown-property': ['error', { ignore: ['cmdk-input-wrapper', 'cmdk-separator'] }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
    settings: {
      // eslint-plugin-react 7.37.5 'detect' calls context.getFilename (removed in eslint 10); pin until a release supports 10 (#591)
      react: { version: '19.0' },
    },
  },
  {
    ignores: [
      'dist/**',
      'storybook-static/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'node_modules/**',
      'scripts/**',
      '.worktrees/**',
      '.claude/**',
    ],
  },
)
