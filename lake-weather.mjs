export const lakeMorningCron = "0 22 * * *";

const hourMs = 3600000;
const location = {latitude: "22.624", longitude: "120.301", timezone: "Asia/Taipei"};
const airMap = "https://airtw.moenv.gov.tw/AirQuality_APIs/WebWidget_AQMap.aspx";
const weatherSource = "https://open-meteo.com/";
const airModel = "https://open-meteo.com/en/docs/air-quality-api";

const periods = {
  morning: {label: "早上", from: 6, to: 12},
  afternoon: {label: "下午", from: 12, to: 18},
  evening: {label: "晚上", from: 18, to: 24},
};

const periodButton = (period, label) => ({
  type: "action", action: {type: "postback", label, data: `lake:${period}`},
});
export const lakeButtons = [
  periodButton("afternoon", "今天下午"),
  periodButton("evening", "今天晚上"),
];

const lakePeriodMenu = {
  type: "template",
  altText: "查中央公園今天下午或晚上的天氣與空品",
  template: {
    type: "confirm",
    text: "想查中央公園晚一點的天氣和空品嗎？",
    actions: lakeButtons.map(item => item.action),
  },
};

const localTime = time => new Date(time + 8 * hourMs).toISOString();
const localDay = time => localTime(time).slice(0, 10);
const aqiLevel = aqi => aqi <= 50 ? "良好" : aqi <= 100 ? "普通" :
  aqi <= 150 ? "對敏感族群不健康" : aqi <= 200 ? "不健康" : aqi <= 300 ? "很不健康" : "危害";

async function readJson(url, timeout = 4500) {
  const response = await fetch(url, {signal: AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error(`Data source HTTP ${response.status}`);
  return response.json();
}

function hourlyData(data, time, period) {
  const date = localDay(time);
  return (data.hourly?.time ?? []).flatMap((when, index) => {
    const hour = Number(when.slice(11, 13));
    return when.startsWith(`${date}T`) && hour >= period.from && hour < period.to ? [index] : [];
  });
}

const readings = (values, indexes) => indexes.map(index => values?.[index]).filter(Number.isFinite);

export function summarizeWeather(data, time, period) {
  const indexes = hourlyData(data, time, period);
  const {hourly} = data;
  const temperatures = readings(hourly?.temperature_2m, indexes);
  const rain = readings(hourly?.precipitation_probability, indexes);
  const codes = readings(hourly?.weather_code, indexes);
  if (!temperatures.length && !rain.length && !codes.length) return null;
  return {
    min: temperatures.length ? Math.round(Math.min(...temperatures)) : null,
    max: temperatures.length ? Math.round(Math.max(...temperatures)) : null,
    rain: rain.length ? Math.max(...rain) : null,
    thunder: codes.some(code => code >= 95),
    complete: temperatures.length === period.to - period.from && rain.length === period.to - period.from &&
      codes.length === period.to - period.from,
    heat: readings(hourly?.apparent_temperature, indexes).some(value => value >= 35),
    strongWind: readings(hourly?.wind_gusts_10m, indexes).some(value => value >= 50),
  };
}

export function summarizeAir(data, time, period) {
  const indexes = hourlyData(data, time, period);
  const aqi = readings(data.hourly?.us_aqi, indexes);
  return aqi.length ? {peak: Math.round(Math.max(...aqi)), complete: aqi.length === period.to - period.from} : null;
}

export function stationReadings(data) {
  if (!Array.isArray(data)) return [];
  return data.flatMap(row => {
    const match = typeof row.txt === "string" && row.county === "Kaohsiung" &&
      row.txt.match(/^(鳳山|仁武)\s+(\d{1,3})(?=\s|[（(]|$)/u);
    return match && +match[2] <= 500 ? [{name: match[1], aqi: +match[2]}] : [];
  });
}

async function latestStations(now) {
  const results = await Promise.allSettled([0, 1, 2].map(async lag => {
    const time = localTime(now - lag * hourMs);
    const stamp = time.slice(0, 13).replace(/[-T]/gu, "");
    const rows = stationReadings(await readJson(`https://airtw.moenv.gov.tw/json/AQI/Taiwan_${stamp}.json`));
    if (!rows.length) return null;
    return {time: `${time.slice(11, 13)}:00`, rows, date: time.slice(0, 10)};
  }));
  return results.find(result => result.status === "fulfilled" && result.value)?.value ?? null;
}

function advice(weather, air, observed, compareStations) {
  const aqi = Math.max(air?.peak ?? 0, ...((compareStations ? observed?.rows : null) ?? [])
    .map(row => row.aqi));
  if (weather?.thunder || weather?.strongWind) return "這段可能有雷雨或強陣風，戶外運動建議改室內。";
  if (aqi > 150) return "空品偏差，戶外運動建議改室內。若要出門，盡量縮短停留時間。";
  if (aqi > 100) return "空品對敏感族群較不友善，長輩可優先選室內活動，避開長時間或費力的戶外運動。";
  if (weather?.heat) return "體感偏熱，運動可改室內或挑涼一點的時段，出門記得補水。";
  if (weather?.rain >= 60) return "下雨機率偏高，散步可改室內。要出門記得帶傘。";
  if (!weather?.complete || !air?.complete) return "資料有缺漏，出門前請再看最新天氣和空品。";
  return weather.rain >= 30 ? "可安排輕鬆散步，出門帶把傘備用。" : "就這段預報看，可考慮輕鬆散步。";
}

export async function lakeWeatherBrief(time, periodName, observedAt = Date.now()) {
  const period = periods[periodName];
  const query = new URLSearchParams({...location, forecast_days: "2"});
  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.search = query;
  weatherUrl.searchParams.set("hourly",
    "temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_gusts_10m");
  const airUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  airUrl.search = query;
  airUrl.searchParams.set("hourly", "us_aqi");

  const results = await Promise.allSettled([
    readJson(weatherUrl).then(data => summarizeWeather(data, time, period)),
    readJson(airUrl).then(data => summarizeAir(data, time, period)),
    latestStations(observedAt),
  ]);
  const [weather, air, observed] = results.map(result => result.status === "fulfilled" ? result.value : null);
  const date = localDay(time);
  const title = `${date.slice(5).replace("-", "/")} 高雄中央公園｜${period.label} ${String(period.from).padStart(2, "0")}:00–${period.to}:00`;
  const weatherParts = [];
  if (weather?.min != null) weatherParts.push(`${weather.min}～${weather.max}°C`);
  if (weather?.rain != null) weatherParts.push(`最高降雨機率 ${weather.rain}%`);
  if (weather?.thunder) weatherParts.push("預報有雷雨");
  if (weather?.heat) weatherParts.push("體感偏熱");
  if (weather?.strongWind) weatherParts.push("可能有強陣風");
  const localHour = Number(localTime(observedAt).slice(11, 13));
  const compareStations = localDay(observedAt) === date && localHour >= period.from - 1 && localHour < period.to;
  const seen = observed?.rows.map(row => `${row.name} ${row.aqi}`).join("、");
  const stamp = observed?.date !== date ? `${observed?.date.slice(5).replace("-", "/")} ${observed?.time}` : observed?.time;
  return [
    title,
    `出門建議｜${advice(weather, air, observed, compareStations)}`,
    `天氣｜${weatherParts.length ? weatherParts.join("，") : "目前查不到預報"}${weather && !weather.complete ? "（部分時段）" : ""}`,
    `空品預估｜區域美制 AQI ${air ? `最高約 ${air.peak}（${aqiLevel(air.peak)}${air.complete ? "" : "，部分時段"}）` : "暫無資料"}`,
    `環境部測站 AQI｜${seen ? `${stamp} 時段，${seen}` : "近期資料暫缺"}`,
    `天氣：${weatherSource}\n空品預估：CAMS／${airModel}\n測站：${airMap}`,
  ].join("\n\n");
}

export async function publishLakeWeather(storage, env, time) {
  const date = localDay(time);
  if (!env.LINE_GROUP_ID || !env.LINE_CHANNEL_ACCESS_TOKEN) throw new Error("LINE group push is not configured");
  // Do not send a stale morning brief if the scheduled event arrives after noon.
  const now = Date.now();
  if (localDay(now) !== date || Number(localTime(now).slice(11, 13)) >= 12) return;
  const stored = await storage.get("delivery");
  if (stored?.date === date && stored.sent) return;

  const text = stored?.date === date ? stored.text : await lakeWeatherBrief(time, "morning", now);
  const delivery = await storage.transaction(async txn => {
    const prior = await txn.get("delivery");
    if (prior?.date === date) return prior;
    if (prior?.date > date) return null;
    const next = {date, key: crypto.randomUUID(), text};
    await txn.put("delivery", next);
    return next;
  });
  if (!delivery || delivery.sent) return;

  const response = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST", signal: AbortSignal.timeout(12000),
    headers: {Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`,
      "Content-Type": "application/json", "X-Line-Retry-Key": delivery.key},
    body: JSON.stringify({
      to: env.LINE_GROUP_ID,
      messages: [{type: "text", text: delivery.text}, lakePeriodMenu],
    }),
  });
  if (!response.ok && !(response.status === 409 && response.headers.has("x-line-accepted-request-id"))) {
    throw new Error(`Daily lake weather push failed: HTTP ${response.status}`);
  }
  await storage.transaction(async txn => {
    if ((await txn.get("delivery"))?.key === delivery.key) await txn.put("delivery", {...delivery, sent: true});
  });
  console.log("Daily lake weather delivered", date);
}
