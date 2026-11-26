import { defineConfig } from 'wxt';
import { resolve } from 'node:path';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  dev: { server: { port: 43127 } },
  webExt: {
    chromiumProfile: resolve('.output/vscode-chromium-profile'),
    keepProfileChanges: true,
    startUrls: ['https://wtt-solutions.peopleforce.io/'],
    ...(process.platform === 'darwin' ? { binaries: { edge: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' } } : {}),
  },
  manifest: {
    name: 'PeopleForce Absence Calendar',
    description: 'View absence calendars for selected people in PeopleForce.',
    permissions: ['storage'],
    host_permissions: ['https://wtt-solutions.peopleforce.io/*'],
  },
});
