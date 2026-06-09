import cds from '@sap/cds/eslint.config.mjs'
import cdsPlugin from '@sap/eslint-plugin-cds'
import tseslint from 'typescript-eslint'

export default [
  // Never lint generated output, build output, the Fiori app (own toolchain/config),
  // or the deployment artifacts (standalone CommonJS scripts run by CF buildpacks).
  { ignores: ['@cds-models/**', 'gen/**', 'dist/**', 'app/admin/**', 'deploy/**'] },

  // CAP / CDS recommended rules.
  ...cds.recommended,
  cdsPlugin.configs.recommended,

  // TypeScript rules for our own sources.
  ...tseslint.configs.recommended,
]
