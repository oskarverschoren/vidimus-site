/* home-v2.js — homepage v2 (15-12-2026). De vervalsingsproef in de held, live met SHA-256 in de browser (Web Crypto),
   de kopieerknop voor de startzin en een rustige binnenkomst. Geen opslag, geen verzoeken. Alles via textContent. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const velden = Array.from(document.querySelectorAll("[data-veld]"));
  const demo = $("#demo");
  // teksten per taal uit data-attributen op #demo (EN als terugval)
  const t = (k, en) => (demo && demo.dataset[k]) || en;
  const ZIN_OK = t("zinOk", "Exactly what driver and recipient signed on 4 September at 15:13 (UTC+2).");
  const ZIN_ANDERS = t("zinAnders", "This is not what was signed. The fingerprint no longer matches the anchor, and nobody signed this version.");
  const WOORD_OK = t("woordOk", "unchanged"), WOORD_ANDERS = t("woordAnders", "changed");
  const PAST = t("past", "matches"), PAST_NIET = t("pastNiet", "does not match");
  const CHECK_ANDERS = [true, true, true, true]; // alle vier vallen weg zodra de inhoud verandert
  const origineel = velden.map((v) => v.textContent);
  let anker = "";

  const inhoud = () => velden.map((v) => v.textContent.replace(/\s+/g, " ").trim()).join("\n");
  async function sha256(tekst) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tekst));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  const kort = (h) => h.slice(0, 24) + "…" + h.slice(-8);

  async function herbereken() {
    if (!window.crypto || !crypto.subtle) return;
    const nu = await sha256(inhoud());
    $("#hashNu").textContent = kort(nu);
    const anders = nu !== anker;
    demo.dataset.staat = anders ? "anders" : "ok";
    $("#oordeelWoord").textContent = anders ? WOORD_ANDERS : WOORD_OK;
    $("#oordeelZin").textContent = anders ? ZIN_ANDERS : ZIN_OK;
    document.querySelectorAll("#checks b").forEach((b, i) => {
      const weg = anders && CHECK_ANDERS[i];
      b.textContent = weg ? PAST_NIET : PAST;
      b.classList.toggle("v2-nee", weg);
    });
    velden.forEach((v, i) => v.classList.toggle("v2-anders", v.textContent !== origineel[i]));
    $("#herstel").hidden = !anders;
    $("#vervals").hidden = anders;
  }

  async function start() {
    if (!demo) return;
    anker = await sha256(inhoud());
    $("#hashAnker").textContent = kort(anker);
    await herbereken();
    velden.forEach((v) => {
      v.addEventListener("input", herbereken);
      v.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); v.blur(); } });
    });
    $("#vervals").addEventListener("click", () => {
      const p = $("#veldPakken");
      p.textContent = p.textContent.replace("26", "23");
      herbereken();
      $("#herstel").focus({ preventScroll: true });
    });
    $("#herstel").addEventListener("click", () => {
      velden.forEach((v, i) => { v.textContent = origineel[i]; });
      herbereken();
      $("#vervals").focus({ preventScroll: true });
    });
  }

  function kopieer() {
    const k = $("#kopieer");
    if (!k) return;
    k.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(k.dataset.tekst); k.textContent = k.dataset.klaar || "Copied. Paste it in your AI."; }
      catch (e) { k.textContent = k.dataset.tekst; }
    });
  }

  function binnenkomst() {
    const top = $(".v2-top");
    const zet = () => top && top.classList.toggle("v2-gescrold", window.scrollY > 8);
    window.addEventListener("scroll", zet, { passive: true }); zet();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const doelen = document.querySelectorAll(".v2-sec > *, .v2-prijs > *");
    const io = new IntersectionObserver((items) => items.forEach((it) => {
      if (it.isIntersecting) { it.target.classList.add("v2-zichtbaar"); io.unobserve(it.target); }
    }), { rootMargin: "0px 0px -10% 0px" });
    doelen.forEach((d) => { d.classList.add("v2-in"); io.observe(d); });
  }

  const begin = () => { start().catch((e) => console.error("home-v2:", e)); kopieer(); binnenkomst(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true }); else begin();
})();
