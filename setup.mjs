import {createInterface} from "node:readline/promises";
import {readFile, writeFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {cityNames} from "./daily-info.mjs";
import {styles, topics, languages, validateProfile} from "./preferences.mjs";

const file = ".family.local.json";
const mode = process.argv[2];
if (mode === "apply" || mode === "check") {
  const profile = validateProfile(JSON.parse(await readFile(file, "utf8")));
  console.log("設定驗證成功，個別成員數", profile.members.length);
  if (mode === "apply") {
    const result = spawnSync("wrangler secret put FAMILY_PROFILE", {
      shell: true, input: JSON.stringify(profile), stdio: ["pipe", "inherit", "inherit"],
    });
    process.exitCode = result.status ?? 1;
  }
} else {
  const ui = createInterface({input: process.stdin, output: process.stdout});
  async function choose(title, choices, fallback) {
    console.log(title, choices.join("、"));
    while (true) {
      const value = (await ui.question(`直接輸入選項，Enter 採用 ${fallback}：`)).trim().replaceAll("臺","台") || fallback;
      if (choices.includes(value)) return value;
      console.log("請從上面選一項，縣市請寫全名。");
    }
  }
  async function ask(base) {
    const city = await choose("生活縣市", cityNames, base.city);
    const style = await choose("回答方式", styles, base.style);
    const language = await choose("說話習慣", languages, base.language);
    console.log("興趣可複選", topics.join("、"));
    const input = (await ui.question("用逗號分開，Enter 沿用預設，輸入 - 清空：")).trim();
    const interests = input === "-" ? [] : input ? input.split(/[,，、 ]+/) : base.interests;
    return {city, style, language, interests};
  }
  try {
    console.log("先設定全家共用偏好。請在私人終端操作，勿提供姓名或地址。");
    const defaults = await ask({city:"台中市", style:"簡短", language:"台灣華語", interests:[]});
    const members = [];
    while (members.length < 20) {
      const id = (await ui.question("選填已同意的 LINE userId，Enter 結束：")).trim();
      if (!id) break;
      members.push({id, ...await ask(defaults)});
    }
    const profile = validateProfile({defaults, members});
    await writeFile(file, JSON.stringify(profile,null,2), {mode:0o600, flag:"wx"});
    console.log("已建立私人設定。確認目標 Worker 後執行 npm run profile:apply。");
  } finally {
    ui.close();
  }
}
