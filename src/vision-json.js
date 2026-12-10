// Accept one complete JSON object, optionally inside one JSON Markdown fence.
// Never extract a substring from commentary, repair JSON, or salvage truncation.
export function parseVisionJSON(content) {
  if (typeof content !== 'string' || content.length > 20_000)
    throw new Error('invalid_output: invalid vision response text');
  let text = content.trim();
  let normalization = 'none';
  if (text.startsWith('```')) {
    const match = /^```(?:json)?[\t ]*\r?\n([\s\S]*?)\r?\n```[\t ]*$/i.exec(text);
    if (!match) throw new Error('invalid_output: unsupported response envelope');
    text = match[1];
    normalization = 'single-json-fence-v1';
  }
  const value = JSON.parse(text);
  if (value === null || Array.isArray(value) || typeof value !== 'object')
    throw new Error('invalid_output: expected one JSON object');
  return { value, normalization };
}
