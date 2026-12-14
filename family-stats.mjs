import {wasteLookup} from "./waste-info.mjs";
import {entertainmentLookup} from "./entertainment-info.mjs";
import {everydayLookup} from "./everyday-info.mjs";
import {travelLookup} from "./travel-info.mjs";
import {isTaiwanArea} from "./daily-info.mjs";

const topics = new Set(["weather", "travel", "travelGroup", "health", "phone", "news", "stock", "date",
  "policy", "outage", "transport", "shopping", "nearby", "community", "auto", "pet", "repair", "garden",
  "technology", "waste", "companion", "entertainment", "appointment", "groceries", "cooking", "exercise", "other", "image", "unclear"]);
const outcomes = new Set(["answered", "needs_confirmation", "needs_retry", "delivery_failed"]);
const dateFormat = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Taipei", dateStyle: "short"});

function topicOf(question, history, channel) {
  if (channel === "image") return "image";
  if (!question) return "unclear";
  if (wasteLookup(question, history)) return "waste";
  if (question === "陪伴聊天") return "companion";
  if (/長庚|掛號|看診進度|回診|門診/u.test(question)) return "appointment";
  if (/煮飯|怎麼煮|怎麼炒|怎麼蒸|食譜|家常菜|冰箱.{0,8}有/u.test(question)) return "cooking";
  if (/買菜|菜市場|傳統市場|菜價|當季蔬果/u.test(question)) return "groceries";
  if (/運動|散步|坐姿活動|健走|伸展|做操/u.test(question)) return "exercise";
  if (entertainmentLookup(question, history)) return "entertainment";
  const travel = travelLookup(question, history, isTaiwanArea(question));
  if (travel?.kind === "travelGroup" || /旅行團|跟團|團費/u.test(question)) return "travelGroup";
  if (travel?.kind === "travel" || /旅遊|景點|出國|簽證/u.test(question)) return "travel";
  const everyday = everydayLookup(question, history)?.kind;
  if (everyday === "outage") return everyday;
  if (/天氣|氣候|氣溫|下雨|帶傘|幾度/u.test(question)) return "weather";
  if (/股價|股市|收盤|台股|股票|美股|ETF/iu.test(question)) return "stock";
  if (everyday) return everyday;
  if (/手機|iPhone|安卓|字體|LINE/iu.test(question)) return "phone";
  if (/身體|看醫生|不舒服|藥物|症狀|血壓|血糖|醫院/u.test(question)) return "health";
  if (/新聞|時事|頭條/u.test(question)) return "news";
  if (/幾月幾號|日期|幾點|星期幾/u.test(question)) return "date";
  return "other";
}

export async function recordQuestion(env, event, measurement, delivered) {
  const channel = event.message?.type;
  if (!["text", "audio", "image"].includes(channel)) return;
  try {
    const {question, history, outcome} = measurement;
    const response = await env.REPLY_CONTEXT.getByName("family-question-stats").fetch(
      "https://reply-context/question-stats", {method: "POST", body: JSON.stringify({
        channel, topic: topicOf(question, history, channel), outcome: delivered ? outcome : "delivery_failed",
      })});
    if (!response.ok) throw new Error("Stats unavailable");
  } catch {
    console.error("Weekly family statistics write failed");
  }
}

export async function questionStats(request, storage, now = Date.now()) {
  const since = dateFormat.format(now - 29 * 86400000);
  if (request.method === "POST") {
    const {topic, channel, outcome} = await request.json();
    if (!topics.has(topic) || !["text", "audio", "image"].includes(channel) || !outcomes.has(outcome)) {
      return new Response(null, {status: 400});
    }
    const key = dateFormat.format(now);
    await storage.transaction(async txn => {
      const daily = (await txn.get(key)) ?? {};
      const bucket = [topic, channel, outcome].join(":");
      daily[bucket] = (daily[bucket] ?? 0) + 1;
      await txn.put(key, daily);
      const old = await txn.list({end: since});
      if (old.size) await txn.delete([...old.keys()]);
    });
    return new Response(null, {status: 204});
  }
  if (request.method !== "GET") return new Response(null, {status: 405});
  const days = await storage.list({start: since});
  const counts = {};
  for (const daily of days.values()) {
    for (const [bucket, count] of Object.entries(daily)) counts[bucket] = (counts[bucket] ?? 0) + count;
  }
  return Response.json({since, through: dateFormat.format(now), counts},
    {headers: {"Cache-Control": "no-store"}});
}
