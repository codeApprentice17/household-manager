// The version and "What's new". A page shows its own notes once after an update, and anyone can look them all
// up. What has been read is remembered on this device.
import { element, createButton } from "./dom.js";
import { NEWS_KEY } from "../data/keys.js";

const SHOWN = 3;
// A note with no screen of its own is shown on whichever screen is opened first
const ANY = "*";

// Versions are "1.2.3"; negative when "a" is the older
export function compare(a, b) {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

const bullets = (texts) => element("ul", {}, ...texts.map((text) => element("li", {}, text)));
const byVersion = (releases) => releases.flatMap(({ version, texts }) => [element("h3", {}, `Version ${version}`), bullets(texts)]);
const select = (log, wanted) => log
  .map(({ version, notes }) => ({ version, texts: notes.filter((note) => wanted(note, version)).map((note) => note.text) }))
  .filter(({ texts }) => texts.length);

// "existing" is whether this device used the app before it had versions: someone new is told nothing, and starts
// from the version they find. It is worked out before anything else has saved.
export function createNews(log, {
  storage = localStorage,
  existing = Object.keys(storage).some((key) => key.startsWith("shopping-list-"))
} = {}) {
  const current = log[0]?.version ?? "0.0.0";
  const read = () => {
    try {
      return JSON.parse(storage.getItem(NEWS_KEY));
    } catch {
      return null;
    }
  };
  const save = (state) => storage.setItem(NEWS_KEY, JSON.stringify(state));
  if (!read()) save({ since: existing ? "0.0.0" : current, seen: {} });

  function unseen(screen) {
    const { since, seen } = read();
    return select(log, (note, version) => {
      const page = note.page ?? ANY;
      return (page === screen || page === ANY) && compare(version, since) > 0 && compare(version, seen[page] ?? since) > 0;
    });
  }

  function dismiss(screen) {
    const state = read();
    state.seen[screen] = current;
    state.seen[ANY] = current;
    save(state);
  }

  return {
    // For a new account, which has nothing to catch up on
    catchUp: () => save({ since: current, seen: {} }),
    // The card for one screen, or null when there is nothing new on it
    card(screen) {
      const releases = unseen(screen);
      if (!releases.length) return null;
      const texts = releases.flatMap((release) => release.texts);
      const short = bullets(texts.slice(0, SHOWN));
      const card = element("section", { className: "news" },
        element("h2", {}, releases.length === 1 ? `New in version ${releases[0].version}` : "New since you were last here"),
        short);
      card.setAttribute("aria-label", "What's new");
      const got = createButton("Got it", "Got it", () => {
        dismiss(screen);
        card.remove();
      });
      card.append(got);
      if (texts.length > SHOWN) {
        const more = createButton("See all", "See all that is new", () => {
          more.remove();
          short.replaceWith(...byVersion(releases));
        });
        card.append(" ", more);
      }
      return card;
    },
    // The version, with every note behind "What's new"
    about() {
      const releases = select(log, () => true);
      const all = element("div", { hidden: true }, ...byVersion(releases));
      const line = element("p", {}, `Version ${current} `);
      if (releases.length) {
        const toggle = createButton("What's new", "What's new", () => {
          all.hidden = !all.hidden;
          toggle.setAttribute("aria-expanded", String(!all.hidden));
        });
        toggle.setAttribute("aria-expanded", "false");
        line.append(toggle);
      }
      return element("div", { className: "about" }, line, all);
    }
  };
}
