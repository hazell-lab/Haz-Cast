// hazcast core: pure helpers with no page access, shared by the app and the tests
(function (root) {
  // weather codes from open-meteo
  // glyph names match the svg symbols in index.html, level is how heavy it is (1 to 3)
  const weatherCodes = {
    0: { name: "Clear sky", day: "g-sun", night: "g-moon", type: "clear" },
    1: { name: "Mainly clear", day: "g-sun", night: "g-moon", type: "clear" },
    2: { name: "Partly cloudy", day: "g-cloud-sun", night: "g-cloud-moon", type: "clear", partial: true },
    3: { name: "Overcast", day: "g-cloud", night: "g-cloud", type: "cloudy" },
    45: { name: "Fog", day: "g-fog", night: "g-fog", type: "fog" },
    48: { name: "Freezing fog", day: "g-fog", night: "g-fog", type: "fog" },
    51: { name: "Light drizzle", day: "g-drizzle", night: "g-drizzle", type: "rain", level: 1 },
    53: { name: "Drizzle", day: "g-drizzle", night: "g-drizzle", type: "rain", level: 1 },
    55: { name: "Heavy drizzle", day: "g-drizzle", night: "g-drizzle", type: "rain", level: 2 },
    56: { name: "Freezing drizzle", day: "g-sleet", night: "g-sleet", type: "rain", level: 1 },
    57: { name: "Heavy freezing drizzle", day: "g-sleet", night: "g-sleet", type: "rain", level: 2 },
    61: { name: "Light rain", day: "g-rain", night: "g-rain", type: "rain", level: 1 },
    63: { name: "Rain", day: "g-rain", night: "g-rain", type: "rain", level: 2 },
    65: { name: "Heavy rain", day: "g-heavy-rain", night: "g-heavy-rain", type: "rain", level: 3 },
    66: { name: "Freezing rain", day: "g-sleet", night: "g-sleet", type: "rain", level: 2 },
    67: { name: "Heavy freezing rain", day: "g-sleet", night: "g-sleet", type: "rain", level: 3 },
    71: { name: "Light snow", day: "g-snow", night: "g-snow", type: "snow", level: 1 },
    73: { name: "Snow", day: "g-snow", night: "g-snow", type: "snow", level: 2 },
    75: { name: "Heavy snow", day: "g-snow", night: "g-snow", type: "snow", level: 3 },
    77: { name: "Snow grains", day: "g-snow", night: "g-snow", type: "snow", level: 1 },
    80: { name: "Light rain showers", day: "g-showers", night: "g-rain", type: "rain", level: 1 },
    81: { name: "Rain showers", day: "g-showers", night: "g-rain", type: "rain", level: 2 },
    82: { name: "Violent rain showers", day: "g-heavy-rain", night: "g-heavy-rain", type: "rain", level: 3 },
    85: { name: "Light snow showers", day: "g-snow", night: "g-snow", type: "snow", level: 1 },
    86: { name: "Heavy snow showers", day: "g-snow", night: "g-snow", type: "snow", level: 3 },
    95: { name: "Thunderstorm", day: "g-storm", night: "g-storm", type: "storm", level: 2 },
    96: { name: "Thunderstorm with hail", day: "g-storm", night: "g-storm", type: "storm", level: 3 },
    99: { name: "Severe thunderstorm with hail", day: "g-storm", night: "g-storm", type: "storm", level: 3 }
  };

  // used when a weather code is not in the list
  const unknownWeather = { name: "Unknown", day: "g-cloud", night: "g-cloud", type: "cloudy" };

  // turn a weather code into a name, glyph and type
  function getWeatherInfo(code, isDay) {
    const info = weatherCodes[code] || unknownWeather;

    return {
      name: info.name,
      glyph: isDay ? info.day : info.night,
      type: info.type,
      level: info.level || 0,
      partial: Boolean(info.partial)
    };
  }

  // fill the {parts} of a text. the app passes its own version that translates first
  function fillText(text, values = {}) {
    return text.replace(/\{(\w+)\}/g, (part, key) => (key in values ? values[key] : part));
  }

  // use a real minus sign for temperatures below zero
  function signed(number) {
    return number < 0 ? `−${Math.abs(number)}` : `${number}`;
  }

  // split a value and its unit so the unit can be styled smaller
  function splitUnit(text) {
    const index = text.lastIndexOf(" ");
    return { value: text.slice(0, index), unit: text.slice(index + 1) };
  }

  // make text safe to put inside innerHTML
  // city names come from the api and local storage, so never trust them as html
  function escapeHtml(text) {
    return String(text ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  // get a unique id for a city
  // the region is included so two cities with the same name in one country stay separate
  function getCityId(city) {
    return `${city.name}-${city.region || ""}-${city.country}`.toLowerCase();
  }

  // get wind direction from degrees
  function getWindDirection(degrees) {
    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return directions[Math.round(degrees / 45) % 8];
  }

  // get uv level text
  function getUvLevel(uv) {
    const level = Math.round(uv);

    if (level < 3) return "Low";
    if (level < 6) return "Moderate";
    if (level < 8) return "High";
    if (level < 11) return "Very high";
    return "Extreme";
  }

  // describe visibility in words
  function getVisibilityLevel(meters) {
    if (meters < 1000) return "Very poor";
    if (meters < 4000) return "Poor, misty";
    if (meters < 10000) return "Moderate";
    return "Good";
  }

  // open-meteo gives local times without a zone.
  // reading them as utc lets us compare them with the city's own clock
  function localToMs(timeText) {
    return Date.parse(`${timeText}Z`);
  }

  // "3 min ago", "2 h ago"
  function formatAge(ms, t = fillText) {
    const minutes = Math.round(ms / 60000);

    if (minutes < 1) return t("just now");
    if (minutes < 60) return t("{count} min ago", { count: minutes });

    const hours = Math.round(minutes / 60);
    if (hours < 48) return t("{count} h ago", { count: hours });

    return t("{count} days ago", { count: Math.round(hours / 24) });
  }

  // "12 h 4 min"
  function formatDuration(seconds, t = fillText) {
    const total = Math.round(seconds / 60);
    return t("{hours} h {minutes} min", { hours: Math.floor(total / 60), minutes: total % 60 });
  }

  // mix between two hex colors
  function mixColor(from, to, amount) {
    const a = from.match(/\w\w/g).map((part) => parseInt(part, 16));
    const b = to.match(/\w\w/g).map((part) => parseInt(part, 16));
    const mixed = a.map((value, index) => Math.round(value + (b[index] - value) * amount));
    return `rgb(${mixed.join(", ")})`;
  }

  // color for a temperature in celsius, from cold to hot
  const tempStops = [
    [-5, "6aa7c8"],
    [5, "79b6b1"],
    [14, "b8c37a"],
    [22, "e6b23c"],
    [30, "df7a3a"],
    [38, "c4462f"]
  ];

  function tempColor(celsius) {
    if (celsius <= tempStops[0][0]) return `#${tempStops[0][1]}`;

    for (let i = 1; i < tempStops.length; i++) {
      const [stopTemp, stopColor] = tempStops[i];

      if (celsius <= stopTemp) {
        const [lastTemp, lastColor] = tempStops[i - 1];
        return mixColor(lastColor, stopColor, (celsius - lastTemp) / (stopTemp - lastTemp));
      }
    }

    return `#${tempStops[tempStops.length - 1][1]}`;
  }

  // round coordinates to about 1 km so an exact position is never sent or saved
  function roundCoord(value) {
    return Math.round(value * 100) / 100;
  }

  // check that a saved city has everything the app needs
  function isValidCity(city) {
    return city
      && typeof city.name === "string"
      && typeof city.latitude === "number"
      && typeof city.longitude === "number";
  }

  // us aqi categories
  function getAqiLevel(aqi) {
    if (aqi <= 50) return { name: "Good", note: "Air quality is satisfactory." };
    if (aqi <= 100) return { name: "Moderate", note: "Unusually sensitive people may want to limit long outdoor effort." };
    if (aqi <= 150) return { name: "Unhealthy for sensitive groups", note: "Sensitive groups should reduce long outdoor effort." };
    if (aqi <= 200) return { name: "Unhealthy", note: "Everyone should reduce long outdoor effort." };
    if (aqi <= 300) return { name: "Very unhealthy", note: "Avoid long outdoor effort." };
    return { name: "Hazardous", note: "Avoid outdoor activity." };
  }

  // where an aqi value sits on the scale bar
  function getAqiPosition(aqi) {
    if (aqi <= 200) return (aqi / 200) * 66.6;
    if (aqi <= 300) return 66.6 + ((aqi - 200) / 100) * 16.7;
    return 83.3 + Math.min((aqi - 300) / 200, 1) * 16.7;
  }

  // pollen level in grains per cubic metre, rough bands
  function getPollenLevel(value) {
    if (value < 1) return "None";
    if (value < 20) return "Low";
    if (value < 80) return "Moderate";
    if (value < 200) return "High";
    return "Very high";
  }

  // convert celsius to the selected unit
  function convertTemp(celsius, unit) {
    if (unit === "F") return Math.round((celsius * 9) / 5 + 32);
    return Math.round(celsius);
  }

  // how many of each unit make one km/h, and how the unit is written
  const windUnits = {
    kmh: { perKmh: 1, label: "km/h" },
    mph: { perKmh: 0.621371, label: "mph" },
    ms: { perKmh: 1 / 3.6, label: "m/s" },
    kn: { perKmh: 1 / 1.852, label: "kn" }
  };

  // the same for one hPa, with the decimals each unit needs for a reading and for a change
  const pressureUnits = {
    hpa: { perHpa: 1, label: "hPa", digits: 0, changeDigits: 1 },
    inhg: { perHpa: 0.0295299831, label: "inHg", digits: 2, changeDigits: 2 },
    mmhg: { perHpa: 0.750061683, label: "mmHg", digits: 0, changeDigits: 1 }
  };

  // the saved wind unit, or the one that fits the temperature unit when none was chosen
  function getWindUnit(saved, tempUnit) {
    if (Object.keys(windUnits).includes(saved)) return saved;
    return tempUnit === "F" ? "mph" : "kmh";
  }

  // the saved pressure unit, or hPa
  function getPressureUnit(saved) {
    return Object.keys(pressureUnits).includes(saved) ? saved : "hpa";
  }

  // wind speed from km/h in the chosen wind unit
  function formatWind(kmh, windUnit) {
    const { perKmh, label } = windUnits[windUnit];
    return `${Math.round(kmh * perKmh)} ${label}`;
  }

  // pressure from hPa in the chosen pressure unit
  function formatPressure(hpa, pressureUnit) {
    const { perHpa, label, digits } = pressureUnits[pressureUnit];
    return `${(hpa * perHpa).toFixed(digits)} ${label}`;
  }

  // the size of a pressure change, without the unit
  function formatPressureChange(hpa, pressureUnit) {
    const { perHpa, changeDigits } = pressureUnits[pressureUnit];
    return (Math.abs(hpa) * perHpa).toFixed(changeDigits);
  }

  // visibility in km, or miles when using fahrenheit
  function formatDistance(meters, unit) {
    if (unit === "F") return `${(meters / 1609.34).toFixed(1)} mi`;
    return `${(meters / 1000).toFixed(1)} km`;
  }

  // rain amounts in mm, or inches when using fahrenheit
  function formatRain(mm, unit) {
    if (unit === "F") return `${(mm / 25.4).toFixed(2)} in`;
    return `${mm < 10 ? mm.toFixed(1) : Math.round(mm)} mm`;
  }

  // find the current hour in the hourly times, or 0 if it is missing
  function findHourIndex(currentTime, hourlyTimes) {
    const hourText = currentTime.slice(0, 13) + ":00";
    const index = hourlyTimes.findIndex((time) => time === hourText);
    return index === -1 ? 0 : index;
  }

  // read the next two hours of 15 minute rain data
  // each open-meteo value is the rain in the 15 minutes before its time,
  // so the slot we are in now is the first one that ends after now
  // returns null when the api sent nothing usable
  function getNowcast(minutely, nowMs) {
    if (!minutely || !Array.isArray(minutely.time) || !Array.isArray(minutely.precipitation)) {
      return null;
    }

    const start = minutely.time.findIndex((time) => localToMs(time) > nowMs);
    if (start === -1) return null;

    const slots = [];

    for (let i = start; i < minutely.time.length && slots.length < 8; i++) {
      const amount = minutely.precipitation[i];
      if (typeof amount !== "number") continue;

      const chance = minutely.precipitation_probability ? minutely.precipitation_probability[i] : null;
      const from = new Date(localToMs(minutely.time[i]) - 15 * 60000).toISOString().slice(0, 16);
      slots.push({ from, to: minutely.time[i], amount, chance: typeof chance === "number" ? chance : null });
    }

    if (slots.length < 4) return null;

    const wet = slots.map((slot) => slot.amount >= 0.1);
    const firstWet = wet.indexOf(true);
    const firstDry = wet.indexOf(false);

    let state = "dry";
    if (wet.every(Boolean)) state = "steady";
    else if (wet[0] && firstDry !== -1) state = "stopping";
    else if (firstWet !== -1) state = "starting";

    return {
      slots,
      state,
      total: slots.reduce((sum, slot) => sum + slot.amount, 0),
      peak: Math.max(...slots.map((slot) => slot.amount)),
      startsAt: state === "starting" ? slots[firstWet].from : null,
      stopsAt: state === "stopping" ? slots[firstDry].from : null
    };
  }

  // move one item in a list and return a new list
  function moveItem(list, from, to) {
    if (from === to || from < 0 || from >= list.length) return list.slice();

    const copy = list.slice();
    const [item] = copy.splice(from, 1);
    copy.splice(Math.max(0, Math.min(to, copy.length)), 0, item);
    return copy;
  }

  // build the query part of a shareable link for a place
  function placeToQuery(city) {
    const params = new URLSearchParams();
    params.set("place", city.name);
    if (city.region) params.set("region", city.region);
    if (city.country) params.set("country", city.country);
    if (city.district) params.set("district", city.district);
    params.set("lat", String(roundCoord(city.latitude)));
    params.set("lon", String(roundCoord(city.longitude)));
    return `?${params.toString()}`;
  }

  // read a place from a shared link, or null if the link has none or it is broken
  function queryToPlace(search) {
    const params = new URLSearchParams(search);
    const name = (params.get("place") || "").trim().slice(0, 80);
    const latitude = Number(params.get("lat"));
    const longitude = Number(params.get("lon"));

    if (!name || !params.has("lat") || !params.has("lon")) return null;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

    const place = {
      name,
      region: (params.get("region") || "").slice(0, 80),
      country: (params.get("country") || "").slice(0, 80),
      latitude: roundCoord(latitude),
      longitude: roundCoord(longitude)
    };

    // only malaysian places have one
    const district = (params.get("district") || "").slice(0, 80);
    return district ? { ...place, district } : place;
  }

  const weatherUrl = "https://api.open-meteo.com/v1/forecast";

  // weather fields to request
  const currentFields = [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "is_day",
    "weather_code",
    "pressure_msl",
    "wind_speed_10m",
    "wind_direction_10m",
    "wind_gusts_10m",
    "dew_point_2m",
    "visibility",
    "uv_index"
  ];

  const hourlyFields = [
    "temperature_2m",
    "precipitation_probability",
    "precipitation",
    "weather_code",
    "is_day",
    "visibility",
    "wind_speed_10m",
    "wind_direction_10m",
    "pressure_msl",
    "apparent_temperature",
    "uv_index"
  ];

  const dailyFields = [
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "sunrise",
    "sunset",
    "uv_index_max",
    "precipitation_probability_max",
    "precipitation_sum",
    "daylight_duration"
  ];

  // the full forecast request for a city
  // past_hours gives three earlier hours, used for the pressure trend
  // index.html starts this same request early, so change both together (a test compares them)
  function getForecastUrl(city) {
    return `${weatherUrl}?latitude=${city.latitude}&longitude=${city.longitude}`
      + `&current=${currentFields.join(",")}`
      + `&hourly=${hourlyFields.join(",")}`
      + `&daily=${dailyFields.join(",")}`
      + "&minutely_15=precipitation,precipitation_probability&forecast_minutely_15=12"
      + "&timezone=auto&forecast_days=7&past_hours=3";
  }

  // city used the first time the app opens
  const defaultCity = {
    name: "Kuala Lumpur",
    country: "Malaysia",
    region: "Kuala Lumpur",
    latitude: 3.1412,
    longitude: 101.6865
  };

  // a shared place opens first, then the last searched city, then the default city
  function getStartCity(search, recentSearches) {
    return queryToPlace(search) || recentSearches[0] || defaultCity;
  }

  // rough check for places the us weather service covers, used before asking it for alerts
  function isInUsCoverage(latitude, longitude, country) {
    if (country && /^(united states|usa$|us$|puerto rico|guam)/i.test(country.trim())) return true;
    if (country) return false;
    return latitude > 18 && latitude < 72 && longitude > -180 && longitude < -65;
  }

  // the forecast for the saved places, all in one request
  function getPlacesUrl(cities) {
    return `${weatherUrl}?latitude=${cities.map((city) => city.latitude).join(",")}&longitude=${cities.map((city) => city.longitude).join(",")}`
      + "&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,wind_direction_10m"
      + "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max"
      + "&timezone=auto&forecast_days=1";
  }

  // how much each kind of weather gets in the way outside:
  // 0 is fine, 1 is worth knowing, 2 is poor, 3 is best avoided
  const outsideLimits = {
    // chance of rain in percent. heavier rain and storms are added below
    rain: [40, 70, 101],
    // feels like, in celsius: the caution and danger levels of the us heat index
    heat: [32, 36, 39.4],
    // uv index: the high, very high and extreme levels of the who
    uv: [6, 8, 11],
    // us aqi: unhealthy for sensitive groups, unhealthy, very unhealthy
    air: [101, 151, 201],
    // wind in km/h
    wind: [30, 40, 62]
  };

  const getOutsideLevel = (value, limits) => limits.filter((limit) => value >= limit).length;

  // rate the next 24 hours for going outside, from 6 am to 10 pm.
  // returns null when the forecast is an older saved one without the needed values
  function getOutsideHours(hourly, airHourly, start) {
    if (!hourly || !hourly.apparent_temperature || !hourly.uv_index) return null;

    const hours = [];

    for (let i = start; i < start + 24 && i < hourly.time.length; i++) {
      const clock = Number(hourly.time[i].slice(11, 13));
      const feels = hourly.apparent_temperature[i];
      if (clock < 6 || clock >= 22 || feels == null) continue;

      // rain is given for the hour before each time, so this hour's rain is in the next value.
      // take the worse of the two, so this never looks better than the hourly forecast
      const worse = (list) => Math.max(list[i] ?? 0, list[i + 1] ?? 0);
      const chance = worse(hourly.precipitation_probability);
      const amount = worse(hourly.precipitation);
      const storm = [hourly.weather_code[i], hourly.weather_code[i + 1]].some((code) => code >= 95);
      const airIndex = airHourly ? airHourly.time.indexOf(hourly.time[i]) : -1;
      const aqi = airIndex === -1 ? null : airHourly.us_aqi[airIndex];
      const uv = hourly.uv_index[i];
      const cold = feels <= -15 ? 3 : feels <= -5 ? 2 : feels <= 2 ? 1 : 0;

      const levels = {
        rain: storm || amount >= 7.6 ? 3 : Math.max(getOutsideLevel(chance, outsideLimits.rain), amount >= 1 ? 2 : 0),
        heat: Math.max(getOutsideLevel(feels, outsideLimits.heat), cold),
        uv: getOutsideLevel(uv ?? 0, outsideLimits.uv),
        air: getOutsideLevel(aqi ?? 0, outsideLimits.air),
        wind: getOutsideLevel(hourly.wind_speed_10m[i] ?? 0, outsideLimits.wind)
      };

      const level = Math.max(...Object.values(levels));

      hours.push({
        index: i, time: hourly.time[i], level, levels, feels, chance, amount, uv, aqi, storm,
        cold: cold > 0,
        reasons: Object.keys(levels).filter((name) => level > 0 && levels[name] === level)
      });
    }

    return hours;
  }

  // the longest run of the best rated hours, the earliest one when two are as long.
  // when even the best hours have a problem, a whole day of them is no help,
  // so pick the three hours in a row with the least trouble
  function getBestOutside(hours) {
    if (!hours || hours.length === 0) return null;

    const level = Math.min(...hours.map((hour) => hour.level));
    const longest = 3;
    let best = [];
    let run = [];
    const windows = [];

    hours.forEach((hour) => {
      const follows = run.length > 0 && run[run.length - 1].index === hour.index - 1;
      if (hour.level !== level) run = [];
      else run = follows ? [...run, hour] : [hour];
      if (run.length > best.length) best = run;
      if (run.length >= longest) windows.push(run.slice(-longest));
    });

    if (level > 0 && best.length > longest) {
      const sum = (list, get) => list.reduce((total, hour) => total + get(hour), 0);
      // compare the ratings first, then the rain, then how far it feels from comfortable
      const trouble = (list) => [
        sum(list, (hour) => sum(Object.values(hour.levels), Number)),
        sum(list, (hour) => hour.chance + hour.amount * 10),
        sum(list, (hour) => Math.abs(hour.feels - 22))
      ];

      best = windows
        .map((list) => ({ list, score: trouble(list) }))
        .reduce((least, next) => {
          const i = next.score.findIndex((value, index) => value !== least.score[index]);
          return i !== -1 && next.score[i] < least.score[i] ? next : least;
        }).list;
    }

    const highest = (name) => {
      const values = best.map((hour) => hour[name]).filter((value) => value != null);
      return values.length > 0 ? Math.max(...values) : null;
    };

    return {
      level,
      hours: best,
      feels: highest("feels"),
      chance: highest("chance"),
      uv: highest("uv"),
      aqi: highest("aqi"),
      reasons: [...new Set(best.flatMap((hour) => hour.reasons))]
    };
  }

  // which official alert service covers a place, or null
  function getAlertSource(city) {
    if (/^malaysia$/i.test((city.country || "").trim())) return "malaysia";
    return isInUsCoverage(city.latitude, city.longitude, city.country) ? "us" : null;
  }

  // malaysian warnings have no coordinates, they only name states and districts in the text.
  // these patterns find a state in a warning, and in the region a city search returns
  const malaysianStates = {
    "Johor": /\bjohore?\b/i,
    "Kedah": /\bkedah\b/i,
    "Kelantan": /\bkelantan\b/i,
    "Kuala Lumpur": /\bkuala lumpur\b/i,
    "Labuan": /\blabuan\b/i,
    "Melaka": /\b(melaka|malacca)\b/i,
    "Negeri Sembilan": /\bneg(e)?ri sembilan\b/i,
    "Pahang": /\bpahang\b/i,
    "Penang": /\b(penang|pulau pinang)\b/i,
    "Perak": /\bperak\b/i,
    "Perlis": /\bperlis\b/i,
    "Putrajaya": /\bputrajaya\b/i,
    "Sabah": /\bsabah\b/i,
    "Sarawak": /\bsarawak\b/i,
    "Selangor": /\bselangor\b/i,
    "Terengganu": /\bterengganu\b/i
  };
  const statesOnBorneo = ["Labuan", "Sabah", "Sarawak"];

  function getMalaysianState(city) {
    const find = (text) => Object.keys(malaysianStates).find((state) => malaysianStates[state].test(text || ""));
    return find(city.region) || find(city.name) || null;
  }

  // every state a warning names
  function getWarnedStates(text) {
    // the strait is a sea area, not the state
    const land = text.replace(/straits? of (melaka|malacca)/gi, "");
    const wholePeninsula = /\bpeninsular?\b/i.test(land);

    return Object.keys(malaysianStates).filter((state) => (
      malaysianStates[state].test(land) || (wholePeninsula && !statesOnBorneo.includes(state))
    ));
  }

  // make the spellings of a district comparable: "Daerah Johor Baharu" is "Johor Bahru"
  function cleanDistrict(name) {
    return String(name || "")
      .toLowerCase()
      .replace(/^(daerah|bahagian)\s+|\s+(district|division)$/g, "")
      .replace(/\b(baharu|bharu|baru)\b/g, "bahru")
      .replace(/temerluh/g, "temerloh")
      .replace(/\s+/g, " ")
      .trim();
  }

  // the districts a warning lists after a state: "Terengganu (Marang and Dungun)",
  // or "Sarawak: Serian, Kuching, Kapit (Song and Belaga)" where only parts of Kapit are meant.
  // empty when the state is also named without a list, because then all of it may be meant
  function getListedDistricts(text, state) {
    const list = "\\((?<inside>[^)]*)\\)|:(?<after>(?:[^().•]|\\([^)]*\\))*?)(?=\\s+(?:until|within|from)\\b|\\s*[•.]|$)";
    const pattern = new RegExp(`${malaysianStates[state].source}\\s*(?:${list})?`, "gi");
    const split = (names) => names.split(/,|;|&|\band\b|\bdan\b/i).map((name) => name.trim()).filter(Boolean);
    const districts = [];
    const partly = [];

    for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      const { inside, after } = match.groups;
      if (inside == null && after == null) return { districts: [], partly: [] };

      const rest = (inside ?? after).replace(/([^,()]+)\(([^)]*)\)/g, (whole, name, parts) => {
        partly.push(...split(name));
        districts.push(...split(parts));
        return "";
      });
      districts.push(...split(rest));
    }

    return { districts, partly };
  }

  // whether a part of a warning names this district, or the state when no district is given
  function namesArea(part, state, district) {
    if (!district) return malaysianStates[state].test(part);
    const { districts, partly } = getListedDistricts(part, state);
    return districts.includes(district) || partly.includes(district);
  }

  // a rain warning can have a section for each level: "SECTION A: CONTINUOUS RAIN WARNING (DANGER) ..."
  // find the heading of the most serious one for this place, in english and in the shown language
  function getAreaHeading(text, shownText, state, district) {
    const split = (value) => value.split(/\s+(?=(?:SECTION|SEKSYEN) [A-Z]:)/);
    const heading = (section) => (section.match(/^(?:SECTION|SEKSYEN) [A-Z]: ([^()]+\([^)]+\))/) || ["", ""])[1];
    const sections = split(text);
    const own = sections.filter((section) => heading(section) && namesArea(section, state, district));
    const worst = own.find((section) => /danger/i.test(heading(section))) || own.find((section) => /severe/i.test(heading(section))) || own[0];
    if (!worst) return null;

    return { english: heading(worst), shown: heading(split(shownText)[sections.indexOf(worst)] || "") };
  }

  // a warning can have numbered parts for different areas, each with its own end:
  // "1) ... Penang (Barat Daya) until 10:00 PM; Tuesday, 22 December 2026. 2) ... until 11:00 PM; ..."
  // rain warnings number them "I) II)" and may give only the day, which means the end of it.
  // find the end for one district, or for the state when no district is given.
  // returns null unless every part that names it gives the same time, and the feed has that time too
  function getAreaEnd(text, state, district, feedEnds) {
    const parts = text.split(/\s+(?=SECTION [A-Z]:|(?:\d+|[IVX]+)\) [A-Z])/).filter((part) => namesArea(part, state, district));

    const times = parts.map((part) => {
      const found = part.match(/\buntil (?:(\d{1,2}):(\d{2}) ([AP]M); )?\w+, (\d{1,2}) (\w+) (\d{4})/i);
      if (!found || part.match(/\buntil\b/gi).length !== 1) return NaN;

      const [, clock, minutes, half, day, month, year] = found;
      const monthIndex = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(month.slice(0, 3).toLowerCase()) / 3;
      // malaysia is 8 hours ahead
      if (!clock) return Date.UTC(Number(year), monthIndex, Number(day), 23 - 8, 59, 59);

      const hour = (Number(clock) % 12) + (half.toUpperCase() === "PM" ? 12 : 0);
      return Date.UTC(Number(year), monthIndex, Number(day), hour - 8, Number(minutes));
    });

    const [end] = times;
    return times.length > 0 && times.every((time) => time === end) && feedEnds.has(end) ? end : null;
  }

  // pick the met malaysia warnings that matter for one place.
  // when the state or the area is unclear the warning is kept, hiding a real one would be worse
  function getMalaysianWarnings(list, city, nowMs, language = "en", t = fillText) {
    const state = getMalaysianState(city);
    // a district is often named after its main town, so the place name counts too
    const homes = [city.district, city.name].map(cleanDistrict).filter(Boolean);
    const merged = new Map();
    // every end time in the feed for each warning, also those that have passed
    const feedEnds = new Map();

    list.forEach((entry) => {
      const issue = (entry && entry.warning_issue) || {};
      const title = String(issue.title_en || entry?.heading_en || "").trim();
      const text = String(entry?.text_en || "").trim();

      // the feed also has "No Advisory" entries, which are not warnings
      if (!title || /^no\b/i.test(title)) return;

      // times are malaysian time without a zone
      const ends = entry.valid_to ? Date.parse(`${entry.valid_to}+08:00`) : NaN;
      const issued = Date.parse(`${issue.issued}+08:00`);
      const active = Number.isNaN(ends) ? nowMs - issued < 48 * 3600000 : ends > nowMs;

      // one warning is repeated for each period it covers
      const key = `${title}|${text}`;
      feedEnds.set(key, (feedEnds.get(key) || new Set()).add(ends));
      if (!active) return;

      const known = merged.get(key);

      if (known) {
        known.ends.add(ends);
        return;
      }

      merged.set(key, { title, text, entry, ends: new Set([ends]) });
    });

    const all = [...merged].map(([key, { title, text, entry, ends }]) => {
      const issue = entry.warning_issue || {};
      const heading = String(entry.heading_en || "");
      const states = getWarnedStates(`${title} ${heading} ${text}`);
      const named = Boolean(state) && states.includes(state);
      const sea = /\bseas?\b|\bwaters\b|\bmarine\b/i.test(`${title} ${heading}`);
      const malay = language === "ms" && issue.title_bm && entry.text_bm;
      const shownText = String(malay ? entry.text_bm : text);

      const { districts, partly } = named && !sea ? getListedDistricts(text, state) : { districts: [], partly: [] };
      const isHome = (district) => homes.includes(cleanDistrict(district));
      const home = districts.find(isHome);
      // only some places in the visitor's division are named
      const partHome = home ? undefined : partly.find(isHome);
      const level = named && !sea ? getAreaHeading(text, shownText, state, home || partHome) : null;
      const ownEnd = named && !sea ? getAreaEnd(text, state, home || partHome, feedEnds.get(key)) : null;
      const end = ownEnd ?? (ends.size === 1 ? [...ends][0] : NaN);
      let area = "";

      if (home) {
        area = t("Names your district, {place}.", { place: home });
      } else if (partHome) {
        area = t("Names parts of {place}. Check the text for the exact area.", { place: partHome });
      } else if (named && sea) {
        area = t("For the sea off {state}. The text says which waters.", { state });
      } else if (districts.length > 0 && city.district) {
        area = t("Names parts of {state}, but {district} is not in its list of districts.", { state, district: city.district });
      } else if (named) {
        area = t("Names {state}. Check the text for the exact area.", { state });
      } else if (states.length === 0) {
        area = t("The text does not name a state HazCast knows, so this is shown for all of Malaysia.");
      }

      return {
        event: String(malay ? issue.title_bm : title),
        severity: /\b(danger|severe|red)\b/i.test(level ? level.english : `${title} ${heading}`) ? "severe" : "",
        // the warning's own heading gives the highest level anywhere in it, which may not be the level here
        headline: level && (home || partHome) ? level.shown : "",
        area,
        // put each numbered part on its own line
        description: shownText.replace(/\s+(?=(?:SECTION|SEKSYEN) [A-Z]:|(?:\d+|[IVX]+)\) [A-Z])/g, "\n"),
        instruction: String((malay ? entry.instruction_bm : entry.instruction_en) || ""),
        // the name to point out in the text
        mark: home || partHome || (named ? (shownText.match(malaysianStates[state]) || [""])[0] : ""),
        ends: Number.isNaN(end) ? null : new Date(end).toISOString(),
        endsNote: ends.size > 1 && ownEnd === null ? t("several end times") : "",
        sender: "MET Malaysia",
        language: malay ? "ms" : "en",
        home: Boolean(home),
        // the part for this place is over, even if the warning goes on elsewhere
        over: ownEnd !== null && ownEnd <= nowMs,
        sea,
        states
      };
    });

    const items = all
      .filter((item) => !item.over)
      .filter((item) => !state || item.states.length === 0 || item.states.includes(state))
      // the visitor's own district first, warnings at sea last
      .sort((a, b) => Number(b.home) - Number(a.home) || Number(a.sea) - Number(b.sea));

    return { state, items, elsewhere: all.length - items.length };
  }

  const core = {
    weatherCodes,
    getWeatherInfo,
    signed,
    splitUnit,
    escapeHtml,
    getCityId,
    getWindDirection,
    getUvLevel,
    getVisibilityLevel,
    localToMs,
    formatAge,
    formatDuration,
    tempColor,
    roundCoord,
    isValidCity,
    getAqiLevel,
    getAqiPosition,
    getPollenLevel,
    convertTemp,
    getAlertSource,
    getMalaysianState,
    fillText,
    cleanDistrict,
    getMalaysianWarnings,
    getWindUnit,
    getPressureUnit,
    formatWind,
    formatPressure,
    formatPressureChange,
    formatDistance,
    formatRain,
    findHourIndex,
    getNowcast,
    moveItem,
    placeToQuery,
    queryToPlace,
    isInUsCoverage,
    getForecastUrl,
    getPlacesUrl,
    getOutsideHours,
    getBestOutside,
    getStartCity
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = core;
  } else {
    root.HazCore = core;
  }
})(this);
