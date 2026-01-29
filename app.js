/**
 * =========================================================
 * API REST 2 — Clase GhibliAPI + UI con botones
 * Requisitos del PDF:
 * 1) Programar clase GhibliAPI que encapsule trabajo del endpoint /films y facilite:
 *    - Listar por consola títulos y director
 *    - Listar título y año
 *    - Prompt para ingresar año y mostrar películas del año
 *    - Listar título y descripción
 *    - Listar id
 *    Declarar async donde convenga
 * 2) Script que use la clase y disponibilice métodos mediante botones HTML
 *
 * Extras portafolio:
 * - Prompt modal propio (en vez de window.prompt)
 * - Cache interno (fetch solo primera vez)
 * - Loader/toasts/error states
 * =========================================================
 */

document.addEventListener("DOMContentLoaded", () => {
  /* -------------------------------------------------------
     Helpers DOM
  -------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);

  const els = {
    statusPill: $("#statusPill"),
    sourcePill: $("#sourcePill"),
    countPill: $("#countPill"),
    timePill: $("#timePill"),

    loader: $("#loader"),
    loaderText: $("#loaderText"),
    meterBar: $("#meterBar"),

    viewTitle: $("#viewTitle"),
    viewDesc: $("#viewDesc"),
    cards: $("#cards"),

    errorBox: $("#errorBox"),
    errorMsg: $("#errorMsg"),
    btnRetry: $("#btnRetry"),

    btnResetView: $("#btnResetView"),
    btnResetAll: $("#btnResetAll"),
    btnForceReload: $("#btnForceReload"),

    // Modal prompt
    yearModal: $("#yearModal"),
    yearInput: $("#yearInput"),
    yearErr: $("#yearErr"),
    modalOk: $("#modalOk"),
    modalCancel: $("#modalCancel"),
  };

  /* -------------------------------------------------------
     Toasts in-house
  -------------------------------------------------------- */
  function escapeHTML(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function toast({
    title = "Aviso",
    message = "",
    type = "info",
    timeout = 2600,
  }) {
    const wrap = document.getElementById("toasts");
    if (!wrap) return;

    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    el.setAttribute("role", "status");

    el.innerHTML = `
      <div class="toast__row">
        <div>
          <p class="toast__title">${escapeHTML(title)}</p>
          <p class="toast__msg">${escapeHTML(message)}</p>
        </div>
        <button class="toast__btn" type="button" aria-label="Cerrar alerta">Cerrar</button>
      </div>
    `;

    const close = () => {
      el.style.animation = "toastOut .16s ease forwards";
      window.setTimeout(() => el.remove(), 160);
    };

    el.querySelector(".toast__btn").addEventListener("click", close);
    wrap.appendChild(el);
    window.setTimeout(close, timeout);
  }

  /* -------------------------------------------------------
     HUD / Loader / Error
  -------------------------------------------------------- */
  const stateUI = {
    lastAction: null,
    isLoading: false,
    loaderTick: null,
    loaderStart: 0,
    lastSource: null,
    count: null,
    fetchedAt: null,
  };

  function setStatus(text) {
    els.statusPill.textContent = text;
  }

  function fmtTime(date) {
    if (!date) return "—";
    return date.toLocaleTimeString("es-CL", { hour12: false });
  }

  function updateHud() {
    els.sourcePill.textContent = `Fuente: ${stateUI.lastSource ?? "—"}`;
    els.countPill.textContent = `Películas: ${stateUI.count ?? "—"}`;
    els.timePill.textContent = `Cargado: ${fmtTime(stateUI.fetchedAt)}`;
  }

  function showLoader(label = "Cargando…") {
    stateUI.isLoading = true;
    els.loader.hidden = false;
    els.loaderText.textContent = label;

    stateUI.loaderStart = performance.now();

    // reinicia animación barra
    els.meterBar.style.animation = "none";
    void els.meterBar.offsetWidth;
    els.meterBar.style.animation = "";

    if (stateUI.loaderTick) window.clearInterval(stateUI.loaderTick);
    stateUI.loaderTick = window.setInterval(() => {
      const s = Math.floor((performance.now() - stateUI.loaderStart) / 1000);
      els.loaderText.textContent = `${label} · ${s}s`;
    }, 250);
  }

  function hideLoader() {
    stateUI.isLoading = false;
    els.loader.hidden = true;
    if (stateUI.loaderTick) window.clearInterval(stateUI.loaderTick);
    stateUI.loaderTick = null;
  }

  function showError(msg) {
    els.errorMsg.textContent = msg;
    els.errorBox.hidden = false;
  }

  function hideError() {
    els.errorBox.hidden = true;
    els.errorMsg.textContent = "—";
  }

  /* -------------------------------------------------------
     Prompt modal “cool” → devuelve Promise<string|null>
     (esto cumple “facilitar un prompt para ingresar un año”)
  -------------------------------------------------------- */
  function modalPromptYear() {
    return new Promise((resolve) => {
      // reset del modal
      els.yearErr.textContent = "";
      els.yearInput.value = "";
      els.yearInput.setAttribute("aria-invalid", "false");

      // abrir
      els.yearModal.hidden = false;
      els.yearModal.setAttribute("aria-hidden", "false");

      // focus al input
      window.setTimeout(() => els.yearInput.focus(), 0);

      const close = (value) => {
        els.yearModal.hidden = true;
        els.yearModal.setAttribute("aria-hidden", "true");
        cleanup();
        resolve(value);
      };

      const validate = () => {
        const y = els.yearInput.value.trim();
        const ok = /^\d{4}$/.test(y);
        if (!ok) {
          els.yearInput.setAttribute("aria-invalid", "true");
          els.yearErr.textContent = "Ingresa un año válido (4 dígitos).";
          return null;
        }
        return y;
      };

      const onOk = () => {
        const y = validate();
        if (y) close(y);
      };

      const onCancel = () => close(null);

      const onKey = (e) => {
        if (e.key === "Escape") onCancel();
        if (e.key === "Enter") onOk();
      };

      const onBackdrop = (e) => {
        const target = e.target;
        if (target && target.hasAttribute("data-close")) onCancel();
      };

      function cleanup() {
        els.modalOk.removeEventListener("click", onOk);
        els.modalCancel.removeEventListener("click", onCancel);
        document.removeEventListener("keydown", onKey);
        els.yearModal.removeEventListener("click", onBackdrop);
      }

      // listeners
      els.modalOk.addEventListener("click", onOk);
      els.modalCancel.addEventListener("click", onCancel);
      document.addEventListener("keydown", onKey);
      els.yearModal.addEventListener("click", onBackdrop);
    });
  }

  /* -------------------------------------------------------
     Clase GhibliAPI (encapsula endpoint + métodos)
  -------------------------------------------------------- */
  class GhibliAPI {
    constructor({ endpoint, promptYearFn } = {}) {
      this.endpoint = endpoint ?? "https://ghibliapi.vercel.app/films/";
      this.promptYearFn =
        promptYearFn ?? (async () => window.prompt("Ingresa un año (YYYY):"));
      this._films = null; // cache en instancia
      this._fetchedAt = null;
      this._inFlight = null; // evita doble fetch
      this._lastSource = null; // 'API' | 'CACHE'
    }

    get fetchedAt() {
      return this._fetchedAt;
    }
    get lastSource() {
      return this._lastSource;
    }

    clearCache() {
      this._films = null;
      this._fetchedAt = null;
      this._inFlight = null;
      this._lastSource = null;
    }

    // Trae films solo si no están cacheados
    async fetchFilmsOnce({ force = false } = {}) {
      if (!force && Array.isArray(this._films)) {
        this._lastSource = "CACHE";
        return this._films;
      }

      if (!force && this._inFlight) {
        this._lastSource = "API";
        return this._inFlight;
      }

      const p = (async () => {
        const res = await fetch(this.endpoint);
        if (!res.ok)
          throw new Error(`HTTP ${res.status}: no se pudo obtener films`);
        const data = await res.json();
        if (!Array.isArray(data))
          throw new Error("Respuesta inesperada: no llegó un arreglo");

        this._films = data;
        this._fetchedAt = new Date();
        this._lastSource = "API";
        return data;
      })();

      this._inFlight = p;

      try {
        return await p;
      } finally {
        this._inFlight = null;
      }
    }

    /* ===== Métodos pedidos (todos imprimen consola) ===== */

    async listTitlesAndDirectors() {
      const films = await this.fetchFilmsOnce();
      console.groupCollapsed(
        `[${this._lastSource}] títulos + director (${films.length})`,
      );
      console.table(
        films.map((f) => ({ title: f.title, director: f.director })),
      );
      console.groupEnd();
      return films.map((f) => ({
        title: f.title,
        director: f.director,
        id: f.id,
        year: f.release_date,
      }));
    }

    async listTitlesAndYears() {
      const films = await this.fetchFilmsOnce();
      console.groupCollapsed(
        `[${this._lastSource}] título + año (${films.length})`,
      );
      console.table(
        films.map((f) => ({ title: f.title, year: f.release_date })),
      );
      console.groupEnd();
      return films.map((f) => ({
        title: f.title,
        year: f.release_date,
        director: f.director,
        id: f.id,
      }));
    }

    async promptYearAndShowFilms() {
      const year = await this.promptYearFn();
      // si canceló
      if (!year) {
        console.log("Prompt cancelado (sin año).");
        return { year: null, items: [] };
      }

      const films = await this.fetchFilmsOnce();
      const items = films.filter(
        (f) => String(f.release_date) === String(year),
      );

      console.groupCollapsed(
        `[${this._lastSource}] films por año=${year} (${items.length})`,
      );
      console.table(
        items.map((f) => ({
          title: f.title,
          year: f.release_date,
          director: f.director,
        })),
      );
      console.groupEnd();

      return { year, items };
    }

    async listTitlesAndDescriptions() {
      const films = await this.fetchFilmsOnce();
      console.groupCollapsed(
        `[${this._lastSource}] título + descripción (${films.length})`,
      );
      console.table(
        films.map((f) => ({ title: f.title, description: f.description })),
      );
      console.groupEnd();
      return films.map((f) => ({
        title: f.title,
        description: f.description,
        director: f.director,
        year: f.release_date,
      }));
    }

    async listIds() {
      const films = await this.fetchFilmsOnce();
      console.groupCollapsed(`[${this._lastSource}] ids (${films.length})`);
      console.table(films.map((f) => ({ id: f.id, title: f.title })));
      console.groupEnd();
      return films.map((f) => ({
        id: f.id,
        title: f.title,
        year: f.release_date,
      }));
    }
  }

  /* -------------------------------------------------------
     Instancia de la clase con prompt modal in-house
  -------------------------------------------------------- */
  const api = new GhibliAPI({
    endpoint: "https://ghibliapi.vercel.app/films/",
    promptYearFn: modalPromptYear,
  });

  /* -------------------------------------------------------
     Render UI (cards)
  -------------------------------------------------------- */
  function setViewHeader(title, desc) {
    els.viewTitle.textContent = title;
    els.viewDesc.textContent = desc;
  }

  function renderEmpty(msgTitle, msgDesc) {
    els.cards.innerHTML = `
      <article class="empty">
        <p class="empty__title">${escapeHTML(msgTitle)}</p>
        <p class="empty__desc">${escapeHTML(msgDesc)}</p>
      </article>
    `;
  }

  function renderItems(items, mode) {
    // mode afecta cómo renderizamos (director/year/desc/id)
    const html = items
      .map((it, i) => {
        const delay = Math.min(220, i * 14);

        if (mode === "director") {
          return `
          <article class="item" style="animation-delay:${delay}ms">
            <h3 class="item__title">${escapeHTML(it.title)}</h3>
            <p class="item__meta"><strong>Director:</strong> ${escapeHTML(it.director)}</p>
            <p class="item__mono">Año: ${escapeHTML(it.year)} · ID: ${escapeHTML(it.id)}</p>
          </article>
        `;
        }

        if (mode === "year") {
          return `
          <article class="item" style="animation-delay:${delay}ms">
            <h3 class="item__title">${escapeHTML(it.title)}</h3>
            <p class="item__meta"><strong>Año:</strong> ${escapeHTML(it.year)}</p>
            <p class="item__mono">Director: ${escapeHTML(it.director)} · ID: ${escapeHTML(it.id)}</p>
          </article>
        `;
        }

        if (mode === "desc") {
          const full = String(it.description ?? "");
          const short = full.slice(0, 180);
          const hasMore = full.length > 180;

          return `
          <article class="item" style="animation-delay:${delay}ms" data-desc-card="1">
            <h3 class="item__title">${escapeHTML(it.title)}</h3>
            <p class="item__meta"><strong>Descripción:</strong></p>
            <p class="item__desc" data-desc="short">${escapeHTML(short)}${hasMore ? "…" : ""}</p>
            <p class="item__desc" data-desc="full" hidden>${escapeHTML(full)}</p>
            ${hasMore ? `<button class="item__more" type="button" data-toggle-desc="1">Ver más <span aria-hidden="true">↗</span></button>` : ""}
            <p class="item__mono">Director: ${escapeHTML(it.director)} · Año: ${escapeHTML(it.year)}</p>
          </article>
        `;
        }

        // id
        return `
        <article class="item" style="animation-delay:${delay}ms">
          <h3 class="item__title">ID</h3>
          <p class="item__mono">${escapeHTML(it.id)}</p>
          <p class="item__meta"><strong>Título:</strong> ${escapeHTML(it.title)}</p>
          ${it.year ? `<p class="item__mono">Año: ${escapeHTML(it.year)}</p>` : ""}
        </article>
      `;
      })
      .join("");

    els.cards.innerHTML = html || "";
  }

  // Delegación: ver más / ver menos
  els.cards.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-toggle-desc]");
    if (!btn) return;

    const card = btn.closest("[data-desc-card]");
    if (!card) return;

    const shortEl = card.querySelector('[data-desc="short"]');
    const fullEl = card.querySelector('[data-desc="full"]');

    const isFull = !fullEl.hidden;
    fullEl.hidden = isFull;
    shortEl.hidden = !isFull;

    btn.innerHTML = isFull
      ? `Ver más <span aria-hidden="true">↗</span>`
      : `Ver menos <span aria-hidden="true">↙</span>`;
  });

  /* -------------------------------------------------------
     Ejecutar acción: llama método de clase + render + toasts
  -------------------------------------------------------- */
  async function runAction(action) {
    if (stateUI.isLoading) {
      toast({ title: "Espera", message: "Aún estoy cargando…", type: "info" });
      return;
    }

    hideError();
    stateUI.lastAction = action;

    try {
      showLoader("Cargando… consultando API");
      setStatus("Cargando…");

      let result;

      if (action === "titlesDirectors") {
        result = await api.listTitlesAndDirectors();
        setViewHeader("Títulos + Director", "Listado por consola y UI.");
        renderItems(result, "director");
      }

      if (action === "titlesYears") {
        result = await api.listTitlesAndYears();
        setViewHeader(
          "Título + Año",
          "Listado por consola y UI (release_date).",
        );
        renderItems(result, "year");
      }

      if (action === "byYearPrompt") {
        hideLoader();
        setStatus("Prompt año…");
        const res = await api.promptYearAndShowFilms();
        showLoader("Procesando…");
        result = res;

        if (!res.year) {
          setViewHeader("Buscar por Año", "Prompt cancelado.");
          renderEmpty("Cancelado", "No se ingresó año.");
          toast({
            title: "Cancelado",
            message: "No se ingresó año.",
            type: "info",
          });
        } else if (res.items.length === 0) {
          setViewHeader("Buscar por Año", `Año: ${res.year}`);
          renderEmpty(
            "Sin resultados",
            `No hay películas del año ${res.year}.`,
          );
          toast({
            title: "Sin resultados",
            message: `Año ${res.year}: 0 películas.`,
            type: "info",
          });
        } else {
          setViewHeader(
            "Buscar por Año",
            `Año: ${res.year} (resultados: ${res.items.length})`,
          );
          // Reusamos modo year porque muestra título + año + director
          const uiItems = res.items.map((f) => ({
            title: f.title,
            year: f.release_date,
            director: f.director,
            id: f.id,
          }));
          renderItems(uiItems, "year");
          toast({
            title: "Listo",
            message: `Encontradas ${res.items.length} películas del ${res.year}.`,
            type: "ok",
          });
        }
      }

      if (action === "titlesDescriptions") {
        result = await api.listTitlesAndDescriptions();
        setViewHeader("Título + Descripción", "Listado por consola y UI.");
        renderItems(result, "desc");
      }

      if (action === "ids") {
        result = await api.listIds();
        setViewHeader("IDs", "Listado de IDs por consola y UI.");
        renderItems(result, "id");
      }

      // HUD desde la clase
      stateUI.lastSource = api.lastSource;
      stateUI.fetchedAt = api.fetchedAt;
      stateUI.count = api._films?.length ?? null; // cache interno; aquí solo para HUD
      updateHud();

      toast({
        title: "Acción ejecutada",
        message: `Método: ${action} · Fuente: ${api.lastSource ?? "—"}`,
        type: "ok",
      });

      setStatus("Listo");
    } catch (err) {
      console.error(err);
      showError(err.message || "Error inesperado.");
      renderEmpty("Error", "No se pudo obtener información desde la API.");
      toast({
        title: "Error",
        message: "Falló la consulta. Reintenta.",
        type: "bad",
        timeout: 3200,
      });
      setStatus("Error");
    } finally {
      hideLoader();
      updateHud();
    }
  }

  /* -------------------------------------------------------
     Eventos: botones data-action
  -------------------------------------------------------- */
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    runAction(btn.getAttribute("data-action"));
  });

  // Reintentar
  els.btnRetry.addEventListener("click", () => {
    hideError();
    if (stateUI.lastAction) runAction(stateUI.lastAction);
    else
      toast({
        title: "Tip",
        message: "Ejecuta una acción primero.",
        type: "info",
      });
  });

  // Reset vista
  function resetView() {
    hideError();
    els.viewTitle.textContent = "Salida";
    els.viewDesc.textContent = "Presiona un botón para ejecutar un método.";
    renderEmpty(
      "Sin datos todavía",
      "Ejecuta un método para ver resultados y logs.",
    );
    setStatus("Listo");
  }

  // Reset todo (UI + cache clase)
  function resetAll() {
    resetView();
    api.clearCache();
    stateUI.lastSource = null;
    stateUI.fetchedAt = null;
    stateUI.count = null;
    updateHud();
  }

  els.btnResetView.addEventListener("click", () => {
    resetView();
    toast({ title: "Reiniciado", message: "Vista limpiada.", type: "info" });
  });

  els.btnResetAll.addEventListener("click", () => {
    resetAll();
    toast({
      title: "Todo reiniciado",
      message: "Cache limpiado.",
      type: "info",
    });
  });

  // Forzar recarga
  els.btnForceReload.addEventListener("click", async () => {
    if (stateUI.isLoading) return;
    try {
      showLoader("Forzando recarga…");
      setStatus("Cargando…");
      await api.fetchFilmsOnce({ force: true });
      stateUI.lastSource = api.lastSource;
      stateUI.fetchedAt = api.fetchedAt;
      stateUI.count = api._films?.length ?? null;
      updateHud();
      toast({
        title: "Recargado",
        message: "Se consultó la API nuevamente.",
        type: "ok",
      });
      setStatus("Listo");
      // Si había una acción previa, la re-ejecutamos para refrescar UI
      if (stateUI.lastAction) runAction(stateUI.lastAction);
    } catch (err) {
      console.error(err);
      showError(err.message || "Error inesperado.");
      toast({ title: "Error", message: "No se pudo recargar.", type: "bad" });
      setStatus("Error");
    } finally {
      hideLoader();
      updateHud();
    }
  });

  /* Init */
  resetView();
  updateHud();
  console.log(
    "GhibliAPI Console Kit listo. Usa los botones y revisa la consola.",
  );
});
