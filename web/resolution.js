export function calculateResolution(pixelBudget, aspectRatio, ratioWidth, ratioHeight, multiple) {
  const p = Number(pixelBudget), m = Number(multiple);
  const presets = ["Custom", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "13:19", "19:13", "21:9"];
  if (!Number.isInteger(p) || p < 4096 || p > 16777216) throw Error("Invalid pixel budget");
  if (!presets.includes(aspectRatio) || ![8,16,32,64].includes(m)) throw Error("Invalid ratio or alignment");
  let rw = Number(ratioWidth), rh = Number(ratioHeight);
  if (aspectRatio !== "Custom") [rw, rh] = aspectRatio.split(":").map(Number);
  if (![rw,rh].every(v => Number.isInteger(v) && v >= 1 && v <= 1000000)) throw Error("Invalid custom ratio");
  const r = rw / rh;
  const w = Math.floor(Math.sqrt(p*r)/m + 0.5)*m;
  const h = Math.floor(Math.sqrt(p/r)/m + 0.5)*m;
  if (w < 16 || h < 16 || w > 16384 || h > 16384) throw Error("Dimensions outside 16–16384 px");
  return {w,h,pixels:w*h,delta:100*(w*h/p-1)};
}

// Exact reduced integer ratio, preserving source proportions.
export function referenceRatio(width, height) {
  if (![width,height].every(v => Number.isSafeInteger(v) && v > 0)) throw Error('Invalid image dimensions');
  let a=width,b=height; while(b) [a,b]=[b,a%b];
  const rw=width/a,rh=height/a;
  if(Math.max(rw,rh)>1000000) throw Error('Reference ratio exceeds supported range');
  return {aspect_ratio:'Custom',ratio_width:rw,ratio_height:rh};
}


// Same fit and minimal alignment padding as the backend for connected IMAGE inputs.
export function calculateImageGeometry(pixelBudget, width, height, multiple) {
  const ratio = referenceRatio(width, height);
  const target = calculateResolution(pixelBudget, ratio.aspect_ratio, ratio.ratio_width, ratio.ratio_height, multiple);
  const m = Number(multiple);
  let cw, ch;
  if (target.w * height <= target.h * width) {
    cw = target.w;
    ch = Math.max(1, Math.floor((2 * height * cw + width) / (2 * width)));
  } else {
    ch = target.h;
    cw = Math.max(1, Math.floor((2 * width * ch + height) / (2 * height)));
  }
  const w = Math.max(16, Math.ceil(cw / m) * m), h = Math.max(16, Math.ceil(ch / m) * m);
  const dx = w - cw, dy = h - ch;
  if (dx >= m || dy >= m) throw Error("Cannot align image within dimension limits without excessive padding.");
  return {w,h,cw,ch,padding:[Math.floor(dx/2),Math.ceil(dx/2),Math.floor(dy/2),Math.ceil(dy/2)]};
}
