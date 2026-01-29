import {
  Action,
  ActionPanel,
  Detail,
  showToast,
  Toast,
  Clipboard,
  openExtensionPreferences,
} from "@raycast/api";
import { useState, useEffect, useCallback } from "react";
import { processAudio } from "./api";
import {
  checkSoxInstalled,
  startRecording,
  stopRecording,
  cleanupRecording,
} from "./utils/recording";

type RecordingState =
  | "idle"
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

  // Check prerequisites on mount
  useEffect(() => {
    async function checkPrerequisites() {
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

      setState("idle");
    }

    checkPrerequisites();
  }, []);

  const handleStartRecording = useCallback(() => {
    try {
      const path = startRecording();
      setRecordingPath(path);
      setState("recording");
      showToast({
        style: Toast.Style.Animated,
        title: "🎙️ Recording...",
        message: "⌘+Enter to stop",
      });
    } catch (err) {
      setError(`Failed to start recording: ${err}`);
      setState("error");
    }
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

      console.log("Sending audio to Gemini API...");
      const response = await processAudio(audioPath);
      console.log("API response received");

      setResult({
        transcription: response.transcription,
        polished: response.polished,
      });
      setState("completed");

      // Copy polished text to clipboard
      await Clipboard.copy(response.polished);
      showToast({
        style: Toast.Style.Success,
        title: "✅ Copied!",
        message: "Text copied to clipboard",
      });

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
    }
  }, [state]);

  const handleReset = useCallback(() => {
    setState("idle");
    setResult(null);
    setError(null);
    if (recordingPath) {
      cleanupRecording(recordingPath);
      setRecordingPath(null);
    }
  }, [recordingPath]);

  // Render based on state
  const getMarkdown = () => {
    switch (state) {
      case "checking":
        return "# Checking prerequisites...";

      case "idle":
        return `# VoicePolish Transcribe 🎙️

Press **⌘ + Enter** to start recording.

Your voice will be transcribed and polished using Gemini AI.

---

> **Note**: This extension uses your own Gemini API Key to process audio directly. No backend server required!`;

      case "recording":
        return `# 🔴 Recording...

Press **⌘ + Enter** to stop recording and process.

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
      case "idle":
        return (
          <ActionPanel>
            <Action
              title="Start Recording"
              onAction={handleStartRecording}
              shortcut={{ modifiers: ["cmd"], key: "return" }}
            />
            <Action
              title="Open Preferences"
              onAction={openExtensionPreferences}
            />
          </ActionPanel>
        );

      case "recording":
        return (
          <ActionPanel>
            <Action
              title="Stop Recording & Process"
              onAction={handleStopRecording}
              shortcut={{ modifiers: ["cmd"], key: "return" }}
            />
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
