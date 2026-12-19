// On a phone the filters fold away behind a button; CSS keeps them open on larger screens
export function setUpSidebar() {
  const panel = document.querySelector("#filters-panel");
  const toggle = document.querySelector("#filters-toggle");

  toggle.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  // Shows on the button how many filters are narrowing the page
  return (count) => {
    toggle.textContent = count ? `Filters (${count})` : "Filters";
  };
}
