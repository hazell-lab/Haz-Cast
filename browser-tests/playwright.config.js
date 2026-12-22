// browser tests, run with "npm run test:browser"
// chrome is the one already installed. safari's engine comes from "npx playwright install webkit"
const { defineConfig, devices } = require("@playwright/test");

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
    locale: "en-GB",
    colorScheme: "light",
    trace: "retain-on-failure",
    // the offline test turns the service worker back on
    serviceWorkers: "block"
  },
  projects: [
    { name: "chrome", use: { channel: "chrome" } },
    { name: "iphone", use: { ...devices["iPhone 13"] } }
  ],
  webServer: {
    command: "node server.js",
    url: "http://localhost:5739"
  }
});
