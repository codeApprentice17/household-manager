// Reading product barcodes with the camera and finding out what they are
const LIBRARY = "https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js";
const DATABASE = "https://world.openfoodfacts.org/api/v2/product/";

// Product barcodes are 8 to 14 digits. Returns "" for anything else.
export function cleanBarcode(text) {
  const digits = String(text).replace(/\s/g, "");
  return /^\d{8,14}$/.test(digits) ? digits : "";
}

// Readers differ in whether they keep leading zeros (a UPC is an EAN with a zero in front)
const comparable = (code) => code.replace(/^0+/, "");

// The latest purchase with this barcode, if there is one
export function findByBarcode(history, code) {
  return history
    .filter((entry) => entry.barcode && comparable(entry.barcode) === comparable(code))
    .sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)))[0];
}

// Name and brand from Open Food Facts, or null if it does not know the product. Throws when it cannot be reached.
export async function lookUpProduct(code) {
  const response = await fetch(`${DATABASE}${code}.json?fields=product_name,brands`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Lookup failed: ${response.status}`);
  }
  const { product } = await response.json();
  const name = product?.product_name?.trim();
  return name ? { name, brand: product.brands?.split(",")[0].trim() ?? "" } : null;
}

// The scanning library is only fetched when someone first scans
function loadLibrary() {
  if (window.BarcodeDetectionAPI) {
    return Promise.resolve(window.BarcodeDetectionAPI);
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = LIBRARY;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve(window.BarcodeDetectionAPI);
    script.onerror = () => {
      script.remove();
      reject(new Error("The scanner could not be loaded."));
    };
    document.head.append(script);
  });
}

// How long to wait between looks at the camera picture, in milliseconds
const PAUSE = 150;
// This many failures in a row means the reader itself is not working
const MAX_FAILURES = 10;

// Shows the rear camera in "video" and calls onCode with the first product barcode seen, or onError if
// the pictures cannot be read at all. Returns a function that turns the camera off.
export async function startScanner(video, onCode, onError) {
  const { BarcodeDetector } = await loadLibrary();
  const detector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
  // Phones give a small picture unless asked, too coarse for the thin bars
  const camera = { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } };
  const stream = await window.navigator.mediaDevices.getUserMedia({ video: camera });

  let done = false;
  let timer;
  const stop = () => {
    done = true;
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };

  try {
    video.srcObject = stream;
    await video.play();
  } catch (error) {
    stop();
    throw error;
  }

  let failures = 0;
  async function look() {
    if (done) {
      return;
    }
    // Nothing to read until the first picture has arrived
    if (video.readyState >= 2) {
      try {
        const found = await detector.detect(video);
        failures = 0;
        const code = found.map((barcode) => cleanBarcode(barcode.rawValue)).find(Boolean);
        if (code && !done) {
          stop();
          onCode(code);
          return;
        }
      } catch (error) {
        failures += 1;
        if (failures >= MAX_FAILURES && !done) {
          console.warn("Could not read the camera picture:", error);
          stop();
          onError(error);
          return;
        }
      }
    }
    if (!done) {
      timer = setTimeout(look, PAUSE);
    }
  }
  look();
  return stop;
}
