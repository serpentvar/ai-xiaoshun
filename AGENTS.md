# AI 孝順｜給協助安裝的 AI

目標是先讓一個新的測試群組成功完成文字問答，再由管理者選擇語音、個人化和排程。先讀 README.md、SETUP.md、wrangler.jsonc、package.json、model-routing.mjs 和 worker.mjs。依實際檔案處理，保留既有設定。

## 1. 在本機確認
- 確認 Node.js 22.22 或更新的相容版本、npm 以及目前工作目錄。使用 npm install 和 npm run check。後者只打包，不能證明帳戶或模型可用。
- 用 npm run dev 啟動本機 Worker，從終端顯示的位址測試 GET /health，預期 200。未簽章 POST /webhook 在缺必要憑證時應回 503，已配置時應回 403。勿將真實群組當測試資料。
- 先確認部署者的 Cloudflare 帳戶、唯一 Worker 名稱、LINE 測試頻道及可用的 OpenAI 模型。核對模型是否支援本程式使用的推理參數、圖片、工具和轉錄。不能確認時標示待測。

## 家庭設定訪談

先問「全家先用一套設定，還是每個人分開？」不確定就選共用。一次問一題，順序為縣市、回答方式、說話習慣、興趣；列出 preferences.mjs 的合法選項。允許跳過。先用 npm test 驗證。請使用者在自己的終端執行 npm run setup；若只需要共用設定且獲授權，可代填非敏感偏好。已有設定時先詢問要沿用或調整，禁止輸出私人檔案、讀取金鑰或把 ID 放入聊天。執行 npm run profile:check。部署後確認帳戶、Worker 名稱及替換設定的意願，再用 npm run profile:apply。以「今天天氣」及明示另一縣市驗收。說明固定地方來源的限制。未同意前勿啟用收費更高的個人模式。

## 2. 部署最小版本
- 只在使用者授權的帳戶部署。使用本專案的 Wrangler。首次使用先 npx wrangler login，再 npx wrangler whoami 核對目標。若名稱已存在，先確認歸屬，避免覆蓋其他服務。
- 保留 REPLY_CONTEXT 綁定及 migration。初次部署維持 crons 空陣列，DIRECT_AUDIO 關閉。依 SETUP.md 第 4 節操作。讓部署者在自己的終端私下輸入 Secrets，不在聊天索取、輸出、提交或截圖任何密鑰。
- 先設 LINE_CHANNEL_SECRET、LINE_CHANNEL_ACCESS_TOKEN、OPENAI_API_KEY。把部署網址加上 /webhook，請管理者在 LINE Developers 驗證並啟用，確認允許加入群組。
- 若已有測試群 ID，直接以 secret 設定 LINE_GROUP_ID。否則依 SETUP.md 暫時開 LOG_JOIN_ID，只在本地查看 join 日誌。取得 ID 後立即關閉並部署，完成綁群。途中失敗也要關閉日誌選項。勿回報 ID 值。

## 3. 驗收與交付
- 經授權在測試群驗證「問 現在幾點」和「問 如何煮粥」。前者確認 LINE 收發，後者確認模型可用。長按回答追問一次，驗證記憶。未授權傳送時請管理者親自測試。
- 驗證失敗先查 URL、簽章及憑證。收不到回覆先查群組白名單和觸發詞。只有模型問答失敗才優先查模型權限、API 餘額與逾時。
- 逐項回報已驗證、待人工操作及尚未測試的項目。要開啟早報、公告或群組直接錄音辨識前，確認收件人、地區、費用及群組成員意願。

公開版不含互動統計或行為分析。請勿在安裝時加入追蹤、對話紀錄匯出或回傳作者的功能。偏好由使用者主動設定。
