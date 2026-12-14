// District names and IDs from the Central Weather Administration township forecast.
const districts = new Map([
  ["鹽埕區", "6400100"],
  ["鼓山區", "6400200"],
  ["左營區", "6400300"],
  ["楠梓區", "6400400"],
  ["三民區", "6400500"],
  ["新興區", "6400600"],
  ["前金區", "6400700"],
  ["苓雅區", "6400800"],
  ["前鎮區", "6400900"],
  ["旗津區", "6401000"],
  ["小港區", "6401100"],
  ["鳳山區", "6401200"],
  ["林園區", "6401300"],
  ["大寮區", "6401400"],
  ["大樹區", "6401500"],
  ["大社區", "6401600"],
  ["仁武區", "6401700"],
  ["鳥松區", "6401800"],
  ["岡山區", "6401900"],
  ["橋頭區", "6402000"],
  ["燕巢區", "6402100"],
  ["田寮區", "6402200"],
  ["阿蓮區", "6402300"],
  ["路竹區", "6402400"],
  ["湖內區", "6402500"],
  ["茄萣區", "6402600"],
  ["永安區", "6402700"],
  ["彌陀區", "6402800"],
  ["梓官區", "6402900"],
  ["旗山區", "6403000"],
  ["美濃區", "6403100"],
  ["六龜區", "6403200"],
  ["甲仙區", "6403300"],
  ["杉林區", "6403400"],
  ["內門區", "6403500"],
  ["茂林區", "6403600"],
  ["桃源區", "6403700"],
  ["那瑪夏區", "6403800"],
]);

const base = "https://www.cwa.gov.tw/V8/C/W/Town";
const timeZone = "Asia/Taipei";
const monthDay = new Intl.DateTimeFormat("en-US", {timeZone, month: "numeric", day: "numeric"});
const hour = new Intl.DateTimeFormat("en-GB", {timeZone, hour: "2-digit", hourCycle: "h23"});
const ambiguous = new Set(["新興", "永安", "大社", "大樹", "鼓山", "桃源", "內門", "湖內"]);

export function kaohsiungDistrict(text) {
  for (const [name, id] of districts) {
    if (text.includes(name)) return {name, id};
  }
  // A bare district name is common in a spoken weather question.
  const hasCity = /高雄/u.test(text);
  for (const [name, id] of districts) {
    const short = name.slice(0, -1);
    const direct = new RegExp(`^(?:請問|查|幫我查)?\\s*${short}(?=今天|明天|後天|現在|天氣|氣溫|會不會|要不要)`, "u");
    if (text.includes(short) && (hasCity || !ambiguous.has(short) || direct.test(text))) return {name, id};
  }
  return null;
}

export function districtPage(id) {
  return `${base}/Town.html?TID=${id}`;
}

export function readDistrictForecast(html, date, firstHour) {
  const day = [...html.matchAll(/<th id="(PC3_D\d+)" headers="PC3_D"[^>]*>(\d{1,2}\/\d{1,2})<br\s*\/?\s*>/gu)]
    .find(([, , label]) => label === date)?.[1];
  if (!day) return null;
  const slots = new Map();
  for (const [, field, headers, value] of html.matchAll(/<td\b[^>]*\bheaders="PC3_(T|Wx|Po) ([^"]+)"[^>]*>([\s\S]*?)<\/td>/gu)) {
    for (const header of headers.split(" ")) {
      if (!header.startsWith(`${day}H`)) continue;
      const at = Number(header.slice(day.length + 1));
      if (at < firstHour || at > 23) continue;
      const item = slots.get(at) ?? {};
      if (field === "T") item.temp = Number(value.match(/class="tem-C[^"]*">(-?\d+)<\/span>/u)?.[1]);
      if (field === "Wx") item.weather = value.match(/alt="天氣圖示，([^"]+)"/u)?.[1];
      if (field === "Po") item.rain = Number(value.match(/^\s*(\d{1,3})\s*%\s*$/u)?.[1]);
      slots.set(at, item);
    }
  }
  const hours = [...slots.values()];
  const temperatures = hours.map(item => item.temp).filter(Number.isFinite);
  const probabilities = hours.map(item => item.rain).filter(Number.isFinite);
  if (!temperatures.length && !probabilities.length) return null;
  return {
    min: temperatures.length ? Math.min(...temperatures) : null,
    max: temperatures.length ? Math.max(...temperatures) : null,
    probability: probabilities.length ? Math.max(...probabilities) : null,
    conditions: [...new Set(hours.map(item => item.weather).filter(Boolean))].slice(0, 3),
  };
}

export async function kaohsiungForecast(district, now, days, umbrella) {
  const time = new Date(now.getTime() + days * 86400000);
  const name = `高雄市${district.name}`;
  const link = districtPage(district.id);
  const label = ["今天接下來", "明天", "後天"][days];
  try {
    const response = await fetch(`${base}/MOD/3hr/${district.id}_3hr_PC.html`, {
      signal: AbortSignal.timeout(4500), cf: {cacheTtl: 120},
    });
    if (!response.ok) throw new Error("District weather unavailable");
    const data = readDistrictForecast(await response.text(), monthDay.format(time), days ? 0 : Number(hour.format(now)));
    if (!data) throw new Error("District forecast missing for this date");
    const {min, max, probability, conditions} = data;
    const lines = [`${name}${label}${conditions.length ? `，${conditions.join("、")}` : ""}。`];
    if (min !== null) lines.push(min === max ? `氣溫約 ${min} 度。` : `氣溫約 ${min} 到 ${max} 度。`);
    if (probability !== null) lines.push(`最高降雨機率 ${probability}%。`);
    if (conditions.some(value => /雨/u.test(value)) || probability >= 40) lines.push("出門建議帶傘。");
    else if (umbrella && probability !== null) lines.push("預報降雨機率偏低。");
    lines.push(`天氣資料：中央氣象署\n${link}`);
    return lines.join("\n");
  } catch {
    return `我現在查不到${name}的最新預報，可以看中央氣象署的${district.name}天氣。\n${link}`;
  }
}
