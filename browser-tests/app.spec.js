// what a visitor does with hazcast, in a real browser
const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");
const { fakeServices } = require("./fake-services");

const dungun = "/?place=Dungun&region=Terengganu&country=Malaysia&district=Dungun&lat=4.77&lon=103.42";
let problems;

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await fakeServices(page);
});

test.afterEach(() => {
  expect(problems, "errors on the page").toEqual([]);
});

async function openPage(page, address = "/") {
  await page.goto(address);
  await expect(page.locator("#details-grid")).toContainText("%");
}

async function savePlaces(page) {
  await page.addInitScript(() => localStorage.setItem("hazcast-favorites", JSON.stringify([
    { name: "Kuala Lumpur", region: "Kuala Lumpur", country: "Malaysia", latitude: 3.14, longitude: 101.69 },
    { name: "London", region: "England", country: "United Kingdom", latitude: 51.51, longitude: -0.13 }
  ])));
}

test("opens with the weather for the default city", async ({ page }) => {
  await openPage(page);
  await expect(page.locator("#city-name")).toContainText("Kuala Lumpur");
  await expect(page.locator("#current-temp")).toHaveText("31");
  await expect(page.locator("#current-condition")).toHaveText("Partly cloudy");
  await expect(page.locator("#daily-list > *")).toHaveCount(7);
});

test("search shows suggestions and opens the chosen city", async ({ page }) => {
  await openPage(page);
  await page.locator("#search-input").fill("lond");
  await expect(page.locator("#suggestions")).toContainText("London");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#city-name")).toContainText("London");
  await expect(page).toHaveURL(/place=London/);
});

test("search says so when a city does not exist", async ({ page }) => {
  await openPage(page);
  await page.locator("#search-input").fill("qqqq");
  await page.keyboard.press("Enter");
  await expect(page.locator("#message")).toContainText("City not found");
  await expect(page.locator("#city-name")).toContainText("Kuala Lumpur");
});

test("suggestions stay closed after searching with enter", async ({ page }) => {
  await openPage(page);
  // a slow forecast leaves time for late suggestions to open over the page
  await page.route("https://api.open-meteo.com/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.fallback();
  });
  await page.locator("#search-input").fill("london");
  await page.keyboard.press("Enter");
  await expect(page.locator("#city-name")).toContainText("London");
  await expect(page.locator("#suggestions-panel")).toBeHidden();
});

test("air quality still arrives when a search fails", async ({ page }) => {
  let sendAir;
  const wait = new Promise((resolve) => { sendAir = resolve; });
  await page.route("https://air-quality-api.open-meteo.com/**", async (route) => {
    await wait;
    await route.fallback();
  });
  await openPage(page);
  await page.locator("#search-input").fill("qqqq");
  await page.keyboard.press("Enter");
  await expect(page.locator("#message")).toContainText("City not found");
  sendAir();
  await expect(page.locator("#air-panel")).toContainText("PM2.5");
});

test("units change and are remembered", async ({ page }) => {
  await openPage(page);
  await page.locator("#unit-f").click();
  await expect(page.locator("#current-temp")).toHaveText("88");
  await expect(page.locator("#details-grid")).toContainText("mph");

  await page.locator("#wind-unit").selectOption("kn");
  await page.locator("#pressure-unit").selectOption("inhg");
  await expect(page.locator("#details-grid")).toContainText("inHg");

  await openPage(page);
  await expect(page.locator("#current-temp")).toHaveText("88");
  await expect(page.locator("#wind-unit")).toHaveValue("kn");
  await expect(page.locator("#pressure-unit")).toHaveValue("inhg");
});

test("a malaysian warning names and marks the district", async ({ page }) => {
  await openPage(page, dungun);
  const alerts = page.locator("#alerts-block");
  await expect(alerts).toContainText("Thunderstorms Warning");
  await expect(alerts).toContainText("Names your district, Dungun.");
  await expect(alerts.locator("mark")).toHaveText("Dungun");
  await expect(page.locator("#outside-warning")).toContainText("official alert");
});

test.describe("locate me", () => {
  test.use({ geolocation: { latitude: 4.76543, longitude: 103.41234 }, permissions: ["geolocation"] });

  test("finds the district for warnings, and sends a rounded position", async ({ page }) => {
    const asked = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("http://localhost")) asked.push(request.url());
    });
    await openPage(page);
    await page.locator("#location-btn").click();
    await expect(page.locator("#city-name")).toContainText("Dungun");
    await expect(page.locator("#alerts-block")).toContainText("Names your district, Dungun");
    expect(asked.some((url) => url.includes("latitude=4.77"))).toBe(true);
    expect(asked.filter((url) => url.includes("4.76"))).toEqual([]);
  });
});

test("a place chosen while the location is being found stays open", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (found) => {
      window.findMe = () => found({ coords: { latitude: 4.77, longitude: 103.41 } });
    };
  });
  await openPage(page);
  await page.locator("#location-btn").click();
  await page.locator("#search-input").fill("lond");
  await page.locator("#suggestions button").click();
  await expect(page.locator("#city-name")).toContainText("London");
  await page.evaluate(() => window.findMe());
  await page.waitForTimeout(500);
  await expect(page.locator("#city-name")).toContainText("London");
});

test("a place saved before districts were added gets its district", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("hazcast-favorites")) return;
    localStorage.setItem("hazcast-favorites", JSON.stringify([
      { name: "Shah Alam", region: "Selangor", country: "Malaysia", latitude: 3.0833, longitude: 101.5333 }
    ]));
  });
  await openPage(page);
  await page.locator("#favorites-list .city-btn").click();
  await expect(page.locator("#city-name")).toContainText("Shah Alam");
  await expect(page).toHaveURL(/district=Petaling/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hazcast-favorites"))[0]);
  expect(saved.district).toBe("Petaling");
});

test("a place without a warning is told so", async ({ page }) => {
  await openPage(page);
  await expect(page.locator("#alerts-block")).toContainText("No active MET Malaysia warning names Kuala Lumpur");
  await expect(page.locator("#outside-warning")).toBeHidden();
});

test("a warning service that is down is not shown as no warnings", async ({ page }) => {
  await page.route("https://api.data.gov.my/**", (route) => route.fulfill({ status: 503 }));
  await openPage(page, dungun);
  await expect(page.locator("#alerts-block")).toContainText("Could not reach MET Malaysia");
});

test("bahasa melayu covers the page and is remembered", async ({ page }) => {
  await openPage(page, dungun);
  await page.locator("#language-btn").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ms");
  await expect(page.locator("#current-condition")).toHaveText("Separa berawan");
  await expect(page.locator("#alerts-block")).toContainText("Amaran Ribut Petir");
  await expect(page.locator("#alerts-block")).toContainText("Menyebut daerah anda, Dungun.");

  await openPage(page, dungun);
  await expect(page.locator("#details-title")).toHaveText("Bacaan");
  await page.locator("#language-btn").click();
  await expect(page.locator("#details-title")).toHaveText("Readings");
});

test.describe("a browser set to malay", () => {
  test.use({ locale: "ms-MY" });

  test("starts in bahasa melayu", async ({ page }) => {
    await openPage(page);
    await expect(page.locator("#details-title")).toHaveText("Bacaan");
  });
});

test.describe("a visitor whose clocks change", () => {
  test.use({ timezoneId: "America/New_York" });

  test("sees the city's own hours", async ({ page }) => {
    await openPage(page);
    // new york skips 2 am on this day, other cities do not
    expect(await page.evaluate(() => [formatHour("2026-03-08T02:00"), formatClock("2026-03-08T02:15")])).toEqual(["2 AM", "2:15 AM"]);
  });
});

test("best time outside avoids the heat and the rain", async ({ page }) => {
  await openPage(page);
  await expect(page.locator("#outside-text")).toContainText("Today, 6 PM to 10 PM");
});

test("two saved places are compared, and open when chosen", async ({ page }) => {
  await savePlaces(page);
  await openPage(page);
  await expect(page.locator("#compare-body tr")).toHaveCount(2);
  await page.locator("#compare-body").getByRole("button", { name: "London" }).click();
  await expect(page.locator("#city-name")).toContainText("London");
});

test("a place can be saved and removed", async ({ page }) => {
  await openPage(page);
  await expect(page.locator("#compare-block")).toBeHidden();
  await page.locator("#favorite-btn").click();
  await expect(page.locator("#favorites-list .city-btn")).toHaveCount(1);
  await page.locator("#favorites-list .city-remove").click();
  await expect(page.locator("#favorites-list .city-btn")).toHaveCount(0);
});

test("the last forecast is shown when the weather service is down", async ({ page }) => {
  await openPage(page);
  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#freshness")).toContainText("Saved data");
  await expect(page.locator("#current-temp")).toHaveText("31");
});

test.describe("offline", () => {
  test.use({ serviceWorkers: "allow" });

  test("the app opens with no connection", async ({ page, context }) => {
    await openPage(page);
    // the page is under the service worker's control once its files are saved
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.route((url) => url.hostname !== "localhost", (route) => route.abort());
    await page.reload();
    await expect(page.locator("#current-temp")).toHaveText("31");
    await expect(page.locator("#freshness")).toContainText("Saved data");
    // the malay words are saved too
    await page.locator("#language-btn").click();
    await expect(page.locator("#details-title")).toHaveText("Bacaan");
  });

  test("one copy of the page is saved, not one for every place", async ({ page }) => {
    await openPage(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.goto(dungun);
    await page.goto("/?place=London&country=United+Kingdom&lat=51.51&lon=-0.13");
    await page.waitForTimeout(500);
    const saved = await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0]);
      return (await cache.keys()).map((request) => request.url).filter((url) => url.includes("?"));
    });
    expect(saved).toEqual([]);
  });
});

for (const width of [320, 360, 768, 1280]) {
  for (const language of ["en", "ms"]) {
    test(`nothing is cut off at ${width} px in ${language}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript((value) => localStorage.setItem("hazcast-language", value), language);
      await savePlaces(page);
      await openPage(page, dungun);

      // the page hides sideways overflow, so measure the parts themselves.
      // the header's own box always ends at the page margin, and nothing may go past it
      const outside = await page.evaluate(() => {
        const right = (name) => document.querySelector(name).getBoundingClientRect().right;
        return [".wordmark", ".controls", ".search", ".outside", ".compare", ".unit-picks", ".footer-inner"]
          .filter((name) => right(name) > right(".masthead-inner") + 0.5);
      });
      expect(outside).toEqual([]);
    });
  }
}

for (const theme of ["light", "dark"]) {
  for (const language of ["en", "ms"]) {
    test(`no accessibility problems in ${theme} mode in ${language}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(([mode, value]) => {
        localStorage.setItem("hazcast-theme", mode);
        localStorage.setItem("hazcast-language", value);
      }, [theme, language]);
      await savePlaces(page);
      await openPage(page, dungun);
      await expect(page.locator("#outside-warning a")).toBeVisible();

      // sections below the fold are not drawn until they are near, so draw them all
      await page.addStyleTag({ content: "* { content-visibility: visible !important; }" });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
}

test("the case study has no accessibility problems", async ({ page }) => {
  await page.goto("/case-study.html");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
});
