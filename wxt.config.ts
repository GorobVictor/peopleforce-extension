import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'PeopleForce Absence Calendar',
    description: 'View absence calendars for selected people in PeopleForce.',
    permissions: ['storage'],
    host_permissions: ['https://wtt-solutions.peopleforce.io/*'],
  },
});
