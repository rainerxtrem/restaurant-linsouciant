import { describe, expect, it } from "vitest";
import { withPoolLimits } from "@/lib/db/prisma";

describe("withPoolLimits", () => {
  it("ajoute connection_limit et pool_timeout", () => {
    const url = withPoolLimits("postgresql://u:p@host:5432/db")!;
    const params = new URL(url).searchParams;
    expect(params.get("connection_limit")).toBe("5");
    expect(params.get("pool_timeout")).toBe("20");
  });
  it("respecte une valeur déjà présente et garde les autres paramètres", () => {
    const params = new URL(withPoolLimits("postgresql://u:p@host:5432/db?sslmode=require&connection_limit=2")!).searchParams;
    expect(params.get("connection_limit")).toBe("2");
    expect(params.get("sslmode")).toBe("require");
  });
  it("laisse passer une URL absente", () => {
    expect(withPoolLimits(undefined)).toBeUndefined();
  });
});
