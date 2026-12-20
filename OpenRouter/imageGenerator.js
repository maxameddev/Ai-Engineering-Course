
import dotenv from "dotenv";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import sharp from "sharp";

dotenv.config();

const rl = readline.createInterface({ input, output });

// Read multiline prompt
function getMultilinePrompt() {
  return new Promise((resolve) => {
    const lines = [];

    console.log("\nEnter your image prompt:");
    console.log("Type END on a new line when finished.\n");

    const collectLine = (line) => {
      if (line.trim() === "END") {
        rl.removeListener("line", collectLine);
        resolve(lines.join("\n"));
      } else {
        lines.push(line);
      }
    };

    rl.on("line", collectLine);
  });
}

// Ask yes/no question
async function askYesNo(question) {
  while (true) {
    const answer = (
      await rl.question(question)
    ).trim().toLowerCase();

    if (answer === "yes" || answer === "no") {
      return answer === "yes";
    }

    console.log("Please enter yes or no.");
  }
}

async function generateImage() {
  try {
    // 1. Get multiline prompt
    const prompt = await getMultilinePrompt();

    if (!prompt.trim()) {
      throw new Error("Prompt cannot be empty.");
    }

    // 2. Select image size
    console.log("\nChoose image size:");
    console.log("1. Square (1:1)");
    console.log("2. Landscape (3:2)");
    console.log("3. Portrait (2:3)");
    console.log("4. Auto");

    const sizeChoice = (
      await rl.question("Your choice (1-4): ")
    ).trim();

    const sizes = {
      "1": "1:1",
      "2": "3:2",
      "3": "2:3",
      "4": "auto",
    };

    const aspectRatio = sizes[sizeChoice];

    if (!aspectRatio) {
      throw new Error("Invalid size selection.");
    }

    // 3. Get additional settings
    const safeMode = await askYesNo(
      "\nEnable Safe Mode? (yes/no): "
    );

    const removeMetadata = await askYesNo(
      "Remove image metadata? (yes/no): "
    );

    // 4. Add safety instructions
    const finalPrompt = safeMode
      ? `${prompt}

Safety requirements: Generate appropriate, respectful,
non-explicit content. Avoid graphic violence and harmful imagery.`
      : prompt;

    console.log("\nGenerating image...\n");

    // 5. Send API request
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is missing in .env");
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/images",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "recraft/recraft-v4.1-flash-v2",
          prompt: finalPrompt,
          aspect_ratio: aspectRatio,
          output_format: "png",
        }),
      }
    );

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const data = await response.json();

    // 6. Get image data
    const image = data.data?.[0];

    if (!image?.b64_json) {
      throw new Error("No image data received from API.");
    }

    const imageBuffer = Buffer.from(
      image.b64_json,
      "base64"
    );

    // 7. Create output folder
    const folder = path.join(
      process.cwd(),
      "generated-images"
    );

    await mkdir(folder, { recursive: true });

    // 8. Create image file path
    const filePath = path.join(
      folder,
      `image-${Date.now()}.png`
    );

    // 9. Save image and optionally remove metadata
    if (removeMetadata) {
      await sharp(imageBuffer)
        .png()
        .toFile(filePath);
    } else {
      await writeFile(filePath, imageBuffer);
    }

    // 10. Display results
    console.log("\nImage generated successfully!");
    console.log("Saved:", filePath);
    console.log("Model: Recraft V4.1 Flash V2");
    console.log("Size:", aspectRatio);
    console.log("Safe Mode:", safeMode ? "ON" : "OFF");
    console.log(
      "Metadata Removed:",
      removeMetadata ? "YES" : "NO"
    );

  } catch (error) {
    console.error("\nError:", error.message);
  } finally {
    rl.close();
  }
}

generateImage();
