// The slide-in panel that holds a page's filters.
export function setUpSidebar() {
  const openButton = document.querySelector("#open-filters");
  const panel = document.querySelector("#filters-panel");
  const closeButton = document.querySelector("#close-filters");
  const backdrop = document.querySelector("#filters-backdrop");
  // While the panel is open, the rest of the page cannot be focused or clicked
  const behind = [document.querySelector("main"), document.querySelector(".tab-bar")];

  function setOpen(open) {
    panel.hidden = !open;
    backdrop.hidden = !open;
    openButton.setAttribute("aria-expanded", String(open));
    for (const element of behind) {
      element.inert = open;
    }
    (open ? closeButton : openButton).focus();
  }

  openButton.addEventListener("click", () => setOpen(true));
  closeButton.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
    }
  });

  // Shows on the button how many filters are narrowing the page
  return (count) => {
    openButton.textContent = count ? `Filters (${count})` : "Filters";
  };
}
