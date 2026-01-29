/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Gemini API Key - Your Gemini API Key from Google AI Studio (https://aistudio.google.com/apikey) */
  "geminiApiKey": string,
  /** Gemini Model - The Gemini model to use for transcription and polishing */
  "geminiModel": string,
  /** Polish Mode - Default text polishing style */
  "polishMode": "colloquial" | "written",
  /** Custom Terms (專有名詞) - Custom proper nouns, names, or terms for accurate recognition. Separate terms with commas (,). */
  "customTerms"?: string
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `start-recording` command */
  export type StartRecording = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-record` command */
  export type QuickRecord = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-record-colloquial` command */
  export type QuickRecordColloquial = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-record-written` command */
  export type QuickRecordWritten = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-record-colloquial-en` command */
  export type QuickRecordColloquialEn = ExtensionPreferences & {}
  /** Preferences accessible in the `quick-record-written-en` command */
  export type QuickRecordWrittenEn = ExtensionPreferences & {}
  /** Preferences accessible in the `text-beautify` command */
  export type TextBeautify = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `start-recording` command */
  export type StartRecording = {}
  /** Arguments passed to the `quick-record` command */
  export type QuickRecord = {}
  /** Arguments passed to the `quick-record-colloquial` command */
  export type QuickRecordColloquial = {}
  /** Arguments passed to the `quick-record-written` command */
  export type QuickRecordWritten = {}
  /** Arguments passed to the `quick-record-colloquial-en` command */
  export type QuickRecordColloquialEn = {}
  /** Arguments passed to the `quick-record-written-en` command */
  export type QuickRecordWrittenEn = {}
  /** Arguments passed to the `text-beautify` command */
  export type TextBeautify = {}
}

