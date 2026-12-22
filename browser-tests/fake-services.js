// made-up answers from the weather services,
// so the tests do not depend on the real weather, or on anyone's server

// noon in malaysia. the browser's clock is set to this
const now = new Date("2026-12-22T12:00:00+08:00");
const pad = (number) => String(number).padStart(2, "0");
const days = [22, 23, 24, 25, 26, 27, 28].map((day) => `2026-12-${day}`);

const places = [
  { name: "Kuala Lumpur", country: "Malaysia", admin1: "Kuala Lumpur", latitude: 3.1412, longitude: 101.68653 },
  { name: "Dungun", country: "Malaysia", admin1: "Terengganu", admin2: "Dungun", latitude: 4.77, longitude: 103.42 },
  { name: "Shah Alam", country: "Malaysia", admin1: "Selangor", admin2: "Petaling", latitude: 3.0833, longitude: 101.5333 },
  { name: "London", country: "United Kingdom", admin1: "England", latitude: 51.50853, longitude: -0.12574 }
];

const current = {
  time: "2026-12-22T12:00", temperature_2m: 31, relative_humidity_2m: 70, apparent_temperature: 36, is_day: 1,
  precipitation: 0, weather_code: 2, pressure_msl: 1010, wind_speed_10m: 18, wind_direction_10m: 45, wind_gusts_10m: 30,
  dew_point_2m: 25, cloud_cover: 40, visibility: 12000, uv_index: 9
};

const daily = {
  time: days,
  weather_code: days.map(() => 80),
  temperature_2m_max: days.map(() => 33),
  temperature_2m_min: days.map(() => 24),
  sunrise: days.map((day) => `${day}T07:10`),
  sunset: days.map((day) => `${day}T19:05`),
  uv_index_max: days.map(() => 10),
  precipitation_probability_max: days.map(() => 80),
  precipitation_sum: days.map(() => 6),
  daylight_duration: days.map(() => 42900)
};

// hot at noon, rain from 3 pm to 5 pm, calm from 6 pm
function getHourly() {
  const time = ["2026-12-21T21:00", "2026-12-21T22:00", "2026-12-21T23:00"]
    .concat(days.flatMap((day) => Array.from({ length: 24 }, (_, hour) => `${day}T${pad(hour)}:00`)));
  const byHour = (get) => time.map((text) => get(Number(text.slice(11, 13))));
  const wet = (hour) => hour >= 15 && hour <= 17;
  const hot = (hour) => hour >= 10 && hour <= 16;

  return {
    time,
    temperature_2m: byHour((hour) => (hot(hour) ? 32 : 26)),
    apparent_temperature: byHour((hour) => (hot(hour) ? 38 : 29)),
    precipitation_probability: byHour((hour) => (wet(hour) ? 85 : 10)),
    precipitation: byHour((hour) => (wet(hour) ? 3 : 0)),
    weather_code: byHour((hour) => (wet(hour) ? 63 : 2)),
    is_day: byHour((hour) => (hour >= 7 && hour < 19 ? 1 : 0)),
    visibility: byHour(() => 12000),
    wind_speed_10m: byHour(() => 12),
    wind_direction_10m: byHour(() => 45),
    pressure_msl: byHour(() => 1010),
    uv_index: byHour((hour) => (hour >= 11 && hour <= 14 ? 9 : 1))
  };
}

const forecast = {
  timezone: "Asia/Kuala_Lumpur",
  utc_offset_seconds: 28800,
  current,
  hourly: getHourly(),
  daily,
  minutely_15: {
    time: Array.from({ length: 12 }, (_, i) => `2026-12-22T${pad(12 + Math.floor(i / 4))}:${pad((i % 4) * 15)}`),
    precipitation: Array(12).fill(0),
    precipitation_probability: Array(12).fill(5)
  }
};

const air = {
  current: { time: "2026-12-22T12:00", us_aqi: 62, pm2_5: 17, pm10: 24, ozone: 70, nitrogen_dioxide: 12 },
  hourly: { time: forecast.hourly.time, us_aqi: forecast.hourly.time.map(() => 62) }
};

const warnings = [{
  warning_issue: { issued: "2026-12-22T11:30:00", title_bm: "Amaran Ribut Petir", title_en: "Thunderstorms Warning" },
  valid_from: "2026-12-22T11:30:00",
  valid_to: "2026-12-22T14:00:00",
  heading_en: "THUNDERSTORMS WARNING",
  text_en: "Thunderstorms, heavy rain and strong winds are expected over the state of Terengganu (Hulu Terengganu, Marang and Dungun) until 2:00 PM; Tuesday, 22 December 2026.",
  text_bm: "Ribut petir, hujan lebat dan angin kencang dijangka di negeri Terengganu (Hulu Terengganu, Marang dan Dungun) sehingga 2:00 Petang; Selasa, 22 Disember 2026.",
  instruction_en: "",
  instruction_bm: ""
}];

// answer every request that leaves the test server, and stop any that is not expected
async function fakeServices(page) {
  await page.clock.setFixedTime(now);

  await page.route((url) => url.hostname !== "localhost", (route) => {
    const url = new URL(route.request().url());
    const reply = (json) => route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });

    if (url.hostname === "api.open-meteo.com") {
      const count = url.searchParams.get("latitude").split(",").length;
      return reply(count > 1 ? Array(count).fill(forecast) : forecast);
    }
    if (url.hostname === "air-quality-api.open-meteo.com") return reply(air);
    if (url.hostname === "api.data.gov.my") return reply(warnings);
    if (url.hostname === "geocoding-api.open-meteo.com") {
      const query = url.searchParams.get("name").toLowerCase();
      const results = places.filter((place) => place.name.toLowerCase().startsWith(query));
      return reply(results.length > 0 ? { results: results.map((place, id) => ({ id, ...place })) } : {});
    }
    if (url.hostname === "api.bigdatacloud.net") {
      return reply({
        city: "Dungun", countryName: "Malaysia", principalSubdivision: "Terengganu",
        localityInfo: { administrative: [
          { adminLevel: 2, name: "Malaysia" }, { adminLevel: 4, name: "Terengganu" }, { adminLevel: 6, name: "Dungun District" }
        ] }
      });
    }
    return route.abort();
  });
}

module.exports = { fakeServices };
