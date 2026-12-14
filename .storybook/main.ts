import path from 'node:path'
import remarkGfm from 'remark-gfm'
import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  stories: ['../stories/**/*.mdx', '../stories/**/*.stories.@(ts|tsx)'],
  staticDirs: ['../public'],
  addons: [
    {
      name: '@storybook/addon-docs',
      options: {
        mdxPluginOptions: {
          mdxCompileOptions: {
            remarkPlugins: [remarkGfm],
          },
        },
      },
    },
    '@storybook/addon-a11y',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  viteFinal: (viteConfig) => {
    viteConfig.resolve ??= {}
    viteConfig.resolve.alias = {
      ...viteConfig.resolve.alias,
      '@': path.resolve(import.meta.dirname, '../src'),
    }
    viteConfig.build = {
      ...viteConfig.build,
      target: 'esnext',
    }
    // Cold start: Vite only finds `react/jsx-dev-runtime` once the first story
    // transforms, then re-optimises and reloads the page mid-run (#403).
    // Pre-bundle it, and keep Playwright's own output dirs out of the watcher
    // (a report write logged "page reload" too).
    viteConfig.server = {
      ...viteConfig.server,
      watch: {
        ...viteConfig.server?.watch,
        ignored: [
          ...[viteConfig.server?.watch?.ignored ?? []].flat(),
          '**/playwright-report/**',
          '**/test-results/**',
          '**/coverage/**',
        ],
      },
    }
    viteConfig.optimizeDeps = {
      ...viteConfig.optimizeDeps,
      include: [...(viteConfig.optimizeDeps?.include ?? []), 'react/jsx-dev-runtime'],
      esbuildOptions: {
        ...viteConfig.optimizeDeps?.esbuildOptions,
        target: 'esnext',
      },
    }
    return viteConfig
  },
}

export default config
