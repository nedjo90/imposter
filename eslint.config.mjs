import cds from '@sap/cds/eslint.config.mjs'
import cdsPlugin from '@sap/eslint-plugin-cds'
import tseslint from 'typescript-eslint'

export default [
  // Never lint generated output, build output, or the Fiori app (own toolchain/config).
  { ignores: ['@cds-models/**', 'gen/**', 'dist/**', 'app/admin/**'] },

  // CAP / CDS recommended rules.
  ...cds.recommended,
  cdsPlugin.configs.recommended,

  // TypeScript rules for our own sources.
  ...tseslint.configs.recommended,
]
