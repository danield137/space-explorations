// The stars in the background.
import { prepare } from "./draw.js";

export function drawSky() {
  const { ctx, width, height } = prepare("sky");
  for (let i = 0; i < 220; i++) {
    const size = i % 17 ? 1.2 : 2;
    const x = ((i * 0.6180339) % 1) * width;
    const y = ((i * 0.7548777 + 0.31) % 1) * height;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (i % 7) * 0.07})`;
    ctx.fillRect(x, y, size, size);
  }
}
