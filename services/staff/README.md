# 內部登入服務

此目錄獨立於 GitHub Pages。官網只連到登入頁，服務使用 Node.js 22 以上且無第三方依賴。執行 node --test services/staff/portal.test.mjs 可用合成資料驗證。

## 部署

1. 經協會授權後，在獨立的 HTTPS 來源部署 portal.mjs 和 signin.html。私有 HTML 放在公開網站和 Git 之外。不得公開整個目錄。
2. 在服務主機設定 TTPA_PUBLIC_ORIGIN 為獨立的 HTTPS 來源，TTPA_BOARD_PATH 為私有 HTML 絕對路徑。由主機的秘密管理功能注入 TTPA_PORTAL_PASSWORD，使用獨立隨機長密碼。不要把密碼放在前端、Git 或登入網址。
3. 執行 node portal.mjs。反向代理轉給同機 127.0.0.1 的 TTPA_PORT，預設 43127。覆寫 Host 為外部網域、X-Real-IP 為可信的用戶端位址，保留 Origin，禁止快取及記錄表單內容。單一執行個體以記憶體管理登入狀態，重啟會清除連線。
4. 官網建置時將 PUBLIC_TTPA_STAFF_URL 指向上述來源的 /login。現有部署流程未設定此值，正式發布前須確認建置產物的按鈕網址。未設定時入口維持未開放。
5. 驗收未登入、錯誤密碼、正確登入、登出、返回上一頁與逾時狀態。登入時效 30 分鐘。共用密碼無法區分操作人，編輯資料仍只存於個別瀏覽器。
