const destination = /日本|東京|大阪|京都|奈良|神戶|北海道|札幌|沖繩|九州|福岡|名古屋|箱根|富士山|成田|羽田|關西機場|歐洲|法國|巴黎|德國|柏林|慕尼黑|義大利|意大利|羅馬|米蘭|威尼斯|佛羅倫斯|西班牙|南法|南義|北歐|東歐|馬德里|巴塞隆納|葡萄牙|里斯本|荷蘭|阿姆斯特丹|瑞士|蘇黎世|奧地利|維也納|捷克|布拉格|英國|倫敦|愛丁堡|冰島|挪威|瑞典|丹麥|芬蘭|希臘|雅典|比利時|布魯塞爾|匈牙利|布達佩斯|克羅埃西亞|斯洛維尼亞|波蘭|華沙|赫爾辛基|國外|海外|出國/u;
const japan = /日本|東京|大阪|京都|奈良|神戶|北海道|札幌|沖繩|九州|福岡|名古屋|箱根|富士山|成田|羽田|關西機場|廣島|仙台|金澤|熊本|長崎|鹿兒島|高山|白川鄉|立山|河口湖/u;
const activity = /旅行|旅遊|自由行|景點|行程|好玩|(?:去|到).{0,12}(?:玩|逛)|適合去哪|怎麼玩|要帶什麼|穿什麼|行前|打包|賞櫻|櫻花|去哪玩|玩什麼|門票|機場|機票|飛機|航班|航空|入境|簽證|護照|海關|托運|行李|轉機|地鐵|交通|車票|新幹線|火車|飯店|住宿|怎麼[搭走去到玩]|如何[搭走去到玩]|無障礙|行人|去玩|適合.{0,8}(?:玩|逛|走)/u;
const group = /旅行團|旅遊團|旅行社|跟團|團費|成團|出團|團體旅遊/u;
const weather = /天氣|氣候|氣溫|溫度|幾度|下雨|下雪|帶傘|會冷|很冷|熱不熱|冷不冷|穿什麼|穿多|颱風|降雨|降雪/u;
const broadRegion = /(?:日本|歐洲|法國|德國|義大利|意大利|英國|西班牙|瑞士|捷克|冰島|荷蘭|葡萄牙|希臘|國外|海外|出國)(?=.{0,12}(?:天氣|氣溫|下雨|下雪|氣候|幾度|冷|熱|穿|帶傘))/u;
const monthlyWeather = /(?:[0-9]{1,2}|[一二三四五六七八九十]{1,3})\s*月(?!\s*[0-9一二三四五六七八九十]{1,3}\s*[日號])|一年|季節|氣候|月份|平均/u;
const timeSpecified = /\d{4}|明年|今年|下個月|這個月|本月|上個月|昨天|前天|後天|明天|今天|現在|目前|即時|最新|(?:下|這)(?:個)?(?:週|周|星期|禮拜)|(?:[0-9]{1,2}|[一二三四五六七八九十]{1,3})\s*月/u;
const specificWeatherDate = /(?:[0-9]{1,2}|[一二三四五六七八九十]{1,3})\s*月|月底|月初|後天|下(?:個)?(?:星期|禮拜|週|周)|(?:這|下)週末/u;
const cityPrompt = "你想查哪個城市的天氣？例如東京、巴黎或羅馬。";
const groupPrompt = "你想跟團去哪裡？例如日本、義大利或瑞士。";

export function japanTripContext(query, tripMonth, now, kind) {
  if (!/^\d{4}-\d{2}$/u.test(tripMonth ?? "") || !japan.test(query) || timeSpecified.test(query)) return query;
  if (kind === "travelWeather" && !/旅行|旅遊|行程|穿什麼|穿多|行李|(?:去|到).{0,8}(?:天氣|會冷)/u.test(query)) return query;
  const currentMonth = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Taipei", year: "numeric", month: "2-digit"})
    .format(now);
  if (tripMonth < currentMonth) return query;
  const [year, month] = tripMonth.split("-").map(Number);
  return `${query}。若這題是為家人安排日本旅遊，預計 ${year} 年 ${month} 月出發，確切城市和日期尚未提供；適用時請把月份當成規劃背景。`;
}

export function japanMarchOverview(query, kind) {
  if (kind !== "travel" || !/日本/u.test(query) || japan.test(query.replaceAll("日本", "")) ||
      !/(?:3|三)\s*月/u.test(query) ||
      !/去哪|好玩|怎麼玩|景點|行程/u.test(query) ||
      /航班|機票|價格|門票|入境|簽證|開放|營業|怎麼搭|哪天|最新|比較|查網路/u.test(query)) return null;
  return "去旅行，可以先挑一個城市住幾晚，每天安排一個主要景點。\n"
    + "想逛公園和博物館，可考慮東京上野。想看古都，可考慮京都，熱門景點盡量避開尖峰。三月早晚可能偏冷，帶一件保暖外套。櫻花花期每年不同，出發前再查。\n"
    + "你們比較想去東京，還是京都一帶？\n\n"
    + "來源\n日本觀光局《3 月的日本》\nhttps://www.japan.travel/tw/guide/march/\nhttps://www.japan.travel/tw/guide/spring-guide/";
}

function redact(text) {
  return text.replace(/(?:護照(?:號碼|號|編號)|訂位(?:代碼|編號)|訂單編號)[：:\s是]*[A-Z0-9-]{5,}/giu, "（私人編號略）");
}

export function travelLookup(text, history, hasTaiwanArea) {
  const prior = history.slice().reverse().find(turn => turn.role === "user")?.content ?? "";
  const last = history.at(-1)?.content;
  const foreign = destination.test(text) || japan.test(text);
  const tour = group.test(text);
  const forecast = weather.test(text);
  if (last === cityPrompt && !forecast && !tour && !activity.test(text) && text.length < 25) {
    return {kind: "travelWeather", query: redact(`${prior}。查詢的城市是 ${text}`)};
  }
  if (last === groupPrompt && foreign && !forecast && !activity.test(text)) {
    return {kind: "travelGroup", query: redact(`${prior}。旅行團目的地是 ${text}`)};
  }
  const sameTrip = (destination.test(prior) || japan.test(prior)) && (activity.test(prior) || group.test(prior) || weather.test(prior)) &&
    !hasTaiwanArea && /^(?:那|還有|如果|下週|明天|後天|大概|跟團|團費|天氣|會下|會冷|要帶|怎麼搭)/u.test(text);
  if (forecast && !foreign && !sameTrip && (monthlyWeather.test(text) || specificWeatherDate.test(text))) {
    return {kind: "travelWeather", query: redact(hasTaiwanArea ? text : `高雄：${text}`)};
  }
  if (!tour && !(foreign || sameTrip) && !/入境規定|需要簽證|出國行李|出國旅遊/u.test(text)) return null;
  if (foreign && !tour && !forecast && !activity.test(text) && (destination.test(prior) || japan.test(prior)) &&
      (weather.test(prior) || activity.test(prior) || group.test(prior)) && text.length < 25) {
    return {kind: group.test(prior) ? "travelGroup" : weather.test(prior) ? "travelWeather" : "travel",
      query: redact(`前一題：${prior}。這次要查的目的地：${text}。保留前一題的日期與需求，地點以這次為準。`)};
  }
  if (!tour && !forecast && !activity.test(text)) return null;
  if (tour && !foreign && !sameTrip && !hasTaiwanArea) return {reply: groupPrompt};
  const remaining = text.replace(broadRegion, "");
  if (forecast && !tour && broadRegion.test(text) && !destination.test(remaining) && !japan.test(remaining) &&
      !monthlyWeather.test(text) && !/旅行|旅遊|行程|穿什麼|穿多|行李|(?:去|到).{0,8}(?:天氣|會冷)/u.test(text)) return {reply: cityPrompt};
  const kind = tour ? "travelGroup" : forecast ? "travelWeather" : "travel";
  return {kind, query: redact(!foreign && sameTrip ? `${prior}。接著問：${text}` : text)};
}
