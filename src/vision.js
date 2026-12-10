import sharp from 'sharp';
import { VisionOutput, VisionChecklist } from './schema.js';
import { z } from 'zod';
import { visionPrompt } from './vision-prompts.js';
import { redactImageIdentifiers } from './privacy.js';
import { parseVisionJSON } from './vision-json.js';

export function visionConfigured(env = process.env) {
  return Boolean(
    env.VISION_MODEL && (['local', 'colab'].includes(env.VISION_PROVIDER) || env.VISION_API_KEY),
  );
}

export async function analyzePhoto(
  buffer,
  { env = process.env, fetcher = fetch, onModelAttempt = () => {}, onModelUsage = () => {} } = {},
) {
  const metadata = await sharp(buffer, { limitInputPixels: 25_000_000 }).metadata();
  if (
    !['jpeg', 'png', 'webp'].includes(metadata.format) ||
    metadata.width < 100 ||
    metadata.height < 100
  )
    throw new Error('low_quality: image must be a readable JPEG, PNG or WebP at least 100 × 100');
  if (!visionConfigured(env))
    throw new Error('model_unavailable: configure the vision runtime before analyzing photographs');
  const image = await sharp(buffer)
    .rotate()
    .resize({
      width: env.VISION_PROVIDER === 'colab' ? 1024 : 1400,
      height: env.VISION_PROVIDER === 'colab' ? 1024 : 1400,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  const local = env.VISION_PROVIDER === 'local';
  const colab = env.VISION_PROVIDER === 'colab';
  const internal = local || colab;
  const url = new URL(
    `${(env.VISION_BASE_URL || (internal ? 'http://127.0.0.1:8081/v1' : 'https://api.openai.com/v1')).replace(/\/$/, '')}/chat/completions`,
  );
  if (
    internal &&
    (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password)
  )
    throw new Error(
      'invalid_input: local and Colab vision modes must use a loopback endpoint without URL credentials',
    );
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
    throw new Error('invalid_input: remote vision endpoint must use HTTPS');
  const body = {
    model: env.VISION_MODEL,
    response_format: local
      ? {
          type: 'json_schema',
          json_schema: {
            name: 'vehicle_damage',
            strict: true,
            schema: z.toJSONSchema(
              env.VISION_PROMPT_VERSION === 'damage-v4' ? VisionChecklist : VisionOutput,
            ),
          },
        }
      : { type: 'json_object' },
    temperature: 0,
    max_tokens: ['damage-v3', 'damage-v4', 'damage-v5-audited'].includes(env.VISION_PROMPT_VERSION)
      ? 512
      : 384,
    ...(internal
      ? {
          seed: 42,
          cache_prompt: false,
          repeat_penalty: ['damage-v3', 'damage-v4', 'damage-v5-audited'].includes(
            env.VISION_PROMPT_VERSION,
          )
            ? 1.1
            : 1,
        }
      : {}),
    messages: [
      {
        role: 'system',
        content: visionPrompt(env.VISION_PROMPT_VERSION || 'baseline-v1'),
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Inspect the visible vehicle damage. Return the requested JSON.' },
          {
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${image.toString('base64')}` },
          },
        ],
      },
    ],
  };
  // Retry only transient failures. Schema-invalid output is preserved as an error.
  let response;
  const started = performance.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    onModelAttempt();
    response = await fetcher(url, {
      method: 'POST',
      headers: {
        ...(!internal ? { Authorization: `Bearer ${env.VISION_API_KEY}` } : {}),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(internal ? 120_000 : 20_000),
    });
    if (response.ok || (response.status !== 429 && response.status < 500) || attempt === 1) break;
  }
  if (!response.ok)
    throw new Error(`model_unavailable: vision provider returned HTTP ${response.status}`);
  const result = await response.json();
  if (
    colab &&
    (result.model !== env.VISION_MODEL ||
      result.runtime?.provider !== 'colab-transformers' ||
      result.runtime?.precision !== 'float16' ||
      result.runtime?.prompt_version !== env.VISION_PROMPT_VERSION ||
      (env.VISION_REVISION && result.runtime?.model_revision !== env.VISION_REVISION))
  )
    throw new Error('invalid_output: Colab response does not match the configured 4B runtime');
  const inputTokens = result.usage?.prompt_tokens ?? null;
  const outputTokens = result.usage?.completion_tokens ?? null;
  const inRate = Number(env.VISION_INPUT_USD_PER_MILLION),
    outRate = Number(env.VISION_OUTPUT_USD_PER_MILLION);
  const cost = internal
    ? 0
    : inputTokens != null &&
        outputTokens != null &&
        inRate >= 0 &&
        outRate >= 0 &&
        Number.isFinite(inRate) &&
        Number.isFinite(outRate) &&
        env.VISION_INPUT_USD_PER_MILLION &&
        env.VISION_OUTPUT_USD_PER_MILLION
      ? (inputTokens * inRate + outputTokens * outRate) / 1e6
      : null;
  const usage = {
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    estimated_cost_usd: cost,
  };
  onModelUsage(usage);
  if (result.choices?.[0]?.finish_reason === 'length')
    throw new Error('invalid_output: vision response exhausted its token budget');
  let output, outputNormalization;
  try {
    const parsed = parseVisionJSON(result.choices?.[0]?.message?.content);
    const raw = parsed.value;
    outputNormalization = parsed.normalization;
    if (env.VISION_PROMPT_VERSION === 'damage-v4') {
      const { damage_checks, ...common } = VisionChecklist.parse(raw);
      output = VisionOutput.parse({
        ...common,
        damage_types: Object.entries(damage_checks)
          .filter(([, present]) => present)
          .map(([name]) => name),
      });
    } else output = VisionOutput.parse(raw);
  } catch {
    throw new Error('invalid_output: vision provider response failed the JSON schema');
  }
  const knownRegions = [...new Set(output.regions)].filter((r) => r !== 'unknown');
  return {
    ...output,
    description: redactImageIdentifiers(output.description),
    damage_types: [...new Set(output.damage_types)],
    regions:
      output.regions.includes('unknown') || !knownRegions.length ? ['unknown'] : knownRegions,
    model: env.VISION_MODEL,
    provider: colab ? 'colab-transformers' : local ? 'local-llama.cpp' : 'hosted-compatible',
    prompt_version: env.VISION_PROMPT_VERSION || 'baseline-v1',
    output_normalization:
      colab && result.runtime?.output_normalization === 'single-json-fence-v1'
        ? 'single-json-fence-v1'
        : outputNormalization,
    ...(colab
      ? { model_revision: result.runtime.model_revision, precision: result.runtime.precision }
      : {}),
    usage,
    latency_ms: performance.now() - started,
  };
}
