import {isTaiwanArea} from "./daily-info.mjs";

const policyWords = /政府政策|政府補助|福利|敬老卡|愛心卡|長照|老人津貼|年金|報稅|所得稅|健保費|居住補助|租屋補助|申請補助|駕照|換照|監理|牌照|交通罰|超速罰|規定|法規|退費規定/u;
const trafficWords = /交通路線|交通怎麼|怎麼走|怎麼去|怎麼到|往哪走|怎麼搭|怎麼坐|搭哪|開車去|開車.{0,8}(?:到|多久)|從.{1,40}(?:去|到).{1,40}(?:搭|開|走)|路線|路況|塞車|高乘載|封路|末班車|首班車|時刻表|交通接駁|公車站牌|停車費/u;
const localWords = /急診動物醫院|24\s*小時動物醫院|查附近|找.{0,4}附近|附近的(?:藥局|公園|超市|超商|診所|郵局|停車場|動物醫院|獸醫|修車廠)|附近地點|附近有|附近哪|哪裡有|離.{1,25}最近|去哪裡找|幾點(?:開門|關門|打烊)|營業時間|找.{0,6}(?:水電師傅|修水管|水電行|修車廠|保養廠|動物醫院|獸醫|冷氣師傅)|最近的(?:藥局|超商|超市|診所|郵局|停車場)|(?:修車廠|動物醫院|水電行|冷氣師傅).{0,8}(?:哪裡找|在哪裡)|哪裡可以(?:領錢|停車|吃飯)/u;
const groceryWords = /買菜|菜市場|傳統市場|超市.{0,6}(?:買菜|蔬菜)|蔬菜價格|菜價|今天菜價|當季蔬果/u;
const shoppingWords = /購物|買東西|網購|比價|哪裡買|哪裡(?:有賣|能買)|買得到|售價|賣多少|多少錢買得到|網路哪.*買|哪.{0,6}(?:比較便宜|較划算)|價格比較|二手|中古|生活用品|日用品|舊家具|舊家電|這款.{0,8}(?:價格|多少錢)/u;
const gardenWords = /園藝|盆栽|澆水|施肥|換盆|種菜|蘭花|葉子.{0,4}(?:黃|枯|黑)|黃葉|病蟲害|農藥|植株|花盆|日照.{0,6}(?:植物|花)/u;
const repairWords = /水電|居家維修|家庭維修|冷氣|廚房.{0,8}(?:漏水|堵塞|故障|維修)|老屋|壁癌|牆壁裂|天花板漏|洗碗槽|瓦斯爐|抽油煙機|修水管|馬桶|水龍頭|漏水|排水堵|排水孔|跳電|插座|配電盤|斷路器|燈泡|水管|水塔|電熱水器|電箱|水壓|漏電/u;
const outageWords = /停水|復水|復供|停電|復電|淹水|積水警戒|供水減壓/u;
const autoWords = /汽車|車子|修車|引擎|發不動|車發不起來|儀表板|電瓶|故障燈|水箱|冷卻液|爆胎|胎壓|煞車|保養廠/iu;
const petWords = /貓咪|我家貓|家裡的貓|貓砂|貓糧|貓飼料|公貓|母貓|養貓|獸醫|貓.{0,6}(?:不吃|嘔吐|吐|喝水|抓|咬|掉毛|尿|拉肚子|呼吸)/u;
const communityWords = /社區|管委會|管理委員會|大樓管理|公共管線|共用管線|住戶規約|公寓大廈|樓上.{0,6}漏水/u;
const technologyWords = /科技趨勢|科技新聞|科技大事|科技有什麼新|半導體趨勢|AI.{0,6}(?:趨勢|新消息|發展|新聞)|人工智慧.{0,6}(?:趨勢|最新|發展)|(?:手機|AI|人工智慧|半導體|晶片|機器人).{0,8}(?:最新|發布|發表)|(?:最新|最近).{0,8}(?:科技|手機|AI|晶片|機器人)/iu;
const namedArea = /[\p{Script=Han}]{2,}(?:火車站|捷運站|車站|機場|公園|大學|醫院|夜市|商圈|區|鄉|鎮|路|街|寺|廟)/u;
const publicPlace = /[\p{Script=Han}]{2,}(?:車站|機場|公園|大學|醫院|夜市|商圈|寺|廟)/u;
const governmentFaq = "你想查哪一項政策或補助？例如「高雄敬老卡怎麼申請」或「高齡駕照到期怎麼換」。";
const localFaq = "你在哪個行政區或地標附近，想找什麼？例如「左營高鐵站附近有藥局嗎？」";
const routeFaq = "請說出發地和目的地，還有要搭車或開車。例如「從左營高鐵站到高雄長庚，怎麼搭車？」";
const shopFaq = "你想買或賣哪件東西？告訴我名稱或型號，例如「二手十人份大同電鍋通常賣多少？」。";
const gardenFaq = "你想問哪一種植物？可以說「我的蘭花葉子變黃」，或用「看照片」傳一張。";
const repairFaq = "哪裡有問題？例如「馬桶一直流水」或「水龍頭關了還在滴水」。";
const outageFaq = "想查停水、停電，還是淹水警戒？請說行政區或地標，例如「高雄鳳山今天有停水嗎？」。";
const autoFaq = "車子發生什麼事？可以先說症狀，例如「車子發不動」或「汽車冷氣只有風」。";
const catFaq = "貓咪遇到什麼情況？例如「一直抓家具」或「突然不吃飯」。";
const communityFaq = "是老屋修繕、社區管理，還是公共管線的問題？例如「社區天花板漏水，要先找誰？」。";
const fireSource = "https://www.nfa.gov.tw/cht/index.php?article_id=20255&code=list&flag=detail&ids=1468";

export function householdRisk(text) {
  const hypothetical = /預防|演練|新聞|假如/u.test(text);
  if (!hypothetical && /聞到.{0,8}瓦斯(?:味|臭)|(?:有|都是|好濃的)瓦斯味|瓦斯味(?:很重|很濃|好重)|瓦斯(?:漏氣|外洩|洩漏)/u.test(text)) {
    return "先離開有瓦斯味的地方。避免開關電器、開抽風機或點火。到安全處再打 119，或請瓦斯業者處理。\n來源：內政部消防署 https://mag.nfa.gov.tw/article.php?id=3654";
  }
  if (!hypothetical && /貓/u.test(text) && /張口呼吸|呼吸困難|喘不過氣|尿不出來|尿不出|無法排尿/u.test(text)) {
    return "這可能需要緊急就醫。請現在聯絡有急診的動物醫院，準備把貓咪送去；先不要自行餵藥。\n來源：台灣防止虐待動物協會 https://www.spca.org.tw/post/foster-emergency-guide";
  }
  if (!hypothetical && /煞車(?:失靈|沒反應|踩不住)|(?:車子|汽車).{0,8}(?:冒煙|起火)|引擎.{0,8}(?:冒煙|起火)/iu.test(text)) {
    return "先把注意力放在行車安全。如果已停在安全處，請保持停車並聯絡道路救援。車輛故障時，若能安全離開車道，請移到安全處再求助。\n來源：交通部高速公路局 https://www.freeway.gov.tw/Publish.aspx?cnid=516&p=2236";
  }
  if (!hypothetical && /(?:家裡|屋內|室內|一樓|住家).{0,14}(?:淹水|進水).{0,12}(?:上升|一直漲|受困|出不去)/u.test(text)) {
    return "先往安全的高處或樓上移動，避免踏進積水或碰電器。若有人受困，請打 119 並說明位置。\n來源：水利署防災資訊 https://fhy.wra.gov.tw/fhyv2/alert/warn";
  }
  const electric = /插座|插頭|開關|配電盤|電箱|電線|電器|延長線|漏電|觸電|電熱水器|電鍋/u.test(text);
  if (!electric || /預防|演練|新聞|假如/u.test(text)) return null;
  if (/冒煙|起火|著火|火花且冒煙/u.test(text)) {
    return `先離開有煙或火的地方，和家人到安全處，打 119。若逃生路線已有濃煙，別硬闖；到相對安全的房間關門，打 119 說明位置。\n來源：內政部消防署 ${fireSource}`;
  }
  if (/(?:漏水|積水|滴水|水滴|進水|泡水|淹水|滴到水|碰到水|受潮).{0,30}(?:插座|電箱|電線|電器|延長線|插頭)|(?:插座|電箱|電線|電器|延長線|插頭).{0,30}(?:漏水|積水|滴水|水滴|進水|泡水|淹水|滴到水|碰到水|受潮)/u.test(text)) {
    return "先離開積水的位置，讓家人也別靠近。避免碰濕掉的插座、電器或電箱。請合格電工檢查，有人觸電或有煙火就打 119。";
  }
  if (/觸電|被電到/u.test(text)) {
    return "先遠離可能漏電的設備。若有人仍接觸電源，避免直接碰他，請立刻打 119，照救護人員指示做。";
  }
  return null;
}

function hasArea(text) {
  const words = text.replace(/行政區|地區|附近區域|這一區|路線|走路|公路|國道|搭車路線/gu, "");
  return isTaiwanArea(words) || namedArea.test(words);
}

export function removePrivateDetails(text) {
  return text
    .replace(/([路街巷弄段])\s*\d+(?:[-之]\d+)?號(?:之\d+)?(?:\s*\d+樓(?:之\d+)?)?/gu, "$1附近")
    .replace(/(?<![\w])(?:\+886[-\s]?|0)9\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/gu, "（電話略）")
    .replace(/\b[A-Z][12]\d{8}\b/gi, "（證號略）");
}

function directionsLink(text) {
  const match = text.match(/從\s*([^，。？！?]{2,30}?)\s*(?:到|去)\s*([^，。？！?]{2,30}?)(?=\s*(?:怎麼|如何|要怎|搭車|開車|坐車|[，。？！?]|$))/u);
  if (!match) return null;
  const [, origin, destination] = match.map(s => s.trim());
  if (!hasArea(origin) || !hasArea(destination) || /(?:我家|你家|家裡|我這裡|住址|住家)/u.test(origin + destination)) return null;
  // Only public points or a district/city are inserted into a navigation URL.
  if ([origin, destination].some(place => /\d+號|附近|路$|街$/u.test(place) && !publicPlace.test(place))) return null;
  const mode = /開車|自駕/.test(text) ? "driving" : /走路|步行/.test(text) ? "walking" : "transit";
  return `https://www.google.com/maps/dir/?${new URLSearchParams({api: "1", origin, destination, travelmode: mode})}`;
}

function kindOf(text) {
  if (policyWords.test(text)) return "policy";
  if (outageWords.test(text)) return "outage";
  if (trafficWords.test(text)) return "transport";
  if (groceryWords.test(text) && /哪裡|哪個|附近|幾點|有開|今天菜價|價格|菜價|多少錢|當季|市場|超市/u.test(text)) {
    return /哪裡|哪個|附近|幾點|有開|市場|超市/u.test(text) && !/價格|菜價|多少錢/u.test(text)
      ? "nearby" : "shopping";
  }
  if (shoppingWords.test(text)) return "shopping";
  if (localWords.test(text)) return "nearby";
  if (communityWords.test(text)) return "community";
  if (autoWords.test(text)) return "auto";
  if (petWords.test(text)) return "pet";
  if (repairWords.test(text)) return "repair";
  if (gardenWords.test(text)) return "garden";
  if (technologyWords.test(text)) return "technology";
  return null;
}

export function everydayLookup(text, history) {
  let kind = kindOf(text);
  let query = text;
  const previous = history.slice().reverse().find(turn => turn.role === "user")?.content;
  const lastReply = history.at(-1)?.content;
  const followupKinds = new Map([[governmentFaq, "policy"], [routeFaq, "transport"], [shopFaq, "shopping"], [gardenFaq, "garden"], [repairFaq, "repair"], [outageFaq, "outage"], [autoFaq, "auto"], [catFaq, "pet"], [communityFaq, "community"]]);
  const followup = lastReply === localFaq ? (hasArea(text) ? "nearby" : null) : followupKinds.get(lastReply);
  if (!kind && typeof previous === "string" && followup) {
    kind = followup;
    query = `${previous}。補充：${text}`;
  }
  if (!kind) return null;

  const terse = text.replace(/[。？?！!\s]/gu, "");
  if (kind === "policy" && /^(?:查)?(?:政府政策|政府補助|福利|政府服務)$/u.test(terse)) return {reply: governmentFaq};
  if (kind === "transport" && /^(?:查)?(?:交通路線|交通怎麼走|路線|怎麼去|怎麼搭|路況)$/u.test(terse)) return {reply: routeFaq};
  if (kind === "shopping" && /^(?:查)?(?:購物|買東西|比價|網購|哪裡買|二手行情|生活用品買賣)$/u.test(terse)) return {reply: shopFaq};
  if (kind === "garden" && /^(?:園藝|種植物|植物照顧)$/u.test(terse)) return {reply: gardenFaq};
  if (kind === "repair" && /^(?:居家)?(?:水電|修繕|水電修繕|冷氣|家庭維修|老屋)$/u.test(terse)) return {reply: repairFaq};
  if (kind === "auto" && /^(?:汽車|汽車故障|汽車維修|修車)$/u.test(terse)) return {reply: autoFaq};
  if (kind === "pet" && /^(?:貓咪|養貓|貓咪照顧)$/u.test(terse)) return {reply: catFaq};
  if (kind === "community" && /^(?:老屋社區|公寓大廈|社區|管委會)$/u.test(terse)) return {reply: communityFaq};
  if (kind === "outage" && !hasArea(query)) return {reply: outageFaq};
  if (kind === "nearby" && !hasArea(query)) return {reply: localFaq};
  if (kind === "transport" && /(?:怎麼去|怎麼到|怎麼搭|怎麼坐)/u.test(query) &&
      !/從.{1,35}(?:到|去|往)/u.test(query)) {
    return {reply: routeFaq};
  }

  const safeQuery = removePrivateDetails(query);
  return {kind, query: safeQuery, map: kind === "transport" ? directionsLink(safeQuery) : null};
}
