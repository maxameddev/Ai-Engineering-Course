
import dotenv from "dotenv";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import sharp from "sharp";

dotenv.config();

const rl = readline.createInterface({ input, output });

async function generateImage() {
  try {
    // 1. Get information from user
    const prompt = await rl.question("Enter your image prompt: ");

    if (!prompt.trim()) {
      throw new Error("Prompt cannot be empty.");
    }

    console.log("\nChoose image size:");
    console.log("1. Square (1:1)");
    console.log("2. Landscape (3:2)");
    console.log("3. Portrait (2:3)");
    console.log("4. Auto");

    const sizeChoice = await rl.question("Your choice (1-4): ");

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

    const safeChoice = await rl.question(
      "\nEnable Safe Mode? (yes/no): "
    );

    const metadataChoice = await rl.question(
      "Remove image metadata? (yes/no): "
    );

    const safeMode = safeChoice.toLowerCase() === "yes";
    const removeMetadata =
      metadataChoice.toLowerCase() === "yes";

    // 2. Add safety instructions if enabled
    const finalPrompt = safeMode
      ? `${prompt}

Safety requirements: Generate appropriate, non-explicit,
respectful content. Avoid graphic violence, sexual content,
and harmful imagery.`
      : prompt;

    console.log("\nGenerating image...\n");

    // 3. Send API request
    const response = await fetch(
      "https://openrouter.ai/api/v1/images",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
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
    const image = data.data?.[0];

    if (!image?.b64_json) {
      throw new Error("No image received.");
    }

    // 4. Convert Base64 to Buffer
    const imageBuffer = Buffer.from(
      image.b64_json,
      "base64"
    );

    // 5. Create output folder
    const folder = path.join(
      process.cwd(),
      "generated-images"
    );

    await mkdir(folder, { recursive: true });

    // 6. Save image
    const filePath = path.join(
      folder,
      `image-${Date.now()}.png`
    );

    if (removeMetadata) {
      // Re-encode image to remove metadata
      await sharp(imageBuffer)
        .png()
        .toFile(filePath);
    } else {
      await writeFile(filePath, imageBuffer);
    }

    console.log("\nImage generated successfully!");
    console.log("Saved:", filePath);
    console.log("Model: ChatGPT Image 1");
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
