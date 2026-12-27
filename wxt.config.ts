import { resolve } from 'node:path';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: '.',
  hooks: {
    // Ship the GPL text inside the package, as the license asks.
    'build:publicAssets': (_wxt, files) => {
      files.push({ absoluteSrc: resolve('LICENSE'), relativeDest: 'LICENSE.txt' });
    },
  },
  manifest: ({ browser }) => ({
    name: 'Monkeytype Themes for Google Docs™',
    description:
      'Monkeytype color themes for Google Docs. Unofficial: not affiliated with Google or Monkeytype.',
    permissions: ['storage'],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'google-docs-monkeytype-themes@hualberty',
          // First version that knows the data collection setting below.
          strict_min_version: '140.0',
          // Firefox asks every new add-on to declare what data it collects: none.
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
});
