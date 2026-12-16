import { describe, expect, it } from "vitest";
import { noiseBufferFor } from "./noisePool";

/** Just enough of a Web Audio context to build and inspect a noise buffer. */
function fakeContext(sampleRate = 48000) {
  const built: AudioBuffer[] = [];
  const ctx = {
    sampleRate,
    createBuffer: (channels: number, length: number, rate: number) => {
      expect(channels).toBe(1);
      const data = new Float32Array(length);
      const buffer = {
        length,
        sampleRate: rate,
        numberOfChannels: channels,
        getChannelData: () => data,
      } as unknown as AudioBuffer;
      built.push(buffer);
      return buffer;
    },
  };
  return { ctx: ctx as unknown as BaseAudioContext, built };
}

describe("the noise pool", () => {
  it("builds a burst once and hands the same one back", () => {
    const { ctx, built } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    const first = noiseBufferFor(ctx, 0.06, cache);
    const second = noiseBufferFor(ctx, 0.06, cache);

    expect(second).toBe(first);
    expect(built).toHaveLength(1);
  });

  it("stops rebuilding across a burst of hundreds of impacts", () => {
    const { ctx, built } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    for (let i = 0; i < 500; i += 1) noiseBufferFor(ctx, 0.12, cache);

    expect(built).toHaveLength(1);
  });

  it("keeps different lengths apart", () => {
    const { ctx, built } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    const short = noiseBufferFor(ctx, 0.06, cache);
    const long = noiseBufferFor(ctx, 0.2, cache);

    expect(long).not.toBe(short);
    expect(built).toHaveLength(2);
  });

  it("treats lengths that differ by less than a hundredth as one", () => {
    const { ctx, built } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    const a = noiseBufferFor(ctx, 0.06, cache);
    const b = noiseBufferFor(ctx, 0.0604, cache);

    expect(b).toBe(a);
    expect(built).toHaveLength(1);
  });

  it("cuts a burst the length it was asked for", () => {
    const { ctx } = fakeContext(48000);
    const cache = new Map<number, AudioBuffer>();

    const buffer = noiseBufferFor(ctx, 0.15, cache);

    expect(buffer.length).toBe(7200);
    expect(buffer.sampleRate).toBe(48000);
  });

  it("fades to silence so the burst ends without a click", () => {
    const { ctx } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    const data = noiseBufferFor(ctx, 0.1, cache).getChannelData(0);
    const head = Math.abs(data[1]);
    const tail = Math.abs(data[data.length - 1]);

    expect(head).toBeGreaterThan(0);
    expect(tail).toBeLessThan(0.05);
  });

  it("is real noise, not a silent buffer", () => {
    const { ctx } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    const data = noiseBufferFor(ctx, 0.1, cache).getChannelData(0);
    const spread = Math.max(...data) - Math.min(...data);

    expect(spread).toBeGreaterThan(0.5);
  });

  it("survives being asked for a nonsensical length", () => {
    const { ctx } = fakeContext();
    const cache = new Map<number, AudioBuffer>();

    expect(noiseBufferFor(ctx, 0, cache).length).toBeGreaterThan(0);
    expect(noiseBufferFor(ctx, -3, cache).length).toBeGreaterThan(0);
  });
});
