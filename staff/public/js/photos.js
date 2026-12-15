// Profile photos (D-031). Originals are big phone photos (~190 MB in all). Small copies are stored next
// to them as thumbs/<original name>.jpg; pages use the copy where it exists, else the original.
// Originals are never changed: the storage rules let organisers only ADD files under thumbs/.
import { db } from "./supabase.js";

const bucket = () => db.storage.from("profile-photos");
export const thumbOf = (path) => `thumbs/${path}.jpg`;
const LONG_SIDE = 480; // tag photo prints ~27 mm wide: 480 px is above 300 dpi; check-in card shows 92 px
const QUALITY = 0.82;

// Signed links for many photos at once. missing = photos that have no small copy yet.
export async function signPhotos(paths, seconds) {
  const urls = new Map();
  const missing = [];
  for (let i = 0; i < paths.length; i += 100) {
    const chunk = paths.slice(i, i + 100);
    const { data, error } = await bucket().createSignedUrls(chunk.map(thumbOf), seconds);
    if (error) throw error;
    data.forEach((u, j) => (u.signedUrl ? urls.set(chunk[j], u.signedUrl) : missing.push(chunk[j])));
  }
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const { data, error } = await bucket().createSignedUrls(chunk, seconds);
    if (error) throw error;
    data.forEach((u, j) => { if (u.signedUrl) urls.set(chunk[j], u.signedUrl); });
  }
  return { urls, missing };
}

// One photo (check-in card): the copy if there is one, else the original. One request either way.
export async function signPhoto(path, seconds) {
  const { data, error } = await bucket().createSignedUrls([thumbOf(path), path], seconds);
  if (error) return null;
  return data.find((u) => u.signedUrl)?.signedUrl ?? null;
}

function decode(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("this browser cannot read this photo")); };
    img.src = url;
  });
}

async function shrink(blob) {
  const img = await decode(blob); // the browser applies the phone's rotation (EXIF) when drawing
  const scale = Math.min(1, LONG_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("could not make the copy"))), "image/jpeg", QUALITY));
}

// Make the missing small copies, 3 at a time. originalUrls: path -> signed link to the original.
// Returns { made, failed: [{ path, reason }] }. Photos this browser can't read (HEIC outside Safari) fail
// and stay as they are; running it again in Safari converts them.
export async function makeCopies(paths, originalUrls, onProgress = () => {}) {
  let made = 0;
  const failed = [];
  const queue = [...paths];
  async function worker() {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
      try {
        const res = await fetch(originalUrls.get(path));
        if (!res.ok) throw new Error(`download failed (${res.status})`);
        const small = await shrink(await res.blob());
        const { error } = await bucket().upload(thumbOf(path), small, { contentType: "image/jpeg", cacheControl: "3600", upsert: false });
        if (error && !/exists|duplicate/i.test(error.message)) throw error;
        made++;
      } catch (e) {
        failed.push({ path, reason: e.message });
      }
      onProgress(made, failed.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return { made, failed };
}
