// Avoid retaining identifiers transcribed from real inspection photographs.
export function redactImageIdentifiers(text) {
  return text
    .replace(/\b\d{2}[A-Z]{1,2}[- .]?\s*\d{3}[. -]?\d{2}\b/gi, '[identifier omitted]')
    .replace(/(['"])[^'"\r\n]{2,100}\1/g, '[image text omitted]');
}
