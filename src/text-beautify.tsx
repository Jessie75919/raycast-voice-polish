import {
  Action,
  ActionPanel,
  Detail,
  showToast,
  Toast,
  Clipboard,
  getSelectedText,
  openExtensionPreferences,
  popToRoot,
} from "@raycast/api";
import { useState, useEffect, useCallback } from "react";
import { polishText } from "./api";

type PolishState = "loading" | "processing" | "completed" | "error" | "empty";

interface PolishResult {
  original: string;
  polished: string;
}

export default function Command() {
  const [state, setState] = useState<PolishState>("loading");
  const [result, setResult] = useState<PolishResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load selected text and process
  useEffect(() => {
    async function loadAndProcess() {
      try {
        // Try to get selected text first
        let originalText: string | undefined;

        try {
          originalText = await getSelectedText();
        } catch {
          // If no text is selected, fall back to clipboard
          originalText = await Clipboard.readText();
        }

        if (!originalText || !originalText.trim()) {
          setState("empty");
          return;
        }

        originalText = originalText.trim();
        setState("processing");
        showToast({ style: Toast.Style.Animated, title: "✨ 正在潤飾文字..." });

        // Call polish API
        const response = await polishText(originalText);

        setResult({
          original: originalText,
          polished: response.polished,
        });

        // Copy to clipboard
        await Clipboard.copy(response.polished);

        setState("completed");
        showToast({
          style: Toast.Style.Success,
          title: "✅ 潤飾完成！已複製到剪貼簿",
        });
      } catch (err) {
        console.error("Polish error:", err);
        setError(String(err));
        setState("error");
        showToast({
          style: Toast.Style.Failure,
          title: "Error",
          message: String(err),
        });
      }
    }

    loadAndProcess();
  }, []);

  const handlePasteResult = useCallback(async () => {
    if (result?.polished) {
      await Clipboard.paste(result.polished);
      popToRoot({ clearSearchBar: true });
    }
  }, [result]);

  const handleCopyResult = useCallback(async () => {
    if (result?.polished) {
      await Clipboard.copy(result.polished);
      showToast({ style: Toast.Style.Success, title: "已複製到剪貼簿" });
    }
  }, [result]);

  const handleCopyOriginal = useCallback(async () => {
    if (result?.original) {
      await Clipboard.copy(result.original);
      showToast({ style: Toast.Style.Success, title: "原文已複製到剪貼簿" });
    }
  }, [result]);

  const getMarkdown = () => {
    switch (state) {
      case "loading":
        return "# 正在讀取文字...";
      case "empty":
        return `# ⚠️ 沒有找到文字

請先**選取**要潤飾的文字，然後再執行此指令。

## 使用方式
1. 在任何應用程式中選取要潤飾的文字
2. 執行 **Text Beautify** 指令

如果無法取得選取的文字，也可以先複製到剪貼簿：
1. 選取要潤飾的文字
2. 按 \`⌘ + C\` 複製
3. 執行 **Text Beautify** 指令`;
      case "processing":
        return `# ✨ 正在潤飾文字...

請稍候，AI 正在將您的文字轉換成更適合書寫的版本。`;
      case "error":
        return `# ❌ 錯誤

${error}

請檢查 Raycast Preferences 中的 Gemini API Key 設定。`;
      case "completed":
        if (!result) return "";
        return `# ✅ 潤飾完成

## 潤飾後的文字
${result.polished}

---

## 原始文字
${result.original}`;
      default:
        return "";
    }
  };

  const getActions = () => {
    if (state === "completed" && result) {
      return (
        <ActionPanel>
          <Action title="Paste at Cursor" onAction={handlePasteResult} />
          <Action
            title="Copy Polished Text"
            onAction={handleCopyResult}
            shortcut={{ modifiers: ["cmd"], key: "c" }}
          />
          <Action
            title="Copy Original Text"
            onAction={handleCopyOriginal}
            shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
          />
        </ActionPanel>
      );
    }
    if (state === "error") {
      return (
        <ActionPanel>
          <Action
            title="Open Preferences"
            onAction={openExtensionPreferences}
          />
        </ActionPanel>
      );
    }
    return null;
  };

  return <Detail markdown={getMarkdown()} actions={getActions()} />;
}
