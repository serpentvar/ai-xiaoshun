export function baseModel(env) {
  return env.OPENAI_MODEL || "gpt-6-luna";
}

export function reasoningEffort(model) {
  return /^gpt-6(?:\.\d+)?-(?:sol|astra)(?:-|$)/u.test(model) ? "low" : "none";
}

const comparison = /比較|對比|差在哪|有什麼差|哪(個|一個|一款|一種)比較|哪(個|一個|一款|一種)(?:更好|適合)|各有什麼|優缺點|利弊|怎麼選/u;
const troubleshooting = /我找不到|我卡在|還是不行|還是沒用|試過.{0,30}(?:沒用|不行|沒有改善|還是)|照.{0,12}(?:做|用).{0,8}(?:沒用|不行|找不到)|又出現.{0,12}(?:錯誤|故障)/u;
const complexSignals = /原因|差別|影響|限制|預算|費用|副作用|順序|條件|優缺點|風險|方案|同時|另外|還有|但是/gu;

export function chooseModel(question, env, {image, careful} = {}) {
  if (image) return env.IMAGE_MODEL || "gpt-6.1-terra";
  if (env.familyMember) return env.MEMBER_MODEL || "gpt-6.2-astra";
  if (env.SMART_ANSWERS === "1" || careful || comparison.test(question) || troubleshooting.test(question)) return env.SMART_MODEL || "gpt-6.2-sol";
  if (question.length >= 45 && (question.match(complexSignals)?.length ?? 0) >= 3) {
    return env.SMART_MODEL || "gpt-6.2-sol";
  }
  return baseModel(env);
}
