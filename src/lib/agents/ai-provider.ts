import { GoogleGenAI } from "@google/genai";
import { env } from "../env";
import { logger } from "../logger";

export interface ExtractedAttributes {
  category: string;
  color: string | null;
  brand: string | null;
  distinguishingFeatures: string[];
  keywords: string[];
  summary: string;
}

export interface ChallengeQuestion {
  id: string;
  question: string;
  expectedHint: string;
}

export interface AnswerGrade {
  questionId: string;
  question: string;
  answer: string;
  matched: boolean;
  feedback: string;
}

export interface VerificationResult {
  score: number;
  passed: boolean;
  evaluations: AnswerGrade[];
  summary: string;
}

const KNOWN_COLORS = [
  "black",
  "white",
  "silver",
  "gray",
  "grey",
  "blue",
  "red",
  "green",
  "gold",
  "brown",
  "pink",
  "purple",
  "navy",
  "orange",
];

const KNOWN_BRANDS = [
  "apple",
  "macbook",
  "iphone",
  "ipad",
  "airpods",
  "samsung",
  "dell",
  "hp",
  "lenovo",
  "sony",
  "bose",
  "nike",
  "adidas",
  "hydroflask",
  "jansport",
  "ray-ban",
  "casio",
  "logitech",
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  electronics: [
    "laptop",
    "macbook",
    "phone",
    "iphone",
    "ipad",
    "tablet",
    "earbuds",
    "airpods",
    "headphones",
    "charger",
    "watch",
    "camera",
    "usb",
  ],
  wallet: ["wallet", "purse", "cardholder", "cash"],
  id_card: ["id", "card", "passport", "badge", "license", "student card"],
  bag: ["backpack", "bag", "tote", "duffel", "briefcase", "satchel"],
  keys: ["key", "keys", "keychain", "fob", "lanyard"],
  books: ["book", "notebook", "textbook", "journal", "binder"],
  accessories: ["glasses", "sunglasses", "umbrella", "bottle", "jacket", "hoodie"],
};

function getGeminiClient(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null;
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Deterministic 64-dimensional hash embedding for local/offline semantic matching.
 * Uses unigrams + character trigrams so similar titles/descriptions align closely.
 */
function deterministicEmbedding(text: string): number[] {
  const dims = 64;
  const vec = new Array<number>(dims).fill(0);
  const tokens = tokenize(text);

  for (const token of tokens) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] += 1.0;

    // Add character trigrams for partial/fuzzy word overlap
    for (let i = 0; i <= token.length - 3; i++) {
      const tri = token.slice(i, i + 3);
      let th = 2166136261;
      for (let j = 0; j < tri.length; j++) {
        th ^= tri.charCodeAt(j);
        th = Math.imul(th, 16777619);
      }
      vec[Math.abs(th) % dims] += 0.35;
    }
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  return norm > 0 ? vec.map((v) => Number((v / norm).toFixed(6))) : vec;
}

function fallbackExtractAttributes(input: {
  title: string;
  description: string;
  category?: string;
  color?: string | null;
  brand?: string | null;
}): ExtractedAttributes {
  const combined = `${input.title} ${input.description}`.toLowerCase();
  const tokens = tokenize(combined);

  let detectedCategory = input.category && input.category !== "other" ? input.category : "other";
  if (detectedCategory === "other") {
    for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
      if (kws.some((kw) => combined.includes(kw))) {
        detectedCategory = cat;
        break;
      }
    }
  }

  const detectedColor =
    input.color ||
    KNOWN_COLORS.find((c) => tokens.includes(c)) ||
    null;

  const detectedBrand =
    input.brand ||
    KNOWN_BRANDS.find((b) => combined.includes(b)) ||
    null;

  const stopWords = new Set(["the", "and", "with", "has", "was", "near", "from", "this", "that", "for"]);
  const keywords = Array.from(new Set(tokens.filter((t) => !stopWords.has(t)))).slice(0, 10);

  const distinguishingFeatures: string[] = [];
  if (combined.includes("sticker")) distinguishingFeatures.push("Has a sticker");
  if (combined.includes("scratch") || combined.includes("dent"))
    distinguishingFeatures.push("Visible wear/scratch mark");
  if (combined.includes("case") || combined.includes("cover"))
    distinguishingFeatures.push("Protective case/cover");
  if (distinguishingFeatures.length === 0) {
    distinguishingFeatures.push(input.description.slice(0, 80));
  }

  return {
    category: detectedCategory,
    color: detectedColor ? detectedColor[0].toUpperCase() + detectedColor.slice(1) : null,
    brand: detectedBrand ? detectedBrand[0].toUpperCase() + detectedBrand.slice(1) : null,
    distinguishingFeatures,
    keywords,
    summary: `${detectedColor ?? ""} ${detectedBrand ?? ""} ${input.title}`.trim(),
  };
}

/**
 * Extracts structured attributes from an item's text and optional image.
 * Uses Gemini 2.5 Flash when GEMINI_API_KEY is set, otherwise uses deterministic extraction.
 */
export async function extractItemAttributes(input: {
  title: string;
  description: string;
  category?: string;
  color?: string | null;
  brand?: string | null;
  imageBuffer?: Buffer;
  imageMimeType?: string;
}): Promise<ExtractedAttributes> {
  const client = getGeminiClient();
  if (!client) {
    return fallbackExtractAttributes(input);
  }

  try {
    const prompt = `Analyze this lost/found item report and return ONLY valid JSON with keys:
"category" (one of: electronics, wallet, id_card, bag, keys, books, accessories, other),
"color" (string or null),
"brand" (string or null),
"distinguishingFeatures" (array of 1-4 short strings describing unique marks, stickers, contents, or details),
"keywords" (array of 3-10 lowercase search keywords),
"summary" (one concise sentence).

Title: ${input.title}
Description: ${input.description}
Provided Category: ${input.category ?? "unknown"}
Provided Color: ${input.color ?? "unknown"}
Provided Brand: ${input.brand ?? "unknown"}`;

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
    if (input.imageBuffer && input.imageMimeType) {
      parts.push({
        inlineData: {
          data: input.imageBuffer.toString("base64"),
          mimeType: input.imageMimeType,
        },
      });
    }

    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: parts,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text ?? "{}") as Partial<ExtractedAttributes>;
    return {
      category: parsed.category || input.category || "other",
      color: parsed.color ?? input.color ?? null,
      brand: parsed.brand ?? input.brand ?? null,
      distinguishingFeatures: Array.isArray(parsed.distinguishingFeatures)
        ? parsed.distinguishingFeatures
        : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      summary: parsed.summary || input.title,
    };
  } catch (error) {
    logger.warn("Gemini attribute extraction failed, using fallback", {
      error: error instanceof Error ? error.message : String(error),
    });
    return fallbackExtractAttributes(input);
  }
}

/**
 * Generates a vector embedding for semantic item matching.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const client = getGeminiClient();
  if (!client) {
    return deterministicEmbedding(text);
  }

  try {
    const res = await client.models.embedContent({
      model: "text-embedding-004",
      contents: text,
    });
    const values = res.embeddings?.[0]?.values;
    if (values && values.length > 0) {
      return values;
    }
    return deterministicEmbedding(text);
  } catch (error) {
    logger.warn("Gemini embedding failed, using fallback", {
      error: error instanceof Error ? error.message : String(error),
    });
    return deterministicEmbedding(text);
  }
}

/**
 * Generates 2-3 ownership verification challenge questions from hidden found-item details.
 */
export async function generateChallengeQuestions(foundItem: {
  title: string;
  description: string;
  color: string | null;
  brand: string | null;
  aiAttributes: string | null;
}): Promise<ChallengeQuestion[]> {
  const client = getGeminiClient();
  if (client) {
    try {
      const prompt = `You are a Lost & Found ownership verification agent.
Based on these HIDDEN details of a found item, generate 3 short, specific questions that ONLY the true owner would know. Do NOT reveal the answers in the questions.
Return ONLY a JSON array of objects with keys: "id" ("q1","q2","q3"), "question", "expectedHint".

Title: ${foundItem.title}
Description: ${foundItem.description}
Color: ${foundItem.color ?? "unknown"}
Brand: ${foundItem.brand ?? "unknown"}
AI Attributes: ${foundItem.aiAttributes ?? "{}"}`;

      const res = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
      const questions = JSON.parse(res.text ?? "[]") as ChallengeQuestion[];
      if (Array.isArray(questions) && questions.length > 0) {
        return questions.slice(0, 3);
      }
    } catch (error) {
      logger.warn("Gemini question generation failed, using fallback", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const questions: ChallengeQuestion[] = [];
  if (foundItem.brand) {
    questions.push({
      id: "q1",
      question: "What is the brand or manufacturer of this item?",
      expectedHint: foundItem.brand.toLowerCase(),
    });
  }
  if (foundItem.color) {
    questions.push({
      id: "q2",
      question: "What is the primary color of the item?",
      expectedHint: foundItem.color.toLowerCase(),
    });
  }
  questions.push({
    id: `q${questions.length + 1}`,
    question:
      "Describe any unique stickers, markings, case, or distinguishing detail on the item.",
    expectedHint: foundItem.description.toLowerCase(),
  });

  return questions;
}

/**
 * Grades an owner's submitted answers against the hidden found-item attributes.
 */
export async function gradeVerificationAnswers(
  foundItem: {
    title: string;
    description: string;
    color: string | null;
    brand: string | null;
  },
  questions: ChallengeQuestion[],
  answers: Record<string, string>
): Promise<VerificationResult> {
  const client = getGeminiClient();
  if (client) {
    try {
      const prompt = `Grade the claimant's answers against the true hidden details of the found item.
Return ONLY valid JSON:
{
  "score": number (0.0 to 1.0),
  "passed": boolean (true if score >= 0.65),
  "evaluations": [{ "questionId": string, "question": string, "answer": string, "matched": boolean, "feedback": string }],
  "summary": string
}

Found Item: ${JSON.stringify(foundItem)}
Questions: ${JSON.stringify(questions)}
Claimant Answers: ${JSON.stringify(answers)}`;

      const res = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
      const parsed = JSON.parse(res.text ?? "{}") as VerificationResult;
      if (typeof parsed.score === "number") {
        return parsed;
      }
    } catch (error) {
      logger.warn("Gemini grading failed, using fallback", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Deterministic keyword-overlap grading fallback
  const evaluations: AnswerGrade[] = questions.map((q) => {
    const answer = (answers[q.id] ?? "").trim();
    const answerTokens = tokenize(answer);
    const hintTokens = tokenize(q.expectedHint).filter((t) => t.length >= 3);
    const overlap = answerTokens.filter((t) =>
      hintTokens.some((h) => h.includes(t) || t.includes(h))
    );
    const matched = answer.length >= 2 && overlap.length > 0;

    return {
      questionId: q.id,
      question: q.question,
      answer,
      matched,
      feedback: matched
        ? "Answer aligns with recorded item details."
        : "Answer did not match the recorded item details.",
    };
  });

  const matchedCount = evaluations.filter((e) => e.matched).length;
  const score =
    evaluations.length > 0
      ? Number((matchedCount / evaluations.length).toFixed(2))
      : 0;

  return {
    score,
    passed: score >= 0.6,
    evaluations,
    summary:
      score >= 0.6
        ? "Claimant answers strongly match the hidden found-item attributes."
        : "Insufficient match with hidden found-item attributes.",
  };
}
