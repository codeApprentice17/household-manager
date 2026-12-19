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
    // The form holding the picture has gone
    if (!video.isConnected) {
      stop();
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

// Only one scanner is in use at a time
let closeOpenScanner = () => {};

// Wires up one set of scanner controls. onCode(code, isCurrent) is given each barcode, scanned or typed;
// isCurrent() turns false once a later answer would no longer be wanted.
export function wireScanner({ button, panel, video, number, lookup, close: closeButton, status }, onCode) {
  let stopCamera = () => {};
  let turn = 0;

  function close() {
    turn += 1;
    stopCamera();
    stopCamera = () => {};
    panel.hidden = true;
    number.value = "";
  }

  function use(code) {
    close();
    const asked = turn;
    onCode(code, () => asked === turn);
  }

  button.addEventListener("click", async () => {
    closeOpenScanner();
    closeOpenScanner = close;
    close();
    const asked = turn;
    status.textContent = "";
    panel.hidden = false;
    try {
      const stop = await startScanner(video, use, () => {
        status.textContent = "The scanner is not working. Type the number under the barcode instead.";
      });
      if (asked === turn) {
        stopCamera = stop;
        status.textContent ||= "Looking for a barcode...";
      } else {
        stop();
      }
    } catch (error) {
      if (asked === turn) {
        status.textContent =
          error?.name === "NotAllowedError"
            ? "Camera access was not allowed. Type the number under the barcode instead."
            : "The camera is not available. Type the number under the barcode instead.";
      }
    }
  });

  function lookUpTyped() {
    const code = cleanBarcode(number.value);
    if (code) {
      use(code);
    } else {
      status.textContent = "A barcode has 8 to 14 digits.";
    }
  }

  lookup.addEventListener("click", lookUpTyped);
  number.addEventListener("keydown", (event) => {
    // Enter would otherwise submit the form around the scanner
    if (event.key === "Enter") {
      event.preventDefault();
      lookUpTyped();
    }
  });
  closeButton.addEventListener("click", close);
  // The camera should not stay on behind another app
  document.addEventListener("visibilitychange", () => document.hidden && close());
  window.addEventListener("pagehide", close);

  return { close };
}

// The same controls as the add item form has in index.html, built for an edit form
export function createScannerControls() {
  const element = (tag, properties = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), properties);
    node.append(...children);
    return node;
  };
  const button = element("button", { type: "button", className: "scan-button" }, "Scan barcode");
  const video = element("video", { className: "scanner-video", muted: true, autoplay: true });
  video.setAttribute("playsinline", "");
  const number = element("input", { type: "text", className: "barcode-number", inputMode: "numeric", autocomplete: "off", placeholder: "Or type the number" });
  number.setAttribute("aria-label", "Barcode number");
  const lookup = element("button", { type: "button", className: "barcode-lookup" }, "Look up");
  const close = element("button", { type: "button", className: "scanner-close" }, "Stop");
  const panel = element(
    "div",
    { className: "scanner", hidden: true },
    video,
    element("p", { className: "hint" }, "Hold the barcode level and well lit, about 6 inches (15 cm) away."),
    element("div", { className: "scanner-manual" }, number, lookup, close)
  );
  const status = element("p", { className: "barcode-status" });
  status.setAttribute("role", "status");
  return {
    elements: { button, panel, video, number, lookup, close, status },
    wrapper: element("div", { className: "edit-scanner" }, button, panel, status)
  };
}
