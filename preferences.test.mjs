import test from "node:test";
import assert from "node:assert/strict";
import {personalize, validateProfile} from "./preferences.mjs";
import {dailyInfo} from "./daily-info.mjs";
import worker from "./worker.mjs";

const defaults = {city:"台中市",style:"簡短",language:"台灣華語",interests:["手作"]};
const member = {...defaults,id:"U"+"a".repeat(32),city:"宜蘭縣",style:"多舉例",interests:["閱讀"]};
const env = {FAMILY_PROFILE:JSON.stringify({defaults,members:[member]})};
test("成員與共用偏好分離，提示詞不含 ID", () => {
  const individual = personalize(env,member.id);
  assert.match(individual.preference,/宜蘭縣.*多舉例.*閱讀/);
  assert.ok(!individual.preference.includes(member.id));
  assert.equal(personalize(env,"other").homeCity,"台中市");
  assert.equal(personalize(env).familyMember,false);
  assert.throws(()=>validateProfile({defaults,members:[member,member]}));
  assert.throws(()=>validateProfile({defaults:{...defaults,interests:["自由輸入"]},members:[]}));
});
test("未配置憑證時可檢查健康狀態，拒絕 webhook", async () => {
  assert.equal((await worker.fetch(new Request("https://local/health"),{})).status,200);
  assert.equal((await worker.fetch(new Request("https://local/webhook",{method:"POST"}),{})).status,503);
});
test("天氣依個人預設，明示地點優先",async t=>{
  const urls=[];
  t.mock.method(globalThis,"fetch",async url=>{
    urls.push(String(url));
    return new Response(null,{status:503});
  });
  await dailyInfo("今天天氣",[],new Date(),"宜蘭縣");
  assert.match(urls[0],/24.757/);
  urls.length=0;
  await dailyInfo("台中天氣",[],new Date(),"宜蘭縣");
  assert.match(urls[0],/24.147/);
});
