import pluginVue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'
import sonarjs from 'eslint-plugin-sonarjs'
import boundaries from 'eslint-plugin-boundaries'

export default [
  {
    ignores: [
      'dist/**',
      'dist-ssr/**',
      'node_modules/**',
      'src-tauri/**',
      '.agents/**',
      'src/vite-env.d.ts',
      'playwright-report/**',
      'test-results/**',
      'coverage/**',
      'e2e/**',
      'playwright.config.ts',
    ],
  },
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  sonarjs.configs.recommended,

  // Global Clean Code & SonarJS rules for TS and Vue
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: {
      boundaries,
    },
    settings: {
      'import/resolver': {
        node: {
          extensions: ['.ts', '.js', '.vue', '.json'],
        },
      },
      'boundaries/include': ['src/**/*.{ts,vue}'],
      'boundaries/files': [
        { pattern: 'src/(App.vue|main.ts)', category: 'app' },
        { pattern: 'src/domains/*/store.ts', category: 'domain-store' },
      ],
      'boundaries/elements': [
        { type: 'router', pattern: 'src/router/**' },
        { type: 'view', pattern: 'src/views/**' },
        { type: 'shared', pattern: 'src/shared/**' },
        { type: 'core', pattern: 'src/core/**' },
        {
          type: 'domain-public',
          pattern: 'src/domains/*/(api|select|autocomplete|project_repos|project_links|settings_tab|dashboard_widget|list|components|composables)/**',
          capture: ['domain', 'slice'],
        },
        {
          type: 'domain',
          pattern: 'src/domains/*',
          capture: ['domain'],
        },
      ],
    },
    rules: {
      // Architecture Boundaries
      'boundaries/no-unknown-files': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: ['shared', 'core'] } },
              allow: { to: { element: { type: ['shared', 'core'] } } },
            },
            {
              from: { element: { type: ['domain', 'domain-public'] } },
              allow: [
                { to: { element: { type: ['shared', 'core', 'domain-public'] } } },
                { to: { file: { categories: 'domain-store' } } },
                {
                  to: {
                    element: {
                      type: ['domain', 'domain-public'],
                      captured: { domain: '{{ from.element.captured.domain }}' },
                    },
                  },
                },
              ],
            },
            {
              from: { element: { type: 'view' } },
              allow: [
                { to: { element: { type: ['shared', 'core', 'domain', 'domain-public'] } } },
                { to: { file: { categories: 'domain-store' } } },
              ],
            },
            {
              from: { element: { type: 'router' } },
              allow: { to: { element: { type: ['view', 'shared', 'core'] } } },
            },
            {
              from: { file: { categories: 'app' } },
              allow: [
                {
                  to: {
                    element: {
                      type: ['router', 'view', 'shared', 'core', 'domain', 'domain-public'],
                    },
                  },
                },
                { to: { file: { categories: ['app', 'domain-store'] } } },
              ],
            },
          ],
        },
      ],

      // Sonar Cognitive Complexity & Maintainability
      'sonarjs/cognitive-complexity': ['error', 15],
      'sonarjs/no-duplicate-string': ['error', { threshold: 4 }],
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-collapsible-if': 'error',
      'sonarjs/no-nested-conditional': 'error',
      'sonarjs/todo-tag': 'off',

      // Clean Code & Flow Control
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-lines-per-function': [
        'error',
        { max: 75, skipBlankLines: true, skipComments: true, IIFEs: true },
      ],
      'no-nested-ternary': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],

      // Strict TypeScript
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  // Hard File Size Limit for TypeScript files (150 LOC without blanks/comments)
  {
    files: ['src/**/*.ts'],
    rules: {
      'max-lines': [
        'error',
        { max: 150, skipBlankLines: true, skipComments: true },
      ],
    },
  },

  // Hard File Size Limit & Parser for Vue SFCs (200 LOC without blanks/comments)
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
    rules: {
      'max-lines': [
        'error',
        { max: 200, skipBlankLines: true, skipComments: true },
      ],
      'vue/max-lines': 'off',
      'vue/multi-word-component-names': 'off',
    },
  },
]
