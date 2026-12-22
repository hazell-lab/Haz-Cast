// browser tests, run with "npm run test:browser"
// they use the chrome that is already installed, so nothing big is downloaded
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: __dirname,
  outputDir: "../test-results",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: "http://localhost:5739",
    channel: "chrome",
    locale: "en-GB",
    colorScheme: "light",
    trace: "retain-on-failure",
    // the offline test turns the service worker back on
    serviceWorkers: "block"
  },
  webServer: {
    command: "node server.js",
    url: "http://localhost:5739"
  }
});
