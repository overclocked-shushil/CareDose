export interface RedactionResult {
  redacted: string;
  map: Map<string, string>;
}

/**
 * Redacts obvious PII/identifiers (emails, Aadhaar-like 12-digit numbers,
 * phone numbers, and long digit runs) before text leaves the gateway.
 * Keeps a reversible placeholder map in memory for the single request only.
 */
export function redactIdentifiers(text: string): RedactionResult {
  const map = new Map<string, string>();
  let counter = 0;

  const replaceWithToken = (prefix: string, match: string): string => {
    counter += 1;
    const token = `[REDACTED_${prefix}_${counter}]`;
    map.set(token, match);
    return token;
  };

  let redacted = text;

  // Emails
  redacted = redacted.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (m) =>
    replaceWithToken('EMAIL', m),
  );

  // 12-digit Aadhaar-like numbers (grouped 4-4-4 or continuous 12 digits)
  redacted = redacted.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, (m) =>
    replaceWithToken('ID', m),
  );

  // Indian/international phone numbers
  redacted = redacted.replace(
    /(?:\+91[\s-]?)?\b[6-9]\d{9}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    (m) => replaceWithToken('PHONE', m),
  );

  // Long digit runs (6+ digits)
  redacted = redacted.replace(/\b\d{6,}\b/g, (m) => replaceWithToken('NUM', m));

  return { redacted, map };
}

export function restoreIdentifiers(text: string, map: Map<string, string>): string {
  let restored = text;
  for (const [token, original] of map.entries()) {
    restored = restored.split(token).join(original);
  }
  return restored;
}
