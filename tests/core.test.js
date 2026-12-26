// tests for the pure helpers in js/weather-core.js
// run with: npm test
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const core = require("../js/weather-core.js");

test("weather codes map to names, glyphs and types", () => {
  assert.deepEqual(core.getWeatherInfo(0, true), { name: "Clear sky", glyph: "g-sun", type: "clear", level: 0, partial: false });
  assert.equal(core.getWeatherInfo(0, false).glyph, "g-moon");
  assert.equal(core.getWeatherInfo(2, true).partial, true);
  assert.equal(core.getWeatherInfo(65, true).level, 3);
  assert.equal(core.getWeatherInfo(1234, true).name, "Unknown");
});

test("temperatures convert and use a real minus sign", () => {
  assert.equal(core.convertTemp(0, "F"), 32);
  assert.equal(core.convertTemp(-40, "F"), -40);
  assert.equal(core.convertTemp(21.6, "C"), 22);
  assert.equal(core.signed(-3), "−3");
  assert.equal(core.signed(4), "4");
});

test("wind shows in the chosen unit, and follows the temperature unit until one is chosen", () => {
  assert.equal(core.formatWind(36, "kmh"), "36 km/h");
  assert.equal(core.formatWind(36, "mph"), "22 mph");
  assert.equal(core.formatWind(36, "ms"), "10 m/s");
  assert.equal(core.formatWind(37.04, "kn"), "20 kn");
  assert.equal(core.getWindUnit(null, "C"), "kmh");
  assert.equal(core.getWindUnit(null, "F"), "mph");
  assert.equal(core.getWindUnit("kn", "F"), "kn");
  assert.equal(core.getWindUnit("toString", "C"), "kmh");
});

test("pressure shows in the chosen unit, hPa by default", () => {
  assert.equal(core.formatPressure(1013.25, "hpa"), "1013 hPa");
  assert.equal(core.formatPressure(1013.25, "inhg"), "29.92 inHg");
  assert.equal(core.formatPressure(1013.25, "mmhg"), "760 mmHg");
  assert.equal(core.formatPressureChange(-2, "hpa"), "2.0");
  assert.equal(core.formatPressureChange(2, "inhg"), "0.06");
  assert.equal(core.formatPressureChange(2, "mmhg"), "1.5");
  assert.equal(core.getPressureUnit(null), "hpa");
  assert.equal(core.getPressureUnit("bad"), "hpa");
  assert.equal(core.getPressureUnit("inhg"), "inhg");
});

test("units work in older browsers that do not have Object.hasOwn", () => {
  const file = path.join(__dirname, "../js/weather-core.js");
  const context = vm.createContext({});
  vm.runInContext("delete Object.hasOwn", context);
  vm.runInContext(fs.readFileSync(file, "utf8"), context);

  assert.equal(context.HazCore.getWindUnit("kn", "C"), "kn");
  assert.equal(context.HazCore.getWindUnit(null, "F"), "mph");
  assert.equal(context.HazCore.getPressureUnit("inhg"), "inhg");
  assert.equal(context.HazCore.getPressureUnit("toString"), "hpa");
});

test("visibility and rain follow the selected temperature unit", () => {
  assert.equal(core.formatDistance(10000, "C"), "10.0 km");
  assert.equal(core.formatDistance(1609.34, "F"), "1.0 mi");
  assert.equal(core.formatRain(2.34, "C"), "2.3 mm");
  assert.equal(core.formatRain(12.6, "C"), "13 mm");
  assert.equal(core.formatRain(25.4, "F"), "1.00 in");
});

test("levels and directions", () => {
  assert.equal(core.getWindDirection(0), "N");
  assert.equal(core.getWindDirection(359), "N");
  assert.equal(core.getWindDirection(225), "SW");
  assert.equal(core.getUvLevel(2.4), "Low");
  assert.equal(core.getUvLevel(11), "Extreme");
  assert.equal(core.getVisibilityLevel(500), "Very poor");
  assert.equal(core.getVisibilityLevel(24000), "Good");
  assert.equal(core.getAqiLevel(42).name, "Good");
  assert.equal(core.getAqiLevel(160).name, "Unhealthy");
  assert.equal(core.getAqiPosition(0), 0);
  assert.ok(core.getAqiPosition(1000) <= 100);
  assert.equal(core.getPollenLevel(0.5), "None");
  assert.equal(core.getPollenLevel(250), "Very high");
});

test("text and ids", () => {
  assert.equal(core.escapeHtml(`<b a="1">'&'</b>`), "&lt;b a=&quot;1&quot;&gt;&#39;&amp;&#39;&lt;/b&gt;");
  assert.equal(core.escapeHtml(null), "");
  assert.equal(core.getCityId({ name: "Paris", region: "Texas", country: "United States" }), "paris-texas-united states");
  assert.deepEqual(core.splitUnit("12 km/h"), { value: "12", unit: "km/h" });
  assert.equal(core.isValidCity({ name: "A", latitude: 1, longitude: 2 }), true);
  assert.ok(!core.isValidCity({ name: "A", latitude: "1", longitude: 2 }));
});

test("time helpers", () => {
  assert.equal(core.localToMs("2026-01-01T00:00"), Date.UTC(2026, 0, 1));
  assert.equal(core.formatAge(20000), "just now");
  assert.equal(core.formatAge(5 * 60000), "5 min ago");
  assert.equal(core.formatAge(3 * 3600000), "3 h ago");
  assert.equal(core.formatAge(72 * 3600000), "3 days ago");
  assert.equal(core.formatDuration(12 * 3600 + 4 * 60), "12 h 4 min");
  assert.equal(core.formatDuration(12 * 3600 - 10), "12 h 0 min");
  const hours = ["2026-01-01T09:00", "2026-01-01T10:00", "2026-01-01T11:00"];
  assert.equal(core.findHourIndex("2026-01-01T10:45", hours), 1);
  assert.equal(core.findHourIndex("2026-01-02T10:45", hours), 0);
});

test("temperature colors stay inside the ramp", () => {
  assert.equal(core.tempColor(-30), "#6aa7c8");
  assert.equal(core.tempColor(50), "#c4462f");
  assert.match(core.tempColor(10), /^rgb\(\d+, \d+, \d+\)$/);
});

test("coordinates are rounded to about 1 km", () => {
  assert.equal(core.roundCoord(51.507351), 51.51);
  assert.equal(core.roundCoord(-0.127758), -0.13);
});

// 15 minute slots, the first one ends at 10:15 city time
function minutely(amounts) {
  const time = amounts.map((_, i) => {
    const date = new Date(Date.UTC(2026, 0, 1, 10, (i + 1) * 15));
    return date.toISOString().slice(0, 16);
  });
  return { time, precipitation: amounts, precipitation_probability: amounts.map((a) => (a > 0 ? 80 : 5)) };
}

const tenFive = Date.UTC(2026, 0, 1, 10, 5);

test("nowcast: dry, starting, stopping and steady", () => {
  assert.equal(core.getNowcast(minutely([0, 0, 0, 0, 0, 0, 0, 0]), tenFive).state, "dry");

  const starting = core.getNowcast(minutely([0, 0, 0.4, 1, 1, 0.5, 0, 0]), tenFive);
  assert.equal(starting.state, "starting");
  assert.equal(starting.startsAt, "2026-01-01T10:30");
  assert.equal(starting.peak, 1);

  const stopping = core.getNowcast(minutely([1, 0.6, 0.2, 0, 0, 0, 0, 0]), tenFive);
  assert.equal(stopping.state, "stopping");
  assert.equal(stopping.stopsAt, "2026-01-01T10:45");

  assert.equal(core.getNowcast(minutely([0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3]), tenFive).state, "steady");
});

test("nowcast starts at the current slot and refuses thin data", () => {
  const later = core.getNowcast(minutely([5, 0, 0, 0, 0, 0, 0, 0, 0, 0]), Date.UTC(2026, 0, 1, 10, 20));
  assert.equal(later.slots[0].from, "2026-01-01T10:15");
  assert.equal(later.slots[0].to, "2026-01-01T10:30");
  assert.equal(later.state, "dry");
  assert.equal(core.getNowcast(null, tenFive), null);
  assert.equal(core.getNowcast(minutely([0, 0]), tenFive), null);
  assert.equal(core.getNowcast(minutely([0, 0, 0, 0]), Date.UTC(2026, 0, 2)), null);
});

test("moving saved places", () => {
  assert.deepEqual(core.moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(core.moveItem(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(core.moveItem(["a", "b", "c"], 1, 9), ["a", "c", "b"]);
  assert.deepEqual(core.moveItem(["a", "b"], 5, 0), ["a", "b"]);
});

test("shareable links round trip and reject bad input", () => {
  const city = { name: "São Paulo", region: "São Paulo", country: "Brazil", latitude: -23.5475, longitude: -46.63611 };
  const query = core.placeToQuery(city);
  assert.match(query, /^\?place=/);
  assert.deepEqual(core.queryToPlace(query), { name: "São Paulo", region: "São Paulo", country: "Brazil", latitude: -23.55, longitude: -46.64 });

  assert.equal(core.queryToPlace(""), null);
  assert.equal(core.queryToPlace("?place=X&lat=abc&lon=1"), null);
  assert.equal(core.queryToPlace("?place=X&lat=95&lon=1"), null);
  assert.equal(core.queryToPlace("?lat=1&lon=1"), null);
  assert.equal(core.queryToPlace("?place=<b>x</b>&lat=1&lon=2").name, "<b>x</b>");
});

test("us alert coverage check", () => {
  assert.equal(core.isInUsCoverage(40.7, -74, "United States"), true);
  assert.equal(core.isInUsCoverage(40.7, -74, "United States of America (the)"), true);
  assert.equal(core.isInUsCoverage(51.5, -0.1, "United Kingdom"), false);
  assert.equal(core.isInUsCoverage(43.6, -79.4, "Canada"), false);
  assert.equal(core.isInUsCoverage(40.7, -74, ""), true);
});

test("each country uses its own alert service", () => {
  assert.equal(core.getAlertSource({ latitude: 3.1, longitude: 101.7, country: "Malaysia" }), "malaysia");
  assert.equal(core.getAlertSource({ latitude: 40.7, longitude: -74, country: "United States" }), "us");
  assert.equal(core.getAlertSource({ latitude: 1.35, longitude: 103.8, country: "Singapore" }), null);
});

// shaped like the real feed on 22 December 2026
const warning = (title, text, from, to) => ({
  warning_issue: { issued: "2026-12-22T09:50:00", title_en: title },
  valid_from: from || "2026-12-22T09:00:00",
  valid_to: to === undefined ? "2026-12-22T14:00:00" : to,
  heading_en: title.toUpperCase(),
  text_en: text,
  instruction_en: null
});
const storm = warning("Thunderstorms Warning", "Thunderstorms are expected over the state of Terengganu (Hulu Terengganu, Marang and Dungun) until 2:00 PM.");
const seaText = "SECTION A: FOR MALAYSIAN WATERS 1) WARNING ON STRONG WINDS over the waters of East Johor • Kelantan. 2) THUNDERSTORMS WARNING over the waters of Straits Of Melaka.";
const sea = (to) => warning("Strong Winds and Rough Seas Warning", seaText, undefined, to);
const noon = Date.parse("2026-12-22T12:00:00+08:00");
const inState = (region) => ({ name: "Somewhere", region, country: "Malaysia" });

test("malaysian states are found from the region or the name", () => {
  assert.equal(core.getMalaysianState(inState("Wilayah Persekutuan Kuala Lumpur")), "Kuala Lumpur");
  assert.equal(core.getMalaysianState(inState("Pulau Pinang")), "Penang");
  assert.equal(core.getMalaysianState({ name: "Kuala Terengganu", region: "" }), "Terengganu");
  assert.equal(core.getMalaysianState({ name: "Your location", region: "" }), null);
});

test("malaysian warnings are matched by state", () => {
  const list = [storm, sea("2026-12-22T17:00:00")];
  const events = (region) => core.getMalaysianWarnings(list, inState(region), noon).items.map((item) => item.event);

  assert.deepEqual(events("Terengganu"), ["Thunderstorms Warning"]);
  assert.deepEqual(events("Johor"), ["Strong Winds and Rough Seas Warning"]);
  assert.deepEqual(events("Selangor"), []);
  assert.deepEqual(events("Melaka"), [], "the strait is not the state");
  assert.equal(core.getMalaysianWarnings(list, inState("Selangor"), noon).elsewhere, 2);
});

test("a malaysian warning is kept when the state or the area is unclear", () => {
  const vague = warning("Heavy Rain Warning", "Heavy rain is expected in several places.");
  const peninsula = warning("Heavy Rain Warning", "Heavy rain is expected over Peninsular Malaysia.");
  const count = (list, region) => core.getMalaysianWarnings(list, inState(region), noon).items.length;

  assert.equal(count([storm, sea("2026-12-22T17:00:00")], ""), 2);
  assert.equal(count([vague], "Sabah"), 1);
  assert.equal(count([peninsula], "Perak"), 1);
  assert.equal(count([peninsula], "Sabah"), 0);
});

test("malaysian warnings use malaysian time and skip old, repeated and empty entries", () => {
  const get = (list, now) => core.getMalaysianWarnings(list, inState("Terengganu"), now).items;

  assert.equal(get([storm], noon)[0].ends, "2026-12-22T06:00:00.000Z");
  assert.equal(get([storm], Date.parse("2026-12-22T14:01:00+08:00")).length, 0);
  assert.equal(get([warning("No Advisory", "No Tropical Cyclone system is observed", null, null)], noon).length, 0);
  assert.equal(get([null, {}], noon).length, 0);

  const repeated = core.getMalaysianWarnings([sea("2026-12-22T17:00:00"), sea("2026-12-27T23:59:59")], inState("Kelantan"), noon).items;
  assert.equal(repeated.length, 1);
  assert.equal(repeated[0].ends, null);
  assert.match(repeated[0].endsNote, /several/);
});

test("the page opens a shared place, then the last search, then the default city", () => {
  const recent = [{ name: "Oslo", latitude: 59.91273, longitude: 10.74609 }];
  assert.equal(core.getStartCity("?place=Rome&lat=41.89&lon=12.48", recent).name, "Rome");
  assert.equal(core.getStartCity("", recent).name, "Oslo");
  assert.equal(core.getStartCity("", []).name, "Kuala Lumpur");
});

// runs the small script in index.html that asks for the forecast before the app has loaded
function runEarlyRequest(search, storage) {
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1])
    .find((script) => script.includes("earlyForecast"));
  const asked = [];
  const window = {};

  vm.runInNewContext(code, {
    window, URLSearchParams, AbortController,
    location: { search },
    localStorage: { getItem: (key) => storage[key] ?? null },
    fetch: (url) => {
      asked.push(url);
      return Promise.resolve();
    }
  });

  return asked;
}

test("the early forecast request is the one the app would make", () => {
  const recent = [{ name: "Oslo", latitude: 59.91273, longitude: 10.74609 }];
  const places = [
    ["", []],
    ["", recent],
    ["?place=New+York&country=United+States&lat=40.7128&lon=-74.006", recent],
    ["?place=Quito&lat=0&lon=-78.5", []],
    ["?utm_source=mail", recent]
  ];

  places.forEach(([search, saved]) => {
    const storage = saved.length ? { "hazcast-recent": JSON.stringify(saved) } : {};
    assert.deepEqual(runEarlyRequest(search, storage), [core.getForecastUrl(core.getStartCity(search, saved))]);
  });
});

test("the early forecast request stays quiet when the place is broken", () => {
  assert.deepEqual(runEarlyRequest("?place=X&lat=abc&lon=1", {}), []);
  assert.deepEqual(runEarlyRequest("", { "hazcast-recent": "not json" }), []);
});

// what the malay version needs
const words = require("../js/words.js");
const readFile = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const inMalay = (text, values) => core.fillText(words[text] || `missing: ${text}`, values);

test("every text in the app has a malay version", () => {
  const used = new Set();

  // t("...") in the code
  for (const name of ["js/script.js", "js/weather-core.js"]) {
    for (const match of readFile(name).matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)) used.add(JSON.parse(match[1]));
  }

  // marked text and labels in the page
  const page = readFile("index.html");
  const decode = (text) => text.replace(/&amp;/g, "&").trim().replace(/\s+/g, " ");
  for (const match of page.matchAll(/<[^>]*\sdata-t(?=[\s>])[^>]*>([^<]*)</g)) used.add(decode(match[1]));
  for (const match of page.matchAll(/<[^>]*\sdata-t-attr="([^"]+)"[^>]*>/g)) {
    used.add(decode(match[0].match(new RegExp(`\\s${match[1]}="([^"]*)"`))[1]));
  }

  // answers from the core helpers
  Object.keys(core.weatherCodes).forEach((code) => used.add(core.getWeatherInfo(code, true).name));
  used.add(core.getWeatherInfo(1234, true).name);
  for (let degrees = 0; degrees < 360; degrees += 45) used.add(core.getWindDirection(degrees));
  [0, 4, 6, 9, 12].forEach((uv) => used.add(core.getUvLevel(uv)));
  [500, 2000, 8000, 20000].forEach((meters) => used.add(core.getVisibilityLevel(meters)));
  [0, 10, 50, 100, 300].forEach((grains) => used.add(core.getPollenLevel(grains)));
  [20, 80, 120, 180, 250, 400].forEach((aqi) => {
    used.add(core.getAqiLevel(aqi).name);
    used.add(core.getAqiLevel(aqi).note);
  });

  assert.ok(used.size > 150, "the search for texts found too few");
  assert.deepEqual([...used].filter((text) => !words[text]), [], "texts without a malay version");
  assert.deepEqual(Object.keys(words).filter((text) => !used.has(text)), [], "malay texts nothing uses");
});

test("malay texts keep the same {parts}", () => {
  const parts = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
  Object.entries(words).forEach(([english, malay]) => assert.equal(parts(malay), parts(english), english));
});

test("the page has no text left outside the translation", () => {
  const body = readFile("index.html").split("<body>")[1]
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<script[\s\S]*?<\/script>/g, "");
  // names, units and the button that is in the other language
  const same = ["HazCast", "°C", "°F", "BM", "·", "--", "City", "km/h", "mph", "m/s", "hPa", "inHg", "mmHg", "Open-Meteo",
    "RainViewer", "US National Weather Service", "MET Malaysia", "data.gov.my", "CC BY 4.0", "GitHub", ".", "(", ",", ")."];
  const left = [...body.matchAll(/<([^>]*)>([^<]+)/g)]
    .filter((match) => !/\sdata-t(?=[\s]|$)/.test(match[1]))
    .map((match) => match[2].trim())
    .filter((text) => text && !same.includes(text));

  assert.deepEqual(left, []);
});

test("text parts are filled in and unknown ones are left alone", () => {
  assert.equal(core.fillText("{a} of {b}", { a: 0 }), "0 of {b}");
  assert.equal(core.formatAge(5 * 60000, inMalay), "5 minit lalu");
  assert.equal(core.formatDuration(43440, inMalay), "12 jam 4 minit");
});

test("a warning that names the visitor's district says so and comes first", () => {
  const list = [
    warning("Heavy Rain Warning", "Heavy rain is expected over Terengganu (Besut and Setiu)."),
    storm
  ];
  const get = (place) => core.getMalaysianWarnings(list, { region: "Terengganu", country: "Malaysia", ...place }, noon).items;

  const inDungun = get({ name: "Kerteh", district: "Dungun" });
  assert.equal(inDungun[0].event, "Thunderstorms Warning");
  assert.match(inDungun[0].area, /your district, Dungun/);
  assert.equal(inDungun[0].mark, "Dungun");
  assert.match(inDungun[1].area, /Dungun is not in its list/);

  // the name of the place is enough when it is also the district
  assert.match(get({ name: "Marang" })[0].area, /your district, Marang/);
  // without a district the app cannot say it is not listed
  assert.match(get({ name: "Somewhere" })[0].area, /Check the text/);
});

test("a warning with several parts shows the end for the visitor's own district", () => {
  // as published on 22 december 2026, shortened
  const text = "1) Thunderstorms are expected over the state of Penang (Timor Laut and Barat Daya) until 10:00 PM; Tuesday, 22 December 2026. "
    + "2) Thunderstorms are expected over the states of Kelantan (Machang and Jeli) • Terengganu (Besut and Marang) until 12:30 AM; Wednesday, 23 December 2026.";
  const first = warning("Thunderstorms Warning", text, undefined, "2026-12-22T22:00:00");
  const second = warning("Thunderstorms Warning", text, undefined, "2026-12-23T00:30:00");
  const get = (list, name, region) => core.getMalaysianWarnings(list, { name, region, country: "Malaysia" }, noon).items[0];

  const marang = get([first, second], "Marang", "Terengganu");
  assert.equal(marang.ends, "2026-12-22T16:30:00.000Z");
  assert.equal(marang.endsNote, "");
  assert.equal(get([first, second], "Barat Daya", "Penang").ends, "2026-12-22T14:00:00.000Z");
  // one time for the whole state, even when the district is not known
  assert.equal(get([first, second], "Somewhere", "Kelantan").ends, "2026-12-22T16:30:00.000Z");

  // after 10 pm it is over in penang, but not in terengganu
  const later = Date.parse("2026-12-22T22:30:00+08:00");
  const at = (name, region) => core.getMalaysianWarnings([first, second], { name, region, country: "Malaysia" }, later);
  assert.equal(at("Barat Daya", "Penang").items.length, 0);
  assert.equal(at("Barat Daya", "Penang").elsewhere, 1);
  assert.equal(at("Marang", "Terengganu").items[0].ends, "2026-12-22T16:30:00.000Z");

  // a time the feed does not have is not trusted
  const other = warning("Thunderstorms Warning", text, undefined, "2026-12-23T03:00:00");
  assert.equal(get([first, other], "Marang", "Terengganu").ends, null);
  assert.equal(get([first, other], "Marang", "Terengganu").endsNote, "several end times");

  // nor is one of two different times for the same district
  const twice = text.replace("Penang (Timor Laut and Barat Daya)", "Terengganu (Marang)");
  const pair = [first, second].map((entry) => ({ ...entry, text_en: twice }));
  assert.equal(get(pair, "Marang", "Terengganu").ends, null);
});

test("different spellings of a district match", () => {
  assert.equal(core.cleanDistrict("Daerah Johor Baharu"), core.cleanDistrict("Johor Bahru"));
  assert.equal(core.cleanDistrict("Bahagian Kuching"), "kuching");
  assert.equal(core.cleanDistrict("Temerluh"), core.cleanDistrict("Temerloh"));
  assert.notEqual(core.cleanDistrict("Kuala Nerus"), core.cleanDistrict("Kuala Terengganu"));
});

test("malay warnings use met malaysia's own malay text", () => {
  const malay = {
    ...storm,
    warning_issue: { ...storm.warning_issue, title_bm: "Amaran Ribut Petir" },
    text_bm: "Ribut petir dijangka di negeri Terengganu (Hulu Terengganu, Marang dan Dungun)."
  };
  const place = { name: "Marang", region: "Terengganu", country: "Malaysia" };
  const [item] = core.getMalaysianWarnings([malay], place, noon, "ms", inMalay).items;

  assert.equal(item.event, "Amaran Ribut Petir");
  assert.equal(item.language, "ms");
  assert.match(item.description, /dijangka/);
  assert.equal(item.area, "Menyebut daerah anda, Marang.");

  // english text is better than nothing
  const [fallback] = core.getMalaysianWarnings([storm], place, noon, "ms", inMalay).items;
  assert.equal(fallback.event, "Thunderstorms Warning");
  assert.equal(fallback.language, "en");
});

test("share links keep the district", () => {
  const place = { name: "Shah Alam", region: "Selangor", country: "Malaysia", district: "Petaling", latitude: 3.07, longitude: 101.52 };
  assert.deepEqual(core.getStartCity(core.placeToQuery(place), []), place);
});

// two days of calm, mild hours to change in each test
function makeHours(changes = {}) {
  const time = [];
  for (const day of ["2026-12-22", "2026-12-23"]) {
    for (let hour = 0; hour < 24; hour++) time.push(`${day}T${String(hour).padStart(2, "0")}:00`);
  }
  const fill = (value) => time.map(() => value);
  const hourly = {
    time, apparent_temperature: fill(27), uv_index: fill(1), precipitation_probability: fill(5),
    precipitation: fill(0), weather_code: fill(1), wind_speed_10m: fill(8)
  };
  Object.entries(changes).forEach(([name, values]) => Object.entries(values).forEach(([i, value]) => { hourly[name][i] = value; }));
  return hourly;
}

test("best time outside skips the night and the bad hours", () => {
  // hot from 11 to 16, rain from 17, asked at 9 in the morning
  const heat = Object.fromEntries([11, 12, 13, 14, 15, 16].map((i) => [i, 40]));
  const rain = Object.fromEntries([17, 18, 19, 20, 21, 22].map((i) => [i, 80]));
  const hours = core.getOutsideHours(makeHours({ apparent_temperature: heat, precipitation_probability: rain }), null, 9);

  assert.ok(hours.every((hour) => hour.time.slice(11, 13) >= "06" && hour.time.slice(11, 13) < "22"));
  assert.deepEqual(hours.find((hour) => hour.index === 12).reasons, ["heat"]);

  const best = core.getBestOutside(hours);
  assert.equal(best.level, 0);
  assert.equal(best.hours[0].time, "2026-12-23T06:00");
  assert.equal(best.hours.length, 3);
});

test("rain is counted in the hour it falls", () => {
  // the value at 15:00 is the rain between 14:00 and 15:00
  const hours = core.getOutsideHours(makeHours({ precipitation: { 15: 9 } }), null, 9);
  assert.equal(hours.find((hour) => hour.index === 14).level, 3);
  assert.equal(hours.find((hour) => hour.index === 13).level, 0);
});

test("storms, cold, strong sun and poor air are never called good", () => {
  const level = (changes, air) => core.getOutsideHours(makeHours(changes), air, 9)[0].level;
  assert.equal(level({ weather_code: { 9: 95 } }), 3);
  assert.equal(level({ apparent_temperature: { 9: -20 } }), 3);
  assert.equal(level({ uv_index: { 9: 11 } }), 3);
  assert.equal(level({ wind_speed_10m: { 9: 45 } }), 2);
  assert.equal(level({}, { time: ["2026-12-22T09:00"], us_aqi: [160] }), 2);
  assert.equal(level({}), 0);
});

test("a whole day of rain is narrowed to the driest three hours", () => {
  const wet = Object.fromEntries(Array.from({ length: 48 }, (_, i) => [i, 90]));
  const get = (chances) => core.getBestOutside(core.getOutsideHours(makeHours({ precipitation_probability: { ...wet, ...chances } }), null, 6));

  const best = get({ 13: 75, 14: 75, 15: 75, 16: 75 });
  assert.equal(best.level, 2);
  // the rain at 16:00 fell in the hour before it, so 13:00 to 16:00 is the dry side
  assert.deepEqual(best.hours.map((hour) => hour.time.slice(11, 13)), ["13", "14", "15"]);

  // a good day is not narrowed
  assert.equal(core.getBestOutside(core.getOutsideHours(makeHours(), null, 6)).hours.length, 16);
});

test("best time outside gives nothing for older saved forecasts", () => {
  const old = makeHours();
  delete old.uv_index;
  assert.equal(core.getOutsideHours(old, null, 9), null);
  assert.equal(core.getBestOutside(null), null);
  assert.equal(core.getBestOutside([]), null);
});

test("saved places are asked for together", () => {
  const url = new URL(core.getPlacesUrl([{ latitude: 3.14, longitude: 101.69 }, { latitude: 5.33, longitude: 103.14 }]));
  assert.equal(url.searchParams.get("latitude"), "3.14,5.33");
  assert.equal(url.searchParams.get("longitude"), "101.69,103.14");
});

test("a rain warning ends on the day given for your own part", () => {
  // a real warning from 26 december 2026
  const text = "CONTINUOUS RAIN WARNING (ALERT) I) Continuous rain is expected to occur over the states of Terengganu • Pahang (Kuantan, Pekan and Rompin) • Johor (Mersing and Kota Tinggi) until Sunday, 27 December 2026. II) Continuous rain is expected to occur over the state of Sarawak: Samarahan, Serian, Kuching, Betong (Pusa and Kabong), Sri Aman (Lingga and Pantu) within the period of Monday, 28 December 2026 until Tuesday, 29 December 2026.";
  const list = ["2026-12-27T23:59:59", "2026-12-29T23:59:59"].map((end) => ({
    warning_issue: { issued: "2026-12-26T14:00:00", title_en: "Continuous Rain Warning" }, valid_to: end, heading_en: "CONTINUOUS RAIN WARNING (ALERT)", text_en: text
  }));
  const read = (name, region, time) => core.getMalaysianWarnings(list, { name, region, country: "Malaysia", district: name }, Date.parse(time)).items;

  const [kuantan] = read("Kuantan", "Pahang", "2026-12-26T21:00:00+08:00");
  assert.equal(kuantan.area, "Names your district, Kuantan.");
  assert.equal(kuantan.ends, "2026-12-27T15:59:59.000Z");
  assert.equal(kuantan.endsNote, "");
  assert.equal(kuantan.description.split("\n").length, 3);

  assert.equal(read("Kuching", "Sarawak", "2026-12-26T21:00:00+08:00")[0].ends, "2026-12-29T15:59:59.000Z");
  // over on the east coast, still on in sarawak
  assert.equal(read("Kuantan", "Pahang", "2026-12-28T09:00:00+08:00").length, 0);
  assert.equal(read("Kuching", "Sarawak", "2026-12-28T09:00:00+08:00").length, 1);
});

test("sarawak lists its districts after a colon", () => {
  // two real warnings from 26 december 2026
  const storm = {
    warning_issue: { issued: "2026-12-26T21:00:00", title_en: "Thunderstorms Warning" }, valid_to: "2026-12-26T23:00:00", heading_en: "THUNDERSTORMS WARNING",
    text_en: "Thunderstorms, heavy rain and strong winds are expected over the states of Perak (Batang Padang and Hulu Perak) • Pahang (Jerantut, Lipis and Cameron Highlands) • Sarawak: Samarahan, Serian, Kuching, Kapit (Bukit Mabong, Song and Belaga) until 11:00 PM; Saturday, 26 December 2026."
  };
  const rain = {
    warning_issue: { issued: "2026-12-26T14:00:00", title_en: "Continuous Rain Warning" }, valid_to: "2026-12-29T23:59:59", heading_en: "CONTINUOUS RAIN WARNING (ALERT)",
    text_en: "I) Continuous rain is expected to occur over the states of Terengganu until Sunday, 27 December 2026. II) Continuous rain is expected to occur over the state of Sarawak: Samarahan, Serian, Kuching, Betong (Pusa and Kabong), Sri Aman (Lingga and Pantu) within the period of Monday, 28 December 2026 until Tuesday, 29 December 2026."
  };
  const read = (warning, name, district, region = "Sarawak") => core.getMalaysianWarnings(
    [warning], { name, region, country: "Malaysia", district }, Date.parse("2026-12-26T21:30:00+08:00")
  ).items[0];

  const kuching = read(storm, "Kuching", "Kuching");
  assert.equal(kuching.area, "Names your district, Kuching.");
  assert.equal(kuching.mark, "Kuching");
  assert.equal(kuching.ends, "2026-12-26T15:00:00.000Z");
  assert.equal(read(storm, "Belaga", "Belaga").area, "Names your district, Belaga.");
  assert.equal(read(storm, "Kapit", "Kapit").area, "Names parts of Kapit. Check the text for the exact area.");
  assert.equal(read(storm, "Miri", "Miri").area, "Names parts of Sarawak, but Miri is not in its list of districts.");
  // the lists in brackets still work next to it
  assert.equal(read(storm, "Lipis", "Lipis", "Pahang").area, "Names your district, Lipis.");

  assert.equal(read(rain, "Samarahan", "Samarahan").area, "Names your district, Samarahan.");
  assert.equal(read(rain, "Lingga", "Sri Aman").area, "Names your district, Lingga.");
  assert.equal(read(rain, "Sri Aman", "Sri Aman").ends, "2026-12-29T15:59:59.000Z");
});

test("a warning with several levels shows the one for your district", () => {
  // a real warning from 26 december 2026, 10:10 pm
  const text = "SECTION A: CONTINUOUS RAIN WARNING (DANGER) Continuous torrential rain is expected to occur over the state of Pahang (Kuantan) until Sunday, 27 December 2026. SECTION B: CONTINUOUS RAIN WARNING (SEVERE) Continuous heavy rain is expected to occur over the states of Terengganu (Dungun and Kemaman) • Pahang (Pekan) until Sunday, 27 December 2026. SECTION C: CONTINUOUS RAIN WARNING (ALERT) I) Continuous rain is expected to occur over the states of Terengganu (Hulu Terengganu, Besut, Setiu, Kuala Nerus, Kuala Terengganu, Marang and Kemaman) • Pahang (Jerantut, Rompin and Maran) • Johor (Mersing and Kota Tinggi) until Sunday, 27 December 2026. II) Continuous rain is expected to occur over the state of Sarawak: Samarahan, Serian, Kuching, Betong (Pusa and Kabong), Sri Aman (Lingga and Pantu) within the period of Monday, 28 December 2026 until Tuesday, 29 December 2026.";
  const malayText = "SEKSYEN A: AMARAN HUJAN BERTERUSAN (BAHAYA) Hujan sangat lebat berterusan dijangka berlaku di negeri Pahang (Kuantan) sehingga Ahad, 27 Disember 2026. SEKSYEN B: AMARAN HUJAN BERTERUSAN (BURUK) Hujan lebat berterusan dijangka berlaku di negeri Terengganu (Dungun dan Kemaman) • Pahang (Pekan) sehingga Ahad, 27 Disember 2026. SEKSYEN C: AMARAN HUJAN BERTERUSAN (WASPADA) I) Hujan berterusan dijangka berlaku di negeri Terengganu (Hulu Terengganu, Besut, Setiu, Kuala Nerus, Kuala Terengganu, Marang dan Kemaman) • Pahang (Jerantut, Rompin dan Maran) • Johor (Mersing dan Kota Tinggi) sehingga Ahad, 27 Disember 2026. II) Hujan berterusan dijangka berlaku di negeri Sarawak: Samarahan, Serian, Kuching, Betong (Pusa dan Kabong), Sri Aman (Lingga dan Pantu) dalam tempoh Isnin, 28 Disember 2026 sehingga Selasa, 29 Disember 2026.";
  const list = ["2026-12-27T23:59:59", "2026-12-29T23:59:59"].map((end) => ({
    warning_issue: { issued: "2026-12-26T22:10:00", title_en: "Continuous Rain Warning", title_bm: "Amaran Hujan Berterusan" },
    valid_to: end, heading_en: "CONTINUOUS RAIN WARNING (DANGER)", text_en: text, text_bm: malayText
  }));
  const read = (name, region, language) => core.getMalaysianWarnings(
    list, { name, region, country: "Malaysia", district: name }, Date.parse("2026-12-26T22:30:00+08:00"), language
  ).items[0];

  const kuantan = read("Kuantan", "Pahang");
  assert.equal(kuantan.headline, "CONTINUOUS RAIN WARNING (DANGER)");
  assert.equal(kuantan.severity, "severe");
  assert.equal(kuantan.ends, "2026-12-27T15:59:59.000Z");
  assert.equal(read("Kuantan", "Pahang", "ms").headline, "AMARAN HUJAN BERTERUSAN (BAHAYA)");

  // named at two levels, so the worse one counts
  assert.equal(read("Kemaman", "Terengganu").headline, "CONTINUOUS RAIN WARNING (SEVERE)");
  // the danger is on the other side of the sea
  assert.equal(read("Kuching", "Sarawak").headline, "CONTINUOUS RAIN WARNING (ALERT)");
  assert.equal(read("Kuching", "Sarawak").severity, "");
  assert.equal(read("Kuching", "Sarawak").ends, "2026-12-29T15:59:59.000Z");
  // not in a list, so no level is claimed for it
  assert.equal(read("Bentong", "Pahang").headline, "");
});
