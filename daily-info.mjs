import {kaohsiungDistrict, kaohsiungForecast} from "./kaohsiung-weather.mjs";
const timeZone = "Asia/Taipei";
const dateFormat = new Intl.DateTimeFormat("zh-TW", {
  timeZone, year: "numeric", month: "long", day: "numeric", weekday: "long",
});
const localDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
});

// Use a public representative point for each area. Match supported districts before their city.
const cities = [
  ["新北市", 25.0120, 121.4657, /新北|板橋|新莊|淡水|三重|永和|中和|新店|土城|林口/],
  ["台北市", 25.0375, 121.5637, /台北|taipei/i],
  ["桃園市", 24.9937, 121.3010, /桃園|中壢/],
  ["台中市", 24.1477, 120.6736, /台中/],
  ["台南市", 22.9997, 120.2270, /台南/],
  ["高雄市", 22.6273, 120.3014, /高雄|鳳山|左營|楠梓|三民區|苓雅|小港|旗山|美濃|橋頭|岡山區/],
  ["基隆市", 25.1276, 121.7392, /基隆/],
  ["新竹縣", 24.8269, 121.0120, /新竹縣|竹北/],
  ["新竹市", 24.8138, 120.9675, /新竹/],
  ["苗栗縣", 24.5602, 120.8214, /苗栗/],
  ["彰化縣", 24.0755, 120.5440, /彰化/],
  ["南投縣", 23.9609, 120.9719, /南投|埔里/],
  ["雲林縣", 23.7077, 120.5439, /雲林|斗六/],
  ["嘉義縣", 23.4590, 120.2911, /嘉義縣|太保/],
  ["嘉義市", 23.4801, 120.4491, /嘉義/],
  ["屏東縣", 22.6761, 120.4942, /屏東/],
  ["宜蘭縣", 24.7570, 121.7530, /宜蘭|羅東/],
  ["花蓮縣", 23.9872, 121.6016, /花蓮/],
  ["台東縣", 22.7583, 121.1444, /台東/],
  ["澎湖縣", 23.5654, 119.5793, /澎湖|馬公/],
  ["金門縣", 24.4321, 118.3186, /金門/],
  ["連江縣", 26.1597, 119.9499, /馬祖|連江/],
];

export const cityNames = cities.map(([name]) => name);
const outsideTaiwan = /東京|大阪|京都|沖繩|北海道|日本|韓國|首爾|香港|澳門|中國|上海|北京|深圳|廣州|新加坡|曼谷|泰國|越南|馬來西亞|紐約|洛杉磯|美國|倫敦|英國|巴黎|法國|雪梨|澳洲|國外|海外/u;
const weatherIntent = /天氣|降雨|(?:會|有沒有|有沒|在)下雨|下雨嗎|帶.{0,3}傘|氣溫|幾度|冷嗎|熱嗎|冷不冷|熱不熱/i;
const dateIntent = /今天.{0,5}(?:幾月|幾[日號]|星期幾|禮拜幾|周幾|週幾|日期)|現在.{0,3}幾月幾[日號]|(?:查|告訴我)今天的?日期/u;
const weatherCodes = {
  0: "晴天", 1: "大致晴朗", 2: "多雲", 3: "陰天", 45: "有霧", 48: "有霧",
  51: "毛毛雨", 53: "毛毛雨", 55: "毛毛雨", 56: "凍雨", 57: "凍雨",
  61: "小雨", 63: "有雨", 65: "大雨", 66: "凍雨", 67: "凍雨",
  71: "下雪", 73: "下雪", 75: "下雪", 77: "下雪",
  80: "短暫陣雨", 81: "短暫陣雨", 82: "強陣雨", 85: "陣雪", 86: "陣雪",
  95: "雷雨", 96: "雷雨", 99: "雷雨",
};

export function isTaiwanArea(text) {
  return Boolean(kaohsiungDistrict(text)) || cities.some(([, , , aliases]) => aliases.test(text));
}

function dayKey(now, days = 0) {
  return localDayFormat.format(new Date(now.getTime() + days * 86400000));
}

async function forecastFor(city, tomorrow, now, asksAboutUmbrella) {
  const [name, latitude, longitude] = city;
  const query = new URLSearchParams({
    latitude, longitude, timezone: timeZone, forecast_days: 2,
    current: "temperature_2m,weather_code,precipitation",
    hourly: "precipitation_probability",
    daily: "temperature_2m_min,temperature_2m_max,precipitation_probability_max",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw new Error("Weather provider unavailable");
  const {current, hourly, daily} = await response.json();
  const todayKey = dayKey(now);
  const tomorrowKey = dayKey(now, 1);
  const day = tomorrow ? tomorrowKey : todayKey;
  const index = daily?.time?.indexOf(day) ?? -1;
  const min = daily?.temperature_2m_min?.[index];
  const max = daily?.temperature_2m_max?.[index];
  const currentValid = current?.time?.startsWith(todayKey) && Number.isFinite(current.temperature_2m);
  if (tomorrow ? !Number.isFinite(min) || !Number.isFinite(max) : !currentValid) {
    throw new Error("No weather data for requested date");
  }

  const remaining = (hourly?.time ?? []).flatMap((time, i) => {
    const probability = hourly.precipitation_probability?.[i];
    return time >= current?.time && time < `${tomorrowKey}T00:00` &&
      Number.isFinite(probability) ? [probability] : [];
  });
  const probability = tomorrow ? daily.precipitation_probability_max?.[index]
    : remaining.length ? Math.max(...remaining) : null;
  const rain = !tomorrow && (current.precipitation > 0 ||
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(current.weather_code));
  let advice = "";
  if (rain || (Number.isFinite(probability) && probability >= 40)) {
    advice = "出門建議帶傘。";
  } else if (asksAboutUmbrella && Number.isFinite(probability)) {
    advice = "預報降雨機率偏低，出門可以先不帶傘。";
  }
  const chances = Number.isFinite(probability)
    ? `${tomorrow ? "明天" : "今天接下來"}最高降雨機率 ${Math.round(probability)}%。`
    : "目前沒有降雨機率資料。";
  const conditions = tomorrow
    ? `${name}明天約 ${Math.round(min)} 到 ${Math.round(max)} 度。`
    : `${name}現在約 ${Math.round(current.temperature_2m)} 度${weatherCodes[current.weather_code] ? `，${weatherCodes[current.weather_code]}` : ""}。`;
  const range = !tomorrow && Number.isFinite(min) && Number.isFinite(max)
    ? `今天約 ${Math.round(min)} 到 ${Math.round(max)} 度。` : "";
  return [conditions, range, chances, advice, "天氣資料：Open-Meteo（https://open-meteo.com/）"].filter(Boolean).join("\n");
}

export async function dailyInfo(question, history = [], now = new Date(), preferredCity = "高雄市") {
  const homeCity = cities.find(([name]) => name === preferredCity);
  const text = question.replaceAll("臺", "台").trim();
  const previous = history.slice().reverse().find(turn => turn.role === "user")?.content;
  const weatherBefore = typeof previous === "string" && weatherIntent.test(previous);
  const district = kaohsiungDistrict(text);
  const currentCity = cities.find(city => city[3].test(text));
  const carryWeather = weatherBefore && /^(?:那|請問)?(?:(?:明|今)天|晚一點)?(?:呢|咧|？|\?|。|\s)*$/.test(text);
  const answeringCity = weatherBefore && history.at(-1)?.content?.includes("想查哪個縣市") && (district || currentCity);
  const isWeather = weatherIntent.test(text) || carryWeather || answeringCity;
  const today = dateIntent.test(text) ? `台灣時間今天是 ${dateFormat.format(now)}。` : "";
  if (!isWeather) return today || null;

  const forecastDistrict = district || (!outsideTaiwan.test(text) && !currentCity && weatherBefore &&
    kaohsiungDistrict(previous));
  if (forecastDistrict && !/昨天|前天|下個?禮拜|下個?星期|下[週周]/u.test(text)) {
    const days = /後天/u.test(text) ? 2 : /明天/u.test(text) ? 1 : 0;
    const forecast = await kaohsiungForecast(forecastDistrict, now, days, /傘/u.test(text));
    return [today, forecast].filter(Boolean).join("\n\n");
  }

  const city = currentCity || (!outsideTaiwan.test(text) && (
    (weatherBefore && cities.find(item => item[3].test(previous.replaceAll("臺", "台")))) || homeCity
  ));
  let weather;
  if (/昨天|前天|後天|下個?禮拜|下個?星期|下[週周]|下午\d|晚上\d/.test(text)) {
    weather = "我可以查今天或明天的天氣。你想查哪一天？";
  } else if (!city) {
    weather = "你想查哪個縣市的天氣？目前可以查台灣各縣市，例如「高雄」或「台南」。";
  } else {
    try {
      weather = await forecastFor(city, /明天/.test(text), now, /傘/.test(text));
    } catch {
      weather = `我現在查不到${city[0]}的最新天氣。可查看中央氣象署的氣象隨選平台。\nhttps://wede.cwa.gov.tw/map`;
    }
  }
  return [today, weather].filter(Boolean).join("\n\n");
}
