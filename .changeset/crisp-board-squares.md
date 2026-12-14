---
"@chess-fw/board": patch
---

Paint the squares with one SVG over the whole board instead of a repeating conic gradient, which left notches at the square corners in Chrome when a square measured a fractional number of pixels. Export `checkerboard(light, dark, files?, ranks?)`, the same background as a CSS value.
