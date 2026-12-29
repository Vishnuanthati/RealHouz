import {
  AI_ROOM_TYPES,
  type AiRoomType,
  type GeneratedDesignVariation,
  type RoomAnalysisSummary,
} from './ai-interior-redesign';
import { callGroqJson } from './groq-server';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB

export interface ParsedImageDataUrl {
  mimeType: string;
  extension: 'jpg' | 'png' | 'webp';
  buffer: Buffer;
}

export function parseImageDataUrl(dataUrl: string): ParsedImageDataUrl {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) {
    throw new Error('Invalid image format. Please upload a JPG, JPEG, PNG, or WEBP image.');
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Unsupported image type. Allowed formats: JPG, JPEG, PNG, WEBP.');
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.byteLength === 0) {
    throw new Error('Uploaded image appears to be empty.');
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 12 MB upload limit. Please use a smaller file.');
  }
  const extension: 'jpg' | 'png' | 'webp' =
    mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  return { mimeType, extension, buffer };
}

export function getImageGenerationProviderStatus(): {
  configured: boolean;
  provider: 'gemini' | 'openai' | 'replicate' | null;
  message?: string;
} {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { configured: true, provider: 'gemini' };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { configured: true, provider: 'openai' };
  }
  if (process.env.REPLICATE_API_TOKEN?.trim()) {
    return { configured: true, provider: 'replicate' };
  }
  return {
    configured: false,
    provider: null,
    message:
      'AI image-to-image generation is not configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, or REPLICATE_API_TOKEN to your server .env file and restart the server.',
  };
}

function normalizeDetectedRoomType(raw: string | undefined): AiRoomType {
  if (!raw) return 'Living Room';
  const lower = raw.trim().toLowerCase();
  const exact = AI_ROOM_TYPES.find((r) => r.id.toLowerCase() === lower);
  if (exact) return exact.id;
  if (lower.includes('master')) return 'Master Bedroom';
  if (lower.includes('kid') || lower.includes('child')) return 'Kids Bedroom';
  if (lower.includes('bed')) return 'Bedroom';
  if (lower.includes('kitchen')) return 'Kitchen';
  if (lower.includes('dining')) return 'Dining Room';
  if (lower.includes('bath') || lower.includes('washroom')) return 'Bathroom';
  if (lower.includes('pooja') || lower.includes('prayer')) return 'Pooja Room';
  if (lower.includes('office')) return 'Home Office';
  if (lower.includes('study')) return 'Study Room';
  if (lower.includes('balcony') || lower.includes('terrace')) return 'Balcony';
  if (lower.includes('commercial') || lower.includes('shop') || lower.includes('retail')) {
    return 'Commercial Space';
  }
  return 'Living Room';
}

export async function detectRoomFromImage(
  roomImageDataUrl: string
): Promise<{ analysis: RoomAnalysisSummary | null; provider: string | null }> {
  const parsedImg = parseImageDataUrl(roomImageDataUrl);

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_VISION_MODEL?.trim() || 'gemini-3.5-flash-lite';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: 'Analyze the uploaded interior room photo and return strict JSON with keys: detectedRoomType (one of: Living Room, Bedroom, Master Bedroom, Kids Bedroom, Kitchen, Dining Room, Bathroom, Home Office, Pooja Room, Balcony, Study Room, Commercial Space), confidence (0-100 number), observedElements (array of up to 6 short element labels like "window on left", "hardwood floor", "ceiling fan"), lightingCondition (short string), perspectiveNotes (short camera angle description).',
                  },
                  {
                    inlineData: {
                      mimeType: parsedImg.mimeType,
                      data: parsedImg.buffer.toString('base64'),
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text;
        if (text) {
          const parsed = JSON.parse(text) as Partial<RoomAnalysisSummary> & {
            detectedRoomType?: string;
          };
          return {
            provider: 'gemini-vision',
            analysis: {
              detectedRoomType: normalizeDetectedRoomType(parsed.detectedRoomType),
              confidence: Math.min(100, Math.max(40, Number(parsed.confidence) || 88)),
              observedElements: Array.isArray(parsed.observedElements)
                ? parsed.observedElements.slice(0, 6).map(String)
                : [],
              lightingCondition: String(parsed.lightingCondition || 'Natural ambient daylight'),
              perspectiveNotes: String(parsed.perspectiveNotes || 'Eye-level wide interior view'),
            },
          };
        }
      }
    } catch {
      // Fall through to OpenAI / Groq vision if configured
    }
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model: process.env.OPENAI_VISION_MODEL?.trim() || 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Analyze the uploaded interior room photo and return strict JSON with keys: detectedRoomType (one of: Living Room, Bedroom, Master Bedroom, Kids Bedroom, Kitchen, Dining Room, Bathroom, Home Office, Pooja Room, Balcony, Study Room, Commercial Space), confidence (0-100 number), observedElements (array of up to 6 short element labels like "window on left", "hardwood floor", "ceiling fan"), lightingCondition (short string), perspectiveNotes (short camera angle description).',
            },
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Identify the room type and visible architectural elements.' },
                { type: 'image_url', image_url: { url: roomImageDataUrl } },
              ],
            },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as Partial<RoomAnalysisSummary> & {
            detectedRoomType?: string;
          };
          return {
            provider: 'openai-vision',
            analysis: {
              detectedRoomType: normalizeDetectedRoomType(parsed.detectedRoomType),
              confidence: Math.min(100, Math.max(40, Number(parsed.confidence) || 85)),
              observedElements: Array.isArray(parsed.observedElements)
                ? parsed.observedElements.slice(0, 6).map(String)
                : [],
              lightingCondition: String(parsed.lightingCondition || 'Natural ambient daylight'),
              perspectiveNotes: String(parsed.perspectiveNotes || 'Eye-level wide interior view'),
            },
          };
        }
      }
    } catch {
      // Fall through to Groq vision if configured
    }
  }

  const groqVision = await callGroqJson<Partial<RoomAnalysisSummary> & { detectedRoomType?: string }>({
    system:
      'Analyze the uploaded interior room photo and return strict JSON with keys: detectedRoomType (one of: Living Room, Bedroom, Master Bedroom, Kids Bedroom, Kitchen, Dining Room, Bathroom, Home Office, Pooja Room, Balcony, Study Room, Commercial Space), confidence (0-100 number), observedElements (array of up to 6 short architectural/furniture labels), lightingCondition (short string), perspectiveNotes (short camera angle description).',
    user: 'Identify the room type and visible architectural elements.',
    imageBase64DataUrl: roomImageDataUrl,
    featureId: 'architectural_design',
    featureLabel: 'AI Interior Room Detection',
  });

  if (groqVision) {
    return {
      provider: 'groq-vision',
      analysis: {
        detectedRoomType: normalizeDetectedRoomType(groqVision.detectedRoomType),
        confidence: Math.min(100, Math.max(40, Number(groqVision.confidence) || 82)),
        observedElements: Array.isArray(groqVision.observedElements)
          ? groqVision.observedElements.slice(0, 6).map(String)
          : [],
        lightingCondition: String(groqVision.lightingCondition || 'Indoor ambient lighting'),
        perspectiveNotes: String(groqVision.perspectiveNotes || 'Eye-level interior perspective'),
      },
    };
  }

  return { analysis: null, provider: null };
}

async function fetchUrlAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch generated image (${res.status}).`);
  }
  const contentType = res.headers.get('content-type') || 'image/png';
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString('base64')}`;
}

async function generateWithOpenAiImages(params: {
  sourceImage: ParsedImageDataUrl;
  inspirationImage?: ParsedImageDataUrl | null;
  prompt: string;
  variations: number;
}): Promise<GeneratedDesignVariation[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is missing.');
  }

  const model = process.env.OPENAI_IMAGE_MODEL?.trim() || 'gpt-image-1';
  const form = new FormData();
  form.append('model', model);
  form.append('prompt', params.prompt);
  form.append('n', String(Math.min(4, Math.max(1, params.variations))));
  form.append('size', '1024x1024');

  const sourceBlob = new Blob([new Uint8Array(params.sourceImage.buffer)], {
    type: params.sourceImage.mimeType,
  });
  form.append('image', sourceBlob, `room.${params.sourceImage.extension}`);

  if (params.inspirationImage && model.startsWith('gpt-image')) {
    const inspBlob = new Blob([new Uint8Array(params.inspirationImage.buffer)], {
      type: params.inspirationImage.mimeType,
    });
    form.append('image[]', inspBlob, `inspiration.${params.inspirationImage.extension}`);
  }

  const res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(120000),
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `OpenAI Images API error (${res.status}): ${errText.slice(0, 220) || 'Unable to generate design.'}`
    );
  }

  const payload = (await res.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };

  const items = payload.data ?? [];
  if (items.length === 0) {
    throw new Error('OpenAI Images API returned no generated images.');
  }

  const now = new Date().toISOString();
  const results: GeneratedDesignVariation[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const imageDataUrl = item.b64_json
      ? `data:image/png;base64,${item.b64_json}`
      : item.url
        ? await fetchUrlAsDataUrl(item.url)
        : '';
    if (!imageDataUrl) continue;
    results.push({
      id: `var-${Date.now()}-${i + 1}`,
      index: i + 1,
      imageDataUrl,
      promptUsed: params.prompt,
      provider: 'OpenAI Images API',
      model,
      createdAt: now,
    });
  }

  if (results.length === 0) {
    throw new Error('No valid images were decoded from the AI response.');
  }
  return results;
}

async function runSingleReplicatePrediction(params: {
  token: string;
  modelSlug: string;
  roomDataUrl: string;
  prompt: string;
  seedOffset: number;
}): Promise<string> {
  const endpoint = `https://api.replicate.com/v1/models/${params.modelSlug}/predictions`;
  const createRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=60',
    },
    signal: AbortSignal.timeout(90000),
    body: JSON.stringify({
      input: {
        prompt: params.prompt,
        input_image: params.roomDataUrl,
        image: params.roomDataUrl,
        seed: Math.floor(Date.now() % 100000) + params.seedOffset * 137,
      },
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(
      `Replicate API error (${createRes.status}): ${errText.slice(0, 220) || 'Prediction failed.'}`
    );
  }

  let prediction = (await createRes.json()) as {
    id: string;
    status: string;
    output?: string | string[];
    error?: string;
    urls?: { get?: string };
  };

  let attempts = 0;
  while (
    (prediction.status === 'starting' || prediction.status === 'processing') &&
    prediction.urls?.get &&
    attempts < 25
  ) {
    attempts += 1;
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${params.token}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!pollRes.ok) break;
    prediction = (await pollRes.json()) as typeof prediction;
  }

  if (prediction.status !== 'succeeded') {
    throw new Error(prediction.error || `Replicate prediction ended with status: ${prediction.status}`);
  }

  const outputUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (!outputUrl || typeof outputUrl !== 'string') {
    throw new Error('Replicate did not return an output image URL.');
  }
  return fetchUrlAsDataUrl(outputUrl);
}

async function generateWithReplicate(params: {
  roomDataUrl: string;
  prompt: string;
  variations: number;
}): Promise<GeneratedDesignVariation[]> {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) {
    throw new Error('REPLICATE_API_TOKEN is missing.');
  }
  const modelSlug = process.env.REPLICATE_INTERIOR_MODEL?.trim() || 'black-forest-labs/flux-kontext-pro';
  const count = Math.min(4, Math.max(1, params.variations));
  const now = new Date().toISOString();

  const outputs = await Promise.all(
    Array.from({ length: count }, (_, idx) =>
      runSingleReplicatePrediction({
        token,
        modelSlug,
        roomDataUrl: params.roomDataUrl,
        prompt: params.prompt,
        seedOffset: idx + 1,
      })
    )
  );

  return outputs.map((imageDataUrl, idx) => ({
    id: `var-${Date.now()}-${idx + 1}`,
    index: idx + 1,
    imageDataUrl,
    promptUsed: params.prompt,
    provider: 'Replicate',
    model: modelSlug,
    createdAt: now,
  }));
}

async function runSingleGeminiImageEdit(params: {
  apiKey: string;
  model: string;
  sourceImage: ParsedImageDataUrl;
  inspirationImage?: ParsedImageDataUrl | null;
  prompt: string;
  variationIndex: number;
  totalVariations: number;
}): Promise<string> {
  const variationSuffix =
    params.totalVariations > 1
      ? ` Variation ${params.variationIndex} of ${params.totalVariations}: explore a distinct, cohesive furniture/material interpretation while strictly preserving room architecture.`
      : '';

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [
    { text: `${params.prompt}${variationSuffix}` },
    {
      inlineData: {
        mimeType: params.sourceImage.mimeType,
        data: params.sourceImage.buffer.toString('base64'),
      },
    },
  ];

  if (params.inspirationImage) {
    parts.push({
      text: 'Reference inspiration image for material, mood, and colour harmony:',
    });
    parts.push({
      inlineData: {
        mimeType: params.inspirationImage.mimeType,
        data: params.inspirationImage.buffer.toString('base64'),
      },
    });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${params.model}:generateContent?key=${encodeURIComponent(params.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 429 || errText.includes('RESOURCE_EXHAUSTED')) {
      throw new Error(
        'Gemini image generation quota is 0 on the Free Tier for this key. Enable Pay-as-you-go billing in Google AI Studio (aistudio.google.com) for this project, or configure OPENAI_API_KEY / REPLICATE_API_TOKEN in .env.'
      );
    }
    throw new Error(
      `Gemini Image API error (${res.status}): ${errText.slice(0, 220) || 'Unable to generate design.'}`
    );
  }

  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          inlineData?: { mimeType?: string; data?: string };
        }>;
      };
      finishReason?: string;
    }>;
  };

  const candidate = payload.candidates?.[0];
  const imgPart = candidate?.content?.parts?.find((p) => p.inlineData?.data);
  if (!imgPart?.inlineData?.data) {
    const textNote = candidate?.content?.parts?.find((p) => p.text)?.text;
    throw new Error(
      textNote
        ? `Gemini returned no image: ${textNote.slice(0, 180)}`
        : 'Gemini Image API did not return an edited image.'
    );
  }

  const mime = imgPart.inlineData.mimeType || 'image/png';
  return `data:${mime};base64,${imgPart.inlineData.data}`;
}

async function generateWithGemini(params: {
  sourceImage: ParsedImageDataUrl;
  inspirationImage?: ParsedImageDataUrl | null;
  prompt: string;
  variations: number;
}): Promise<GeneratedDesignVariation[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing.');
  }
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image';
  const count = Math.min(4, Math.max(1, params.variations));
  const now = new Date().toISOString();

  const images = await Promise.all(
    Array.from({ length: count }, (_, idx) =>
      runSingleGeminiImageEdit({
        apiKey,
        model,
        sourceImage: params.sourceImage,
        inspirationImage: params.inspirationImage,
        prompt: params.prompt,
        variationIndex: idx + 1,
        totalVariations: count,
      })
    )
  );

  return images.map((imageDataUrl, idx) => ({
    id: `var-${Date.now()}-${idx + 1}`,
    index: idx + 1,
    imageDataUrl,
    promptUsed: params.prompt,
    provider: 'Google Gemini Image API',
    model,
    createdAt: now,
  }));
}

export async function generateInteriorImagesFromApi(params: {
  roomImageDataUrl: string;
  inspirationImageDataUrl?: string | null;
  prompt: string;
  variations: number;
}): Promise<GeneratedDesignVariation[]> {
  const sourceImage = parseImageDataUrl(params.roomImageDataUrl);
  const inspirationImage = params.inspirationImageDataUrl
    ? parseImageDataUrl(params.inspirationImageDataUrl)
    : null;

  const status = getImageGenerationProviderStatus();
  if (!status.configured || !status.provider) {
    const err = new Error(status.message || 'AI image generation credentials are not configured.');
    err.name = 'AiProviderNotConfiguredError';
    throw err;
  }

  if (status.provider === 'gemini') {
    return generateWithGemini({
      sourceImage,
      inspirationImage,
      prompt: params.prompt,
      variations: params.variations,
    });
  }

  if (status.provider === 'openai') {
    return generateWithOpenAiImages({
      sourceImage,
      inspirationImage,
      prompt: params.prompt,
      variations: params.variations,
    });
  }

  return generateWithReplicate({
    roomDataUrl: params.roomImageDataUrl,
    prompt: params.prompt,
    variations: params.variations,
  });
}
