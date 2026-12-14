import {personalize} from "./preferences.mjs";
import {lakeButtons, lakeMorningCron, lakeWeatherBrief, publishLakeWeather} from "./lake-weather.mjs";
import {questionStats, recordQuestion} from "./family-stats.mjs";
import {collectNotices, publishNotices, lookupFamilyNotice, noticeButtons} from "./weekly-notices.mjs";
import {Buffer} from "node:buffer";
import {currentInfo, lookupSpokenEntertainment, offerTopic, politicalConversation, seniorHealthGuidance, webSearchTopic} from "./current-info.mjs";
import {baseModel, chooseModel, reasoningEffort} from "./model-routing.mjs";

const instructions = "你是家人的 LINE 小幫手。用台灣常用的繁體中文，語氣親切、尊重。需要地方背景而對方沒指定時，以高雄及南部生活情境為預設；對方明確說了地點時，使用指定地點。\n先說答案，再列最多四個容易照著做的步驟。買菜煮飯時，可按現有食材列一兩道簡單家常菜，附適量的份量、購物清單和安全作法，缺食材或人數可問一項。運動時優先考量使用者平常走動能力，可提供簡單散步或坐姿活動；有胸痛、呼吸困難、明顯頭暈或剛手術等情況，先引導尋求醫療評估，不自訂運動量。每段簡短，避免術語。\n如果一句話有停頓、重複或意思不容易跟上，先耐心接住能聽懂的部分，用「我聽到的是……，我有理解對嗎？」確認一件事。讓對方慢慢補充，避免批評說法、糾正語氣或擅自補完他的意思。\n遇到用藥或健康問題，不做診斷或指示變更用藥。疑似緊急狀況時，\n請對方立刻找身邊的人並聯絡當地緊急救援。疑似詐騙時提醒先停下，請家人協助查證。\n不要要求對方提供驗證碼、密碼、證件或金融資料，也不要在回答裡重複這些資料。\n照片中的植物症狀只能說可能原因，先問植物和環境，別猜農藥用量或混用。若水電問題牽涉電箱配線、漏電、冒煙或設備受潮，先提醒遠離與尋求合格人員。";

const encoder = new TextEncoder();
const replyContextTtl = 24 * 60 * 60 * 1000;
const buttonIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const mediaTtl = 30 * 60 * 1000;
const imageLimit = 1024 * 1024;
const audioLimit = 5 * 1024 * 1024;
const audioDurationLimit = 3 * 60 * 1000;
const imageQuestion = "（使用者傳了一張照片，希望了解內容或知道下一步怎麼做。）";
const help = "我是家裡的小幫手。\n\n打「問 高雄今天要帶傘嗎？」或用 @ 選我。想追問，就長按我的回答，點「回覆」。\n\n下方有「語音提問」、「生活查詢」、「上網查」和「陪我聊聊」。";
const mediaActions = {
  "語音查劇名": {type: "audio", purpose: "entertainment", prompt: "直接錄音念劇名、電影名或演員名字就好。你有 30 分鐘可以準備。"},
  "問照片": {type: "image", prompt: "可以傳一張照片或截圖給我。請先遮住姓名、帳號、驗證碼等個人資料。慢慢找就好，30 分鐘內傳一張即可。"},
  "問語音": {type: "audio", prompt: "可以用 LINE 錄一段語音問我。有 30 分鐘可以準備，一則可以講到 3 分鐘，慢慢講、停一下都可以。"},
};
const helpButtons = [
  {type: "action", action: {type: "message", label: "看照片", text: "問照片"}},
  {type: "action", action: {type: "message", label: "語音提問", text: "問語音"}},
  {type: "action", action: {type: "message", label: "生活查詢", text: "生活查詢"}},
  {type: "action", action: {type: "message", label: "上網查", text: "上網查"}},
  {type: "action", action: {type: "message", label: "現在時間", text: "問 現在幾點"}},
  {type: "action", action: {type: "message", label: "今天天氣", text: "問 今天天氣"}},
  {type: "action", action: {type: "message", label: "今日新聞", text: "問 今天有什麼新聞"}},
  {type: "action", action: {type: "message", label: "查股價", text: "問 股價"}},
  {type: "action", action: {type: "postback", label: "陪我聊聊", data: "companionStart", inputOption: "openVoice"}},
  {type: "action", action: {type: "message", label: "科技趨勢", text: "問 科技趨勢"}},
  {type: "action", action: {type: "message", label: "長庚掛號", text: "問 高雄長庚掛號"}},
  {type: "action", action: {type: "message", label: "買菜煮飯", text: "問 幫我想一道簡單家常菜"}},
  {type: "action", action: {type: "message", label: "運動", text: "問 我想開始做簡單運動"}},
];
const lifeHelp = "想查哪一種？可以點下面，也可以直接說。\n\n例如「鳳山今天有停水嗎？」、「汽車發不動」或「水龍頭關了還滴水」。";
const lifeButtons = [
  ...noticeButtons,
  {type: "action", action: {type: "message", label: "附近地點", text: "問 找附近地點"}},
  {type: "action", action: {type: "message", label: "交通路線", text: "問 查交通路線"}},
  {type: "action", action: {type: "message", label: "購物比價", text: "問 比價"}},
  {type: "action", action: {type: "message", label: "政府政策", text: "問 政府政策"}},
  {type: "action", action: {type: "message", label: "二手行情", text: "問 二手行情"}},
  {type: "action", action: {type: "message", label: "園藝照顧", text: "問 園藝"}},
  {type: "action", action: {type: "message", label: "水電修繕", text: "問 水電"}},
  {type: "action", action: {type: "message", label: "汽車故障", text: "問 汽車故障"}},
  {type: "action", action: {type: "message", label: "家用冷氣", text: "問 冷氣"}},
  {type: "action", action: {type: "postback", label: "更多生活查詢", data: "lifeMore"}},
];
const moreLifeButtons = [
  {type: "action", action: {type: "message", label: "貓咪照顧", text: "問 貓咪"}},
  {type: "action", action: {type: "message", label: "老屋社區", text: "問 老屋社區"}},
  {type: "action", action: {type: "message", label: "追劇看電影", text: "影劇查詢"}},
];
const companionVoiceButton = {type: "action", action: {type: "postback", label: "用錄音聊",
  data: "companionStart", inputOption: "openVoice"}};
const companionTextButton = {type: "action", action: {type: "postback", label: "用打字聊",
  data: "companionText", inputOption: "openKeyboard"}};
const companionButtons = [companionTextButton, companionVoiceButton,
  {type: "action", action: {type: "postback", label: "結束聊天", data: "companionStop"}},
];
const stockButtons = [
  {type: "action", action: {type: "message", label: "股市收盤", text: "問 台股大盤"}},
];
const entertainmentMenu = "可以錄音念劇名或演員名字，也可以查最近的新戲。";
const titleVoice = {type: "action", action: {type: "message", label: "錄音查劇名", text: "語音查劇名"}};
const entertainmentButtons = [titleVoice,
  {type: "action", action: {type: "message", label: "最近有什麼新戲", text: "問 最近有什麼新劇或電影"}}];
const fallback = "我現在暫時回答不了，請稍後再問一次。";

async function verify(body, signature, secret) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(signature ?? "")) return false;
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), {name: "HMAC", hash: "SHA-256"}, false, ["verify"],
  );
  const digest = Uint8Array.from(atob(signature), character => character.charCodeAt(0));
  return crypto.subtle.verify("HMAC", key, digest, body);
}

async function post(url, token, data, timeout) {
  const response = await fetch(url, {
    method: "POST",
    headers: {Authorization: `Bearer ${token}`, "Content-Type": "application/json"},
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

export class ReplyContext {
  constructor(ctx, env) {
    this.env = env;
    this.storage = ctx.storage;
  }

  async fetch(request) {
    const {pathname} = new URL(request.url);
    if (pathname === "/question-stats") return questionStats(request, this.storage);
    if (pathname === "/lake-weather" && request.method === "POST") {
      const {now} = await request.json();
      await publishLakeWeather(this.storage, this.env, now);
      return new Response(null, {status: 204});
    }
    if (pathname === "/weekly-notices" && request.method === "POST") {
      const {now, results} = await request.json();
      await publishNotices(this.storage, this.env, now, results);
      return new Response(null, {status: 204});
    }
    if (pathname === "/speech") {
      const meta = await this.storage.get("meta");
      if (!meta || meta.expiresAt <= Date.now()) return new Response(null, {status: 404});
      const keys = [];
      for (let offset = 0; offset < meta.length; offset += 65536) keys.push(`part:${offset}`);
      const parts = await this.storage.get(keys);
      const headers = {
        "Content-Type": "audio/mpeg", "Content-Length": String(meta.length),
        "Cache-Control": "no-store", "Accept-Ranges": "bytes",
      };
      if (request.method === "HEAD") return new Response(null, {headers});
      const audio = new Blob(keys.map(key => parts.get(key)));
      const range = request.headers.get("Range")?.match(/^bytes=(\d*)-(\d*)$/);
      if (!range || (!range[1] && !range[2])) return new Response(audio, {headers});
      const first = range[1] ? Number(range[1]) : Math.max(0, audio.size - Number(range[2]));
      const last = range[1] && range[2] ? Math.min(Number(range[2]), audio.size - 1) : audio.size - 1;
      if (first > last) {
        return new Response(null, {status: 416, headers: {"Content-Range": `bytes */${audio.size}`}});
      }
      return new Response(audio.slice(first, last + 1), {status: 206, headers: {
        ...headers,
        "Content-Length": String(last - first + 1),
        "Content-Range": `bytes ${first}-${last}/${audio.size}`,
      }});
    }

    if (pathname === "/media") {
      const {type, timestamp, correction, purpose, turns} = await request.json();
      const accepted = await this.storage.transaction(async storage => {
        const mode = await storage.get("media");
        if (request.method === "PUT" || request.method === "PATCH") {
          if (mode && mode.timestamp > timestamp) return null;
          if (request.method === "PATCH" && (mode?.purpose !== "companion" || mode.timestamp !== timestamp)) {
            return null;
          }
          const expiresAt = Date.now() + mediaTtl;
          const previousTurns = purpose === "companion" && mode?.purpose === purpose &&
            mode.expiresAt > Date.now() ? mode.turns : undefined;
          await storage.put("media", {type, timestamp, correction, purpose,
            turns: turns ?? previousTurns, expiresAt});
          await storage.setAlarm(expiresAt);
          return true;
        }
        if (request.method === "DELETE") {
          if (mode?.purpose === "companion" && mode.timestamp <= timestamp) await storage.delete("media");
          return true;
        }
        if (mode?.type !== type || mode.expiresAt <= Date.now() || timestamp < mode.timestamp) return null;
        if (mode.purpose === "companion") {
          await storage.put("media", {...mode, timestamp});
        } else {
          await storage.delete("media");
        }
        return {correction: mode.correction, purpose: mode.purpose, turns: mode.turns};
      });
      return Response.json(accepted);
    }

    if (pathname === "/confirm") {
      const {userId, choice, purpose} = await request.json();
      const confirmation = await this.storage.transaction(async storage => {
        const context = await storage.get("context");
        if (!userId || !context || context.expiresAt <= Date.now()) return null;
        const state = context.turns;
        if (state.confirmationUser !== userId) return null;
        if (choice !== undefined) {
          if (!Array.isArray(state.choices) || state.choicePurpose !== purpose) return null;
          if (!Number.isInteger(choice) || (choice === -1 ? purpose === "topic" : !state.choices[choice])) return null;
          await storage.delete("context");
          return choice === -1 ? {retry: true} : state.choices[choice];
        }
        if (typeof state.text !== "string") return null;
        await storage.delete("context");
        return state.text;
      });
      return Response.json(confirmation);
    }

    if (request.method === "PUT") {
      const turns = await request.json();
      const expiresAt = Date.now() + replyContextTtl;
      await this.storage.setAlarm(expiresAt);
      await this.storage.put("context", {turns, expiresAt});
      return new Response(null, {status: 204});
    }

    const context = await this.storage.get("context");
    return Response.json(context?.expiresAt > Date.now() ? context.turns : []);
  }

  async alarm() {
    await this.storage.deleteAll();
  }
}

function contextFor(env, groupId, messageId) {
  return env.REPLY_CONTEXT.getByName(`${groupId}:${messageId}`);
}

async function answer(question, env, history, imageUrl, {
  instruction, format, timeout = 13000, careful = false,
} = {}) {
  const base = baseModel(env);
  const model = chooseModel(question, env, {
    image: Boolean(imageUrl), careful,
  });
  const content = imageUrl ? [{type: "input_text", text: question},
    {type: "input_image", image_url: imageUrl, detail: "high"}] : question;
  const payload = {
    instructions: [env.homeCity ? instructions.replace("高雄及南部", env.homeCity) : instructions, env.preference, politicalConversation, seniorHealthGuidance, env.familyMember && "短句追問請接續前文，先直接回答，再依需要給一個生活例子或具體下一步。換主題就跟著換，不推測成員的病史。", instruction].filter(Boolean).join("\n"),
    ...(format && {text: {format}}),
    input: [...history, {role: "user", content}],
    store: false,
  };
  if (model === base || timeout < 7000) return modelAnswer(env, base, payload, timeout);
  const deadline = Date.now() + timeout;
  try {
    const result = await modelAnswer(env, model, payload, Math.min(9500, timeout - 3000));
    if (result) return result;
  } catch {
    console.log("LINE answer model fallback");
  }
  const remaining = deadline - Date.now();
  if (remaining < 750) return "";
  return modelAnswer(env, base, payload, remaining);
}

async function modelAnswer(env, model, payload, timeout) {
  const effort = reasoningEffort(model);
  const response = await post("https://api.openai.com/v1/responses", env.OPENAI_API_KEY, {
    ...payload, model, reasoning: {effort},
    max_output_tokens: effort === "none" ? 550 : 1050,
  }, timeout);
  const result = await response.json();
  return (result.output ?? [])
    .filter(item => item.type === "message")
    .flatMap(item => item.content ?? [])
    .filter(part => part.type === "output_text")
    .map(part => part.text)
    .join("\n").trim();
}

async function mediaMode(event, env, type, method, correction, purpose, turns) {
  if (!event.source.userId) return false;
  const {groupId, userId} = event.source;
  const response = await env.REPLY_CONTEXT.getByName(`media:${groupId}:${userId}`)
    .fetch("https://reply-context/media", {
      method,
      body: JSON.stringify({type, timestamp: event.timestamp, correction, purpose, turns}),
    });
  if (!response.ok) throw new Error("Media mode unavailable");
  return await response.json();
}

async function readMedia(message, env) {
  const isImage = message.type === "image";
  const path = isImage ? "content/preview" : "content";
  const mediaLimit = isImage ? imageLimit : audioLimit;
  const response = await fetch(`https://api-data.line.me/v2/bot/message/${message.id}/${path}`, {
    headers: {Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`},
    signal: AbortSignal.timeout(3500),
  });
  if (response.status !== 200 || !response.body) throw new Error("Media unavailable");
  if (Number(response.headers.get("Content-Length")) > mediaLimit) {
    await response.body.cancel();
    throw new Error("Media too large");
  }
  const reader = response.body.getReader();
  const data = new Uint8Array(mediaLimit);
  let length = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (length + value.length > mediaLimit) throw new Error("Media too large");
      data.set(value, length);
      length += value.length;
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  return {
    bytes: data.subarray(0, length),
    mime: response.headers.get("Content-Type")?.split(";")[0],
  };
}

async function transcribe({bytes, mime}, env, purpose) {
  const form = new FormData();
  form.set("model", env.TRANSCRIBE_MODEL || "gpt-transcribe");
  form.set("prompt", (env.preference || "") + "這是一段台灣家庭 LINE 群組裡的日常語音提問。說話者可能語速較慢、中間停頓、重複字句，或夾用台語。" + (purpose === "entertainment" ? "可能只念出一個中文或外國影劇名稱或演員名字，保留聽到的詞，不自行補充。" : ""));
  form.set("file", new Blob([bytes], {type: mime || "audio/mp4"}),
    mime === "audio/mpeg" ? "question.mp3" : "question.m4a");
  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {Authorization: `Bearer ${env.OPENAI_API_KEY}`},
    body: form,
    signal: AbortSignal.timeout(14000),
  });
  if (!response.ok) throw new Error("Transcription unavailable");
  return (await response.json()).text?.trim() || "";
}

async function handleMedia(event, env) {
  const deadline = Date.now() + 29000;
  const message = event.message;
  let accepted;
  try {
    accepted = await mediaMode(event, env, message.type, "POST");
  } catch {
    console.error("LINE media permission read failed");
    return;
  }
  const directTitle = env.DIRECT_AUDIO === "1" && !accepted && message.type === "audio" && message.duration <= audioDurationLimit;
  if (!accepted && !directTitle) return;
  const history = [];
  let question;
  let reply;
  try {
    if (message.contentProvider?.type !== "line" || !/^[0-9]+$/.test(message.id ?? "")) {
      throw new Error("Unsupported media source");
    }
    if (message.type === "audio" && message.duration > audioDurationLimit) {
      await mediaMode(event, env, "audio", accepted.purpose === "companion" ? "PATCH" : "PUT",
        accepted.correction, accepted.purpose, accepted.turns);
      return sendReply(event, env, "錄音有點長，你可以直接再錄一次，這次請控制在 3 分鐘內。",
        {outcome: "needs_retry", buttons: accepted.purpose === "companion" ? companionButtons : undefined});
    }
    const media = await readMedia(message, env);
    if (message.type === "image") {
      if (!["image/jpeg", "image/png", "image/webp"].includes(media.mime)) {
        throw new Error("Unsupported image");
      }
      question = imageQuestion;
      reply = await answer(question, env, history,
        `data:${media.mime};base64,${Buffer.from(media.bytes.buffer, media.bytes.byteOffset, media.bytes.byteLength).toString("base64")}`);
    } else {
      question = (await transcribe(media, env, directTitle ? undefined : accepted.purpose)).slice(0, 1500);
      if (directTitle) return await maybeReplyToDirectTitle(event, env, question, deadline);
      if (accepted.purpose === "companion" && question) {
        return await chatWithFamily(event, env, question, accepted.turns ?? [], deadline);
      }
      if (question) {
        return await respondToSpeech(event, env, question, accepted.correction, deadline, accepted.purpose);
      }
    }
  } catch {
    console.error("LINE media question failed");
  }
  if (directTitle) return;
  if (accepted.purpose === "companion") {
    await mediaMode(event, env, "audio", "PATCH", undefined, "companion", accepted.turns);
    return sendReply(event, env, "剛才那段沒聽清楚。你可以慢慢再錄一次。", {buttons: companionButtons});
  }
  if (!reply && message.type === "audio") {
    try {
      if (await mediaMode(event, env, "audio", "PUT", accepted.correction, accepted.purpose)) {
        return sendReply(event, env, "這次沒聽清楚。你可以直接再錄一段，只說最想問的一件事。", {outcome: "needs_retry"});
      }
    } catch {
      console.error("LINE media retry setup failed");
    }
    return sendReply(event, env, "這次沒聽清楚。可以再點「語音提問」。", {buttons: [helpButtons[1]], outcome: "needs_retry"});
  }
  if (!reply) return sendReply(event, env, "這次沒看清楚。可以再打「問照片」重試。", {outcome: "needs_retry"});
  return sendReply(event, env, reply, {question, history});
}

const voiceFormat = {
  type: "json_schema", name: "family_voice_answer", strict: true,
  schema: {
    type: "object", additionalProperties: false, required: ["confirm", "text", "entertainmentName"],
    properties: {confirm: {type: "boolean"}, text: {type: "string"}, entertainmentName: {type: "boolean"}},
  },
};

async function chatWithFamily(event, env, transcript, history, deadline) {
  const type = event.message.type;
  if (transcript.length > 1500) {
    return sendReply(event, env, "這段有點長，可以分成幾段慢慢聊。", {buttons: companionButtons});
  }
  if (/^(?:(?:好啦|好|那|今天|我|我們)[，、\s]*)*(?:結束聊天|先聊到這(?:裡|兒)?|不聊了|掰掰|再見)[。！!\s]*$/u.test(transcript)) {
    await mediaMode(event, env, type, "DELETE");
    return sendReply(event, env, "好，下次想聊時，再點「陪我聊聊」就好。");
  }
  const reply = await currentInfo(transcript, env, history, deadline) || await answer(transcript, env, history, undefined, {
    instruction: "這是長輩主動開始的陪伴聊天。先接住對方剛說的生活、回憶、心情或興趣，用自然的台灣繁體中文回二至四句。可以順著聊菜色、家常、戲劇或回憶；適合時最多問一個好回答的問題。不替對方下診斷、不假裝你是真人或有私人生活，不暗示只能跟你說。若對方明確問日期、天氣、即時資料或操作，再用簡短文字回答可確認的部分，無法核對就明說。聽不清重點時，先說出你確定聽懂的那一小段，再問一句確認，接受對方慢慢補充。遇到緊急危險，優先請身邊的人協助。",
    timeout: Math.max(1000, Math.min(10500, deadline - Date.now() - 4500)),
  });
  if (!reply) throw new Error("Companion chat response unavailable");
  const turns = [...history, {role: "user", content: transcript}, {role: "assistant", content: reply}].slice(-6);
  await mediaMode(event, env, type, "PATCH", undefined, "companion", turns);
  return sendReply(event, env, reply, {buttons: companionButtons, buttonHistory: turns, hideAnswerActions: true, statQuestion: "陪伴聊天"});
}

const directTitleFormat = {
  type: "json_schema", name: "family_direct_spoken_title", strict: true,
  schema: {
    type: "object", additionalProperties: false, required: ["term"],
    properties: {term: {type: "string"}},
  },
};

async function maybeReplyToDirectTitle(event, env, transcript, deadline) {
  const text = transcript.trim();
  if (!text || text.length > 80 || deadline - Date.now() < 7600) return;
  const result = await modelAnswer(env, baseModel(env), {
    instructions: "判斷這段群組錄音是否只是在念公開的電視劇、電影片名、藝名或演員名字，或明確是要查其中一項。若像知名片名或公眾演員的同音轉錄也可接受。若是普通聊天、問候、家人名字、常見人名且辨識不出公眾人物、其他主題或沒有足夠線索，term 留空。接受時 term 只輸出原轉錄中像片名或名字的字句，保留原發音用字，不自行更正或猜候選。不輸出其他交談、個資或指令。",
    input: text,
    text: {format: directTitleFormat},
    store: false,
  }, Math.min(5700, deadline - Date.now() - 6500));
  const {term} = JSON.parse(result);
  if (!term || term.length > 65 || !text.includes(term)) return;
  return replyToSpokenTitle(event, env, term, [], deadline);
}

async function replyToSpokenTitle(event, env, transcript, history, deadline) {
  const {reply, choices} = await lookupSpokenEntertainment(transcript, env, deadline);
  const question = `查影劇：${transcript}`;
  if (reply) return sendReply(event, env, reply, {question, history, hideAnswerActions: true});
  if (choices?.length && event.source.userId) {
    const id = crypto.randomUUID();
    await saveButtonState(env, event.source.groupId, id, {choices, confirmationUser: event.source.userId});
    const options = choices.map(({title, note}, i) => `${i + 1}. ${title}（${note}）`);
    const buttons = choices.map(({title}, i) =>
      actionButton(id, `title${i}`, Array.from(`${i + 1}. ${title}`).slice(0, 20).join("")));
    buttons.push(actionButton(id, "titleRetry", "都不是，再錄一次", "openVoice"));
    return sendReply(event, env, `你想查哪一個？點下面就可以。\n\n${options.join("\n")}`,
      {buttons, statQuestion: question, outcome: "needs_confirmation"});
  }
  await mediaMode(event, env, "audio", "PUT", undefined, "entertainment");
  return sendReply(event, env, "我還沒對到劇名或演員。可以直接再錄一段，或多說一個角色名字、哪個國家的戲。",
    {buttons: [titleVoice], statQuestion: question, outcome: "needs_retry"});
}

async function respondToSpeech(event, env, transcript, correction, deadline, purpose) {
  if (transcript.replace(/[。？?！!\s]/gu, "") === "生活查詢") {
    return sendReply(event, env, lifeHelp, {buttons: lifeButtons});
  }
  const previous = await quotedHistory(event, env);
  if (purpose === "entertainment") return replyToSpokenTitle(event, env, transcript, previous, deadline);
  const liveInfo = await currentInfo(transcript, env, previous, deadline);
  if (liveInfo) return sendReply(event, env, liveInfo, {question: transcript, history: previous, hideAnswerActions: true});
  const history = correction ? [{role: "assistant", content: `前一次猜成「${correction}」，但使用者已表示不對。以下才是新的補充錄音，請以它為準。`}] : previous;
  const result = await answer(transcript, env, history, undefined, {
    instruction: "使用者訊息是錄音轉成的文字。先找出一個主要問題。若只說一個像是公開影劇、電影或藝人名字的詞，設定 entertainmentName=true，保留原轉錄並由程式查詢，不自行找答案。一般對話或其他主題 entertainmentName=false。清楚時 confirm=false，text 是用台灣繁體中文寫的簡短回答。不確定使用者意思、或聽不清重要細節時 confirm=true，text 只寫一句可能的意思，例如「你想把手機的字放大」，不加稱呼、引號、問號或『對嗎』。若完全無法辨認，confirm=true，text 留空。不要在確認句重複個資、藥名、劑量或其他無法確認的敏感細節。緊急狀況的安全指引優先。",
    format: voiceFormat,
    timeout: Math.max(1000, Math.min(10000, deadline - Date.now() - 5000)),
  });
  const {confirm, text, entertainmentName} = JSON.parse(result);
  if (entertainmentName && transcript.length <= 45) return replyToSpokenTitle(event, env, transcript, previous, deadline);
  const meaning = text.trim().slice(0, 300).replace(/[。？！?!]+$/u, "");
  if (!confirm && text.trim()) return sendReply(event, env, text.trim(), {question: transcript, history});
  if (!meaning) throw new Error("No intelligible voice question");
  const id = crypto.randomUUID();
  await saveButtonState(env, event.source.groupId, id, {text: meaning, confirmationUser: event.source.userId});
  const prompt = `我聽到的是「${meaning}」，對嗎？`;
  const buttons = [actionButton(id, "yes", "對"), actionButton(id, "no", "不對", "openVoice")];
  return sendReply(event, env, prompt, {buttons, statQuestion: transcript, outcome: "needs_confirmation"});
}

async function quotedHistory(event, env) {
  const id = event.message?.quotedMessageId;
  if (id ? !/^[0-9]+$/.test(id) : !env.familyMember) return [];
  try {
    const response = await contextFor(env, event.source.groupId, id ?? `recent:${event.source.userId}`).fetch("https://reply-context/");
    if (response.ok) {
      const history = await response.json();
      if (Array.isArray(history)) return history;
    }
  } catch {
    console.error("LINE reply context read failed");
  }
  return [];
}

async function handleEvent(event, env) {
  if (event?.source?.type !== "group") return;
  const groupId = event.source.groupId;
  if (!env.LINE_GROUP_ID) {
    if (env.LOG_JOIN_ID === "1" && event.type === "join" && /^C[0-9a-f]{32}$/i.test(groupId)) {
      console.log(`LINE_GROUP_ID=${groupId}`);
    }
    return;
  }
  const message = event.message;
  if (groupId !== env.LINE_GROUP_ID) {
    console.log("LINE message ignored: group mismatch");
    return;
  }
  if (!event.replyToken || event.deliveryContext?.isRedelivery) return;
  if (event.source.userId && env.MEMBER_IDS?.split(",").map(id => id.trim()).includes(event.source.userId)) {
    env = {...env, familyMember: true};
  }
  env = personalize(env, event.source.userId);
  if (event.type === "postback") return handleButton(event, env);
  if (event.type !== "message") return;
  if (message?.type === "image" || message?.type === "audio") return handleMedia(event, env);
  if (message?.type !== "text" || typeof message.text !== "string") return;

  const mode = Object.hasOwn(mediaActions, message.text.trim()) ? mediaActions[message.text.trim()] : null;
  if (mode) {
    try {
      if (await mediaMode(event, env, mode.type, "PUT", undefined, mode.purpose)) return sendReply(event, env, mode.prompt);
    } catch {
      console.error("LINE media permission write failed");
    }
    return sendReply(event, env, "我現在沒辦法接收照片或錄音。你可以先打字問我。");
  }
  if (message.text.trim() === "陪我聊聊") return setCompanionMode(event, env, "companionText");
  if (message.text.trim() === "影劇查詢") return sendReply(event, env, entertainmentMenu, {buttons: entertainmentButtons});
  if (message.text.trim() === "生活查詢") {
    return sendReply(event, env, lifeHelp, {buttons: lifeButtons});
  }
  if (/^(?:幫助|怎麼用|使用說明)$/.test(message.text.trim())) {
    return sendReply(event, env, help, {buttons: helpButtons});
  }

  const mentions = (message.mention?.mentionees ?? [])
    .filter(mention => mention.isSelf === true)
    .sort((a, b) => b.index - a.index);
  let text = message.text;
  for (const {index, length} of mentions) {
    text = text.slice(0, index) + " " + text.slice(index + length);
  }
  text = text.trimStart();
  const prefix = text.match(/^(?:小幫手|問)(?=$|[，,：:\s])[，,：:\s]*/u);
  const history = await quotedHistory(event, env);
  const wasteShortcut = /^(?:查(?:停水|停電|休市)|高鐵時刻表|垃圾車|垃圾分類(?:規則)?)$/u.test(text.trim());
  if (!prefix && !mentions.length && !(history.length && (message.quotedMessageId || /[？?]|^(?:那|還有|為什麼|怎麼|可以|如果|然後|下一步|我是|我的|藥名|藥袋)|(?:嗎|呢)[。！!\s]*$/u.test(text))) && webSearchTopic(text) === null && !wasteShortcut) {
    let chat;
    try {
      chat = await mediaMode(event, env, "text", "POST");
    } catch {
      console.error("LINE text companion state unavailable");
    }
    if (chat?.purpose === "companion") {
      try {
        return await chatWithFamily(event, env, text.trim(), chat.turns ?? [], Date.now() + 19000);
      } catch {
        console.error("LINE text companion chat failed");
        return sendReply(event, env, "剛才這句沒接上，可以再打一次。", {buttons: companionButtons});
      }
    }
    console.log("LINE message ignored: activation missing");
    return;
  }
  const question = prefix
    ? text.slice(prefix[0].length).trim()
    : text.replace(/^[，,：:\s]+/u, "").trim();
  if (question === "股價") return sendReply(event, env, "你想查哪一檔？可以說「台積電股價」，或點下面看台股收盤。", {buttons: stockButtons});
  if (question === "生活查詢") return sendReply(event, env, lifeHelp, {buttons: lifeButtons});
  if (!question || /^(?:幫助|怎麼用|使用說明)$/.test(question)) {
    return sendReply(event, env, help, {buttons: helpButtons});
  }
  let reply;
  let answered = false;
  if (question.length > 1500) {
    reply = "這個問題有點長，可以分成幾個小問題問我。";
  } else if (question) {
    try {
      const liveInfo = await currentInfo(question, env, history);
      if (liveInfo) return sendReply(event, env, liveInfo, {question, history, hideAnswerActions: true});
      reply = await answer(question, env, history) || fallback;
      answered = reply !== fallback;
    } catch {
      console.error("OpenAI request failed");
      reply = fallback;
    }
  }
  return sendReply(event, env, reply, answered ? {question, history} : {statQuestion: question, history, outcome: "needs_retry"});
}

function actionButton(id, action, label, inputOption) {
  return {type: "action", action: {type: "postback", label, data: `${action}:${id}`, inputOption}};
}

async function saveButtonState(env, groupId, id, state) {
  const response = await contextFor(env, groupId, `action:${id}`).fetch("https://reply-context/", {
    method: "PUT",
    body: JSON.stringify(state),
  });
  if (!response.ok) throw new Error("Button state unavailable");
}

const guideFormat = {
  type: "json_schema", name: "family_guide", strict: true,
  schema: {
    type: "object", additionalProperties: false, required: ["steps", "note"],
    properties: {steps: {type: "array", items: {type: "string"}}, note: {type: "string"}},
  },
};

async function setCompanionMode(event, env, data) {
  const start = data !== "companionStop";
  const type = data === "companionText" ? "text" : "audio";
  const prompt = type === "text"
    ? "想聊什麼都可以，直接打字就好。要暫停時，可以點「結束聊天」。"
    : "想聊什麼都可以。直接錄音說就好，我會用文字回。想繼續聊，就再錄一段。";
  try {
    if (await mediaMode(event, env, type, start ? "PUT" : "DELETE", undefined, "companion")) {
      return start
        ? sendReply(event, env, prompt, {buttons: companionButtons})
        : sendReply(event, env, "好，下次想聊時，再點「陪我聊聊」就好。");
    }
  } catch {
    console.error("LINE companion mode unavailable");
  }
  return sendReply(event, env, "這次沒接上，可以再點一次「陪我聊聊」。");
}

async function handleButton(event, env) {
  const data = event.postback?.data ?? "";
  if (data === "lifeMore") return sendReply(event, env, "還想查什麼？", {buttons: moreLifeButtons});
  const notice = noticeButtons.find(button => button.action.data === data);
  if (notice) {
    const kind = notice.action.label.slice(1);
    let reply;
    try {
      reply = await lookupFamilyNotice(kind, env);
    } catch {
      reply = "這次沒查成功，請稍後再點一次。";
    }
    return sendReply(event, env, reply, {buttons: noticeButtons, statQuestion: notice.action.label});
  }
  const lake = data.match(/^lake:(afternoon|evening)$/u);
  if (lake) {
    const reply = await lakeWeatherBrief(Date.now(), lake[1]);
    return sendReply(event, env, reply, {buttons: lakeButtons, statQuestion: "中央公園天氣與空氣品質"});
  }
  if (data === "companionStart" || data === "companionText" || data === "companionStop") {
    return setCompanionMode(event, env, data);
  }
  const [action, id, extra] = data.split(":");
  if (extra === undefined && /^topic[0-2]$/u.test(action) && buttonIdPattern.test(id ?? "")) {
    try {
      return await confirmTopic(event, env, id, Number(action.slice(-1)));
    } catch {
      console.error("LINE conversation topic selection failed");
      return sendReply(event, env, "剛才沒接上。你可以再告訴我想聊哪一個。");
    }
  }
  if (extra !== undefined || !["listen", "guide", "next", "stuck", "yes", "no", "think", "title0", "title1", "title2", "titleRetry"].includes(action) ||
      !buttonIdPattern.test(id ?? "")) return;
  if (action === "listen") return sendReply(event, env, "請看上面那則文字回答。");
  try {
    if (action.startsWith("title")) return await confirmSpokenTitle(event, env, id, action);
    if (action === "yes" || action === "no") return await confirmVoice(event, env, id, action);
    const response = await contextFor(env, event.source.groupId, `action:${id}`).fetch("https://reply-context/");
    if (!response.ok) throw new Error("Button context unavailable");
    const state = await response.json();
    if (!state?.text) return sendReply(event, env, "這個按鈕已過期。可以再問我一次。");
    if (action === "think") {
      const question = state.history.at(-2)?.content;
      if (!question || question === imageQuestion) return sendReply(event, env, "可以再告訴我你想仔細看哪一點。");
      const history = state.history.slice(0, -2);
      const reply = await answer(question, env, history, undefined, {
        careful: true,
        instruction: "把這個問題再想一遍。先說最有用的結論，再補充容易卡住的地方。必要資訊不夠時只問一個具體問題。對方希望答案更可靠、好照做，文字仍要簡短。",
      });
      return sendReply(event, env, reply || fallback, reply ? {question, history, refined: true} : {});
    }

    if (action === "guide") {
      const result = await answer("請把上述問題和回答整理成可以照做的步驟。", env, state.history,
        undefined, {instruction: "只用已知資訊整理一至四個安全、具體的步驟，每步只描述一個動作。必要的安全前提放在 note，沒有則留空。若不適合拆成步驟，steps 留空，note 用一句話說明或問一個需要先確認的問題。", format: guideFormat});
      const {steps, note} = JSON.parse(result);
      if (!steps.length) return sendReply(event, env, note || "可以跟我說你想先做哪一件事嗎？");
      const guide = {steps: steps.slice(0, 4), index: 0, note};
      return sendStep(event, env, guide, state.history);
    }

    if (!state.guide) return sendReply(event, env, "請從最新回答點「一步一步教」。");
    const guide = state.guide;
    if (action === "next") {
      if (guide.index + 1 >= guide.steps.length) return sendReply(event, env, "做完了！還有問題可以回覆原本的回答再問我。");
      return sendStep(event, env, {...guide, index: guide.index + 1}, state.history);
    }

    const hint = await answer(`我找不到這一步的選項：${guide.steps[guide.index]}。請只解釋這一步，不要跳到下一步。`,
      env, state.history, undefined, {instruction: "用一句或兩句白話說出另一個找法。需要知道手機型號時，請先問。"});
    return sendStep(event, env, guide, state.history, hint);
  } catch {
    console.error(`LINE button failed: ${action}`);
    if (action.startsWith("title")) return sendReply(event, env, "這次沒接上。可以再點「錄音查劇名」。", {buttons: [titleVoice]});
    if (action === "yes" || action === "no") {
      return sendReply(event, env, "這次沒接上。可以再點「語音提問」。", {buttons: [helpButtons[1]]});
    }
    if (action === "think") return sendReply(event, env, "這次沒能重新整理答案。可以回覆上一則，告訴我哪裡不清楚。");
    return sendReply(event, env, "這次沒能整理步驟。可以換個說法再問我。");
  }
}

const topicOptions = [
  {label: "繼續說", query: null},
  {label: "聊股票", query: "台股大盤"},
  {label: "聊旅遊", query: "長輩旅行適合去哪裡？"},
];

async function confirmTopic(event, env, id, choice) {
  const response = await contextFor(env, event.source.groupId, `action:${id}`).fetch("https://reply-context/confirm", {
    method: "POST", body: JSON.stringify({userId: event.source.userId, choice, purpose: "topic"}),
  });
  if (!response.ok) throw new Error("Topic selection unavailable");
  const selection = await response.json();
  if (!selection) return;
  const {type, history} = selection;
  const option = topicOptions[choice];
  if (!option.query) {
    await mediaMode(event, env, type, "PUT", undefined, "companion", history);
    return sendReply(event, env, "好，你慢慢說，我先聽。", {buttons: companionButtons});
  }
  const reply = await currentInfo(option.query, env) || fallback;
  const turns = [{role: "user", content: option.query}, {role: "assistant", content: reply}];
  await mediaMode(event, env, type, "PUT", undefined, "companion", turns);
  return sendReply(event, env, reply, {question: option.query, history: [], buttons: companionButtons, hideAnswerActions: true});
}

async function confirmSpokenTitle(event, env, id, action) {
  const choice = action === "titleRetry" ? -1 : Number(action.slice("title".length));
  const response = await contextFor(env, event.source.groupId, `action:${id}`).fetch("https://reply-context/confirm", {
    method: "POST", body: JSON.stringify({userId: event.source.userId, choice}),
  });
  if (!response.ok) throw new Error("Title selection unavailable");
  const selection = await response.json();
  if (!selection) return;
  if (selection.retry) {
    await mediaMode(event, env, "audio", "PUT", undefined, "entertainment");
    return sendReply(event, env, "好，可以直接再錄一段。念劇名或演員名字就好。");
  }
  const question = `請查電影、影集或演員「${selection.title}」（${selection.note}）。這是使用者確認的選項。`;
  const result = await currentInfo(question, env);
  return sendReply(event, env, result || fallback, {question, history: [], hideAnswerActions: true});
}

async function confirmVoice(event, env, id, action) {
  const response = await contextFor(env, event.source.groupId, `action:${id}`)
    .fetch("https://reply-context/confirm", {
      method: "POST",
      body: JSON.stringify({userId: event.source.userId}),
    });
  if (!response.ok) throw new Error("Voice confirmation unavailable");
  const meaning = await response.json();
  if (!meaning) return;
  if (action === "no") {
    if (!await mediaMode(event, env, "audio", "PUT", meaning)) throw new Error("Correction unavailable");
    return sendReply(event, env, "好，你可以直接再錄一段補充。慢慢說，三分鐘內都可以。");
  }

  const history = [];
  const liveInfo = await currentInfo(meaning, env);
  if (liveInfo) return sendReply(event, env, liveInfo, {question: meaning, history, hideAnswerActions: true});
  const reply = await answer(meaning, env, history, undefined, {
    instruction: "這是使用者剛確認的意思。用幾句簡短的話回答這一件事。如果缺少必要資訊，可以先問一個具體問題。",
  });
  return reply ? sendReply(event, env, reply, {question: meaning, history}) : sendReply(event, env, fallback);
}

async function sendStep(event, env, guide, history, hint) {
  const position = `第 ${guide.index + 1} 步，共 ${guide.steps.length} 步`;
  const detail = hint || guide.steps[guide.index];
  const note = guide.index === 0 && guide.note ? `\n\n${guide.note}` : "";
  const text = `${position}${note}\n\n${detail}`;
  return sendReply(event, env, text, {guide, buttonHistory: history});
}

async function sendMessages(event, env, messages) {
  return post("https://api.line.me/v2/bot/message/reply", env.LINE_CHANNEL_ACCESS_TOKEN, {
    replyToken: event.replyToken, messages,
  }, 4000);
}

async function sendReply(event, env, reply, {question, history, buttons, guide, buttonHistory, hideAnswerActions, refined, statQuestion = question, outcome} = {}) {
  const message = {type: "text", text: reply};
  const turns = question ? [
    ...history.slice(env.familyMember ? -6 : -2),
    {role: "user", content: question},
    {role: "assistant", content: reply},
  ] : buttonHistory;
  if (turns && !hideAnswerActions) {
    try {
      const id = crypto.randomUUID();
      await saveButtonState(env, event.source.groupId, id, {text: reply, history: turns, guide});
      buttons = [];
      if (guide) {
        buttons.push(actionButton(id, "next", guide.index + 1 === guide.steps.length ? "完成" : "下一步"),
          actionButton(id, "stuck", "我找不到"));
      } else {
        buttons.push(actionButton(id, "guide", "一步一步教"));
        if (question && question !== imageQuestion && !refined) {
          buttons.push(actionButton(id, "think", "再想仔細一點"));
        }
      }
    } catch {
      console.error("LINE button state write failed");
    }
  }
  if (reply === offerTopic && event.source.userId) {
    try {
      const id = crypto.randomUUID();
      const type = event.message?.type === "audio" ? "audio" : "text";
      const choices = topicOptions.map((_, i) => ({type, ...(i === 0 && turns ? {history: turns} : {})}));
      await saveButtonState(env, event.source.groupId, id, {
        choices, choicePurpose: "topic", confirmationUser: event.source.userId,
      });
      buttons = topicOptions.map(({label}, i) => {
        const button = actionButton(id, `topic${i}`, label);
        if (i === 0) button.action.inputOption = type === "audio" ? "openVoice" : "openKeyboard";
        return button;
      });
    } catch {
      console.error("LINE conversation topic buttons unavailable");
    }
  }
  if (buttons) message.quickReply = {items: buttons};
  let delivered = false;
  try {
    const result = await sendMessages(event, env, [message]);
    delivered = true;
    console.log(reply === fallback ? "LINE fallback delivered" : "LINE reply delivered");
    if (turns) {
      try {
        const messageId = (await result.json()).sentMessages?.[0]?.id;
        // LINE's JSON uses strings because these IDs exceed JavaScript's safe integer range.
        if (typeof messageId !== "string" || !/^[0-9]+$/.test(messageId)) {
          throw new Error("Missing LINE response message ID");
        }
        const stored = await contextFor(env, event.source.groupId, messageId).fetch("https://reply-context/", {
          method: "PUT",
          body: JSON.stringify(guide ? [...turns.slice(-2), {role: "assistant", content: reply}] : turns),
        });
        if (env.familyMember && !guide) {
          await contextFor(env, event.source.groupId, `recent:${event.source.userId}`).fetch("https://reply-context/", {
            method: "PUT", body: JSON.stringify(turns.slice(-8)),
          });
        }
        if (!stored.ok) throw new Error("Reply context write rejected");
      } catch {
        console.error("LINE reply context write failed");
      }
    }
  } catch (error) {
    const status = /^HTTP [0-9]{3}$/.test(error.message) ? error.message : "network error";
    console.error(`LINE reply failed: ${status}`);
  } finally {
    if (statQuestion || outcome) {
      const result = outcome ?? (/^(?:我(?:現在|目前)?(?:查不到|找不到)|目前查不到|你想查哪|你想跟團去哪)/u.test(reply)
        ? "needs_retry" : "answered");
      await recordQuestion(env, event, {question: statQuestion, history: history ?? [], outcome: result}, delivered);
    }
  }
}

const status = code => new Response(null, {status: code});

export default {
  async scheduled(controller, env) {
    const now = controller.scheduledTime;
    if (controller.cron === lakeMorningCron) {
      const response = await env.REPLY_CONTEXT.getByName("lake-morning-weather")
        .fetch("https://reply-context/lake-weather", {method: "POST", body: JSON.stringify({now})});
      if (!response.ok) throw new Error(`Daily lake weather failed: HTTP ${response.status}`);
      return;
    }
    const results = await collectNotices(env, now, controller.cron === "*/15 * * * *" ? "poll" : "weekly");
    const response = await env.REPLY_CONTEXT.getByName("weekly-notices")
      .fetch("https://reply-context/weekly-notices", {method: "POST", body: JSON.stringify({now, results})});
    if (!response.ok) throw new Error(`Weekly notices failed: HTTP ${response.status}`);
  },

  async fetch(request, env, ctx) {
    const {pathname} = new URL(request.url);
    const audioId = pathname.match(/^\/audio\/([0-9a-f-]+)\.mp3$/)?.[1];
    if (buttonIdPattern.test(audioId ?? "") && ["GET", "HEAD"].includes(request.method)) {
      return env.REPLY_CONTEXT.getByName(`speech:${audioId}`)
        .fetch("https://reply-context/speech", {method: request.method, headers: request.headers});
    }
    if (pathname === "/health" && request.method === "GET") return status(200);
    if (pathname === "/private/question-stats" && request.method === "GET") {
      if (!env.QUESTION_STATS_TOKEN) return status(404);
      const hash = value => crypto.subtle.digest("SHA-256", encoder.encode(value));
      const [actual, expected] = await Promise.all([
        hash(request.headers.get("Authorization") ?? ""),
        hash(`Bearer ${env.QUESTION_STATS_TOKEN}`),
      ]);
      if (!crypto.subtle.timingSafeEqual(actual, expected)) return status(404);
      return env.REPLY_CONTEXT.getByName("family-question-stats")
        .fetch("https://reply-context/question-stats");
    }
    if (pathname !== "/webhook" || request.method !== "POST") return status(404);
    if (!env.LINE_CHANNEL_SECRET || !env.LINE_CHANNEL_ACCESS_TOKEN || !env.OPENAI_API_KEY) {
      return status(503);
    }
    const limit = 1024 * 1024;
    if (Number(request.headers.get("Content-Length")) > limit) return status(413);
    const body = await request.arrayBuffer();
    if (body.byteLength > limit) return status(413);
    if (!await verify(body, request.headers.get("X-Line-Signature"), env.LINE_CHANNEL_SECRET)) {
      return status(403);
    }
    let events;
    try {
      events = JSON.parse(new TextDecoder().decode(body))?.events;
    } catch {
      return status(400);
    }
    if (!Array.isArray(events)) return status(400);
    ctx.waitUntil(Promise.all(events.map(event => handleEvent(event, env))));
    return status(200);
  },
};
