// Atreia Forge Crafting Tracker — Main A2Tools Plugin Controller
(() => {
  const L = globalThis.ATREIA_TRACKER_LOGIC;
  const ITEMS_DB = globalThis.ATREIA_ITEMS_BY_GID || {};

  const STATE_KEY = "atreia-forge-state-v1";
  const WIDGET_NAME = "tracker";

  let characterName = "";
  let characterMeta = "";
  let inventoryStacks = [];
  let hasInventorySnapshot = false;
  let hudOpen = false;
  let hudLocked = false;

  const state = {
    targetCode: "",
    targetList: null,
    scope: "all", // "all" | "bag" | "session"
    filters: {
      showGather: true,
      showDrop: true,
      showVendor: false,
      hideCompleted: false,
    },
    sessionGained: {},
    notifiedDone: {},
    notifiedAllReady: false,
    recentCredits: [],
    activityLog: [],
  };

  // DOM references
  const $charMeta = document.getElementById("charMeta");
  const $targetInput = document.getElementById("targetCodeInput");
  const $applyBtn = document.getElementById("applyTargetBtn");
  const $clearBtn = document.getElementById("clearTargetBtn");
  const $importErr = document.getElementById("importError");
  const $listTitle = document.getElementById("listTitle");
  const $listProgress = document.getElementById("listProgress");
  const $invStatus = document.getElementById("invStatus");
  const $readyBanner = document.getElementById("readyBanner");
  const $materialList = document.getElementById("materialList");
  const $activityFeed = document.getElementById("activityFeed");
  const $exportInvBtn = document.getElementById("exportInvBtn");
  const $copyFeedback = document.getElementById("copyFeedback");
  const $toggleHudBtn = document.getElementById("toggleHudBtn");
  const $lockHudBtn = document.getElementById("lockHudBtn");
  const $resetSessionBtn = document.getElementById("resetSessionBtn");
  const $fltGather = document.getElementById("fltGather");
  const $fltDrop = document.getElementById("fltDrop");
  const $fltVendor = document.getElementById("fltVendor");
  const $fltHideDone = document.getElementById("fltHideDone");
  const $modeBtns = Array.from(document.querySelectorAll(".mode-btn"));

  let saveTimer = null;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      a2.storage
        .set(STATE_KEY, {
          targetCode: state.targetCode,
          scope: state.scope,
          filters: state.filters,
          sessionGained: state.sessionGained,
          hudOpen,
          hudLocked,
        })
        .catch(() => {});
    }, 350);
  }

  function currentInvByItem() {
    return L.aggregateInventoryStacks(
      inventoryStacks,
      ITEMS_DB,
      state.targetList ? state.targetList.targets : []
    );
  }

  function scopeLabel(scope) {
    if (scope === "bag") return "SOLO BAG";
    if (scope === "session") return "EX-NOVO (0)";
    return "BAG + STORAGE";
  }

  function checkAndFireAlerts(progress) {
    if (!state.targetList) return;

    for (const row of progress.rows) {
      if (row.done && !state.notifiedDone[row.id]) {
        state.notifiedDone[row.id] = true;
        a2.notify(`Quota raggiunta: ${row.name} (${row.current}/${row.targetQty})`);
      } else if (!row.done && state.notifiedDone[row.id]) {
        delete state.notifiedDone[row.id];
      }
    }

    if (progress.allReady && !state.notifiedAllReady) {
      state.notifiedAllReady = true;
      a2.notify(`Pronto a craftare! ${state.targetList.name} completata.`);
    } else if (!progress.allReady) {
      state.notifiedAllReady = false;
    }
  }

  function pushHudUpdate(progress) {
    if (!hudOpen) return;
    const payload = {
      title: state.targetList ? state.targetList.name : "Atreia Forge",
      scope: scopeLabel(state.scope),
      completedCount: progress.completedCount,
      totalCount: progress.totalCount,
      allReady: progress.allReady,
      lock: hudLocked,
      items: progress.visibleRows.slice(0, 12).map((r) => ({
        name: r.name,
        source: r.source,
        current: r.current,
        targetQty: r.targetQty,
        ratio: r.ratio,
        done: r.done,
      })),
    };
    a2.widgets.send(WIDGET_NAME, payload).catch(() => {});
  }

  function render(allowAlerts) {
    // Update mode & filter controls
    for (const btn of $modeBtns) {
      btn.classList.toggle("active", btn.dataset.scope === state.scope);
    }
    $fltGather.checked = !!state.filters.showGather;
    $fltDrop.checked = !!state.filters.showDrop;
    $fltVendor.checked = !!state.filters.showVendor;
    $fltHideDone.checked = !!state.filters.hideCompleted;
    $clearBtn.hidden = !state.targetList;
    $toggleHudBtn.textContent = hudOpen ? "HUD On" : "HUD Off";
    $lockHudBtn.textContent = hudLocked ? "🔒" : "🔓";
    $invStatus.textContent = hasInventorySnapshot
      ? `Synced (${inventoryStacks.length} stacks)`
      : "Live gather/drop";

    const invByItem = currentInvByItem();
    const progress = L.computeProgress(
      state.targetList,
      invByItem,
      state.sessionGained,
      state.scope,
      state.filters
    );

    if (allowAlerts) {
      checkAndFireAlerts(progress);
    }

    $listTitle.textContent = state.targetList
      ? `${state.targetList.name} (${state.targetList.mode})`
      : "No target list loaded";
    $listProgress.textContent = `${progress.completedCount}/${progress.totalCount}`;
    $readyBanner.hidden = !progress.allReady;

    if (!state.targetList) {
      const li = document.createElement("li");
      li.className = "activity-empty";
      li.textContent = "Copia un codice AFT1:... da Atreia Forge e incollalo qui sopra.";
      $materialList.replaceChildren(li);
    } else if (progress.visibleRows.length === 0) {
      const li = document.createElement("li");
      li.className = "activity-empty";
      li.textContent = progress.allReady
        ? "Tutti i materiali filtrati sono completi!"
        : "Nessun materiale corrisponde ai filtri attivi.";
      $materialList.replaceChildren(li);
    } else {
      $materialList.replaceChildren(
        ...progress.visibleRows.map((row) => {
          const li = document.createElement("li");
          li.className = `mat-row${row.done ? " done" : ""}`;

          const top = document.createElement("div");
          top.className = "mat-top";

          const left = document.createElement("div");
          left.className = "mat-name-wrap";
          const tag = document.createElement("span");
          tag.className = `src-tag src-${row.source}`;
          tag.textContent = row.source;
          const name = document.createElement("span");
          name.className = "mat-name";
          name.textContent = row.name;
          left.append(tag, name);

          const nums = document.createElement("span");
          nums.className = "mat-nums";
          nums.textContent = `${row.current} / ${row.targetQty}`;

          top.append(left, nums);

          const bar = document.createElement("div");
          bar.className = "bar";
          const fill = document.createElement("i");
          fill.style.width = `${Math.round(row.ratio * 100)}%`;
          bar.append(fill);

          const sub = document.createElement("div");
          sub.className = "mat-sub";
          const detail = document.createElement("span");
          if (state.scope === "session") {
            detail.textContent = `Sessione: +${row.session} (Borsa ${row.bag}, Storage ${row.storageTotal})`;
          } else if (state.scope === "bag") {
            detail.textContent = `Borsa: ${row.bag} · Storage ignorato (${row.storageTotal})`;
          } else {
            detail.textContent = `Borsa: ${row.bag} · Ware: ${row.warehouse} · Server: ${row.server}`;
          }
          const rem = document.createElement("span");
          rem.textContent = row.done ? "✓ OK" : `-${row.remaining}`;
          sub.append(detail, rem);

          li.append(top, bar, sub);
          return li;
        })
      );
    }

    // Activity feed
    if (state.activityLog.length === 0) {
      const li = document.createElement("li");
      li.className = "activity-empty";
      li.textContent = "In attesa di gathering o drop…";
      $activityFeed.replaceChildren(li);
    } else {
      $activityFeed.replaceChildren(
        ...state.activityLog.slice(0, 8).map((ev) => {
          const li = document.createElement("li");
          const left = document.createElement("span");
          const label = ev.extraLabel ? ` (${ev.origin} ${ev.extraLabel})` : ` (${ev.origin})`;
          left.textContent = `+${ev.qty} ${ev.name}${label}`;
          const right = document.createElement("span");
          right.className = "char-meta";
          const dt = new Date(ev.at);
          right.textContent = `${String(dt.getHours()).padStart(2, "0")}:${String(
            dt.getMinutes()
          ).padStart(2, "0")}`;
          li.append(left, right);
          return li;
        })
      );
    }

    pushHudUpdate(progress);
  }

  function applyTargetCode(raw, resetAlerts) {
    $importErr.hidden = true;
    try {
      const decoded = L.decodeTargetCode(raw);
      state.targetCode = decoded.rawCode;
      state.targetList = decoded;
      $targetInput.value = decoded.rawCode;

      if (resetAlerts) {
        // Pre-seed already-satisfied items so loading doesn't spam toasts for what you already own
        const initialProgress = L.computeProgress(
          decoded,
          currentInvByItem(),
          state.sessionGained,
          state.scope,
          state.filters
        );
        state.notifiedDone = {};
        for (const r of initialProgress.rows) {
          if (r.done) state.notifiedDone[r.id] = true;
        }
        state.notifiedAllReady = initialProgress.allReady;
      }

      scheduleSave();
      render(false);
    } catch {
      $importErr.textContent = "Codice AFT1:... non valido o incompleto.";
      $importErr.hidden = false;
    }
  }

  // UI listeners
  $applyBtn.addEventListener("click", () => applyTargetCode($targetInput.value, true));
  $targetInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyTargetCode($targetInput.value, true);
  });

  $clearBtn.addEventListener("click", () => {
    state.targetCode = "";
    state.targetList = null;
    state.notifiedDone = {};
    state.notifiedAllReady = false;
    $targetInput.value = "";
    scheduleSave();
    render(false);
  });

  for (const btn of $modeBtns) {
    btn.addEventListener("click", () => {
      state.scope = btn.dataset.scope;
      // Refresh notification baselines when manually changing scope
      const p = L.computeProgress(
        state.targetList,
        currentInvByItem(),
        state.sessionGained,
        state.scope,
        state.filters
      );
      state.notifiedDone = {};
      for (const r of p.rows) if (r.done) state.notifiedDone[r.id] = true;
      state.notifiedAllReady = p.allReady;
      scheduleSave();
      render(false);
    });
  }

  const syncFilters = () => {
    state.filters = {
      showGather: $fltGather.checked,
      showDrop: $fltDrop.checked,
      showVendor: $fltVendor.checked,
      hideCompleted: $fltHideDone.checked,
    };
    scheduleSave();
    render(false);
  };
  $fltGather.addEventListener("change", syncFilters);
  $fltDrop.addEventListener("change", syncFilters);
  $fltVendor.addEventListener("change", syncFilters);
  $fltHideDone.addEventListener("change", syncFilters);

  $resetSessionBtn.addEventListener("click", () => {
    state.sessionGained = {};
    state.activityLog = [];
    state.notifiedDone = {};
    state.notifiedAllReady = false;
    scheduleSave();
    render(false);
  });

  $toggleHudBtn.addEventListener("click", async () => {
    if (hudOpen) {
      hudOpen = false;
      await a2.widgets.close(WIDGET_NAME).catch(() => {});
    } else {
      hudOpen = true;
      await a2.widgets.open(WIDGET_NAME, { width: 270, height: 340 }).catch(() => {});
    }
    scheduleSave();
    render(false);
  });

  $lockHudBtn.addEventListener("click", () => {
    hudLocked = !hudLocked;
    scheduleSave();
    render(false);
  });

  $exportInvBtn.addEventListener("click", async () => {
    const invByItem = currentInvByItem();
    const allIds = new Set([
      ...Object.keys(invByItem),
      ...Object.keys(state.sessionGained),
    ]);
    const rows = [];
    for (const id of allIds) {
      const inv = invByItem[id] || { bag: 0, warehouse: 0, server: 0 };
      rows.push({
        id,
        bag: inv.bag,
        storage: inv.warehouse + inv.server,
        session: state.sessionGained[id] || 0,
      });
    }

    const code = L.encodeInventoryCode({
      characterName: characterName || "Daeva",
      scope: state.scope,
      rows,
    });

    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }

    $copyFeedback.textContent = `Copiato codice AFI1 (${rows.length} materiali) — incollalo in Atreia Forge!`;
    $copyFeedback.hidden = false;
    setTimeout(() => {
      $copyFeedback.hidden = true;
    }, 3500);
  });

  // A2Tools SDK events
  a2.on("character", (c) => {
    if (!c) return;
    if (c.name) {
      characterName = c.name;
      characterMeta = `${c.name}${c.class ? ` · ${c.class}` : ""}${c.level ? ` Lv.${c.level}` : ""}`;
      $charMeta.textContent = characterMeta;
    }
    if (Array.isArray(c.inventory)) {
      inventoryStacks = c.inventory;
      hasInventorySnapshot = true;
      render(true);
    }
  });

  a2.on("loot", (ev) => {
    const gains = L.processLootEvent(
      ev,
      state,
      ITEMS_DB,
      state.targetList ? state.targetList.targets : []
    );
    if (gains.length > 0) {
      state.activityLog = [...gains.reverse(), ...state.activityLog].slice(0, 20);
      scheduleSave();
      render(true);
    }
  });

  a2.on("widget-message", (msg) => {
    if (msg && msg.name === WIDGET_NAME && msg.data && msg.data.hello) {
      const progress = L.computeProgress(
        state.targetList,
        currentInvByItem(),
        state.sessionGained,
        state.scope,
        state.filters
      );
      pushHudUpdate(progress);
    }
  });

  // Hydrate saved state then signal ready
  a2.storage
    .get(STATE_KEY)
    .then(async (saved) => {
      if (saved && typeof saved === "object") {
        if (saved.scope) state.scope = saved.scope;
        if (saved.filters) state.filters = { ...state.filters, ...saved.filters };
        if (saved.sessionGained) state.sessionGained = saved.sessionGained;
        hudLocked = !!saved.hudLocked;
        if (saved.targetCode) {
          applyTargetCode(saved.targetCode, true);
        }
        if (saved.hudOpen) {
          hudOpen = true;
          await a2.widgets.open(WIDGET_NAME, { width: 270, height: 340 }).catch(() => {});
        }
      }
    })
    .catch(() => {})
    .finally(() => {
      render(false);
      a2.ready();
    });
})();
