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
    // #590 part 2: after #614 and #608 merge
    files: [
      'src/components/ui/week-calendar-view/**',
      'src/components/ui/calendar-event-chip/**',
      'stories/ui/week-calendar-view.stories.tsx',
      'src/components/ui/data-table/**',
    ],
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/incompatible-library': 'off',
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
