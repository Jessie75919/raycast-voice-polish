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
import { processAudio } from "./api";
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
  const [result, setResult] = useState<RecordingResult | null>(null);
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
      // Check if sox is installed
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

      // Auto-start recording immediately
      if (!hasStartedRecording.current) {
        hasStartedRecording.current = true;
        try {
          const path = startRecording();
          setRecordingPath(path);
          setState("recording");
          showToast({
            style: Toast.Style.Animated,
            title: "🎙️ Recording...",
            message: "⌘+Enter to stop, ESC to cancel",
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
    // Prevent double-processing
    if (state !== "recording") {
      console.log("Not in recording state, ignoring stop request");
      return;
    }

    setState("processing");
    showToast({ style: Toast.Style.Animated, title: "⏳ Processing..." });

    let audioPath: string | null = null;

    try {
      audioPath = await stopRecording();
      if (!audioPath) {
        throw new Error("No audio recorded");
      }

      console.log("Sending audio to Gemini API:", audioPath);

      // Process audio with API
      const response = await processAudio(audioPath);

      console.log("API response received:", response);

      setResult({
        transcription: response.transcription,
        polished: response.polished,
      });
      setState("completed");

      // Copy to clipboard AND paste at cursor position, then close
      // Note: paste first, then copy to ensure clipboard has the text after paste
      await Clipboard.paste(response.polished);
      await Clipboard.copy(response.polished);
      popToRoot({ clearSearchBar: true });

      // Cleanup audio file ONLY after successful processing
      if (audioPath) {
        cleanupRecording(audioPath);
      }
    } catch (err) {
      console.error("Processing error:", err);
      setError(`Processing failed: ${err}`);
      setState("error");
      showToast({
        style: Toast.Style.Failure,
        title: "Error",
        message: String(err),
      });

      // Don't cleanup on error - keep file for debugging
    }
  }, [state]);

  const handleCancelRecording = useCallback(async () => {
    if (state !== "recording") {
      return;
    }

    console.log("Cancelling recording...");
    await cancelRecording();

    if (recordingPath) {
      cleanupRecording(recordingPath);
    }

    await showHUD("❌ Recording cancelled");
    popToRoot({ clearSearchBar: true });
  }, [state, recordingPath]);

  const handleQuickCopyAndClose = useCallback(async () => {
    if (result?.polished) {
      await Clipboard.copy(result.polished);
      popToRoot({ clearSearchBar: true });
    }
  }, [result]);

  const handleReset = useCallback(() => {
    // Clear previous state
    setResult(null);
    setError(null);
    setRecordingSeconds(0);
    if (recordingPath) {
      cleanupRecording(recordingPath);
    }

    // Directly start new recording (skip prerequisite check)
    try {
      const path = startRecording();
      setRecordingPath(path);
      setState("recording");
      showToast({
        style: Toast.Style.Animated,
        title: "🎙️ Recording...",
        message: "⌘+Enter to stop, ESC to cancel",
      });
    } catch (err) {
      setError(`Failed to start recording: ${err}`);
      setState("error");
    }
  }, [recordingPath]);

  // Format seconds as MM:SS
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Render based on state
  const getMarkdown = () => {
    switch (state) {
      case "checking":
        return "# Checking prerequisites...";

      case "recording":
        return `# 🔴 Recording... ${formatTime(recordingSeconds)}

Press **⌘ + Enter** to stop and process.
Press **ESC** to cancel.

Speak clearly in Mandarin or English.`;

      case "processing":
        return `# ⏳ Processing...

Transcribing and polishing your audio...`;

      case "completed":
        return `# ✅ Complete!

## Polished Text
${result?.polished}

---

## Original Transcription
${result?.transcription}

---
*The polished text has been copied to your clipboard.*`;

      case "error":
        return `# ❌ Error

${error}

Please check your Gemini API Key in preferences.`;

      default:
        return "";
    }
  };

  const getActions = () => {
    switch (state) {
      case "recording":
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

      case "completed":
        return (
          <ActionPanel>
            <Action
              title="New Recording"
              onAction={handleReset}
              shortcut={{ modifiers: ["cmd"], key: "return" }}
            />
            <Action.CopyToClipboard
              title="Copy Polished Text"
              content={result?.polished || ""}
              shortcut={{ modifiers: ["cmd"], key: "c" }}
            />
            <Action.CopyToClipboard
              title="Copy Transcription"
              content={result?.transcription || ""}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            />
            <Action
              title="Copy & Close"
              onAction={handleQuickCopyAndClose}
              shortcut={{ modifiers: ["cmd"], key: "w" }}
            />
          </ActionPanel>
        );

      case "error":
        return (
          <ActionPanel>
            <Action
              title="Retry"
              onAction={handleReset}
              shortcut={{ modifiers: ["cmd"], key: "r" }}
            />
            <Action
              title="Open Preferences"
              onAction={openExtensionPreferences}
            />
          </ActionPanel>
        );

      default:
        return null;
    }
  };

  return <Detail markdown={getMarkdown()} actions={getActions()} />;
}
