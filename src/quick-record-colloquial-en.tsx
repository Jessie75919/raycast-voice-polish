import {
  Action,
  ActionPanel,
  Detail,
  showToast,
  Toast,
  Clipboard,
  openExtensionPreferences,
  showHUD,
  popToRoot,
} from "@raycast/api";
import { useState, useEffect, useCallback, useRef } from "react";
import { processAudioWithModeAndLanguage } from "./api";
import {
  checkSoxInstalled,
  startRecording,
  stopRecording,
  cleanupRecording,
  cancelRecording,
} from "./utils/recording";

type RecordingState =
  | "checking"
  | "recording"
  | "processing"
  | "completed"
  | "error";

interface RecordingResult {
  transcription: string;
  polished: string;
}

export default function Command() {
  const [state, setState] = useState<RecordingState>("checking");
  const [, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recordingPath, setRecordingPath] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const hasStartedRecording = useRef(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Recording timer
  useEffect(() => {
    if (state === "recording") {
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [state]);

  // Auto-start recording on mount
  useEffect(() => {
    async function initAndRecord() {
      const soxInstalled = await checkSoxInstalled();
      if (!soxInstalled) {
        setError(
          process.platform === "win32"
            ? "sox is not installed. Please run: choco install sox"
            : "sox is not installed. Please run: brew install sox",
        );
        setState("error");
        return;
      }

      if (!hasStartedRecording.current) {
        hasStartedRecording.current = true;
        try {
          const path = startRecording();
          setRecordingPath(path);
          setState("recording");
          showToast({
            style: Toast.Style.Animated,
            title: "🎙️ Recording (Colloquial EN)...",
            message: "Enter/⌘+Enter to stop",
          });
        } catch (err) {
          setError(`Failed to start recording: ${err}`);
          setState("error");
        }
      }
    }

    initAndRecord();
  }, []);

  const handleStopRecording = useCallback(async () => {
    if (state !== "recording") return;

    setState("processing");
    showToast({
      style: Toast.Style.Animated,
      title: "⏳ Processing (Colloquial EN)...",
    });

    let audioPath: string | null = null;

    try {
      audioPath = await stopRecording();
      if (!audioPath) throw new Error("No audio recorded");

      // Use colloquial mode with English language
      const response = await processAudioWithModeAndLanguage(
        audioPath,
        "colloquial",
        "en",
      );

      setResult({
        transcription: response.transcription,
        polished: response.polished,
      });
      setState("completed");

      await Clipboard.paste(response.polished);
      await Clipboard.copy(response.polished);
      popToRoot({ clearSearchBar: true });

      if (audioPath) cleanupRecording(audioPath);
    } catch (err) {
      console.error("Processing error:", err);
      setError(`Processing failed: ${err}`);
      setState("error");
      showToast({
        style: Toast.Style.Failure,
        title: "Error",
        message: String(err),
      });
    }
  }, [state]);

  const handleCancelRecording = useCallback(async () => {
    if (state !== "recording") return;
    await cancelRecording();
    if (recordingPath) cleanupRecording(recordingPath);
    await showHUD("❌ Recording cancelled");
    popToRoot({ clearSearchBar: true });
  }, [state, recordingPath]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getMarkdown = () => {
    switch (state) {
      case "checking":
        return "# Checking prerequisites...";
      case "recording":
        return `# 🔴 Recording (Colloquial English)... ${formatTime(recordingSeconds)}

Press **Enter** or **⌘ + Enter** to stop and process.
Press **ESC** to cancel.`;
      case "processing":
        return `# ⏳ Processing (Colloquial English)...`;
      case "error":
        return `# ❌ Error\n\n${error}\n\nPlease check your Gemini API Key in preferences.`;
      default:
        return "";
    }
  };

  const getActions = () => {
    if (state === "recording") {
      return (
        <ActionPanel>
          <Action
            title="Stop Recording & Process"
            onAction={handleStopRecording}
            shortcut={{ modifiers: ["cmd"], key: "return" }}
          />
          <Action
            title="Stop Recording (enter)"
            onAction={handleStopRecording}
            shortcut={{ modifiers: [], key: "return" }}
          />
          <Action title="Cancel Recording" onAction={handleCancelRecording} />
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
