import { spawn, ChildProcess, execSync } from "child_process";
import { tmpdir } from "os";
import { join } from "path";
import { existsSync, unlinkSync, statSync } from "fs";

const isWindows = process.platform === "win32";

let recordingProcess: ChildProcess | null = null;
let currentOutputPath: string | null = null;

/**
 * Check if sox is installed - check common paths directly
 * because Raycast's sandbox doesn't have access to shell PATH
 */
export async function checkSoxInstalled(): Promise<boolean> {
  const paths = isWindows
    ? [
      "C:\\Program Files\\sox-14.4.2\\sox.exe",
      "C:\\Program Files (x86)\\sox-14.4.2\\sox.exe",
      "sox.exe",
    ]
    : [
      "/opt/homebrew/bin/sox", // Apple Silicon Homebrew
      "/usr/local/bin/sox", // Intel Mac Homebrew
      "/usr/bin/sox", // System install
    ];

  for (const p of paths) {
    if (existsSync(p)) {
      console.log(`Found sox at: ${p}`);
      return true;
    }
  }

  console.log("sox not found in common paths");
  return false;
}

/**
 * Get the sox binary path (handles PATH issues in Raycast)
 */
function getSoxPath(): string {
  try {
    // Try common paths
    const paths = isWindows
      ? [
        "C:\\Program Files\\sox-14.4.2\\sox.exe",
        "C:\\Program Files (x86)\\sox-14.4.2\\sox.exe",
        "sox",
      ]
      : [
        "/opt/homebrew/bin/sox", // Apple Silicon
        "/usr/local/bin/sox", // Intel Mac
        "sox", // System PATH
      ];

    for (const p of paths) {
      try {
        if (p === "sox") {
          execSync(isWindows ? "where sox" : "which sox", { stdio: "pipe" });
          return "sox";
        } else if (existsSync(p)) {
          return p;
        }
      } catch {
        continue;
      }
    }
    return "sox";
  } catch {
    return "sox";
  }
}

/**
 * Start recording audio using sox
 * Returns the path where the audio will be saved
 */
export function startRecording(): string {
  // Generate unique output path
  const outputPath = join(tmpdir(), `voicepolish_${Date.now()}.wav`);
  currentOutputPath = outputPath;

  const soxPath = getSoxPath();
  console.log(`Starting recording with sox at: ${soxPath}`);
  console.log(`Output path: ${outputPath}`);

  // Start sox recording using 'rec' functionality
  // rec is actually sox with -d (default input)
  recordingProcess = spawn(
    soxPath,
    [
      "-d", // Use default audio input device
      "-r",
      "16000", // 16kHz sample rate (good for speech)
      "-c",
      "1", // Mono channel
      "-b",
      "16", // 16-bit depth
      "-e",
      "signed-integer", // Signed integer encoding
      outputPath, // Output file
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        PATH: isWindows
          ? process.env.PATH
          : `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH}`,
      },
    },
  );

  // Capture stderr for debugging
  recordingProcess.stderr?.on("data", (data) => {
    console.log("sox stderr:", data.toString());
  });

  recordingProcess.on("error", (err) => {
    console.error("Recording spawn error:", err);
  });

  recordingProcess.on("exit", (code, signal) => {
    console.log(`Recording process exited with code ${code}, signal ${signal}`);
  });

  return outputPath;
}

/**
 * Stop the current recording
 * Returns the path to the recorded audio file
 */
export function stopRecording(): Promise<string | null> {
  return new Promise((resolve) => {
    if (!recordingProcess) {
      console.log("No recording process to stop");
      resolve(null);
      return;
    }

    const outputPath = currentOutputPath;
    const proc = recordingProcess;

    // Clear references first
    recordingProcess = null;
    currentOutputPath = null;

    // Send SIGINT (like Ctrl+C) which sox handles gracefully
    if (isWindows && proc.pid) {
      spawn("taskkill", ["/pid", proc.pid.toString(), "/f", "/t"]);
    } else {
      proc.kill("SIGINT");
    }

    const checkFile = () => {
      // Give sox time to finalize the file
      setTimeout(() => {
        if (outputPath && existsSync(outputPath)) {
          const stats = statSync(outputPath);
          console.log(`Recording file exists, size: ${stats.size} bytes`);
          if (stats.size > 0) {
            resolve(outputPath);
          } else {
            console.error("Recording file is empty");
            resolve(null);
          }
        } else {
          console.error("Recording file does not exist:", outputPath);
          resolve(null);
        }
      }, 500);
    };

    proc.on("close", () => {
      console.log("Recording process closed");
      checkFile();
    });

    // Fallback timeout
    setTimeout(() => {
      if (proc && !proc.killed) {
        console.log("Force killing recording process");
        if (isWindows && proc.pid) {
          spawn("taskkill", ["/pid", proc.pid.toString(), "/f", "/t"]);
        } else {
          proc.kill("SIGKILL");
        }
      }
      checkFile();
    }, 3000);
  });
}

/**
 * Check if currently recording
 */
export function isRecording(): boolean {
  return recordingProcess !== null;
}

/**
 * Clean up a recording file
 */
export function cleanupRecording(filePath: string): void {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath);
      console.log("Cleaned up recording:", filePath);
    }
  } catch (error) {
    console.error("Failed to cleanup recording:", error);
  }
}

/**
 * Cancel the current recording and cleanup
 * Unlike stopRecording, this immediately kills the process without waiting
 */
export async function cancelRecording(): Promise<void> {
  if (!recordingProcess) {
    return;
  }

  const proc = recordingProcess;
  const outputPath = currentOutputPath;

  // Clear references
  recordingProcess = null;
  currentOutputPath = null;

  // Kill the process immediately
  if (isWindows && proc.pid) {
    spawn("taskkill", ["/pid", proc.pid.toString(), "/f", "/t"]);
  } else {
    proc.kill("SIGKILL");
  }

  // Wait a bit then cleanup the file
  await new Promise((resolve) => setTimeout(resolve, 200));

  if (outputPath && existsSync(outputPath)) {
    try {
      unlinkSync(outputPath);
      console.log("Cancelled and cleaned up recording:", outputPath);
    } catch (error) {
      console.error("Failed to cleanup cancelled recording:", error);
    }
  }
}
