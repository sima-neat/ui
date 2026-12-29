/*
 * The one place an address the app gives the map (its tiles, extras, terrain, assets folder,
 * models and pictures) is resolved against the document: a malformed one gives the parser's words
 * instead of throwing, so the map takes it as not given rather than failing the style or the
 * effect that read it.
 */

/** An address the URL parser refuses, such as `http://[`: the parser's words for it. */
export interface MalformedAddress {
  readonly error: string;
}

/**
 * `address` resolved against `base`, absolute, as `new URL(address, base)` resolves it; for one
 * the parser refuses, its words (`MalformedAddress`) instead of a throw.
 */
export function resolveAddress(address: string, base: string): string | MalformedAddress {
  try {
    return new URL(address, base).href;
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
