import type { KnipConfig } from 'knip';

export default {
  include: ['files', 'exports', 'types'],
  entry: [
    // The router imports these pages with template strings, which knip cannot
    // resolve. Pages with any other name must be imported with a literal path.
    'src/pages/*/{AddAttributionPage,AnalyzeIndexPage,AnalyzePage,IndexPage,AddModal,EditModal,ViewModal}.vue',
    // Playwright finds it with a regex in `testMatch`, which knip does not
    // evaluate.
    'e2e/auth.setup.ts',
    // Vite loads it by its file name.
    'postcss.config.js',
    'vitest.config.mts',
  ],
  // Knip executes the config files of vitest. This one starts Quasar several
  // times, and its log output hides the report. As an entry, it is only parsed.
  vitest: { config: [] },
  // Vue components export their `Props` type by convention. Knip cannot limit
  // this option to Vue files.
  ignoreExportsUsedInFile: { interface: true, type: true },
} satisfies KnipConfig;
