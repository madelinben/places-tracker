/**
 * Map pin for list items (Mystery Guides): drawn here as an original icon, so the map needs no image
 * file. A magnifying glass on a teardrop; a tick badge once the item is completed.
 */
export const GUIDE_PIN = "guide-pin";
export const GUIDE_PIN_DONE = "guide-pin-done";

const W = 44;
const H = 56;
const SCALE = 2;

function drawPin(fill: string, done: boolean): ImageData | null {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const g = canvas.getContext("2d");
  if (!g) return null;
  g.scale(SCALE, SCALE);

  // teardrop: round head, point at the bottom centre
  g.beginPath();
  g.moveTo(W / 2, H - 2);
  g.bezierCurveTo(W / 2 - 6, H - 14, 3, 28, 3, 20);
  g.arc(W / 2, 20, W / 2 - 3, Math.PI, 0);
  g.bezierCurveTo(W - 3, 28, W / 2 + 6, H - 14, W / 2, H - 2);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "#ffffff";
  g.stroke();

  g.strokeStyle = "#ffffff";
  g.fillStyle = "#ffffff";
  g.lineCap = "round";
  g.lineJoin = "round";
  if (done) {
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(12.5, 20.5);
    g.lineTo(19.5, 27);
    g.lineTo(31.5, 13);
    g.stroke();
  } else {
    // magnifying glass
    g.lineWidth = 3.2;
    g.beginPath();
    g.arc(19.5, 18, 7.5, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(25, 23.5);
    g.lineTo(31.5, 30);
    g.stroke();
  }
  return g.getImageData(0, 0, canvas.width, canvas.height);
}

type ImageMap = {
  hasImage(id: string): boolean;
  addImage(id: string, data: ImageData, options?: { pixelRatio?: number }): void;
};

/** Registers both pins on a map once. Returns false when canvas is unavailable. */
export function addGuidePins(map: ImageMap, colour: string, doneColour: string): boolean {
  const open = drawPin(colour, false);
  const done = drawPin(doneColour, true);
  if (!open || !done) return false;
  if (!map.hasImage(GUIDE_PIN)) map.addImage(GUIDE_PIN, open, { pixelRatio: SCALE });
  if (!map.hasImage(GUIDE_PIN_DONE)) map.addImage(GUIDE_PIN_DONE, done, { pixelRatio: SCALE });
  return true;
}
