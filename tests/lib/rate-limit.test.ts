import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

describe("rate-limit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("autorise jusqu'à la limite puis bloque", () => {
    const key = `test:${Math.random()}`;
    expect(checkRateLimit(key, 3, 1000)).toBe(true); // 1
    expect(checkRateLimit(key, 3, 1000)).toBe(true); // 2
    expect(checkRateLimit(key, 3, 1000)).toBe(true); // 3
    expect(checkRateLimit(key, 3, 1000)).toBe(false); // 4 -> bloqué
  });

  it("isole les clés les unes des autres", () => {
    const a = `a:${Math.random()}`;
    const b = `b:${Math.random()}`;
    expect(checkRateLimit(a, 1, 1000)).toBe(true);
    expect(checkRateLimit(a, 1, 1000)).toBe(false);
    // b n'est pas affecté par la saturation de a
    expect(checkRateLimit(b, 1, 1000)).toBe(true);
  });

  it("réautorise après l'expiration de la fenêtre", () => {
    const key = `test:${Math.random()}`;
    expect(checkRateLimit(key, 1, 1000)).toBe(true);
    expect(checkRateLimit(key, 1, 1000)).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(checkRateLimit(key, 1, 1000)).toBe(true);
  });

  it("resetRateLimit efface le compteur (connexion réussie)", () => {
    const key = `test:${Math.random()}`;
    expect(checkRateLimit(key, 2, 1000)).toBe(true);
    expect(checkRateLimit(key, 2, 1000)).toBe(true);
    expect(checkRateLimit(key, 2, 1000)).toBe(false);
    resetRateLimit(key);
    expect(checkRateLimit(key, 2, 1000)).toBe(true);
  });
});
