export function createTypingSession({ elements, getSettings, onFinish }) {
  let target = "", duration = 30, startedAt = 0, timer = null, active = false;
  let mistakes = new Set();
  let lastInputValue = "", attempted = 0, accurateAttempts = 0;
  let quoteBreaks = new Set();
  let quoteAttributions = new Map();
  const stop = () => {
    active = false;
    clearInterval(timer);
    document.body.classList.remove("typing-active");
  };
  const appendText = () => {
    const settings = getSettings();
    if (settings.mode === "wikipedia") return;
    const more = settings.passage.replace(/\s*\n\s*/g, " ");
    const start = target ? target.length + 1 : 0;
    if (target && settings.mode === "quote") quoteBreaks.add(start);
    target += `${target ? " " : ""}${more}`;
    if (settings.mode === "quote" && more) quoteAttributions.set(start + more.length - 1, settings.attribution || "Unknown");
  };
  const renderText = () => {
    const typed = elements.input.value;
    while (elements.text.children.length < target.length) {
      const span = document.createElement("span");
      span.className = "char-new";
      span.addEventListener("animationend", () => span.classList.remove("char-new"), { once: true });
      elements.text.append(span);
    }
    while (elements.text.children.length > target.length) elements.text.lastElementChild.remove();

    Array.from(elements.text.children).forEach((span, index) => {
      span.classList.remove("char-pending", "char-correct", "char-error", "char-corrected");
      if (index < typed.length) {
        if (typed[index] !== target[index]) { mistakes.add(index); span.classList.add("char-error"); }
        else span.classList.add(mistakes.has(index) ? "char-corrected" : "char-correct");
      } else span.classList.add("char-pending");
      span.classList.toggle("quote-break", quoteBreaks.has(index));
      if (quoteAttributions.has(index)) {
        span.classList.add("quote-attribution");
        span.dataset.attribution = quoteAttributions.get(index);
      } else {
        span.classList.remove("quote-attribution");
        delete span.dataset.attribution;
      }
      const cursorStyle = index === typed.length ? "inset 2px 0 0 var(--accent)" : "";
      if (span.style.boxShadow !== cursorStyle) span.style.boxShadow = cursorStyle;
      if (span.textContent !== target[index]) span.textContent = target[index];
    });
  };
  const update = () => {
    const spent = (performance.now() - startedAt) / 1000;
    const elapsed = Math.min(duration, Math.max(1, spent));
    const typed = elements.input.value;
    let correct = 0;
    for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) correct++;
    const wpm = Math.round(correct / 5 / (elapsed / 60));
    const accuracy = attempted ? Math.round(accurateAttempts / attempted * 100) : 100;
    const left = Math.max(0, Math.ceil(duration - spent));
    elements.live.textContent = `${left}s · ${wpm} WPM · ${accuracy}% accuracy`;
    elements.warning.hidden = accuracy >= 50;
    return { wpm, accuracy, correct, typed: typed.length, attempted, elapsed };
  };
  const finish = () => {
    if (!active) return;
    stop(); elements.input.disabled = true;
    onFinish(update());
  };
  const start = () => {
    stop();
    const result = document.querySelector("#result-card");
    if (result?.open) result.close();
    const settings = getSettings();
    target = settings.passage.replace(/\s*\n\s*/g, " ");
    quoteBreaks = new Set();
    quoteAttributions = new Map();
    elements.text.replaceChildren();
    if (settings.mode === "quote" && target) quoteAttributions.set(target.length - 1, settings.attribution || "Unknown");
    duration = settings.duration; startedAt = 0;
    elements.input.disabled = false; elements.input.value = ""; mistakes = new Set();
    lastInputValue = ""; attempted = 0; accurateAttempts = 0;
    elements.warning.hidden = true;
    elements.live.textContent = `${duration}s · 0 WPM · 100% accuracy`;
    renderText();
    elements.input.blur(); void elements.stage.offsetWidth; elements.input.focus();
  };
  elements.input.addEventListener("input", () => {
    if (!target) return;
    if (elements.input.value.length > target.length) elements.input.value = elements.input.value.slice(0, target.length);
    const currentValue = elements.input.value;
    let prefix = 0;
    while (prefix < lastInputValue.length && prefix < currentValue.length && lastInputValue[prefix] === currentValue[prefix]) prefix++;
    let suffix = 0;
    while (suffix < lastInputValue.length - prefix && suffix < currentValue.length - prefix &&
      lastInputValue[lastInputValue.length - 1 - suffix] === currentValue[currentValue.length - 1 - suffix]) suffix++;
    const inserted = currentValue.slice(prefix, currentValue.length - suffix);
    for (let i = 0; i < inserted.length; i++) {
      attempted++;
      if (inserted[i] === target[prefix + i]) accurateAttempts++;
      else mistakes.add(prefix + i);
    }
    lastInputValue = currentValue;
    if (target.length - elements.input.value.length < 120) appendText();
    if (!active) {
      active = true; startedAt = performance.now();
      document.body.classList.add("typing-active");
      timer = setInterval(() => (performance.now() - startedAt >= duration * 1000 ? finish() : update()), 200);
    }
    renderText(); update();
  });
  elements.input.addEventListener("keydown", event => {
    if (event.key === "Enter") event.preventDefault();
    if (event.key === "Escape") start();
  });
  ["paste", "cut", "drop"].forEach(type => elements.input.addEventListener(type, event => event.preventDefault()));
  elements.input.addEventListener("click", () => { const n = elements.input.value.length; elements.input.setSelectionRange(n, n); });
  elements.restart.addEventListener("click", start);
  elements.next.addEventListener("click", start);
  elements.stage.addEventListener("click", () => { if (!elements.input.disabled) elements.input.focus(); });
  return { start, cancel: stop };
}





