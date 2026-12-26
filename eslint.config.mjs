import next from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import jsxA11y from 'eslint-plugin-jsx-a11y'

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  ...next,
  ...nextTs,
  // The Next config already registers the plugin, so only its strict rules are added here.
  { files: ['**/*.{ts,tsx}'], rules: jsxA11y.flatConfigs.strict.rules },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // useChange((_: void) => ...) marks a change that needs no input.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Login and logout load a new page on purpose, so data of the last person leaves the memory.
      '@next/next/no-location-assign-relative-destination': 'off',
    },
  },
  {
    // On a phone the table is shown as blocks, and then browsers forget its built-in roles.
    files: ['components/ui/table.tsx'],
    rules: { 'jsx-a11y/no-redundant-roles': 'off', 'jsx-a11y/no-interactive-element-to-noninteractive-role': 'off' },
  },
]

export default config
