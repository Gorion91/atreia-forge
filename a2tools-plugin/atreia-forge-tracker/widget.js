// Floating HUD Overlay Widget for Atreia Forge Crafting Tracker
(() => {
  const card = document.getElementById("hudCard");
  const $title = document.getElementById("hudTitle");
  const $meta = document.getElementById("hudMeta");
  const $scope = document.getElementById("hudScope");
  const $ready = document.getElementById("hudReady");
  const $items = document.getElementById("hudItems");

  let locked = false;
  let pinned = false;
  let editing = false;
  let lastAreaJson = "";
  const isHeld = () => (locked || pinned) && !editing;

  function reportArea() {
    if (!card || !a2.widget) return;
    const r = card.getBoundingClientRect();
    const box = {
      x: Math.floor(r.left),
      y: Math.floor(r.top),
      width: Math.ceil(r.width),
      height: Math.ceil(r.height),
    };
    const areas = isHeld() ? [] : [box];
    const json = JSON.stringify(areas);
    if (json === lastAreaJson) return;
    lastAreaJson = json;
    if (typeof a2.widget.areas === "function") {
      a2.widget.areas(areas).catch(() => {});
    } else if (typeof a2.widget.area === "function" && areas.length > 0) {
      a2.widget.area(box).catch(() => {});
    }
  }

  function renderHud(d) {
    if (!d) return;
    $title.textContent = d.title || "Atreia Forge";
    $meta.textContent = `${d.completedCount ?? 0}/${d.totalCount ?? 0}`;
    $scope.textContent = d.scope || "";
    $ready.hidden = !d.allReady;
    pinned = d.lock === true;
    document.body.classList.toggle("locked", isHeld());

    const list = Array.isArray(d.items) ? d.items : [];
    if (list.length === 0) {
      const li = document.createElement("li");
      li.className = "hud-scope";
      li.textContent = d.allReady ? "Quota completa!" : "Incolla un codice AFT1 nel pannello.";
      $items.replaceChildren(li);
    } else {
      $items.replaceChildren(
        ...list.map((it) => {
          const li = document.createElement("li");
          li.className = `hud-row src-${it.source || "drop"}${it.done ? " done" : ""}`;

          const top = document.createElement("div");
          top.className = "hud-row-top";
          const name = document.createElement("span");
          name.className = "hud-name";
          name.textContent = it.done ? `✓ ${it.name}` : it.name;
          const num = document.createElement("span");
          num.className = "hud-num";
          num.textContent = `${it.current}/${it.targetQty}`;
          top.append(name, num);

          const bar = document.createElement("div");
          bar.className = "hud-bar";
          const fill = document.createElement("i");
          fill.style.width = `${Math.round(Math.max(0, Math.min(1, Number(it.ratio) || 0)) * 100)}%`;
          bar.append(fill);

          li.append(top, bar);
          return li;
        })
      );
    }

    reportArea();
  }

  // 4px drag threshold (matches official A2Tools widget convention)
  const DRAG_PX = 4;
  let press = null;
  document.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || isHeld()) return;
    e.preventDefault();
    press = { x: e.screenX, y: e.screenY };
  });
  document.addEventListener("mousemove", (e) => {
    if (!press) return;
    if (!(e.buttons & 1)) {
      press = null;
      return;
    }
    if (Math.abs(e.screenX - press.x) + Math.abs(e.screenY - press.y) >= DRAG_PX) {
      press = null;
      a2.widget.drag().catch(() => {});
    }
  });
  document.addEventListener("mouseup", () => {
    press = null;
  });

  a2.on("widget", renderHud);
  a2.on("locked", (on) => {
    locked = !!on;
    document.body.classList.toggle("locked", isHeld());
    reportArea();
  });
  a2.on("layout", (d) => {
    editing = !!d?.editing;
    document.body.classList.toggle("locked", isHeld());
    reportArea();
  });

  a2.ready();
  a2.widget.post({ hello: true }).catch(() => {});
})();
