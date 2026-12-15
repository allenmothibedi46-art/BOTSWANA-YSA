// Camera QR scanner. Uses the browser's BarcodeDetector where it exists (Chrome on Android),
// otherwise jsQR (vendor/jsqr-1.4.0.js, a classic script) on frames drawn to a canvas.
// Needs HTTPS (or localhost) and the camera permission (Permissions-Policy camera=(self)).

// jsQR is 250 KB. Loaded in the page head it held up the whole check-in desk (about 1.5 s on slow
// wifi, stress test 2026-12-15), so it is fetched only where needed, after the page is ready.
let jsqrLoading = null;
export function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  jsqrLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "vendor/jsqr-1.4.0.js";
    s.onload = resolve;
    s.onerror = () => {
      jsqrLoading = null;
      s.remove();
      reject(new Error("Could not load the QR reader. Check the wifi and try again, or use the search box."));
    };
    document.head.append(s);
  });
  return jsqrLoading;
}
export const hasBarcodeDetector = () => "BarcodeDetector" in window;

export async function startScanner(video, onText) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser cannot open the camera. Use the search box instead.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: "environment" } },
    audio: false,
  });
  video.srcObject = stream;
  video.setAttribute("playsinline", ""); // iPhone: play inside the page, not full screen
  video.muted = true;
  await video.play();

  let detector = null;
  if ("BarcodeDetector" in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      if (formats.includes("qr_code")) detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    } catch { detector = null; }
  }
  if (!detector) {
    try { await loadJsQR(); } catch (e) {
      for (const t of stream.getTracks()) t.stop();
      video.srcObject = null;
      throw e;
    }
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  let running = true;
  let timer = 0;
  async function tick() {
    if (!running) return;
    try {
      if (video.readyState >= 2 && video.videoWidth) {
        let text = null;
        if (detector) {
          const codes = await detector.detect(video);
          text = codes[0]?.rawValue ?? null;
        } else if (window.jsQR) {
          // Downscale: faster on older phones, still plenty for a QR held near the camera.
          const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          text = window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
        }
        if (text && running) onText(text);
      }
    } catch { /* a bad frame: try the next one */ }
    if (running) timer = setTimeout(tick, 150);
  }
  tick();

  return function stop() {
    running = false;
    clearTimeout(timer);
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
  };
}
