import {kaohsiungDistrict} from "./kaohsiung-weather.mjs";

const page = "https://ksepb.kcg.gov.tw/WasteCollectionStatus";
const map = "https://kepbgps.kcg.gov.tw/";
const stopsApi = "https://ksepb.kcg.gov.tw/api/wastecollectionstatus/stops";
const vehiclesApi = "https://openapi.kcg.gov.tw/Api/Service/Get/aaf4ce4b-4ca8-43de-bfaf-6dc97e89cac0";
export const wasteRulesLink = "https://ksemd.ksepb.kcg.gov.tw/StaticPage/waste-collection";
const compost = "https://ksepb.kcg.gov.tw/staticpage/management07";
const locationPrompt = "你想查哪條路或哪個地標的垃圾車？例如「三民區建國路」或「高雄車站」。";
const sortingPrompt = `高雄家用垃圾先分成一般垃圾、資源回收和廚餘。大型家具另外向清潔隊詢問清運。\n\n想查哪樣東西怎麼丟？例如「用完的電池可以回收嗎？」\n\n高雄市清潔管理處\n${wasteRulesLink}`;
const truck = /垃圾車|清潔車|回收車|資源回收車|清運時間|清運地點|清運路線|倒垃圾|收垃圾|收廚餘|定點收運/u;
const sorting = /垃圾分類|資源回收|廚餘|回收規則|回收分類|可以回收|能回收|可回收嗎|怎麼回收|怎麼丟|算什麼垃圾|丟哪[一個桶裡]|可以丟垃圾車|丟一般垃圾|當垃圾丟|大型垃圾|大型廢棄物|廢家具/u;
const dateFormat = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Taipei", dateStyle: "short"});
const timeFormat = new Intl.DateTimeFormat("en-GB", {timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});

export function wasteLookup(text, history = []) {
  const last = history.at(-1)?.content;
  const asksRoute = truck.test(text);
  const asksSorting = sorting.test(text);
  if (!asksRoute && !asksSorting && last !== locationPrompt && last !== sortingPrompt) return null;
  const terse = text.replace(/[？?。！!\s]/gu, "");
  if (asksSorting && (!asksRoute || /怎麼丟|可以丟垃圾車|丟一般垃圾|垃圾分類/u.test(text))) {
    if (/^(?:查)?(?:垃圾分類(?:規則)?|回收分類|回收規則)$/u.test(terse)) return {reply: sortingPrompt};
    if (/^(?:查)?(?:廚餘|廚餘分類|廚餘怎麼分類|廚餘怎麼丟)[嗎呢]?$/u.test(terse)) {
      return {reply: `高雄家戶廚餘分生廚餘和熟廚餘。先瀝乾，拿掉塑膠袋、牙籤和免洗餐具，再倒進清潔隊對應的廚餘桶。\n\n高雄市廚餘分類對照表\n${compost}`};
    }
    if (/乾電池|鹼性電池/u.test(text) && !/膨脹|破損|漏液|鋰|混在|大量|台北|新北|桃園|台中|台南|屏東/u.test(text)) {
      return {reply: "用完的家用乾電池屬於資源回收，請另外放，交給資源回收車。\n\n高雄市環保局資源回收分類\nhttps://ksepb.kcg.gov.tw/StaticPage/management06"};
    }
    return {kind: "wasteRules", query: text};
  }
  if (last === sortingPrompt && !asksRoute) return {kind: "wasteRules", query: `高雄家戶垃圾怎麼分類：${text}`};
  const otherCity = /台北|新北|基隆|桃園市|新竹|苗栗|台中|彰化|南投|雲林|嘉義|台南|屏東|宜蘭|花蓮|台東|澎湖|金門|馬祖/u;
  const dateOutsideToday = /明天|後天|昨天|前天|週[一二三四五六日]|星期[一二三四五六日天]|禮拜[一二三四五六日天]|連假|春節|下[週周]|\d{1,2}\s*月\s*\d/u;
  if (otherCity.test(text)) return {kind: "wasteSchedule", query: text};
  const district = kaohsiungDistrict(text)?.name;
  let location = text.replace(/高雄市?/gu, "");
  if (district) location = location.replace(district, " ").replace(district.slice(0, -1), " ");
  location = location
    .replace(/資源回收車|垃圾車|清潔車|回收車|清運(?:時間|地點|路線)?|倒垃圾|收垃圾|收廚餘|定點收運/gu, " ")
    .replace(/(?:今天|今晚|現在|目前|下午|早上|晚上|明天|後天|昨天|前天|連假|春節|週[一二三四五六日]|星期[一二三四五六日天]|禮拜[一二三四五六日天]|下[週周]|請問|可以|幫我|查詢|查一下|查|附近|幾點到|幾點來|幾點|什麼時候到|什麼時候來|什麼時候|時間|地點|停靠點|停在哪裡|停哪裡|在哪裡|哪裡|在哪|到了沒|到哪了|還有|有沒有|還沒|已經|位置|即時|會到|路線|嗎|呢)/gu, " ")
    .replace(/(?:\d{1,5})(?:[-之]\d+)?號(?:之\d+)?(?:\d+樓)?/gu, " ")
    .replace(/^[\s，。？！?！：:、的在要去哪]+|[\s，。？！?！：:、的在要去哪來到]+$/gu, "")
    .replace(/\s+/gu, "");
  const village = location.match(/^([\p{Script=Han}]{2,5}里)(?![一二三四五六七八九十]*路)/u)?.[1];
  const keyword = village ? location.slice(village.length) : location;
  const prior = last === locationPrompt ? history.at(-2)?.content ?? "" : "";
  if (dateOutsideToday.test(text) || dateOutsideToday.test(prior)) {
    if (!district && !village && keyword.length < 2) return {reply: locationPrompt};
    return {kind: "wasteSchedule", query: prior ? `${prior}，地點：${text}` : text};
  }
  if ((!village && keyword.length < 2) || keyword.length > 30) return {reply: locationPrompt};
  return {kind: "wasteToday", area: district, village, keyword,
    facility: /回收車|資源回收車/u.test(text) ? "回收" : /收廚餘/u.test(text) ? "廚餘" : "垃圾",
    live: /現在|目前|位置|即時|到哪了|到了沒|在哪裡/u.test(text)};
}

function queryUrl(path, params) {
  const url = new URL(path);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url;
}

async function json(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error(`Waste data HTTP ${response.status}`);
  return response.json();
}

export function selectStops(data, request, now) {
  const time = timeFormat.format(now);
  const rows = new Map();
  for (const row of data.items ?? []) {
    if (!row?.caption || !row.area || !row.task?.includes(request.facility) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/u.test(row.startTime ?? "")) continue;
    if (request.area && row.area !== request.area) continue;
    const key = [row.area, row.caption, row.task, row.startTime].join(":");
    rows.set(key, row);
  }
  const all = [...rows.values()];
  const upcoming = row => (row.endTime || row.startTime) >= time;
  const ordered = all.sort((a, b) => upcoming(a) !== upcoming(b) ? Number(upcoming(b)) - Number(upcoming(a)) :
    upcoming(a) ? a.startTime.localeCompare(b.startTime) : b.startTime.localeCompare(a.startTime));
  return ordered.slice(0, 3);
}

async function vehiclePosition(license, now) {
  if (!license) return "";
  try {
    const {data} = await json(vehiclesApi);
    const vehicle = data?.find(row => row.car === license);
    const at = Date.parse(`${vehicle?.time}+08:00`);
    if (!vehicle?.location || !Number.isFinite(at) || at > now.getTime() || now.getTime() - at > 300000) return "";
    return `車牌 ${license}｜${vehicle.time.slice(11, 16)} 定位在 ${vehicle.location}。`;
  } catch {
    return "";
  }
}

export async function lookupWasteToday(request, now) {
  const url = queryUrl(stopsApi, {pageIndex: "1", pageSize: "100", area: request.area,
    village: request.village, keyword: request.keyword});
  const links = `高雄清運預估\n${page}\n清潔車即時地圖\n${map}`;
  const label = [request.area, request.village, request.keyword].filter(Boolean).join("");
  const day = dateFormat.format(now);
  try {
    const data = await json(url);
    const freshness = data.updatedAt?.replaceAll("/", "-");
    if (!freshness?.startsWith(day) || !Array.isArray(data.items)) throw new Error("Today's stop feed unavailable");
    const stops = selectStops(data, request, now);
    if (!stops.length) {
      return `今天查不到「${label}」的${request.facility}到點資料。可以換成附近的路口或地標再查，或在官方地圖確認。\n\n${links}`;
    }
    const time = timeFormat.format(now);
    const lines = stops.map(row => {
      const end = /^([01]\d|2[0-3]):[0-5]\d$/u.test(row.endTime ?? "") ? row.endTime : row.startTime;
      const clock = row.startTime === end ? row.startTime : `${row.startTime}～${end}`;
      return `${clock}｜${row.area}${row.caption}${end < time ? "（預估時段已過）" : ""}`;
    });
    const vehicle = request.live ? await vehiclePosition(stops[0].carLicence, now) : "";
    return [
      `${day.slice(5).replace("-", "/")} ${label}｜${request.facility}車到點預估`,
      lines.join("\n"), vehicle || (request.live ? "這個停靠點對應的車輛目前沒有可確認的即時位置。" : ""),
      `資料更新 ${data.updatedAt.slice(11, 16)}。到點時間會隨清運調整。`, links,
    ].filter(Boolean).join("\n\n");
  } catch {
    return `我現在查不到「${label}」今天的清運預估。可以直接打開環保局的即時地圖確認。\n\n${links}`;
  }
}
