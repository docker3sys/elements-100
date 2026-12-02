/* Менделеев 2.0: карточки, таблица Менделеева, викторина. Данные: window.CARDS, window.QUIZ */
(() => {
  "use strict";

  const cards = window.CARDS || [];
  const quizPool = window.QUIZ || [];
  const byZ = new Map(cards.map((c) => [c.atomicNumber, c]));

  const CAT_ORDER = [
    "Щелочной металл",
    "Щёлочноземельный металл",
    "Переходный металл",
    "Постпереходный металл",
    "Металлоид",
    "Неметалл",
    "Галоген",
    "Благородный газ",
    "Лантаноид",
    "Актиноид",
  ];

  const grid = document.getElementById("grid");
  const ptableEl = document.getElementById("ptable");
  const ptableWrap = document.getElementById("ptable-wrap");
  const search = document.getElementById("search");
  const sortSel = document.getElementById("sort");
  const filtersEl = document.getElementById("filters");
  const countEl = document.getElementById("count");
  const btnGrid = document.getElementById("view-grid");
  const btnTable = document.getElementById("view-table");
  const btnQuiz = document.getElementById("quiz-open");

  const state = { query: "", cats: new Set(), sort: "z", view: "grid" };

  const fmt = (k) =>
    k == null ? "—" : Math.round((k - 273.15) * 10) / 10 + " °C";
  const fmtN = (v, unit) => (v == null ? "—" : v + (unit ? " " + unit : ""));

  /* ---------- фильтры-чипы ---------- */
  const catCounts = {};
  for (const c of cards) catCounts[c.category] = (catCounts[c.category] || 0) + 1;
  const catsList = CAT_ORDER.filter((c) => catCounts[c])
    .concat(Object.keys(catCounts).filter((c) => !CAT_ORDER.includes(c)).sort());

  const allChip = document.createElement("button");
  allChip.className = "chip active";
  allChip.textContent = `Все (${cards.length})`;
  allChip.addEventListener("click", () => {
    state.cats.clear();
    renderFilters();
    renderAll();
  });
  filtersEl.appendChild(allChip);

  for (const cat of catsList) {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = `${cat} (${catCounts[cat]})`;
    chip.addEventListener("click", () => {
      if (state.cats.has(cat)) state.cats.delete(cat);
      else state.cats.add(cat);
      renderFilters();
      renderAll();
    });
    filtersEl.appendChild(chip);
  }

  function renderFilters() {
    const chips = filtersEl.querySelectorAll(".chip");
    chips[0].classList.toggle("active", state.cats.size === 0);
    for (let i = 1; i < chips.length; i++) {
      const cat = chips[i].textContent.replace(/\s*\(\d+\)$/, "");
      chips[i].classList.toggle("active", state.cats.has(cat));
    }
  }

  /* ---------- выборка ---------- */
  function matches(c) {
    if (state.cats.size && !state.cats.has(c.category)) return false;
    const q = state.query.trim().toLowerCase();
    if (!q) return true;
    return (
      String(c.atomicNumber).includes(q) ||
      c.symbol.toLowerCase().includes(q) ||
      c.nameEn.toLowerCase().includes(q) ||
      c.nameRu.toLowerCase().includes(q) ||
      (c.discoverer || "").toLowerCase().includes(q)
    );
  }

  function sorted(list) {
    const s = [...list];
    const val = (c) => c.meltingPointK == null ? Infinity : c.meltingPointK;
    if (state.sort === "mass") s.sort((a, b) => a.atomicMass - b.atomicMass);
    else if (state.sort === "density") s.sort((a, b) => (a.density ?? Infinity) - (b.density ?? Infinity));
    else if (state.sort === "melt") s.sort((a, b) => val(a) - val(b));
    else if (state.sort === "name") s.sort((a, b) => a.nameRu.localeCompare(b.nameRu, "ru"));
    else s.sort((a, b) => a.atomicNumber - b.atomicNumber);
    return s;
  }

  /* ---------- карточки ---------- */
  function renderGrid() {
    const list = sorted(cards.filter(matches));
    grid.innerHTML = "";
    countEl.textContent = `Показано элементов: ${list.length} из ${cards.length}`;

    if (!list.length) {
      const div = document.createElement("div");
      div.className = "empty";
      div.textContent = "Ничего не найдено — попробуйте изменить запрос или фильтры.";
      grid.appendChild(div);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const c of list) frag.appendChild(makeCard(c));
    grid.appendChild(frag);
  }

  function makeCard(c) {
    const art = document.createElement("article");
    art.className = "card";
    art.dataset.z = c.atomicNumber;
    art.style.setProperty("--cat", c.catColor || "var(--accent)");

    const media = document.createElement("div");
    media.className = "card-media";
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = `${c.nameRu} — фото/изображение`;
    img.src = c.image;
    img.addEventListener("error", () => { img.src = c.fallback; }, { once: true });
    const z = document.createElement("span");
    z.className = "card-z";
    z.textContent = c.atomicNumber;
    media.append(img, z);

    const body = document.createElement("div");
    body.className = "card-body";
    const sym = document.createElement("div");
    sym.className = "card-sym";
    sym.textContent = c.symbol;
    const ru = document.createElement("div");
    ru.className = "card-ru";
    ru.textContent = c.nameRu;
    const en = document.createElement("div");
    en.className = "card-en";
    en.textContent = c.nameEn;
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.dataset.cat = c.category;
    badge.textContent = c.category;
    body.append(sym, ru, en, badge);

    art.append(media, body);
    art.addEventListener("click", () => openModal(c));
    return art;
  }

  /* ---------- таблица Менделеева ---------- */
  const GROUPS = Array.from({ length: 18 }, (_, i) => i + 1);

  function renderTable() {
    ptableEl.innerHTML = "";
    countEl.textContent = "Таблица Менделеева — кликните по элементу";

    const t = document.createElement("div");
    t.className = "ptable";

    for (const g of GROUPS) {
      const h = document.createElement("div");
      h.className = "ptile-head";
      h.style.gridColumn = g;
      h.textContent = g;
      t.appendChild(h);
    }

    // f-блоки: ярлыки и элементы (58–71 → ряд 10, 90–100 → ряд 11)
    const lanth = cards.filter((c) => c.isF && c.atomicNumber <= 71);
    const acti = cards.filter((c) => c.isF && c.atomicNumber > 71);
    const fLabel = (row, text) => {
      const l = document.createElement("div");
      l.className = "frow-label";
      l.style.gridRow = row;
      l.style.gridColumn = 3;
      l.textContent = text;
      t.appendChild(l);
    };
    fLabel(10, "57–71");
    fLabel(11, "89–103");

    for (const c of cards) {
      if (c.isF) continue;
      const tile = makeTile(c, c.period + 1, c.group);
      t.appendChild(tile);
    }
    for (const c of lanth) t.appendChild(makeTile(c, 10, c.group));
    for (const c of acti) t.appendChild(makeTile(c, 11, c.group));

    ptableEl.appendChild(t);
    renderLegend();
  }

  function makeTile(c, row, col) {
    const d = document.createElement("div");
    d.className = "ptile";
    d.style.gridRow = row;
    d.style.gridColumn = col;
    d.style.setProperty("--cat", c.catColor || "var(--accent)");
    if (!matches(c)) d.classList.add("dim");

    const z = document.createElement("div");
    z.className = "t-z";
    z.textContent = c.atomicNumber;
    const sym = document.createElement("div");
    sym.className = "t-sym";
    sym.textContent = c.symbol;
    const ru = document.createElement("div");
    ru.className = "t-ru";
    ru.textContent = c.nameRu;
    d.append(z, sym, ru);
    if (c.atomicNumber === 57 || c.atomicNumber === 89) {
      const fn = document.createElement("div");
      fn.className = "ptile-fnote";
      fn.textContent = "*";
      d.appendChild(fn);
    }
    d.addEventListener("click", () => openModal(c));
    return d;
  }

  function renderLegend() {
    const legend = document.getElementById("legend");
    legend.innerHTML = "";
    for (const cat of catsList) {
      const s = document.createElement("span");
      const color = (cards.find((c) => c.category === cat) || {}).catColor;
      s.style.setProperty("--cat", color || "var(--border)");
      s.textContent = cat;
      legend.appendChild(s);
    }
  }

  /* ---------- модалка ---------- */
  const modal = document.getElementById("modal");
  const mImg = document.getElementById("m-img");
  const mCap = document.getElementById("m-cap");
  const mZ = document.getElementById("m-z");
  const mName = document.getElementById("m-name");
  const mCat = document.getElementById("m-cat");
  const mProps = document.getElementById("m-props");
  const mDisc = document.getElementById("m-disc");
  const mUses = document.getElementById("m-uses");
  const mFact = document.getElementById("m-fact");
  const mSource = document.getElementById("m-source");

  function openModal(c) {
    mImg.src = c.image;
    mImg.addEventListener("error", () => { mImg.src = c.fallback; }, { once: true });
    mCap.textContent = c.imageCaption || "";
    mZ.textContent = c.atomicNumber;
    mName.textContent = `${c.nameRu} (${c.nameEn}) · ${c.symbol}`;
    mCat.textContent = c.category;
    mCat.dataset.cat = c.category;
    mCat.style.setProperty("--cat", c.catColor || "var(--accent)");
    mDisc.textContent = c.discovery;
    mUses.textContent = c.uses;
    mFact.textContent = c.fact;

    const pos = [c.period, c.group, c.block].filter((x) => x != null).join(" · ");
    const y = c.discoveryYear;
    const yStr = y == null ? "—" : y < 0 ? "≈ " + Math.abs(y) + " г. до н.э." : String(y);
    const props = [
      ["Температура плавления", fmt(c.meltingPointK)],
      ["Температура кипения", fmt(c.boilingPointK)],
      ["Плотность", fmtN(c.density, "г/см³")],
      ["Электроотрицательность", fmtN(c.electronegativity)],
      ["Состояние при н.у.", c.phaseAtSTP || "—"],
      ["Период · Группа · Блок", pos || "—"],
      ["Первооткрыватель", c.discoverer || "—"],
      ["Год открытия", yStr],
    ];
    mProps.innerHTML = "";
    const hasProps = props.some((p) => p[1] && p[1] !== "—");
    if (!hasProps) {
      const w = document.createElement("div");
      w.className = "p wide";
      w.innerHTML = "<b>Физические свойства</b><span>данные загружаются…</span>";
      mProps.appendChild(w);
    } else {
      for (const [label, value] of props) {
        const d = document.createElement("div");
        d.className = "p";
        const b = document.createElement("b");
        b.textContent = label;
        const s = document.createElement("span");
        s.textContent = value;
        d.append(b, s);
        mProps.appendChild(d);
      }
    }
    const cfg = document.createElement("div");
    cfg.className = "p wide";
    const cb = document.createElement("b");
    cb.textContent = "Электронная конфигурация";
    const cs = document.createElement("span");
    cs.textContent = c.electronConfiguration || "—";
    cfg.append(cb, cs);
    mProps.appendChild(cfg);

    if (c.article || c.imagePage) {
      mSource.innerHTML =
        (c.article ? `Статья: <a href="${c.article}" target="_blank" rel="noopener">Wikipedia (EN)</a> · ` : "") +
        (c.imagePage ? `Фото: <a href="${c.imagePage}" target="_blank" rel="noopener">Wikimedia Commons</a>` : "") +
        "<br>Фото и тексты — из открытых источников (Wikipedia/Wikimedia); карточки переведены субагентами, свойства собраны ботами.";
    } else {
      mSource.textContent = "Изображение отсутствует — показана схематическая заглушка.";
    }

    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
    if (e.key === "Escape" && !quizEl.classList.contains("hidden")) closeQuiz();
  });

  /* ---------- викторина ---------- */
  const quizEl = document.getElementById("quiz");
  const quizBody = document.getElementById("quiz-body");
  let qState = null;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function openQuiz() {
    qState = null;
    quizEl.classList.remove("hidden");
    renderQuizStart();
    document.body.style.overflow = "hidden";
  }
  function closeQuiz() {
    quizEl.classList.add("hidden");
    document.body.style.overflow = "";
  }

  function renderQuizStart() {
    quizBody.innerHTML = "";
    const d = document.createElement("div");
    d.className = "quiz-start";
    const h = document.createElement("h2");
    h.textContent = "Викторина: угадай элемент";
    const p = document.createElement("p");
    p.textContent =
      `10 случайных вопросов из ${quizPool.length}: по фото, фактам, открытиям и символам. Правильный ответ — +1 очко.`;
    const btn = document.createElement("button");
    btn.className = "big-btn";
    btn.textContent = quizPool.length ? "Начать" : "Вопросы ещё готовятся";
    btn.disabled = !quizPool.length;
    btn.addEventListener("click", () => {
      qState = { qs: shuffle(quizPool).slice(0, Math.min(10, quizPool.length)), i: 0, score: 0 };
      renderQ();
    });
    d.append(h, p, btn);
    quizBody.appendChild(d);
  }

  function renderQ() {
    const q = qState.qs[qState.i];
    quizBody.innerHTML = "";
    const head = document.createElement("div");
    head.className = "q-head";
    head.innerHTML =
      `<span>Вопрос ${qState.i + 1} из ${qState.qs.length}</span><span class="q-score">Счёт: ${qState.score}</span>`;
    quizBody.appendChild(head);

    if (q.type === "photo") {
      const el = byZ.get(q.element);
      if (el) {
        const im = document.createElement("img");
        im.className = "q-photo";
        im.src = el.image;
        im.alt = "фото элемента";
        im.addEventListener("error", () => { im.src = el.fallback; }, { once: true });
        quizBody.appendChild(im);
      }
    }

    const qt = document.createElement("div");
    qt.className = "q-question";
    qt.textContent = q.question;
    quizBody.appendChild(qt);

    const opts = document.createElement("div");
    opts.className = "q-options";
    q.options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.className = "opt";
      b.textContent = opt;
      b.addEventListener("click", () => answer(i, q, opts));
      opts.appendChild(b);
    });
    quizBody.appendChild(opts);

    const expl = document.createElement("div");
    expl.className = "q-expl hidden";
    quizBody.appendChild(expl);

    const nextWrap = document.createElement("div");
    nextWrap.className = "q-next hidden";
    const nextBtn = document.createElement("button");
    nextBtn.className = "big-btn";
    nextBtn.textContent = "Дальше →";
    nextBtn.addEventListener("click", () => {
      qState.i += 1;
      if (qState.i >= qState.qs.length) renderResult();
      else renderQ();
    });
    nextWrap.appendChild(nextBtn);
    quizBody.appendChild(nextWrap);

    quizBody._q = { expl, nextWrap, nextBtn };
  }

  function answer(i, q, opts) {
    const holder = quizBody._q;
    const buttons = opts.querySelectorAll(".opt");
    buttons.forEach((b) => (b.disabled = true));
    if (i === q.answer) {
      buttons[i].classList.add("correct");
      qState.score += 1;
    } else {
      buttons[i].classList.add("wrong");
      buttons[q.answer].classList.add("correct");
    }
    holder.expl.textContent = q.explanation || "";
    holder.expl.classList.remove("hidden");
    holder.nextWrap.classList.remove("hidden");
    const sc = quizBody.querySelector(".q-score");
    if (sc) sc.textContent = `Счёт: ${qState.score}`;
  }

  function renderResult() {
    quizBody.innerHTML = "";
    const d = document.createElement("div");
    d.className = "q-result";
    const s = document.createElement("div");
    s.className = "score-big";
    s.textContent = `${qState.score} / ${qState.qs.length}`;
    const p = document.createElement("p");
    p.textContent =
      qState.score === qState.qs.length
        ? "Идеально! Вы — периодическая таблица во плоти. 🏆"
        : qState.score >= 7
          ? "Отличный результат! Вы знаете химию. ⚗️"
          : qState.score >= 4
            ? "Неплохо! Ещё разок — и будет идеал. 🔬"
            : "Менделеев бы расстроился… но попытка не пытка! 🧪";
    const btn = document.createElement("button");
    btn.className = "big-btn";
    btn.textContent = "Ещё раз";
    btn.addEventListener("click", () => {
      qState = { qs: shuffle(quizPool).slice(0, Math.min(10, quizPool.length)), i: 0, score: 0 };
      renderQ();
    });
    d.append(s, p, btn);
    quizBody.appendChild(d);
  }

  /* ---------- события ---------- */
  function renderAll() {
    if (state.view === "grid") renderGrid();
    else renderTable();
  }

  btnGrid.addEventListener("click", () => {
    state.view = "grid";
    btnGrid.classList.add("active");
    btnTable.classList.remove("active");
    grid.classList.remove("hidden");
    ptableWrap.classList.add("hidden");
    renderAll();
  });
  btnTable.addEventListener("click", () => {
    state.view = "table";
    btnTable.classList.add("active");
    btnGrid.classList.remove("active");
    grid.classList.add("hidden");
    ptableWrap.classList.remove("hidden");
    renderAll();
  });
  btnQuiz.addEventListener("click", openQuiz);
  document.getElementById("quiz-close").addEventListener("click", closeQuiz);

  search.addEventListener("input", () => {
    state.query = search.value;
    renderAll();
  });
  sortSel.addEventListener("change", () => {
    state.sort = sortSel.value;
    renderAll();
  });

  renderAll();
})();
