<div align="center">

# bombadil-verify-kit

<img src="docs/hero.zh-TW.png" alt="bombadil-verify-kit 用三種方式驗證一個四狀態計數器：瀏覽器性質、一定要失敗的變異版本，以及 TLA+ 軌跡檢查" width="820"/>

[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-20%2B-4c9aff)](smoke.sh)
[![bombadil](https://img.shields.io/badge/bombadil-0.9.0-4c9aff)](run-headless.sh)

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

</div>

## Bombadil Verify Kit 是什麼？

這是一個小而完整的範例，示範怎麼替網頁 UI 做「拿得出證據」的驗證。主角是一個四狀態計數器：每點一下就從 0 → 1 → 2 → 3 遞增，接著歸零。壞掉的實作則會跑出 4。這套工具同時檢查兩件事：瀏覽器實際顯示的內容，以及一段錄下來的事件序列有沒有遵守狀態轉移規則。

你可以把它當成範本：換上自己的頁面、性質與事件格式，並維持同樣的紀律——一次通過的執行、一次刻意製造的失敗，以及一份可以重播的軌跡。

## 快速上手（三道指令）

請在儲存庫根目錄執行。三道指令彼此獨立。

| 指令 | 先決條件 | 成功的證據 |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | 在小型 DOM 替身裡執行真正的範例頁面腳本，擋下兩個 UI 變異版本，並檢查 JSONL 轉換與反例軌跡。 |
| `./run-headless.sh` | Node.js、Bash、Bombadil 0.9.0 與本機的 Chrome | 完整跑完一輪且沒有任何違規，並解碼出計數到 4 的溢位反例。 |
| `./trace-to-tla/run-tlc.sh` | Node.js 與本機的 `tlc` 指令 | TLC 接受原始軌跡，並回報變異軌跡違反 `Conforms`。 |

- 離線的冒煙測試不需要安裝任何東西，它直接執行那些判斷式。
- 另外兩道指令會動用真正的瀏覽器與模型檢查器，並各自在 `TMPDIR` 底下印出證據目錄（`Evidence in <dir>`）。把 `TMPDIR` 設成一個已存在的絕對路徑，就能指定軌跡與模型檢查輸出要放在哪裡。
- 冒煙測試通過時，最後會有兩行 `PASS:`，一行來自變異執行器，一行來自軌跡檢查。

## 瀏覽器性質

[規格檔](web/spec.ts)透過具名動作 `press("advance")` 操作本機的 HTML 檔（[`web/counter.html`](web/counter.html)）。四個線性時序邏輯（LTL）性質定義在 [`web/properties.mjs`](web/properties.mjs)，每個狀態都會檢查：

| 性質 | 要求 |
| --- | --- |
| `noUncaughtError` | 沒有未攔截的例外 |
| `noHttp5xx` | 沒有 500 到 599 的 HTTP 狀態碼 |
| `bounded` | 顯示的計數是 0 到 3 的單一數字 |
| `advances` | 按下 `advance` 之後，計數等於 `(前一個值 + 1) % 4` |

HTTP 檢查涵蓋瀏覽器的 navigation 與 resource timing 項目所揭露的狀態碼。這個檔案型的範例頁面不會發出任何 HTTP 請求，所以冒煙測試會注入合成的狀態碼，把區間兩側都檢查到。在真正的應用程式裡，觀測不到或不透明的回應需要另外加上量測。

[變異執行器](web/mutations.mjs)會在頁面副本裡拿掉取餘數運算，讓計數器跑到 4。`run-headless.sh` 會分別對正常頁面與變異版本執行 Bombadil：

```sh
bombadil browser test --headless --chrome-grant-permissions= --no-screenshots \
  --time-limit 10s --exit-on-violation --output-path "$trace" "$url" "$spec"
bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
```

無頭執行器要求幾件事都符合預期：結束狀態（正常頁面為 0，變異版本為 2）、違規名稱 `bounded`、實際出現的值 4，以及至少四次點擊的動作覆蓋率。當掉或缺少軌跡都算失敗。

## 軌跡一致性

每一行 JSONL 恰好包含 `seq`（從 1 開始）、`event` 與 `count`。以 `open` 從零開始；`add` 讓計數加一，`reset` 只有在計數為三時才合法，最後的 `finish` 保留最後一個計數。可以在儲存庫根目錄試試內附的範例。

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

第一道指令會印出 `Conforms: 6 states`。第二道指令必須在第 2 列回傳 2（`Conforms violated at row 2`）。從 0 直接跳到 3 雖然還在範圍內，卻違反了轉移規則。

`trace.mjs` 有四種操作：

| 操作 | 效果 |
| --- | --- |
| `sample` | 印出內附的六列一致軌跡 |
| `mutate <trace.jsonl>` | 把第一個 `add` 的計數改成 3：數值合法，轉移不合法 |
| `check <trace.jsonl>` | 逐列檢查；一致時結束碼為 0，遇到第一個違規時為 2 |
| `tla <trace.jsonl>` | 替這份軌跡產生 `Observed` TLA+ 模組 |

把檔名換成 `-` 就會改從標準輸入讀取。格式錯誤的資料列（未知事件、多餘欄位、非整數值）或空的軌跡都算錯誤，結束碼為 1。

[TLA+ 模型](trace-to-tla/TraceCheck.tla)會一列一列走過觀測到的序列。有限的終止狀態是刻意的設計，不變量要求最後必須是 finish 事件。這只能證明「提供的這份軌跡」符合規則。

### 檢查真實的錄製內容

1. 把 `TraceCheck.tla` 與 `TraceCheck.cfg` 複製到一個空目錄。
2. 在那裡產生 `Observed.tla`：

   ```sh
   node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla
   ```

3. 在該目錄執行 TLC：

   ```sh
   tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla
   ```

更改事件格式時，可執行的檢查器與模型都要一起調整。內附的範例軌跡是獨立產生的，與瀏覽器探索無關。

## 套用到你自己的應用程式

利用[驗證技能範本](skills/verify-app/SKILL.md)，替你的應用程式記下一套可重複的流程。範本會帶你走過三個階段：事前檢查（只挑一個行為、使用可拋棄的本機資料、絕不使用已登入的設定檔或正式環境網址）、實際操作與檢視，以及一份把範例頁面與真實應用程式分開說明的報告。

## 儲存庫結構

| 路徑 | 內容 |
| --- | --- |
| `web/counter.html` | 四狀態計數器的範例頁面 |
| `web/spec.ts` | Bombadil 規格：`press` 動作與四個 LTL 性質 |
| `web/properties.mjs` | 判斷式，規格與冒煙測試共用 |
| `web/mutations.mjs` | 變異執行器，供離線檢查與無頭執行使用 |
| `web/check-trace.mjs` | 解讀 `bombadil trace --json` 輸出的工具 |
| `trace-to-tla/` | `trace.mjs`、`TraceCheck.tla`、`TraceCheck.cfg`、範例軌跡與 `run-tlc.sh` |
| `skills/verify-app/SKILL.md` | 驗證自家應用程式用的技能範本 |

## 授權

以 [MIT](LICENSE) 授權釋出。
