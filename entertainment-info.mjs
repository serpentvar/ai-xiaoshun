const media = /影劇|追劇|陸劇|中國劇|大陸劇|華語劇|古裝劇|短劇|韓劇|美劇|英劇|歐美劇|影集|劇集|電視劇|連續劇|電影|電影院|片單|戲院|戲劇|串流|新片|新劇|Netflix|Disney\+|愛奇藝|WeTV|friDay影音|CATCHPLAY|HBO\s*Max|Apple\s*TV/iu;
const people = /明星|演員|藝人|影星|誰演(?:的|過)|誰主演|(?:男|女)主角是誰|卡司|演員表|演過什麼|有哪些作品|最新作品|新戲|最近.{0,5}(?:演什麼|拍什麼|在拍什麼)/u;
const followup = /^(?:那|這部|這齣|這位|他|她|還有)?\s*(?:在|用|是)?(?:Netflix|Disney\+|愛奇藝|WeTV|哪裡(?:能|可|可?以)?看|哪個平台|看得到|有中字|有中文配音|幾集|完結了嗎|誰演的|最近還有|有續集嗎|好看嗎)/iu;
const availability = /哪裡(?:能|可|可?以|還能)?看|哪個平台能看|在台灣.{0,8}(?:怎麼看|上架嗎)/u;

export function entertainmentLookup(text, history) {
  const prior = history.slice().reverse().find(turn => turn.role === "user")?.content ?? "";
  const last = history.at(-1)?.content ?? "";
  const genre = /^(?:我(?:比較)?喜歡|想看|有沒有|那有沒有)?(?:懸疑|愛情|古裝|喜劇|家庭|溫馨|動作|刑偵|推理|輕鬆|不要太沉重)(?:片|劇|的|一點|呢|嗎|[。？！?！\s])*$/u;
  const continuation = (media.test(prior) || people.test(prior) || last.includes("影劇查詢")) &&
    (followup.test(text) || genre.test(text));
  const titleReply = last.startsWith("影劇查詢") && text.trim().length < 35;
  if (!titleReply && !media.test(text) && !people.test(text) && !availability.test(text) && !continuation) return null;
  const terse = text.replace(/[。？?！!\s]/gu, "");
  if (/^(?:明星|演員|藝人|誰演的|是誰演的)$/u.test(terse) && !continuation) {
    return {reply: "影劇查詢：你想查哪位演員，或哪部戲是誰演的？例如「《淚之女王》是誰演的？」"};
  }
  return {kind: "entertainment", query: continuation || titleReply
    ? `上一題：${prior}。這次要查：${text}。只有追問特定作品、但無法辨認是哪一部時，才問作品名稱。` : text};
}

export const entertainmentLinks = "Netflix 台灣片單\nhttps://www.netflix.com/tw/browse/genre/34399\n台灣迪士尼官方片單\nhttps://www.disney.com.tw/";
