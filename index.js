
import dotenv from "dotenv";
import OpenAI from "openai";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

dotenv.config();

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const rl = readline.createInterface({ input, output });

// Reusable streaming function
async function streamAI(messages) {
  const stream = await openai.chat.completions.create({
    model: "openai/gpt-5-mini",
    messages,
    max_tokens: 1000,
    reasoning: {
      effort: "low",
    },
    stream: true,
  });

  let fullText = "";

  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content || "";

    process.stdout.write(text);
    fullText += text;
  }

  console.log("\n");

  return fullText;
}

async function main() {
  try {
    // 1. Get topic from user
    const topic = await rl.question("Enter your blog topic: ");

    // 2. Generate blog outline
    console.log("\nGenerating blog outline...\n");

    const outline = await streamAI([
      {
        role: "user",
        content: `Create a detailed blog post outline about: ${topic}`,
      },
    ]);

    // 3. Summarize outline in 2 sentences
    console.log("Generating 2-sentence summary...\n");

    const summary = await openai.chat.completions.create({
      model: "openai/gpt-5-mini",
      messages: [
        {
          role: "user",
          content: `Summarize this blog outline in exactly 2 sentences:\n${outline}`,
        },
      ],
      max_tokens: 200,
      reasoning: {
        effort: "low",
      },
    });

    console.log(
      "SUMMARY:\n",
      summary.choices[0].message.content
    );

    // 4. Follow-up questions
    console.log("\nYou can now ask follow-up questions.");
    console.log("Type 'exit' to quit.\n");

    while (true) {
      const question = await rl.question("Your question: ");

      if (question.toLowerCase() === "exit") {
        break;
      }

      // 5. Answer questions using topic and outline
      await streamAI([
        {
          role: "system",
          content: `You are a content assistant. The topic is ${topic}.
          Here is the blog outline:\n${outline}
          Answer follow-up questions based on this context.`,
        },
        {
          role: "user",
          content: question,
        },
      ]);
    }

  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    rl.close();
  }
}

main();
