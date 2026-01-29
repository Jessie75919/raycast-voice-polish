# Voice Polish

Traditional Chinese voice-to-text with AI polish. Powered by Gemini.

錄製語音，AI 智能潤飾輸出高品質繁體中文。使用您自己的 Gemini API Key。

![Voice Polish Demo](https://github.com/Jessie75919/raycast-voice-polish/blob/main/assets/voice%20polish.png)

## Introduction | 文章介紹
[我只想打嘴砲！如何用 Vibe Coding 解放雙手！打造語音轉文字小幫手 Voice Polish！](https://jessie75919.github.io/side-project/raycast-transcribe/2026012801/)

## Features | 功能特色

- 🎙️ **Voice Recording** - Record voice directly in Raycast | 直接在 Raycast 中錄製語音
- 🤖 **AI Polish** - Automatically polish transcribed text | AI 自動潤飾轉錄文字
- 🇹🇼 **Traditional Chinese** - Optimized for Traditional Chinese (Taiwan) | 針對繁體中文（台灣用語）優化
- 🇬🇧 **English Support** - Also supports English output | 也支援英文輸出
- ⚡ **Quick Commands** - Multiple recording modes for different use cases | 多種錄音模式應對不同場景
- 📋 **Auto Copy** - Polished text automatically copied to clipboard | 潤飾後的文字自動複製到剪貼簿

## Prerequisites | 前置需求

**System Requirements | 系統需求**:
- macOS (Intel or Apple Silicon)
- [Homebrew](https://brew.sh/) (required for installing dependencies | 安裝依賴所需)
- [Node.js](https://nodejs.org/) & npm

**Get Gemini API Key** (免費取得):
- Visit [Google AI Studio](https://aistudio.google.com/apikey)
- Create a new API key

## Installation | 安裝

1. **Install Dependencies | 安裝依賴**:
   Open terminal in the project folder and run:
   在專案資料夾中開啟終端機並執行：
   ```bash
   make ray-install
   ```

2. **Import to Raycast | 匯入 Raycast**:
   Start the extension in development mode:
   在開發模式下啟動外掛：
   ```bash
   make ray-dev
   ```
   The extension will appear in Raycast (Development).
   外掛將會出現在 Raycast (Development) 中。

## Commands | 指令

| Command | Description |
|---------|-------------|
| **Start Recording** | Full UI for recording and settings | 完整錄音介面 |
| **Quick Record** | Instant recording with default settings | 快速錄音（使用預設設定） |
| **Quick Record (Colloquial)** | Colloquial/oral style output | 口語風格輸出 |
| **Quick Record (Written)** | Written/formal style output | 書面風格輸出 |
| **Quick Record (Colloquial EN)** | English colloquial output | 英文口語輸出 |
| **Quick Record (Written EN)** | English formal output | 英文書面輸出 |
| **Text Beautify** | Polish selected text | 潤飾選取的文字 |

## Usage | 使用方式

1. Open Raycast and search for "Quick Record" | 開啟 Raycast 搜尋 "Quick Record"
2. Press `Enter` to start recording | 按 `Enter` 開始錄音
3. Speak naturally in Chinese | 自然地說中文
4. Press `Enter` again to stop and process | 再次按 `Enter` 停止並處理
5. Polished text is automatically copied to clipboard | 潤飾後的文字會自動複製到剪貼簿

## Settings | 設定

| Setting | Description |
|---------|-------------|
| **Gemini API Key** | Your API key from Google AI Studio |
| **Gemini Model** | Model to use (default: gemini-2.0-flash) |
| **Polish Mode** | Default polish style (Colloquial/Written) |
| **Custom Terms** | Custom proper nouns for better recognition | 自訂專有名詞以提高辨識準確度 |

## License

MIT
