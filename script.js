/* Vidimus — site in de huisstijl van de app. Geen frameworks, geen tracking. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 16/11: Engelse pagina's aan de root (lang="en") krijgen Engelse teksten in de demo; Nederlands blijft ongewijzigd
  const EN = /^en\b/i.test(document.documentElement.lang || "");
  const KOPIEER = EN ? "click to copy the full hash" : "klik om de volledige hash te kopiëren";

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  /* ── hash die vastklikt: teken voor teken, zoals de hash-plate in de app ── */
  const lockTimers = new WeakMap();
  function lockHash(el, hex, stepMs = 7) {
    el.dataset.copy = hex;
    el.title = KOPIEER;
    if (reduceMotion) { el.textContent = hex; return; }
    clearTimeout(lockTimers.get(el));
    el.replaceChildren(...[...hex].map((ch) => { const i = document.createElement("i"); i.textContent = ch; return i; }));
    const spans = $$("i", el);
    let k = 0;
    (function tick() {
      for (let n = 0; n < 2 && k < spans.length; n++) spans[k++].classList.add("on");
      if (k < spans.length) lockTimers.set(el, setTimeout(tick, stepMs));
    })();
  }

  /* ── hash-regen op canvas (held): inkt op 8 % over de lichte achtergrond ── */
  const canvas = $("#hashrain");
  if (canvas && !reduceMotion) {
    const ctx = canvas.getContext("2d");
    const HEX = "0123456789abcdef";
    const TRAIL = 14;
    let cols = [], fs = 14, W = 0, H = 0, dpr = 1;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      const r = canvas.parentElement.getBoundingClientRect();
      W = canvas.width = Math.round(r.width * dpr);
      H = canvas.height = Math.round(r.height * dpr);
      fs = Math.max(11, Math.min(15, r.width / 90)) * dpr;
      const n = Math.floor(W / (fs * 1.9));
      cols = [...Array(n)].map((_, i) => ({ x: i * fs * 1.9 + fs, y: Math.random() * H, v: 0.35 + Math.random() * 0.9, glyphs: [...Array(TRAIL)].map(() => HEX[(Math.random() * 16) | 0]) }));
      ctx.font = `${fs}px "JetBrains Mono", monospace`;
    }
    size();
    addEventListener("resize", size, { passive: true });
    let last = 0;
    (function rain(t) {
      requestAnimationFrame(rain);
      if (t - last < 50) return; // ~20 fps volstaat, spaart batterij
      last = t;
      ctx.clearRect(0, 0, W, H);
      const step = fs * 1.25;
      cols.forEach((c) => {
        c.glyphs.pop(); c.glyphs.unshift(HEX[(Math.random() * 16) | 0]);
        for (let i = 0; i < TRAIL; i++) {
          const y = c.y - i * step;
          if (y < -fs || y > H + fs) continue;
          const a = 0.08 * (1 - i / TRAIL);
          ctx.fillStyle = i === 0 && Math.random() < 0.02 ? `rgba(36, 56, 214,${Math.max(a, 0.22)})` : `rgba(11,15,23,${a})`;
          ctx.fillText(c.glyphs[i], c.x, y);
        }
        c.y += c.v * step;
        if (c.y - TRAIL * step > H) c.y = -fs;
      });
    })(0);
  }

  /* ── tickerband: live ankers ─────────────────────────────────
     Contract: GET https://app.vidimus.be/public/ticker → JSON
       [ { kind: "CMR", plaats: "Antwerpen", tijd: "2026-09-05T14:32:07Z" | "14:32:07", hash: "<hex>" }, … ]
       (een object met een veld `items` of `ankers` dat zo'n array bevat, mag ook)
     Geen antwoord, fout of leeg → 8 voorbeeldrijen, class "demo", label "voorbeeld". */
  const track = $("#anchorTrack");
  if (track) {
    const ENDPOINT = "https://app.vidimus.be/public/ticker";
    const MAX_ROWS = 12, TIMEOUT_MS = 4000, REFRESH_MS = 90000, PX_PER_S = 48;
    const SAMPLE = EN ? [
      { kind: "CMR", plaats: "Antwerp", tijd: "14:32:07", hash: "3f9a" },
      { kind: "PHOTO", plaats: "Zeebrugge", tijd: "14:29:51", hash: "b81c" },
      { kind: "HANDOVER", plaats: "Ghent", tijd: "14:21:18", hash: "07d4" },
      { kind: "CMR", plaats: "Antwerp", tijd: "14:12:40", hash: "e5a2" },
      { kind: "SENSOR", plaats: "Liège", tijd: "14:00:03", hash: "9c1b" },
      { kind: "CMR", plaats: "Genk", tijd: "13:47:26", hash: "42f7" },
      { kind: "PHOTO", plaats: "Antwerp", tijd: "13:38:09", hash: "d6e0" },
      { kind: "CMR", plaats: "Roeselare", tijd: "13:31:55", hash: "1a8f" },
    ] : [
      { kind: "CMR", plaats: "Antwerpen", tijd: "14:32:07", hash: "3f9a" },
      { kind: "FOTO", plaats: "Zeebrugge", tijd: "14:29:51", hash: "b81c" },
      { kind: "OVERDRACHT", plaats: "Gent", tijd: "14:21:18", hash: "07d4" },
      { kind: "CMR", plaats: "Antwerpen", tijd: "14:12:40", hash: "e5a2" },
      { kind: "SENSOR", plaats: "Luik", tijd: "14:00:03", hash: "9c1b" },
      { kind: "CMR", plaats: "Genk", tijd: "13:47:26", hash: "42f7" },
      { kind: "FOTO", plaats: "Antwerpen", tijd: "13:38:09", hash: "d6e0" },
      { kind: "CMR", plaats: "Roeselare", tijd: "13:31:55", hash: "1a8f" },
    ];
    const BAND = EN ? { demo: "ANCHORS · EXAMPLE", live: "ANCHORS · LIVE" } : { demo: "ANKERS · VOORBEELD", live: "ANKERS · LIVE" };
    const clean = (v, n) => String(v == null ? "" : v).replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, n);
    const fmtTime = (t) => {
      const s = clean(t, 40);
      if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s;
      const d = new Date(s);
      return isNaN(d) ? s.slice(0, 8) : d.toLocaleTimeString(EN ? "en-GB" : "nl-BE", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Brussels" });
    };
    const row = (a, demo) => {
      const el = document.createElement("span");
      el.className = "ab-row" + (demo ? " demo" : "");
      const kind = document.createElement("b"); kind.textContent = clean(a.kind, 14).toUpperCase();
      const place = document.createElement("span"); place.textContent = clean(a.plaats, 24) || "—";
      const time = document.createElement("time"); time.textContent = fmtTime(a.tijd);
      const hash = document.createElement("code"); hash.className = "vd-hash";
      const full = clean(a.hash, 128).replace(/[^0-9a-f]/gi, "").toLowerCase();
      hash.textContent = full ? (full.slice(0, 8) + " " + full.slice(8, 16) + " · " + full.slice(-6)) : "········";
      if (full.length >= 16) { hash.dataset.copy = full; hash.title = KOPIEER; }
      const sep = () => { const i = document.createElement("i"); i.textContent = "·"; return i; };
      el.append(kind, sep(), place, sep(), time, sep(), hash);
      return el;
    };
    function render(list, demo) {
      track.replaceChildren(...list.map((a) => row(a, demo)));
      const w = track.scrollWidth; // verdubbel voor een naadloze lus, snelheid uit de breedte
      $$(".ab-row", track).forEach((r) => track.append(r.cloneNode(true)));
      track.style.setProperty("--ab-dur", `${Math.max(20, Math.round(w / PX_PER_S))}s`);
      $("#anchorNote").hidden = !demo;
      $("#anchorband").classList.toggle("is-demo", demo);
      $(".ab-lbl", $("#anchorband")).lastChild.textContent = demo ? BAND.demo : BAND.live;
    }
    async function load() {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(ENDPOINT, { signal: ctrl.signal, cache: "no-store", headers: { accept: "application/json" } });
        if (!res.ok) throw new Error(`ticker ${res.status}`);
        const json = await res.json();
        const arr = Array.isArray(json) ? json : Array.isArray(json?.items) ? json.items : Array.isArray(json?.ankers) ? json.ankers : [];
        const rows = arr.filter((a) => a && typeof a === "object" && a.kind && a.hash).slice(0, MAX_ROWS);
        if (!rows.length) throw new Error("ticker leeg");
        render(rows, false);
        return true;
      } catch (err) {
        if (!track.childElementCount) render(SAMPLE, true); // eerste keer: voorbeeld tonen; nadien oude rijen laten staan
        return false;
      } finally { clearTimeout(timer); }
    }
    load();
    setInterval(() => { if (document.visibilityState === "visible") load(); }, REFRESH_MS);
  }

  /* ── hash kopiëren (band + demo) ──────────────────────────── */
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".vd-hash[data-copy]");
    if (!el || !navigator.clipboard) return;
    navigator.clipboard.writeText(el.dataset.copy).then(() => {
      el.classList.add("copied"); setTimeout(() => el.classList.remove("copied"), 900);
    }).catch(() => {});
  });

  /* ── onthulling bij scrollen ──────────────────────────────── */
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
    { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
  );
  $$(".rv").forEach((el) => io.observe(el));

  /* ── de demo: vervals het ─────────────────────────────────────
     Twee uitkomsten, nooit een oordeel over wie liegt: ongewijzigd of gewijzigd, per controle stemt overeen of wijkt af (29/09, was IDENTIEK / ONBEKEND; 08/10 gewone letters; 20/10 woordenlijst B1, nooit "klopt"). */
  const fields = $$("#tamperFields [data-f]");
  if (fields.length) {
    const ANCHOR_AT = EN ? "4 September at 15:13 (UTC+2)" : "4 september om 15:13 (UTC+2)";
    const W = EN
      ? { same: "unchanged", diff: "changed", match: "matches", differs: "differs", veld: "field", ander: "different content",
          okZin: (t) => `This is exactly what was recorded on ${t}, signed by both driver and recipient.`,
          afZin: (t) => `This version was never recorded like this. What was recorded on ${t}, signed by both driver and recipient: ` }
      : { same: "ongewijzigd", diff: "gewijzigd", match: "stemt overeen", differs: "wijkt af", veld: "veld", ander: "een andere inhoud",
          okZin: (t) => `Dit is exact wat op ${t} werd vastgelegd, getekend door chauffeur én ontvanger.`,
          afZin: (t) => `Deze versie werd nooit zo vastgelegd. Wat op ${t} vastligt, getekend door chauffeur én ontvanger: ` };
    const original = fields.map((f) => f.textContent);
    const payload = () => fields.map((f) => f.textContent.trim()).join("|");
    let anchored = "", wasSame = true;

    async function verify() {
      const live = await sha256(payload());
      const same = live === anchored;
      const liveEl = $("#liveHash");
      lockHash(liveEl, live, same ? 7 : 4);
      liveEl.classList.toggle("match", same);
      const v = $("#verdict");
      v.textContent = same ? W.same : W.diff;
      v.classList.toggle("ok", same);
      v.classList.toggle("bad", !same);
      const naamVan = (f) => (f.dataset.f || f.previousElementSibling?.textContent || f.closest("div,tr,li")?.querySelector("dt,.k,.lbl")?.textContent || W.veld).trim().toLowerCase();
      const anders = fields.map((f, i) => [f, i]).filter(([f, i]) => f.textContent !== original[i]);
      const gewijzigd = anders.map(([f]) => naamVan(f)).join(", ") || "—";
      $("#verdictSub").textContent = same
        ? W.okZin(ANCHOR_AT)
        : W.afZin(ANCHOR_AT)
          + (anders.length ? anders.map(([f, i]) => `${naamVan(f)} ${original[i].trim()}`).join(" · ") : W.ander) + ".";
      const st = $("#ladeSt");
      st.textContent = same ? W.same : W.diff;
      st.classList.toggle("ok", same);
      st.classList.toggle("bad", !same);
      $$("#checks [data-c]").forEach((row) => {
        const s = row.querySelector(".st");
        s.textContent = same ? W.match : W.differs;
        s.classList.toggle("ok", same);
        s.classList.toggle("bad", !same);
        const ok = row.querySelector("[data-ok]"), bad = row.querySelector("[data-bad]");
        if (ok && bad) { ok.hidden = !same; bad.hidden = same; if (!bad.dataset.tpl) bad.dataset.tpl = bad.textContent; bad.textContent = bad.dataset.tpl.replace("{velden}", gewijzigd); }
      });
      fields.forEach((f, i) => f.classList.toggle("changed", f.textContent !== original[i]));
      // 08/10: het bewijs bij de controle — de twee vingerafdrukken, kort (eerste 8 … laatste 4)
      const kort = (h) => (h ? `${h.slice(0, 8)}…${h.slice(-4)}` : "…");
      document.querySelectorAll("[data-h=anker]").forEach((b) => { b.textContent = kort(anchored); });
      document.querySelectorAll("[data-h=nu]").forEach((b) => { b.textContent = kort(live); b.classList.toggle("anders", !same); });
      if (!same && wasSame && !reduceMotion) {
        const doc = $("#tamperDoc");
        doc.classList.remove("shake"); void doc.offsetWidth; doc.classList.add("shake");
      }
      wasSame = same;
    }

    let deb;
    fields.forEach((f) => {
      f.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(verify, 160); });
      f.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); f.blur(); } });
      f.addEventListener("paste", (e) => {
        e.preventDefault();
        document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text").replace(/\n/g, " "));
      });
    });
    $("#tamperReset").addEventListener("click", () => { fields.forEach((f, i) => (f.textContent = original[i])); verify(); });
    /* één klik: een collega maakt van 26 paletten 23; staat het oordeel niet in beeld (op een gsm staat het onder de kaart), dan schuift het erin */
    const toonOordeel = () => {
      const r = $("#verdictBlok").getBoundingClientRect();
      if (r.top < 72 || r.bottom > innerHeight) $("#verdictBlok").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    };
    const colli = fields.find((f) => /paletten|pallets/.test(f.textContent));
    $("#tamper23").addEventListener("click", async () => {
      fields.forEach((f, i) => (f.textContent = original[i]));
      if (colli) colli.textContent = colli.textContent.replace(/\b26\b/, "23");
      await verify(); toonOordeel();
    });
    fields.forEach((f, i) => f.addEventListener("blur", () => { if (f.textContent !== original[i]) setTimeout(toonOordeel, 200); }));
    sha256(payload()).then((h) => {
      anchored = h;
      lockHash($("#anchorHash"), h, 9);
      verify();
    });
  }

  /* ── schermafbeeldingen: nette plaatshouder tot de beelden er zijn ── */
  $$(".shot-frame img").forEach((img) => {
    const missing = () => img.parentElement.classList.add("missing");
    if (img.complete && img.naturalWidth === 0) missing();
    img.addEventListener("error", missing, { once: true });
  });

  /* ── video ────────────────────────────────────────────────── */
  $$(".vplay").forEach((btn) => {
    const v = btn.parentElement.querySelector("video");
    btn.addEventListener("click", () => { btn.remove(); v.controls = true; v.play(); });
  });

  /* ── rekensom — alles lokaal ──────────────────────────────── */
  if ($("#cN")) {
    const ids = ["cN", "cBedrag", "cUren", "cUurkost"];
    const eur = EN
      ? (n) => "€" + Math.round(n).toLocaleString("en-GB") + ' <span class="u">/ YEAR</span>'
      : (n) => "€\u00a0" + Math.round(n).toLocaleString("nl-BE").replace(/[ .]/g, "\u00a0") + ' <span class="u">/ JAAR</span>';
    function calc() {
      const [n, bedrag, uren, uurkost] = ids.map((id) => Math.max(0, parseFloat($("#" + id).value) || 0));
      $("#oTijd").innerHTML = eur(n * uren * uurkost);
      $("#oBedrag").innerHTML = eur(n * bedrag);
    }
    ids.forEach((id) => $("#" + id).addEventListener("input", calc));
    calc();
  }
})();

/* ── scroll-reveal voor .rv (eenmalig; zonder dit bleef alles onder de hero onzichtbaar) ── */
(function () {
  const els = document.querySelectorAll(".rv");
  const toon = (el) => el.classList.add("is-in");
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { els.forEach(toon); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { toon(e.target); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
  setTimeout(() => els.forEach(toon), 6000);   // vangnet: na zes seconden staat alles hoe dan ook
})();

/* samenvatting op de ingeklapte controles: "6 van 6 controles stemmen overeen" / "0 van 6 controles stemmen overeen · 6 wijken af" (telling zoals verify.py), volgt de demo */
(function () {
  const sum = document.getElementById("zesSum"); if (!sum) return;
  const EN = /^en\b/i.test(document.documentElement.lang || "");   // 16/11: Engelse homepage
  const upd = () => { const n = document.querySelectorAll("#checks .st").length, bad = document.querySelectorAll("#checks .st.bad").length;
    sum.textContent = EN ? `${n - bad} of ${n} checks match` + (bad ? ` · ${bad} ${bad === 1 ? "differs" : "differ"}` : "")
      : `${n - bad} van ${n} controles stemmen overeen` + (bad ? ` · ${bad} ${bad === 1 ? "wijkt" : "wijken"} af` : "");
    sum.classList.toggle("bad", bad > 0); };
  new MutationObserver(upd).observe(document.getElementById("checks"), { subtree: true, childList: true, characterData: true, attributes: true }); upd();
})();

/* controles in de demo: klik = uitleg open (waarom identiek / waarom niet) */
document.querySelectorAll("#checks .checkrow.klik").forEach((row) => {
  const toggle = () => { const d = row.querySelector(".chk-uitleg"); d.hidden = !d.hidden; row.classList.toggle("open", !d.hidden); row.setAttribute("aria-expanded", String(!d.hidden)); };
  row.addEventListener("click", toggle);
  row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
});

/* het probleem: woord per woord oplichten bij scroll (de oorspronkelijke statement, nu in de app-typografie) */
(function () {
  const stmt = document.getElementById("stmt"); if (!stmt) return;
  // 16/11: op een Engelse pagina ("Can your system prove afterwards what it said?") de Engelse woorden; Nederlands ongewijzigd
  const hot = /^en\b/i.test(document.documentElement.lang || "") ? ["afterwards", "prove", "said?"] : ["achteraf", "bewijzen", "stond?"];
  const kop = stmt.querySelector(".sr-only"); const kopHtml = kop ? kop.outerHTML : ""; if (kop) kop.remove();
  stmt.innerHTML = kopHtml + stmt.textContent.trim().split(/\s+/).map((w) => `<span class="w${hot.includes(w.toLowerCase()) ? " hot" : ""}">${w}</span>`).join(" ");
  const words = [...stmt.querySelectorAll(".w")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { words.forEach((w) => w.classList.add("on")); return; }
  // gestuurd door het scrollen (Oskar 06/09): de woorden komen op naarmate het blok omhoog schuift, en zijn
  // allemaal aan tegen dat de bovenkant van het blok op 45 % van het scherm staat — dus vóór u eraan voorbij bent
  // het origineel (site v2): traject = hoogte van het blok + een derde scherm
  // de versie die Oskar koos (06/09): klaar als de bovenkant van het blok op ~12 % van het scherm staat
  const tick = () => {
    const r = stmt.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.88)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < n));
  };
  addEventListener("scroll", tick, { passive: true }); tick();
})();

/* één record, twee levens: dezelfde registratie, links herschrijfbaar, rechts verankerd — stap voor stap */
(function () {
  const root = document.getElementById("tweeLevens"); if (!root) return;
  const db = root.querySelector('[data-kant="db"]'), an = root.querySelector('[data-kant="anker"]');
  const f = (k, key) => k.querySelector(`[data-f="${key}"]`);
  // 16/11: de Engelse pagina (technology.html, <html lang="en">) krijgt dezelfde stappen in het Engels; Nederlands ongewijzigd
  const TEKST = Object.freeze({
    nl: {
      colli26: "26 paletten · zonder voorbehoud", colli23: "23 paletten · zonder voorbehoud",
      v1: "record · 1 versie", v2: "record · overschreven · geen geschiedenis", v3: "record · overschreven · veld verloren", v4: "export · 3 weken later",
      db1: "Netjes vastgelegd. Zoals het hoort.",
      an1: "Vingerafdruk fa6ca8ec… zit in het anker van 4 september 2026, 15:13:22 (UTC+2).",
      db2: "Een collega \"corrigeert\" 26 naar 23. Het oude cijfer bestaat niet meer. Wie het deed en wanneer: onbekend.",
      extra2: "<span><b>+ reg_7c1d…</b> · correctie · 23 paletten · 6 september 2026, 09:41:03 (UTC+2)</span><span>het origineel blijft staan; de correctie is een nieuwe registratie mét eigen anker</span>",
      an2: "Twee registraties, allebei verankerd. Iedereen ziet wat eerst was en wat later kwam.",
      db3: "Bij de migratie naar het nieuwe systeem verdwijnt het plaatsveld. Stil. Niemand merkt het tot het nodig is.",
      an3: "Het anker staat buiten uw systeem. Migreer, crash, herinstalleer: de vingerafdruk van 4 september 2026 blijft narekenbaar.",
      db4: "De ontvanger claimt 23 paletten. Uw export zegt óók 23, zonder plaats. Welke versie was de echte? Woord tegen woord.",
      an4: "De vingerafdruk van het origineel stemt overeen met het anker van 4 september 2026, 15:13:22 (UTC+2): 26 paletten, op de kade, om 15:12 (UTC+2). Ongewijzigd.",
    },
    en: {
      colli26: "26 pallets · without reservation", colli23: "23 pallets · without reservation",
      v1: "record · 1 version", v2: "record · overwritten · no history", v3: "record · overwritten · field lost", v4: "export · 3 weeks later",
      db1: "Neatly recorded. As it should be.",
      an1: "Fingerprint fa6ca8ec… is in the anchor of 4 September 2026, 15:13:22 (UTC+2).",
      db2: "A colleague \"corrects\" 26 to 23. The old figure no longer exists. Who did it and when: unknown.",
      extra2: "<span><b>+ reg_7c1d…</b> · correction · 23 pallets · 6 September 2026, 09:41:03 (UTC+2)</span><span>the original stays; the correction is a new record with its own anchor</span>",
      an2: "Two records, both anchored. Everyone sees what came first and what came later.",
      db3: "During the migration to the new system, the location field disappears. Silently. Nobody notices until it is needed.",
      an3: "The anchor sits outside your system. Migrate, crash, reinstall: the fingerprint of 4 September 2026 remains verifiable.",
      db4: "The recipient claims 23 pallets. Your export also says 23, without a location. Which version was the real one? Word against word.",
      an4: "The fingerprint of the original matches the anchor of 4 September 2026, 15:13:22 (UTC+2): 26 pallets, on the quay, at 15:12 (UTC+2). Unchanged.",
    },
  });
  const T = (document.documentElement.lang || "").toLowerCase().startsWith("en") ? TEKST.en : TEKST.nl;
  const STAPPEN = [
    () => { // 01 aangemaakt
      f(db, "colli").textContent = T.colli26; f(db, "colli").className = ""; f(db, "plaats").textContent = "51.2302 N · 4.4160 E · ±6 m"; f(db, "plaats").className = "";
      db.querySelector("[data-v]").textContent = T.v1; db.querySelector("[data-v]").className = "tl-versie";
      db.querySelector("[data-noot]").textContent = T.db1; db.querySelector("[data-noot]").className = "tl-noot";
      an.querySelector("[data-extra]").hidden = true; an.querySelector("[data-noot]").textContent = T.an1; an.querySelector("[data-noot]").className = "tl-noot";
    },
    () => { // 02 "gecorrigeerd"
      f(db, "colli").textContent = T.colli23; f(db, "colli").className = "wijzig";
      db.querySelector("[data-v]").textContent = T.v2; db.querySelector("[data-v]").className = "tl-versie bad";
      db.querySelector("[data-noot]").textContent = T.db2; db.querySelector("[data-noot]").className = "tl-noot bad";
      const x = an.querySelector("[data-extra]"); x.hidden = false; x.innerHTML = T.extra2;
      an.querySelector("[data-noot]").textContent = T.an2; an.querySelector("[data-noot]").className = "tl-noot ok";
    },
    () => { // 03 migratie
      f(db, "plaats").textContent = "51.2302 N · 4.4160 E · ±6 m"; f(db, "plaats").className = "weg";
      db.querySelector("[data-v]").textContent = T.v3; db.querySelector("[data-v]").className = "tl-versie bad";
      db.querySelector("[data-noot]").textContent = T.db3; db.querySelector("[data-noot]").className = "tl-noot bad";
      an.querySelector("[data-noot]").textContent = T.an3; an.querySelector("[data-noot]").className = "tl-noot ok";
    },
    () => { // 04 het geschil
      db.querySelector("[data-v]").textContent = T.v4; db.querySelector("[data-v]").className = "tl-versie bad";
      db.querySelector("[data-noot]").textContent = T.db4; db.querySelector("[data-noot]").className = "tl-noot bad";
      an.querySelector("[data-noot]").textContent = T.an4; an.querySelector("[data-noot]").className = "tl-noot ok";
    },
  ];
  const knoppen = [...root.querySelectorAll(".tl-stap")]; let cur = 0, auto = null, geraakt = false;
  const ga = (i) => { cur = i; STAPPEN[i](); knoppen.forEach((b, k) => { b.classList.toggle("cur", k === i); b.setAttribute("aria-selected", String(k === i)); });
    root.querySelector('[data-u="db"]').classList.toggle("aan", i >= 1); root.querySelector('[data-u="anker"]').classList.toggle("aan", i >= 1); };
  knoppen.forEach((b, i) => b.addEventListener("click", () => { geraakt = true; clearInterval(auto); ga(i); }));
  // speelt één keer vanzelf af zodra het in beeld komt; wie klikt, neemt over
  const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting && !auto && !geraakt) { let i = 0; auto = setInterval(() => { i++; if (i >= STAPPEN.length) { clearInterval(auto); return; } ga(i); }, 2600); io.disconnect(); } }); }, { threshold: .6 });
  io.observe(root); ga(0);
})();


/* ── 03 · De app: scroll-gedreven 3D-presentatie (14/09) ── */
(function () {
  const wrap = document.getElementById("stageWrap"), tel = document.getElementById("tel"); if (!wrap || !tel) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const schermen = tel.querySelectorAll(".scherm"), stappen = document.querySelectorAll("#stappen li"), punten = document.querySelectorAll(".punten i"), ring = wrap.querySelector(".ring3d");
  const n = schermen.length; let huidig = -1, ticking = false;
  const zet = (i) => { if (i === huidig) return; huidig = i; schermen.forEach((s, k) => s.classList.toggle("is-on", k === i)); stappen.forEach((s, k) => s.classList.toggle("is-on", k === i)); punten.forEach((s, k) => s.classList.toggle("is-on", k === i)); };
  const teken = () => {
    ticking = false;
    const r = wrap.getBoundingClientRect(), h = wrap.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, h)));           // 0 → 1 over de hele sectie
    const stap = Math.min(n - 1, Math.floor(p * n + 0.0001)); zet(stap);
    const lokaal = (p * n) - stap;                                            // 0 → 1 binnen een stap
    const ry = -16 + p * 32;                                                  // draait van links naar rechts
    const rx = 4 - Math.sin(p * Math.PI) * 6;                                 // even naar voren kantelen in het midden
    const ty = Math.sin(lokaal * Math.PI) * -10;                              // zachte zweving per stap
    tel.style.setProperty("--ry", ry.toFixed(2) + "deg"); tel.style.setProperty("--ryn", ry.toFixed(2)); tel.style.setProperty("--rx", rx.toFixed(2) + "deg"); tel.style.setProperty("--ty", ty.toFixed(1) + "px");
    if (ring) ring.style.setProperty("--ring", (p * 120).toFixed(1) + "deg");
  };
  const vraag = () => { if (!ticking) { ticking = true; requestAnimationFrame(teken); } };
  addEventListener("scroll", vraag, { passive: true }); addEventListener("resize", vraag); teken();
})();

/* 28/10: menu Producten — een knop met aria-expanded opent het paneel; Escape sluit het en zet de focus terug op de knop;
   een klik of de focus ernaast sluit het ook. Werkt voor de kop én voor de kopie in het mobiele menu (event delegation). */
(function () {
  const knoppen = () => [...document.querySelectorAll(".nav-prod-knop")];
  const isOpen = (k) => k.getAttribute("aria-expanded") === "true";
  const zet = (k, open) => {
    const p = document.getElementById(k.getAttribute("aria-controls"));
    if (!p) return;
    p.hidden = !open;
    k.setAttribute("aria-expanded", String(open));
  };
  const sluit = (behalve) => knoppen().forEach((k) => { if (k !== behalve && isOpen(k)) zet(k, false); });
  document.addEventListener("click", (e) => {
    const doel = e.target instanceof Element ? e.target : null;
    const k = doel && doel.closest(".nav-prod-knop");
    if (k) { sluit(k); zet(k, !isOpen(k)); return; }
    if (!doel || !doel.closest(".nav-prod")) sluit();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const k = knoppen().find(isOpen);
    if (!k) return;
    const binnen = k.closest(".nav-prod").contains(document.activeElement);
    zet(k, false);
    if (binnen) k.focus();
  });
  document.addEventListener("focusin", (e) => {
    knoppen().forEach((k) => { if (isOpen(k) && !k.closest(".nav-prod").contains(e.target)) zet(k, false); });
  });
})();

/* 26/09: mobiel menu — de bovenste navigatie staat op een gsm verborgen; één knop opent dezelfde links plus inloggen */
(function () {
  const kop = document.querySelector("header.site"), nav = kop && kop.querySelector(".topnav");
  if (!kop || !nav) return;
  const knop = document.createElement("button");
  knop.type = "button"; knop.className = "menu-knop"; knop.setAttribute("aria-label", "Menu"); knop.setAttribute("aria-expanded", "false");
  knop.innerHTML = "<span></span><span></span>";
  const paneel = document.createElement("nav");
  paneel.className = "mob-menu"; paneel.hidden = true; paneel.setAttribute("aria-label", "Menu");
  paneel.innerHTML = nav.innerHTML;
  // 28/10: het menu Producten staat ook in de kopie; elke id krijgt -m zodat aria-controls naar het eigen paneel wijst
  paneel.querySelectorAll("[id]").forEach((el) => { el.id += "-m"; });
  paneel.querySelectorAll("[aria-controls]").forEach((el) => el.setAttribute("aria-controls", el.getAttribute("aria-controls") + "-m"));
  const help = kop.querySelector(".top-help");
  if (help) { const a = help.cloneNode(true); a.className = "mob-help"; paneel.append(a); }   // 08/10: uitlegvideo's ook in het gsm-menu
  const login = kop.querySelector(".top-login");
  if (login) { const a = login.cloneNode(true); a.className = "mob-login"; paneel.append(a); }
  kop.append(knop); kop.after(paneel);
  const zet = (open) => { paneel.hidden = !open; knop.setAttribute("aria-expanded", String(open)); };
  knop.addEventListener("click", () => zet(paneel.hidden));
  paneel.addEventListener("click", (e) => { if (e.target.closest("a")) zet(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") zet(false); });
  addEventListener("resize", () => { if (innerWidth > 720) zet(false); });
})();

/* 27/09 (Oskar, in de app: "alweer geen weg terug; het logo brengt me naar de website"): opent de iPhone/Android-app een
   pagina van vidimus.be, dan komt er één terugknop en gaat ook het logo terug naar de app. Buiten de app gebeurt niets.
   De logica zelf staat één keer, in de app (webapp/terug.js). */
(function () {
  if (!/VidimusApp/.test(navigator.userAgent)) return;
  const s = document.createElement("script");
  s.src = "https://app.vidimus.be/webapp/terug.js"; s.defer = true;
  document.head.append(s);
})();

/* 01/10 (Oskar: "bij het klikken van elke knop een nieuw tabblad, niet de browser opnieuw laden"): elke knop of link naar een
   andere pagina of site opent in een nieuw tabblad, zodat deze pagina blijft staan waar u was. Sprongen binnen de pagina (#…),
   downloads, mail en het menu bovenaan en onderaan blijven gewoon. In de app niet: daar regelt terug.js de weg terug. */
(function () {
  if (/VidimusApp/.test(navigator.userAgent)) return;
  const naarElders = (a) => {
    const h = a.getAttribute("href") || "";
    if (!h || h.startsWith("#") || /^(mailto|tel|sms|javascript):/i.test(h) || a.hasAttribute("download")) return false;
    if (a.closest("header.site, .mob-menu, footer")) return false;
    const u = new URL(a.href, location.href);
    return !(u.origin === location.origin && u.pathname === location.pathname);
  };
  const zet = (a) => {
    if (!naarElders(a)) return;
    a.target = "_blank";
    a.rel = [...new Set((a.rel || "").split(/\s+/).filter(Boolean).concat("noopener"))].join(" ");
  };
  document.querySelectorAll("a[href]").forEach(zet);
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a) zet(a); }, true);
})();

/* Een link naar een vraag (#id op een <details>) opent die vraag meteen (homepage → hoe-het-werkt.html#webpagina). */
(() => {
  const open = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const d = id && document.getElementById(id);
    if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView({ block: "start" }); }
  };
  open();
  window.addEventListener("hashchange", open);
})();
