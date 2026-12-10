import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { analyzePhoto } from './vision.js';

export const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
const normalizedSVG = (b) => b.toString('utf8').replace(/\r\n/g, '\n').trim();
const fixtures = new Map(
  ['damage-left-side.svg', 'damage-front-bumper.svg', 'damage-rear-view.svg'].map((name) => {
    const text = normalizedSVG(
      readFileSync(new URL(`../data/sample-claim/${name}`, import.meta.url)),
    );
    return [sha256(text), text];
  }),
);

export function regions(text) {
  const t = text.toLowerCase();
  const found = [];
  if (/left|gauche|lateral|latéral/.test(t)) found.push('left');
  if (/right|droite/.test(t)) found.push('right');
  // Anterior parts on a side view are not evidence of a frontal impact.
  if (/front(?:al)?\s+(?:impact|damage|bumper)|pare.chocs avant|vue avant|front-end/.test(t))
    found.push('front');
  if (/rear|arrière|arriere/.test(t)) found.push('rear');
  return [...new Set(found)];
}

export function parseMoney(value) {
  let s = value.replace(/\s/g, '');
  if (s.includes(',') && s.includes('.'))
    s =
      s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
  else if (/^[\d]+[,.]\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/[,.]/g, '');
  const amount = Number(s);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000)
    throw new Error('extraction_failed: amount is outside supported range');
  return amount;
}

export async function documentPages(buffer, extension) {
  if (extension === 'txt') {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    if (!text.trim() || text.length > 100_000 || /\x00/.test(text))
      throw new Error('low_quality: empty, binary, or oversized text document');
    return [{ page: 1, text }];
  }
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-')))
    throw new Error('low_quality: file is not a PDF');
  const task = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    stopAtErrors: true,
  });
  let pdf;
  try {
    pdf = await task.promise;
    if (pdf.numPages > 20) throw new Error('invalid_input: PDF is limited to 20 pages');
    const pages = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      const text = content.items.map((i) => `${i.str ?? ''}${i.hasEOL ? '\n' : ' '}`).join('');
      pages.push({ page, text });
    }
    if (pages.every((p) => p.text.trim().length < 15))
      throw new Error('low_quality: scanned or empty PDF; OCR is not available');
    if (pages.reduce((n, p) => n + p.text.length, 0) > 100_000)
      throw new Error('invalid_input: PDF text exceeds 100000 characters');
    return pages;
  } finally {
    await task.destroy();
  }
}

export function extractDocumentFields(pages) {
  const fields = [];
  for (const { page, text } of pages) {
    const amounts = [
      ...text.matchAll(
        /(?:montant\s+total(?:\s+TTC)?|total(?:\s+(?:repair|estimate|amount|TTC))?|repair\s+estimate|amount)\s*[:=]?\s*(?:EUR|€)?\s*([0-9][\d .,]*)(?:EUR|€)?/gi,
      ),
    ];
    for (const m of amounts)
      fields.push({ field: 'repair_amount', value: parseMoney(m[1]), page, excerpt: m[0].trim() });
    for (const m of text.matchAll(
      /(?:date\s+du\s+devis|estimate\s+date|repair\s+date|date)\s*[:=]\s*(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/gi,
    )) {
      const value = m[1].includes('/') ? m[1].split('/').reverse().join('-') : m[1];
      if (Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)
        throw new Error('extraction_failed: invalid repair date');
      fields.push({ field: 'repair_date', value, page, excerpt: m[0].trim() });
    }
    const zone = text.match(/(?:zone|damaged\s+parts|affected\s+parts)\s*:\s*([^\n\r]+)/i);
    if (zone)
      fields.push({
        field: 'repair_regions',
        value: regions(zone[1]),
        page,
        excerpt: zone[0].trim(),
      });
  }
  if (!fields.some((f) => f.field === 'repair_amount'))
    throw new Error('extraction_failed: no labeled repair amount found in the document');
  return fields;
}

export async function extractAttachment(attachment, index, options = {}) {
  const buffer = Buffer.from(attachment.base64, 'base64');
  if (!buffer.length || buffer.length > 5_000_000)
    throw new Error('invalid_input: attachment must contain 1 byte to 5 MB');
  const ext = attachment.name.split('.').pop().toLowerCase();
  const hash = sha256(buffer);
  const make = (field, value, source_type, extras = {}) => ({
    evidence_id: `ev-${source_type === 'image' ? 'image' : 'document'}-${index}-${field.replaceAll('_', '-')}-${extras.sequence ?? 0}`,
    source_type,
    source_ref: attachment.name,
    claim: `${field}: ${Array.isArray(value) ? value.join(', ') : value}`,
    confidence: extras.confidence ?? 1,
    attributes: {
      field,
      value,
      sha256: hash,
      method: extras.method ?? 'deterministic-text-extraction',
      ...extras,
    },
  });
  if (ext === 'txt' || ext === 'pdf') {
    const pages = await documentPages(buffer, ext);
    const fields = extractDocumentFields(pages);
    return {
      evidences: fields.map((f, sequence) =>
        make(f.field, f.value, 'pdf', { page: f.page, excerpt: f.excerpt, sequence }),
      ),
      usage: null,
    };
  }
  if (ext === 'svg') {
    const text = fixtures.get(sha256(normalizedSVG(buffer)));
    if (!text)
      throw new Error(
        'low_quality: only the three exact supplied synthetic SVG fixtures are supported; upload a photograph for model analysis',
      );
    const excerpt = [...text.matchAll(/<(?:desc|text)[^>]*>([^<]+)</g)].map((m) => m[1]).join(' ');
    const visible = !/aucun dommage|intact/.test(excerpt);
    const attributes = {
      method: 'synthetic-svg-annotation',
      excerpt,
      confidence: 1,
      fixture_only: true,
      regions: regions(excerpt),
      damage_types: visible ? ['annotated damage'] : [],
    };
    return { evidences: [make('damage_visible', visible, 'image', attributes)], usage: null };
  }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    const result = await (options.photoAnalyzer ?? analyzePhoto)(buffer, options);
    if (result.quality !== 'usable')
      throw new Error('low_quality: vision model reported an unusable image');
    return {
      evidences: [
        make('damage_visible', result.damage_visible, 'image', {
          method: 'vision-model',
          requires_human_verification: true,
          verification_reason:
            'Real-photo extraction has no calibrated undamaged-image or vehicle-region validation; a model self-rating cannot authorize an automatic claim decision.',
          model: result.model,
          provider: result.provider,
          prompt_version: result.prompt_version,
          output_normalization: result.output_normalization || 'none',
          ...(result.model_revision
            ? { model_revision: result.model_revision, precision: result.precision }
            : {}),
          confidence: result.confidence,
          excerpt: result.description,
          regions: result.regions,
          damage_types: result.damage_types,
          confidence_calibrated: false,
        }),
      ],
      usage: result.usage,
    };
  }
  throw new Error(`invalid_input: unsupported attachment type .${ext}`);
}
