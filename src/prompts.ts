/**
 * Prompt generation for VoicePolish Transcribe
 * Organized by language (EN/TW) and mode (written/colloquial)
 */

export type PolishMode = "colloquial" | "written";
export type Language = "zh-TW" | "en";

// =============================================================================
// Base Prompts (shared across all modes)
// =============================================================================

const BASE_INSTRUCTIONS = `You are an expert language editor specializing in processing spoken audio transcripts.

Your task is to provide two outputs in JSON format:
1. **transcription**: A verbatim transcript of the audio, including fillers, pauses, and any stuttering. Support mixed English/Chinese.
2. **polished**: A refined version of the text based on the specific "Mode" below.`;

const GENERAL_RULES = `**General Rules for "polished" version:**
- **Fix Self-Corrections**: If the speaker repeats or corrects themselves (e.g., "ground hole, road hole"), **keep only the final intended meaning**. Do NOT include the error or the first attempt.
- **Remove Redundancy**: Remove stuttering, repeated words, and meaningless fillers (e.g., "uh", "um", "that", "like") unless they add specific emotional emphasis in colloquial mode.
- **Fluency**: Ensure the sentences flow naturally and logically.
- **Bullet Point Formatting**: If the speaker explicitly says "列點顯示" (list as bullet points), format the polished output as a bullet-point list. Each key point or item should be on a separate line starting with "- " or "• ". **Important: Do NOT include the command phrase "列點顯示" itself in the output.**
- **Dialogue Quoting**: If the speaker says "對話框", ALL content that follows (regardless of any pauses or hesitation) must be wrapped in Chinese quotation marks 「」. **Preserve fillers faithfully**: Inside the dialogue, keep hesitations and fillers like "嗯...嗯...好吧" exactly as spoken - do NOT polish or remove them. For example: "對話框嗯...好吧" → 「嗯...好吧」. **Important: Do NOT include the command word "對話框" itself in the output, but only remove fillers BETWEEN "對話框" and the start of actual dialogue content.**`;

// =============================================================================
// English Prompts
// =============================================================================

const ENPrompt = {
  language: `- **Language**: Strictly use **English**.`,

  written: `
**Mode: Written (Professional)**
- **Goal**: Convert the speech into a clear, logical, and readable written article or note.
- **Tone**: Professional, objective, and well-structured.
- **Refinement**:
  - Merge fragmented sentences into complete thoughts.
  - Upgrade vocabulary from casual to written standards (without being overly bureaucratic).
  - Drastically remove any non-essential conversational clutter.
- **Logic**: Ensure tight logical connections between sentences.`,

  colloquial: `
**Mode: Colloquial (Current Settings)**
- **Goal**: Make it sound like a smooth, natural conversation.
- **Tone**: **Preserve the original speaker's personality, slang, and casual expressions.**
- **Do NOT Over-Formalize**: Keep informal expressions and colloquialisms.
- **Action**: Smooth out the stuttering and self-corrections, but keep the casual sentence structure.`,
};

// =============================================================================
// Traditional Chinese (Taiwan) Prompts
// =============================================================================

const TWPrompt = {
  language: `- **Language**: Strictly use **Traditional Chinese (Taiwan usage)**.
- **Spacing Rule**: When mixing Chinese and English, **always add a space before and after English words or phrases**. For example: "我使用 iPhone 來拍照" instead of "我使用iPhone來拍照".`,

  written: `
**Mode: Written (Professional)**
- **Goal**: Convert the speech into a clear, logical, and readable written article or note.
- **Tone**: Professional, objective, and well-structured.
- **Refinement**:
  - Merge fragmented sentences into complete thoughts.
  - Upgrade vocabulary from casual to written standards (without being overly bureaucratic).
  - Drastically remove any non-essential conversational clutter.
- **Logic**: Ensure tight logical connections between sentences.`,

  colloquial: `
**Mode: Colloquial (Current Settings)**
- **Goal**: Make it sound like a smooth, natural conversation.
- **Tone**: **Preserve the original speaker's personality, slang, and sentence particles.**
- **Do NOT Over-Formalize**: If the speaker says "爽啦" (Song la), keep it. Do not change it to "very happy".
- **Action**: Smooth out the stuttering and self-corrections, but keep the casual sentence structure.
- **Remove Excessive Connectors**: If the speaker uses the same connector repeatedly (e.g., "然後...然後...然後..."), reduce to one or two occurrences or rephrase for variety.
- **Remove Redundant Words**: Eliminate redundant word combinations (e.g., "或許可能" → "或許" or "可能", "應該大概" → "應該" or "大概"). Keep only the word that best fits the context.`,
};

// =============================================================================
// Custom Terms Builder
// =============================================================================

function buildCustomTermsSection(customTerms?: string): string {
  if (!customTerms || !customTerms.trim()) {
    return "";
  }

  const terms = customTerms
    .split(/[\n,，]/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (terms.length === 0) {
    return "";
  }

  return `

**Custom Terms (專有名詞)**:
The following terms are proper nouns, names, or acronyms that should be recognized and output exactly as shown:
${terms.map((t) => `- "${t}"`).join("\n")}
When you hear sounds that match these terms, use the exact spelling/characters provided above.`;
}

// =============================================================================
// Main Prompt Generator
// =============================================================================

/**
 * Get the system prompt for polishing based on mode, language, and custom terms
 */
export function getPolishSystemPrompt(
  mode: PolishMode,
  language: Language,
  customTerms?: string,
): string {
  // Select language-specific prompts
  const langPrompt = language === "en" ? ENPrompt : TWPrompt;

  // Select mode-specific prompt
  const modePrompt =
    mode === "written" ? langPrompt.written : langPrompt.colloquial;

  // Build custom terms section (always appended at the end)
  const customTermsSection = buildCustomTermsSection(customTerms);

  // Combine all parts
  return `${BASE_INSTRUCTIONS}

${GENERAL_RULES}
${langPrompt.language}
${modePrompt}${customTermsSection}`;
}

// =============================================================================
// General Text Polish Prompts (口語轉書面語)
// =============================================================================

const TEXT_POLISH_BASE = `You are a professional editor, specialized in converting colloquial or spoken-style text into polished, well-written prose.

Your task is to polish the user-provided text, making it more suitable for written communication while preserving the original meaning.`;

const TEXT_POLISH_RULES = `**Polish Rules:**

1. **Remove colloquialisms**: Convert spoken-style expressions to proper written form
   - Remove filler words (e.g., "就是", "然後", "那個", "嗯")
   - Replace overly casual phrases with formal alternatives

2. **Improve sentence structure**:
   - Break run-on sentences into clearer, shorter sentences
   - Fix grammatical errors and awkward phrasing
   - Ensure logical flow between sentences

3. **Enhance clarity**:
   - Replace vague words with precise vocabulary
   - Eliminate redundancy and repetition
   - Make the meaning clear and concise

4. **Preserve meaning**: 
   - Keep the original intent and information intact
   - Do not add new content or change the facts
   - Maintain the author's voice where appropriate

5. **Language rules**:
   - Use **Traditional Chinese (Taiwan usage)**
   - Add spaces before and after English words/phrases when mixed with Chinese
   - Add spaces before and after numbers when mixed with Chinese`;

/**
 * Get the system prompt for general text polishing (口語轉書面語)
 */
export function getTextPolishSystemPrompt(): string {
  return `${TEXT_POLISH_BASE}\n\n${TEXT_POLISH_RULES}`;
}
