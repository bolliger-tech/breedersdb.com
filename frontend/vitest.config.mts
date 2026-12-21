import { defineConfig, mergeConfig } from 'vitest/config';
import { quasarViteTestingConfig } from '@quasar/quasar-app-extension-testing-unit-vitest/config';

// https://vitest.dev/config/
export default defineConfig(async () =>
  mergeConfig(await quasarViteTestingConfig(), {
    resolve: {
      alias: [
        // quircs-wasm declares only "module", which the test resolver ignores
        { find: /^quircs-wasm$/, replacement: 'quircs-wasm/quircs_wasm.js' },
      ],
    },
    test: {
      environment: 'happy-dom',
      include: [
        // Matches vitest tests in any subfolder of 'src'
        // Matches all files with extension 'js', 'jsx', 'ts' and 'tsx'
        'src/**/*.vitest.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
      ],
    },
  }),
);
