
import dotenv from "dotenv";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

dotenv.config();

const MODEL = "google/gemini-3.8-flash-lite-tts";
const API_URL = "https://openrouter.ai/api/v1/audio/speech";

// 1. Two-person conversation
const conversation = [
  {
    text: "Hey Ahmed! How are you doing today?",
    voice: "Kore",
    instructions:
      "Speak warmly and cheerfully, with a friendly greeting and natural enthusiasm."
  },
  {
    text: "I'm doing great, thanks! I've been learning JavaScript recently.",
    voice: "Puck",
    instructions:
      "Speak in a relaxed, confident male voice. Sound happy and conversational."
  },
  {
    text: "That's amazing! Is it difficult?",
    voice: "Kore",
    instructions:
      "Sound curious and interested. Slightly raise your tone when asking the question."
  },
  {
    text: "Honestly, sometimes it's frustrating. But I'm enjoying the process!",
    voice: "Puck",
    instructions:
      "Start slightly frustrated, then become positive and excited. Use natural emotional expression."
  },
  {
    text: "Don't give up! Every professional programmer started as a beginner.",
    voice: "Kore",
    instructions:
      "Speak with encouragement, confidence and genuine enthusiasm."
  },
  {
    text: "You're right! I just need to stay consistent and keep practicing.",
    voice: "Puck",
    instructions:
      "Sound motivated, relieved and determined. Emphasize the importance of consistency."
  },
  {
    text: "Exactly! One day we'll build something amazing.",
    voice: "Kore",
    instructions:
      "Finish with an optimistic, inspiring and friendly tone."
  },
  {
    text: "I can't wait! Let's get back to coding!",
    voice: "Puck",
    instructions:
      "Sound excited, energetic and enthusiastic. End naturally."
  }
];

// 2. Convert raw PCM audio into WAV
function createWavHeader(audioLength) {
  const sampleRate = 24000;
  const channels = 1;
  const bitsPerSample = 16;
  const blockAlign = channels * bitsPerSample / 8;
  const byteRate = sampleRate * blockAlign;

  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + audioLength, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(audioLength, 40);

  return header;
}

async function generateSpeech() {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is missing.");
    }

    console.log("Generating two-person conversation...\n");

    // 3. Send multi-speaker request
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        input: conversation,
        response_format: "pcm"
      })
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    // 4. Receive audio
    const pcmBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    if (!pcmBuffer.length) {
      throw new Error("No audio received.");
    }

    // 5. Create WAV file
    const wavHeader = createWavHeader(pcmBuffer.length);
    const wavBuffer = Buffer.concat([wavHeader, pcmBuffer]);

    // 6. Create output folder
    const folder = path.join(
      process.cwd(),
      "generated-audio"
    );

    await mkdir(folder, { recursive: true });

    // 7. Save audio
    const filePath = path.join(
      folder,
      `conversation-${Date.now()}.wav`
    );

    await writeFile(filePath, wavBuffer);

    console.log("Conversation generated successfully!");
    console.log("Saved:", filePath);
    console.log("Model:", MODEL);
    console.log("Speaker 1: Kore");
    console.log("Speaker 2: Puck");
    console.log("Format: WAV");
    console.log(
      "File size:",
      (wavBuffer.length / 1024).toFixed(2),
      "KB"
    );

  } catch (error) {
    console.error("\nError:", error.message);
  }
}

generateSpeech();
