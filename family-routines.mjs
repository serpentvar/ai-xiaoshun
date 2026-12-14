const hospital = "https://register.cgmh.org.tw";
const register = `高雄長庚網路掛號\n${hospital}/Register/8`;
const appointments = `查詢或取消掛號\n${hospital}/Query/8`;
const progress = `看診進度\n${hospital}/Progress/8`;
const privacy = "需要輸入證件資料時，請在長庚官網填寫。";
const hospitalMenu = `選你要做的事：\n\n${register}\n\n${appointments}\n\n${progress}\n\n${privacy}`;

export function kaohsiungHospitalLookup(text, history) {
  const terse = text.replace(/[。？?！!\s]/gu, "");
  if (/林口|桃園|基隆|嘉義|台北|土城|鳳山長庚|大同醫院/u.test(text)) return null;
  const hasHospital = /長庚/u.test(text);
  const recent = history.slice(-2).some(turn => /長庚|register\.cgmh\.org\.tw/u.test(turn.content));
  if (/^(?:高雄)?長庚(?:醫院)?(?:掛號|怎麼掛號)?$/u.test(terse) ||
    /^(?:看醫生|掛號|怎麼掛號)$/u.test(terse)) return {reply: hospitalMenu};
  if (!hasHospital && !recent) return null;
  if (/哪一科|哪科|什麼科|看醫生.*(?:痛|暈)|怎麼辦|胸痛|呼吸困難|昏倒|失去意識|中風|大出血/u.test(text)) return null;
  if (/看診進度|叫到幾號|看到幾號|目前幾號|現在幾號/u.test(text)) {
    return {reply: `點下面，選科別和時段，就能查高雄長庚目前看診到幾號。\n\n${progress}`};
  }
  if (/取消|改掛號|改期|查我.{0,5}掛號|查掛號紀錄|掛號查詢|查預約|我的(?:預約|掛號)|身分證|身份證|生日|出生日期|病歷號|手機號碼/u.test(text)) {
    return {reply: `可以在下面查自己的掛號，或取消預約。\n\n${appointments}\n\n要改約其他時間，可到網路掛號重新選擇。\n${register}\n\n${privacy}`};
  }
  const previous = history.at(-2)?.content ?? "";
  if (recent && /門診|掛號|看診/u.test(previous) &&
      /^(?:(?:我想查|想查|查|那)?(?:今天|明天|後天|(?:這|下)?(?:週|星期|禮拜)[一二三四五六日天]|[0-9]{1,2}[月/][0-9]{1,2}[日號]?)(?:的|上午|下午|晚上|早上|可以嗎|呢)*)$/u.test(terse)) {
    const department = previous.match(/[\p{Script=Han}]{1,8}科/u)?.[0];
    return {kind: "cgmh", query: `查高雄長庚${department ?? ""}門診。日期：${text}`,
      links: `${register}\n\n${privacy}`};
  }
  if (/掛號|門診|看診|回診|[內外眼骨牙兒婦精神復健皮膚]科/u.test(text) &&
      (hasHospital || /^(?:那|想|我要|幫我)?(?:查|掛|預約)?[^，。？！]{0,16}(?:科|門診|掛號|回診)/u.test(terse))) {
    return {kind: "cgmh", query: `高雄長庚官方門診資訊。查詢內容：${text}`,
      links: `${register}\n\n${privacy}`};
  }
  return null;
}
