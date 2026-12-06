// @ts-check
const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  timeout: 60000,
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  use: { viewport: { width: 1440, height: 900 }, trace: 'off' },
});
