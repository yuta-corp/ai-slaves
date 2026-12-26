"use client"

// Vendored from OrbUI (orbui.dev), trimmed to the one helper DotAgent uses:
// the full file carries the shader hook of the orb components, which this app
// does not have.

let probe: CanvasRenderingContext2D | null = null

/** Any CSS color or custom property → linear 0–1 RGB. */
export function cssColor(
  value: string,
  el: Element = document.documentElement
): [number, number, number] {
  const resolved = value.startsWith("--")
    ? getComputedStyle(el).getPropertyValue(value).trim()
    : value
  probe ??= document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  })
  if (!probe || !resolved) return [0, 0, 0]
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = resolved
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}
