// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-js

import { defineConfig } from '#q-app';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hslToRgb } from './scripts/hsl-to-rgb';
import injectColorsFromEnv from './scripts/vite-plugin-colors-from-env';

export default defineConfig((ctx) => {
  const buildEnvFile = ctx.dev ? '.env.dev' : '.env.prod';

  // Quasar passes the env files only to the app code (build.env), but this
  // config and the colors plugin read them from process.env. The first file
  // that defines a variable wins, so the most specific one comes first.
  // Same file list as Quasar (which skips .env.local in CI), resolved against
  // the app dir like Quasar does, not the cwd.
  [buildEnvFile, ...(process.env.CI ? [] : ['.env.local']), '.env']
    .map((file) => ctx.appPaths.resolve.app(file))
    .filter((file) => existsSync(file))
    .forEach((file) => process.loadEnvFile(file));

  return {
    // https://v2.quasar.dev/quasar-cli-vite/prefetch-feature
    // preFetch: true,

    // app boot file (/src/boot)
    // --> boot files are part of "main.js"
    // https://v2.quasar.dev/quasar-cli-vite/boot-files
    boot: ['sentry', 'i18n', 'graphql-client', 'preload-error'],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#css
    css: ['app.scss'],

    // https://github.com/quasarframework/quasar/tree/dev/extras
    extras: [
      // 'ionicons-v4',
      // 'mdi-v7',
      // 'fontawesome-v6',
      // 'eva-icons',
      // 'themify',
      // 'line-awesome',
      // 'roboto-font-latin-ext', // this or either 'roboto-font', NEVER both!

      'roboto-font',
      'material-icons',
      'material-icons-outlined',
    ],

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#build
    build: {
      target: {
        browser: ['es2022', 'firefox115', 'chrome115', 'safari15'],
        node: 'node26',
      },

      // Quasar only provides the `@/` alias since app-vite v3
      alias: {
        src: fileURLToPath(new URL('./src', import.meta.url)),
        components: fileURLToPath(new URL('./src/components', import.meta.url)),
        layouts: fileURLToPath(new URL('./src/layouts', import.meta.url)),
        pages: fileURLToPath(new URL('./src/pages', import.meta.url)),
      },

      env: {
        clientPrefix: 'VITE_',
        file: buildEnvFile,
      },

      typescript: {
        strict: true,
        vueShim: true,
        // extendTsConfig (tsConfig) {}
      },

      // ⚠️ see redirect in App.vue before changing the router mode
      vueRouterMode: 'hash', // available values: 'hash', 'history'
      // vueRouterBase,
      // vueDevtools,
      // vueOptionsAPI: false,

      // rebuildCache: true, // rebuilds Vite/linter/etc cache on startup

      // publicPath: '/',
      // analyze: true,
      // rawDefine: {}
      // ignorePublicFolder: true,
      // minify: false,
      // polyfillModulePreload: true,
      // distDir

      // extendViteConf (viteConf) {},
      // viteVuePluginOptions: {},

      sourcemap: 'hidden', // required for prod source maps to work in Sentry

      vitePlugins: [
        [
          '@intlify/unplugin-vue-i18n/vite',
          {
            // if you want to use Vue I18n Legacy API, you need to set `compositionOnly: false`
            // compositionOnly: false,

            // if you want to use named tokens in your Vue I18n messages, such as 'Hello {name}',
            // you need to set `runtimeOnly: false`
            // runtimeOnly: false,

            ssr: ctx.modeName === 'ssr',

            // you need to set i18n resource including paths !
            include: [fileURLToPath(new URL('./src/i18n', import.meta.url))],
          },
        ],
        [
          'vite-plugin-checker',
          {
            // CI runs tsc and lint as separate steps
            enableBuild: !process.env.SKIP_BUILD_CHECKS,
            vueTsc: true,
            eslint: {
              lintCommand:
                'eslint -c ./eslint.config.js "./src*/**/*.{ts,js,mjs,cjs,vue}"',
              useFlatConfig: true,
            },
          },
          { server: false },
        ],
        injectColorsFromEnv(),
      ],
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#devServer
    devServer: {
      // https: true
      open: false, // true opens browser window automatically
      // websockets are not configured on our nginx proxy so we bypass it and
      // use the dev server directly
      hmr: { clientPort: 9200 },
    },

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#framework
    framework: {
      config: {
        dark: 'auto',
        loadingBar: {
          position: 'top',
          color: 'accent',
          size: '0.25rem',
        },
      },

      // iconSet: 'material-icons', // Quasar icon set
      // lang: 'en-US', // Quasar language pack

      // For special cases outside of where the auto-import strategy can have an impact
      // (like functional components as one of the examples),
      // you can manually specify Quasar components/directives to be available everywhere:
      //
      // components: [],
      // directives: [],

      // Quasar plugins
      plugins: [
        'LoadingBar',
        'LocalStorage',
        'SessionStorage',
        'Notify',
        'Dialog',
      ],
      cssAddon: true,
    },

    // animations: 'all', // --- includes all animations
    // https://v2.quasar.dev/options/animations
    animations: [],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#sourcefiles
    // sourceFiles: {
    //   rootComponent: 'src/App.vue',
    //   router: 'src/router/index',
    //   store: 'src/store/index',
    //   pwaRegisterServiceWorker: 'src-pwa/register-service-worker',
    //   pwaServiceWorker: 'src-pwa/custom-service-worker',
    //   pwaManifestFile: 'src-pwa/manifest.json',
    //   electronMain: 'src-electron/electron-main',
    //   electronPreload: 'src-electron/electron-preload'
    //   bexManifestFile: 'src-bex/manifest.json
    // },

    // https://v2.quasar.dev/quasar-cli-vite/developing-ssr/configuring-ssr
    ssr: {
      prodPort: 3000, // The default port that the production server should use
      // (gets superseded if process.env.PORT is specified at runtime)

      middlewares: [
        'render', // keep this as last one
      ],

      // extendPackageJson (json) {},
      // extendSSRWebserverConf (esbuildConf) {},

      // manualStoreSerialization: true,
      // manualStoreSsrContextInjection: true,
      // manualStoreHydration: true,
      // manualPostHydrationTrigger: true,

      pwa: false,

      // pwaOfflineHtmlFilename: 'offline.html', // do NOT use index.html as name!
      // will mess up SSR

      // pwaExtendGenerateSWOptions (cfg) {},
      // pwaExtendInjectManifestOptions (cfg) {}
    },

    // https://v2.quasar.dev/quasar-cli-vite/developing-pwa/configuring-pwa
    pwa: {
      workboxMode: 'GenerateSW', // 'GenerateSW' or 'InjectManifest'
      // swFilename: 'sw.js',
      // manifestFilename: 'manifest.json'
      extendPWAManifestJson(json) {
        const hue = parseInt(process.env.VITE_PRIMARY_COLOR_HUE || '');
        const saturation = parseInt(
          process.env.VITE_PRIMARY_COLOR_SATURATION || '',
        );
        const lightness = parseInt(
          process.env.VITE_PRIMARY_COLOR_LIGHTNESS || '',
        );
        const color =
          Number.isNaN(hue) ||
          Number.isNaN(saturation) ||
          Number.isNaN(lightness)
            ? undefined
            : `#${hslToRgb(hue, saturation, lightness)}`;
        json.theme_color = color || json.theme_color || '#043139';
        json.background_color = color || json.background_color || '#043139';

        json.short_name =
          process.env.VITE_ORG_ABBREVIATION || json.short_name || 'client';
        json.name = process.env.VITE_ORG || json.name;

        if (json.icons && Array.isArray(json.icons)) {
          json.icons = json.icons.map((icon) => ({
            ...icon,
            purpose: 'maskable',
          }));
        }

        return json;
      },
      // useCredentialsForManifestTag: true,
      // injectPwaMetaTags: false,
      // extendPWACustomSWConf (esbuildConf) {},
      extendPWAGenerateSWOptions(cfg) {
        cfg.globIgnores?.push('/api/*');
        cfg.navigateFallbackDenylist = [/^\/api\//];
        // A new service worker must wait until the user accepts the update
        // (see src/composables/usePwaUpdate.ts). Activating it immediately
        // purges the old precache while open tabs still lazy-load the old
        // route chunks, which silently breaks navigation.
        // See https://web.dev/articles/service-worker-lifecycle#updates
        //
        // TODO: set to false in the next release. Clients still running the
        // previous app version only reload on update and never send
        // SKIP_WAITING, so a waiting worker would never activate for them.
        // This release delivers the new usePwaUpdate.ts to them first. Until
        // then, a new worker activates right after installing, and the
        // update button only reloads. e2e/pwa-update.spec.ts covers the
        // SKIP_WAITING path once this is false.
        cfg.skipWaiting = true;
        // Only affects tabs no service worker controls yet (e.g. right after
        // the first install). Activation already moves controlled tabs over.
        cfg.clientsClaim = true;
      },
      // extendInjectManifestOptions (cfg) {}
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-cordova-apps/configuring-cordova
    cordova: {
      // noIosLegacyBuildFlag: true, // uncomment only if you know what you are doing
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-capacitor-apps/configuring-capacitor
    capacitor: {
      hideSplashscreen: true,
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-electron-apps/configuring-electron
    electron: {
      // extendElectronMainConf (esbuildConf) {},
      // extendElectronPreloadConf (esbuildConf) {},

      // extendPackageJson (json) {},

      // Electron preload scripts (if any) from /src-electron, WITHOUT file extension
      preloadScripts: ['electron-preload'],

      // specify the debugging port to use for the Electron app when running in development mode
      inspectPort: 5858,

      bundler: 'packager', // 'packager' or 'builder'

      packager: {
        // https://github.com/electron-userland/electron-packager/blob/master/docs/api.md#options
        // OS X / Mac App Store
        // appBundleId: '',
        // appCategoryType: '',
        // osxSign: '',
        // protocol: 'myapp://path',
        // Windows only
        // win32metadata: { ... }
      },

      builder: {
        // https://www.electron.build/configuration/configuration

        appId: 'breedersdb',
      },
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/developing-browser-extensions/configuring-bex
    bex: {
      // extendBexScriptsConf (esbuildConf) {},
      // extendBexManifestJson (json) {},

      /**
       * The list of extra scripts (js/ts) not in your bex manifest that you want to
       * compile and use in your browser extension. Maybe dynamic use them?
       *
       * Each entry in the list should be a relative filename to /src-bex/
       *
       * @example [ 'my-script.ts', 'sub-folder/my-other-script.js' ]
       */
      extraScripts: [],
    },
  };
});
