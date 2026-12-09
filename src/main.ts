import { SPIELVERSION } from './sim/version';

const canvas = document.querySelector<HTMLCanvasElement>('#spiel');
if (!canvas) throw new Error('Canvas #spiel fehlt');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D wird nicht unterstützt');

function zeichnen(): void {
  if (!canvas || !ctx) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = canvas.clientWidth;
  const h = canvas.clientHeight;

  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, b, h);

  // feines Raster am Nachthimmel
  ctx.strokeStyle = 'rgba(80, 120, 200, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < b; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(b, y + 0.5);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5ee7ff';
  ctx.shadowColor = '#5ee7ff';
  ctx.shadowBlur = 18;
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('Panzerschlacht 2D', b / 2, h / 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(200, 220, 255, 0.6)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Version ${SPIELVERSION} · im Bau`, b / 2, h / 2 + 36);
}

window.addEventListener('resize', zeichnen);
zeichnen();
