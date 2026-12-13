import { describe, expect, test } from "bun:test";
import { logoFile } from "./LuxLogo";

describe("logoFile", () => {
  test("marca bicolor en claro y su alt en oscuro", () => {
    expect(logoFile("mark", false, false)).toBe("mark.png");
    expect(logoFile("mark", true, false)).toBe("mark-alt.png");
  });

  test("banner con nombre en ambos temas", () => {
    expect(logoFile("full", false, false)).toBe("full.png");
    expect(logoFile("full", true, false)).toBe("full-alt.png");
  });

  test("alto contraste cae a la monocromatica", () => {
    expect(logoFile("mark", false, true)).toBe("mono.png");
    expect(logoFile("mark", true, true)).toBe("mono-alt.png");
  });

  test("mono siempre es monocromatica", () => {
    expect(logoFile("mono", false, false)).toBe("mono.png");
    expect(logoFile("mono", true, false)).toBe("mono-alt.png");
  });
});
