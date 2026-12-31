const encoder = new TextEncoder();

/** The first 32 bits of a text's SHA-256 hash. */
export async function hashStart(text: string) {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return new DataView(hash).getUint32(0);
}

/**
 * The calculation bot checks such as Cap give a browser: find a number
 * whose hash starts with enough zero bits. Each extra bit doubles the work.
 */
export async function proofOfWork(zeroBits: number) {
  const start = performance.now();
  const seed = crypto.randomUUID();
  for (let tries = 1; ; tries++)
    if (Math.clz32(await hashStart(seed + tries)) >= zeroBits)
      return { tries, ms: Math.round(performance.now() - start) };
}
