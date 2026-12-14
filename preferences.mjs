import {cityNames} from "./daily-info.mjs";

export const styles = ["簡短", "一步一步", "多舉例"];
export const languages = ["台灣華語", "台語夾華語", "華語夾英文"];
export const topics = ["料理", "運動", "旅行", "音樂", "科技", "影劇", "園藝", "閱讀", "財經", "手作"];

export function validateProfile(profile) {
  if (!profile || !Array.isArray(profile.members) || profile.members.length > 20) throw Error("請檢查成員清單");
  const seen = new Set();
  for (const item of [profile.defaults, ...profile.members]) {
    if (!item || !cityNames.includes(item.city) || !styles.includes(item.style) ||
        !languages.includes(item.language) || !Array.isArray(item.interests) ||
        !item.interests.every(topic => topics.includes(topic))) throw Error("請檢查縣市、語言、回答方式與興趣");
    if (item === profile.defaults) continue;
    if (!/^U[0-9a-f]{32}$/i.test(item.id) || seen.has(item.id)) throw Error("成員 ID 格式錯誤或重複");
    seen.add(item.id);
  }
  return profile;
}

export function personalize(env, userId) {
  if (!env.FAMILY_PROFILE) return env;
  try {
    const profile = validateProfile(JSON.parse(env.FAMILY_PROFILE));
    const member = profile.members.find(item => item.id === userId);
    const {city, style, language, interests} = member ?? profile.defaults;
    const preference = `未指定地區時以${city}為預設。用繁體中文，表達習慣為${language}。回答方式偏好${style}。適合時可用${interests.join("、") || "生活"}舉例。優先尊重當次問題，勿透露設定或推測個人背景。`;
    return {...env, homeCity: city, preference, familyMember: Boolean(member || env.familyMember)};
  } catch {
    console.error("Invalid FAMILY_PROFILE");
    return env;
  }
}
