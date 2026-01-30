import { getPreferenceValues } from "@raycast/api";
import { readFileSync } from "fs";
import fetch, { Response, RequestInfo, RequestInit } from "node-fetch";
import {
  getPolishSystemPrompt,
  PolishMode,
  Language,
  getTextPolishSystemPrompt,
} from "./prompts";

interface Preferences {
  geminiApiKey: string;
  geminiModel: string;
  polishMode: string;
  customTerms?: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    message?: string;
    code?: number;
  };
}

interface ProcessAudioResponse {
  transcription: string;
  polished: string;
  usage: {
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
  };
  modelName: string;
}

const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

// Retry configuration for rate limiting
const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

/**
 * Fetch with exponential backoff retry for rate limiting (429 errors)
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries: number = MAX_RETRIES,
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(url, options);

    // If not rate limited, return immediately
    if (response.status !== 429) {
      return response;
    }

    // If this is the last attempt, return the 429 response
    if (attempt === maxRetries - 1) {
      return response;
    }

    // Exponential backoff: 1s, 2s, 4s...
    const delay = INITIAL_DELAY_MS * Math.pow(2, attempt);
    console.log(
      `Rate limited (429). Retrying in ${delay}ms... (attempt ${attempt + 1}/${maxRetries})`,
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
    lastError = new Error(`Rate limited after ${attempt + 1} attempts`);
  }

  throw lastError || new Error("Max retries exceeded");
}

/**
 * Process audio directly with Gemini API
 * @param audioFilePath - Path to the audio file
 * @param polishMode - "colloquial" or "written"
 * @param language - "zh-TW" or "en"
 */
export async function processAudioDirect(
  audioFilePath: string,
  polishMode: PolishMode = "colloquial",
  language: Language = "zh-TW",
): Promise<ProcessAudioResponse> {
  const preferences = getPreferenceValues<Preferences>();

  if (!preferences.geminiApiKey) {
    throw new Error(
      "Gemini API Key is not configured. Please set it in extension preferences.",
    );
  }

  const geminiModel = preferences.geminiModel || DEFAULT_GEMINI_MODEL;

  // Read audio file and convert to base64
  const audioBuffer = readFileSync(audioFilePath);
  const base64Audio = audioBuffer.toString("base64");

  // Determine MIME type based on file extension
  const mimeType = audioFilePath.endsWith(".wav") ? "audio/wav" : "audio/webm";

  // Get the system prompt with custom terms
  const systemPrompt = getPolishSystemPrompt(
    polishMode,
    language,
    preferences.customTerms,
  );

  // Determine polished description based on language
  const polishedDesc =
    language === "en"
      ? "The polished version of the text in English."
      : "The polished version of the text in Traditional Chinese (Taiwan usage).";

  // Build request body for Gemini API
  const requestBody = {
    contents: [
      {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Audio,
            },
          },
          {
            text: systemPrompt,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          transcription: {
            type: "string",
            description:
              "The verbatim transcription of the audio, including fillers and pauses.",
          },
          polished: {
            type: "string",
            description: polishedDesc,
          },
        },
        required: ["transcription", "polished"],
      },
    },
  };

  const apiUrl = `${GEMINI_API_BASE}/${geminiModel}:generateContent`;

  const response = await fetchWithRetry(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": preferences.geminiApiKey,
    },
    body: JSON.stringify(requestBody),
  });

  const data = (await response.json()) as GeminiResponse;

  // Check for API errors
  if (data.error) {
    throw new Error(
      `Gemini API Error: ${data.error.message || "Unknown error"}`,
    );
  }

  if (!response.ok) {
    throw new Error(
      `Gemini API Error: ${response.status} - ${response.statusText}`,
    );
  }

  // Extract response text
  const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textContent) {
    throw new Error("No response from Gemini API");
  }

  // Parse JSON response
  let result: { transcription: string; polished: string };
  try {
    result = JSON.parse(textContent);
  } catch {
    throw new Error(`Failed to parse Gemini response: ${textContent}`);
  }

  // Extract usage metadata
  const usage = {
    promptTokens: data.usageMetadata?.promptTokenCount || 0,
    candidatesTokens: data.usageMetadata?.candidatesTokenCount || 0,
    totalTokens: data.usageMetadata?.totalTokenCount || 0,
  };

  return {
    transcription: result.transcription,
    polished: result.polished,
    usage,
    modelName: geminiModel,
  };
}

/**
 * Process audio using the default polish mode from preferences
 */
export async function processAudio(
  audioFilePath: string,
): Promise<ProcessAudioResponse> {
  const preferences = getPreferenceValues<Preferences>();
  const polishMode = (preferences.polishMode || "colloquial") as PolishMode;
  return processAudioDirect(audioFilePath, polishMode, "zh-TW");
}

/**
 * Process audio with an explicitly specified polish mode
 */
export async function processAudioWithMode(
  audioFilePath: string,
  polishMode: PolishMode,
): Promise<ProcessAudioResponse> {
  return processAudioDirect(audioFilePath, polishMode, "zh-TW");
}

/**
 * Process audio with explicitly specified polish mode and language
 */
export async function processAudioWithModeAndLanguage(
  audioFilePath: string,
  polishMode: PolishMode,
  language: Language,
): Promise<ProcessAudioResponse> {
  return processAudioDirect(audioFilePath, polishMode, language);
}

// =============================================================================
// General Text Polish API (口語轉書面語)
// =============================================================================

interface PolishTextResponse {
  polished: string;
  usage: {
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
  };
  modelName: string;
}

/**
 * Polish text to convert colloquial/spoken text into proper written form
 * @param text - The text to polish
 */
export async function polishText(text: string): Promise<PolishTextResponse> {
  const preferences = getPreferenceValues<Preferences>();

  if (!preferences.geminiApiKey) {
    throw new Error(
      "Gemini API Key is not configured. Please set it in extension preferences.",
    );
  }

  const geminiModel = preferences.geminiModel || DEFAULT_GEMINI_MODEL;

  // Get the system prompt for general text polishing
  const systemPrompt = getTextPolishSystemPrompt();

  // Build request body for Gemini API
  const requestBody = {
    contents: [
      {
        parts: [
          {
            text: `${systemPrompt}\n\n---\n\n**請將以下文字潤飾成適合書寫的版本：**\n\n${text}`,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "text/plain",
    },
  };

  const apiUrl = `${GEMINI_API_BASE}/${geminiModel}:generateContent`;

  const response = await fetchWithRetry(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": preferences.geminiApiKey,
    },
    body: JSON.stringify(requestBody),
  });

  const data = (await response.json()) as GeminiResponse;

  // Check for API errors
  if (data.error) {
    throw new Error(
      `Gemini API Error: ${data.error.message || "Unknown error"}`,
    );
  }

  if (!response.ok) {
    throw new Error(
      `Gemini API Error: ${response.status} - ${response.statusText}`,
    );
  }

  // Extract response text
  const polishedText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!polishedText) {
    throw new Error("No response from Gemini API");
  }

  // Extract usage metadata
  const usage = {
    promptTokens: data.usageMetadata?.promptTokenCount || 0,
    candidatesTokens: data.usageMetadata?.candidatesTokenCount || 0,
    totalTokens: data.usageMetadata?.totalTokenCount || 0,
  };

  return {
    polished: polishedText.trim(),
    usage,
    modelName: geminiModel,
  };
}
