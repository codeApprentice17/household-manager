// Hands the user a file. Phones get the share sheet, since an installed app cannot always download.
export async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (window.matchMedia?.("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      // Closing the share sheet is a choice; anything else falls through to a download
      if (error.name === "AbortError") {
        return false;
      }
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Kept a while, as the download starts after the click returns
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000).unref?.();
  return true;
}
