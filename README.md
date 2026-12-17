# 🏃‍♂️ 胡鬧魔法運動員 Online (Magical Athlete Online)

支援 **2–6 人跨平台（手機／電腦瀏覽器）即時連線** 與 **AI 電腦選手** 的派對競速網頁遊戲。
內建完整 **36 位原版運動員與相同角色圖鑑圖片**、**Map 1 輕鬆路線 (`MILD MILE`) 與 Map 2 狂野路線 (`WILD WILDS`) 實體同款環狀賽道**，以及**高清晰度立體擲骰與中央技能特寫動畫**。

---

## ☁️ 上傳到 GitHub 並用 Render 免費上線給朋友連線玩

本專案已預先配置好 [`render.yaml`](./render.yaml)（新加坡節點、免費方案 Free Tier、WebSocket 自動支援與健康檢查），只需兩步驟即可上線：

### 第一步：將程式碼推送到 GitHub
1. 到 [GitHub](https://github.com/new) 建立一個新的 Repository（例如命名為 `magical-athlete-online`，Public 或 Private 皆可，**不要**勾選自動建立 README）。
2. 在本專案資料夾 `c:\xci\ant\run` 開啟終端機，貼上您的 GitHub 倉庫網址並推送：
   ```bash
   git remote add origin https://github.com/你的帳號/magical-athlete-online.git
   git push -u origin main
   ```

### 第二步：在 Render 一鍵部署（免費）
1. 登入 [Render Dashboard](https://dashboard.render.com/)（可直接用 GitHub 帳號登入）。
2. 點選右上角 **New +** ➔ 選擇 **Blueprint**（最推薦，會自動讀取 `render.yaml`），或選擇 **Web Service** 並連接您的 GitHub Repository。
   - 若手動選擇 **Web Service**，填入以下設定即可：
     - **Runtime**: `Node`
     - **Region**: `Singapore`（台灣／亞洲連線最順）
     - **Build Command**: `npm install --include=dev && npm run build`
     - **Start Command**: `npm start`
     - **Instance Type**: `Free`
     - **Environment Variable**: `NODE_ENV` = `production`
3. 等待約 2 分鐘建置完成後，Render 會給您一個公開網址（例如 `https://magical-athlete-online.onrender.com`）。
4. 開啟該網址建立房間，點擊 **「複製邀請連結」** 貼到 LINE／Discord，手機或電腦的朋友點開網址就能直接進房連線開玩！

> 💡 **Render 免費方案小提醒**：免費版若超過 15 分鐘無人造訪會自動休眠，下次開啟網頁時會自動喚醒（約需 20–40 秒），畫面頂部會顯示連線提示，等燈號連線後即可正常開局。

---

## 🚀 本機一鍵啟動與手機區網測試

### 方式一：Windows 雙擊一鍵啟動
直接在資料夾雙擊執行 **[啟動遊戲.bat](./啟動遊戲.bat)**，會自動檢查套件、啟動伺服器並開啟 `http://localhost:3000`。

### 方式二：終端機指令
```bash
# 開發模式（含熱重載）
npm run dev

# 正式環境打包並啟動（與 Render 相同執行方式）
npm run build
npm start
```

---

## 🎨 如何自行替換角色圖片與地圖背景（免改程式碼）

所有圖檔皆位於 [`public/images/`](./public/images/)，詳細對照表請見 [`public/images/圖片替換說明.txt`](./public/images/圖片替換說明.txt)：
- **替換 36 位選手卡面**：將同名圖片覆蓋至 `public/images/athletes/<英文ID>.png`（例如 `banana.png`、`hare.png`、`twin.png`），重新整理網頁或 `git push` 更新 Render 即可生效。
- **替換地圖中央主視覺**：覆蓋 `public/images/maps/map1.jpg`（輕鬆路線）或 `public/images/maps/map2.jpg`（狂野路線）。
