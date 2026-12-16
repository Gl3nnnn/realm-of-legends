/**
 * Every impact in the game plays a short burst of noise. Building that burst means
 * allocating a fresh audio buffer and filling it with random samples, and a busy fight
 * fires dozens of them a second — so the same length of noise was being regenerated
 * hundreds of times a minute for no audible difference.
 *
 * One buffer per length is built on first use and then reused. Noise is noise: a 60 ms
 * burst of it sounds the same the second time, so there is nothing to gain from making
 * a new one.
 */

/** Slightly different lengths stay separate, but float noise keys would never match. */
function keyFor(seconds: number): number {
  return Math.round(Math.max(0.001, seconds) * 100) / 100;
}

/**
 * A buffer of `seconds` worth of fizzing noise, faded towards silence at its tail so it
 * ends without a click. The same length always returns the same buffer for the same
 * audio context, so a caller must be free to start it many times over.
 */
export function noiseBufferFor(ctx: BaseAudioContext, seconds: number, cache: Map<number, AudioBuffer>): AudioBuffer {
  const key = keyFor(seconds);
  const cached = cache.get(key);
  if (cached) return cached;

  const length = Math.max(1, Math.floor(ctx.sampleRate * key));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);

  cache.set(key, buffer);
  return buffer;
}
