import { GoogleGenAI } from '@google/genai';

const DEFAULT_TIMEOUT_MS = 25000;

function buildPrompt(catalog) {
  return `You are a brilliant multi-lingual grocery store AI assistant. A shopper uploaded a picture of their handwritten shopping list.
The handwriting may be messy, cursive, scribbled, or written in English, Hindi, or Hinglish (e.g., "Aata", "Chawal", "Doodh", "Cheeni", "Namak").

Here is the EXACT JSON live inventory catalog of the store they are standing in:
${JSON.stringify(catalog)}

YOUR DIRECTIVES:
1. Read every line item from the handwritten list carefully. Translate Hindi/Hinglish terms to English if needed to find a match (e.g., "Doodh" -> "Milk", "Aata" -> "Wheat Flour" or "Atta").
2. Handle spelling mistakes gracefully (e.g., "Magi" -> "Maggi", "Biskut" -> "Biscuit").
3. Match items ONLY to products present in the catalog JSON above.
4. For items that match a catalog item, include them in "matched" with exact "matchedId", "name", "requestedQuantity" (positive integer, default 1), and "price".
5. For any written item that does NOT match any item in the catalog, include it in "unmatched" with "rawText" (what was written), "requestedQuantity" (default 1), and "reason" (brief explanation such as "Not found in store catalog").

OUTPUT FORMAT:
Return a single strict JSON object matching this exact structure (no markdown code fences):
{
  "matched": [
    { "matchedId": "id_from_catalog", "name": "name_from_catalog", "requestedQuantity": 1, "price": 50 }
  ],
  "unmatched": [
    { "rawText": "written item name", "requestedQuantity": 1, "reason": "Not found in store catalog" }
  ]
}`;
}

export async function parseHandwrittenListWithGemini(imageBuffer, catalog, mimeType = 'image/jpeg') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on catalog-inventory-service');
    err.statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => {
      const err = new Error('AI list parsing timed out. Please try again.');
      err.statusCode = 504;
      reject(err);
    }, DEFAULT_TIMEOUT_MS)
  );

  const generatePromise = ai.models.generateContent({
    model,
    contents: [
      buildPrompt(catalog),
      { inlineData: { data: imageBuffer.toString('base64'), mimeType } },
    ],
    config: {
      responseMimeType: 'application/json',
    },
  });

  const response = await Promise.race([generatePromise, timeoutPromise]);
  let textOut = typeof response.text === 'function' ? response.text() : response.text;
  if (!textOut) {
    throw new Error('Empty response from Gemini AI');
  }

  textOut = textOut.replace(/```json/gi, '').replace(/```/g, '').trim();
  return JSON.parse(textOut);
}
