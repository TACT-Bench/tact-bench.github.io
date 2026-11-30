/* The HTML contains every conversation and every result. These controls enhance it
   in place, so the page also reads in order when JavaScript is unavailable. */
(() => {
  "use strict";

  const panels = Array.from(document.querySelectorAll("[data-case]"));
  const pickers = Array.from(document.querySelectorAll("[data-select-case]"));
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.querySelector(".masthead");
  const reader = document.querySelector(".reader");
  const smooth = () => (motion.matches ? "instant" : "smooth");

  function selectCase(panel) {
    panels.forEach((item) => { item.hidden = item !== panel; });
    pickers.forEach((link) => {
      if (link.hash === "#" + panel.id) {
        link.setAttribute("aria-current", "true");
        const rail = link.closest(".case-rail");
        // On small screens the list scrolls sideways. Bring the chosen entry into view if it is cut off.
        if (rail && rail.scrollWidth > rail.clientWidth) {
          const frame = rail.getBoundingClientRect();
          const entry = link.getBoundingClientRect();
          if (entry.left < frame.left || entry.right > frame.right) {
            rail.scrollBy({ left: entry.left - frame.left - 24, behavior: smooth() });
          }
        }
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  /* A scenario can hold more than one recorded run. One run is shown at a time. */
  function selectRun(run) {
    const panel = run.closest("[data-case]");
    panel.querySelectorAll("[data-run]").forEach((item) => { item.hidden = item !== run; });
    panel.querySelectorAll("[data-select-run]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.selectRun === run.id));
    });
  }

  function showFromTop(element) {
    if (element.getBoundingClientRect().top < header.offsetHeight + 4) {
      element.scrollIntoView({ block: "start", behavior: smooth() });
    }
  }

  /* Scroll one message into view. The transcript scrolls inside its own frame unless it was
     opened to full length, in which case the page scrolls. */
  function showMessage(message) {
    const frame = message.closest("[data-transcript]");
    message.querySelectorAll("details").forEach((fold) => { fold.open = true; });
    if (frame.classList.contains("grown")) {
      message.scrollIntoView({ block: "center", behavior: smooth() });
    } else {
      const box = frame.getBoundingClientRect();
      if (box.top < header.offsetHeight + 4 || box.bottom > window.innerHeight) {
        frame.scrollIntoView({ block: box.height > window.innerHeight - header.offsetHeight ? "start" : "center", behavior: smooth() });
      }
      frame.scrollTo({ top: frame.scrollTop + message.getBoundingClientRect().top - box.top - 14, behavior: smooth() });
    }
    message.classList.remove("lit");
    void message.offsetWidth;
    message.classList.add("lit");
  }

  /* A hash can name a scenario, one of its runs, or a single message. */
  function open(hash, scroll) {
    if (!hash || hash.length < 2) return false;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    const panel = target && target.closest("[data-case]");
    if (!panel) return false;
    selectCase(panel);
    const run = target.closest("[data-run]");
    if (run) selectRun(run);
    if (!scroll) return true;
    if (target.classList.contains("turn")) showMessage(target);
    else if (scroll === "list") showFromTop(reader);
    else (run && target === run ? run : reader).scrollIntoView({ block: "start", behavior: scroll === "jump" ? "instant" : smooth() });
    return true;
  }

  panels.forEach((panel) => {
    const runs = Array.from(panel.querySelectorAll("[data-run]"));
    if (runs.length > 1) selectRun(runs[0]);
    panel.querySelectorAll("[data-select-run]").forEach((button) => {
      button.addEventListener("click", () => selectRun(document.getElementById(button.dataset.selectRun)));
    });
    panel.querySelectorAll("[data-grow]").forEach((button) => {
      button.addEventListener("click", () => {
        const frame = button.closest("[data-run]").querySelector("[data-transcript]");
        const grown = frame.classList.toggle("grown");
        button.setAttribute("aria-pressed", String(grown));
        button.querySelector("span").textContent = grown ? "Fit to the window" : "Show at full length";
        if (!grown) showFromTop(button.closest(".transcript-bar"));
      });
    });
  });

  selectCase(panels[0]);
  // Entries in the list, the guide beside each transcript, and links elsewhere that point at an example.
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    const target = link.hash.length > 1 && document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!target || !target.closest("[data-case]")) return;
    const inList = link.hasAttribute("data-select-case");
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(link.hash, inList ? "list" : "smooth");
      if (location.hash !== link.hash) {
        try {
          history.pushState(null, "", link.hash);
        } catch {
          location.hash = link.hash;
        }
      }
    });
  });
  window.addEventListener("hashchange", () => { open(location.hash, "jump"); });

  const metrics = Array.from(document.querySelectorAll("[data-metric]"));
  const metricButtons = Array.from(document.querySelectorAll("[data-select-metric]"));
  function selectMetric(key) {
    metrics.forEach((panel) => { panel.hidden = panel.dataset.metric !== key; });
    metricButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.selectMetric === key));
    });
  }
  metricButtons.forEach((button) => {
    button.addEventListener("click", () => selectMetric(button.dataset.selectMetric));
  });
  selectMetric("afr");

  const copyButton = document.getElementById("copy-citation");
  const copyStatus = document.getElementById("copy-status");
  const bib = document.getElementById("bibtex");
  let resetCopy;
  copyButton.addEventListener("click", async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(bib.textContent.trim() + "\n");
      copied = true;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(bib);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      if (copied) selection.removeAllRanges();
    }
    copyButton.querySelector("span").textContent = copied ? "Copied" : "Text selected";
    copyStatus.textContent = copied ? "BibTeX copied." : "BibTeX selected. Use your device’s copy command.";
    clearTimeout(resetCopy);
    resetCopy = setTimeout(() => {
      copyButton.querySelector("span").textContent = "Copy";
      copyStatus.textContent = "";
    }, 3200);
  });

  const menu = document.querySelector(".mobile-nav");
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("click", (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  const navLinks = Array.from(document.querySelectorAll(".desktop-nav a"));
  const sections = navLinks.map((link) => document.getElementById(link.hash.slice(1)));
  let navFrame = 0;
  function updateNav() {
    navFrame = 0;
    let current = "";
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= header.offsetHeight + 80) current = "#" + section.id;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = "#citation";
    navLinks.forEach((link) => {
      if (link.hash === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  function scheduleNav() {
    if (!navFrame) navFrame = requestAnimationFrame(updateNav);
  }
  window.addEventListener("scroll", scheduleNav, { passive: true });
  window.addEventListener("resize", scheduleNav);
  document.documentElement.classList.add("enhanced");
  updateNav();
  // The transcript frames get their height from the class above, so a link to one message is opened last.
  open(location.hash, "jump");
})();
