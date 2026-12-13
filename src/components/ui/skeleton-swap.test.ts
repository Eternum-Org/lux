import { describe, expect, test } from "bun:test";
import { createElement, type ComponentProps, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SWAP_DURATION, SkeletonSwap, swapTransition } from "./skeleton-swap";

// Sin JSX (el archivo es .ts) y con children opcional para pasarlo como tercer argumento
const Swap = SkeletonSwap as ComponentType<Partial<ComponentProps<typeof SkeletonSwap>>>;
const esqueleto = createElement("span", null, "esqueleto");
const contenido = createElement("span", null, "contenido");

describe("swapTransition", () => {
  test("con movimiento normal dura SWAP_DURATION", () => {
    expect(swapTransition(false).duration).toBe(SWAP_DURATION);
    expect(swapTransition(null).duration).toBe(SWAP_DURATION);
  });

  test("con reduced motion el cambio es instantaneo", () => {
    expect(swapTransition(true).duration).toBe(0);
  });
});

describe("SkeletonSwap", () => {
  test("cargando: muestra el skeleton, no el contenido, y marca aria-busy", () => {
    const html = renderToStaticMarkup(
      createElement(Swap, { loading: true, skeleton: esqueleto }, contenido),
    );
    expect(html).toContain("esqueleto");
    expect(html).not.toContain("contenido");
    expect(html).toContain('aria-busy="true"');
  });

  test("sin cargar: muestra el contenido, no el skeleton, y limpia aria-busy", () => {
    const html = renderToStaticMarkup(
      createElement(Swap, { loading: false, skeleton: esqueleto }, contenido),
    );
    expect(html).toContain("contenido");
    expect(html).not.toContain("esqueleto");
    expect(html).toContain('aria-busy="false"');
  });

  test("className y contentClassName llegan al contenedor y al contenido", () => {
    const html = renderToStaticMarkup(
      createElement(
        Swap,
        {
          loading: false,
          skeleton: null,
          className: "mi-contenedor",
          contentClassName: "mi-contenido",
        },
        contenido,
      ),
    );
    expect(html).toContain("mi-contenedor");
    expect(html).toContain("mi-contenido");
  });
});
