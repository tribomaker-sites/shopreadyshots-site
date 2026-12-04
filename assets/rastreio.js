// rastreio dos sites da cyberfazendinha. o mesmo arquivo vai para os 3 sites (assets/rastreio.js); cada página diz
// antes quem ela é em window.CF = {site, lang, pixel, preco, moeda, secao, compra}.
//  1. contador próprio, sem cookie: o site, o evento, o domínio de onde a pessoa veio e a marca do anúncio.
//  2. marca do anúncio: utm_campaign (c<campanha>) e utm_content (p<peça>) do link do anúncio. fica só na memória da aba
//     e segue para a stripe (client_reference_id) e a hotmart (sck), para a venda dizer de qual criativo veio.
//  3. pixel do meta: só carrega depois do "aceitar". sem número de pixel na página, nada aparece e nada carrega.
(function () {
  var C = window.CF || {};
  var CAPTURA = "https://wuohitlbovcpxujdhvjc.supabase.co/functions/v1/fazendinha-captura";
  var PT = C.lang === "pt";
  var PIXEL = /^\d{10,20}$/.test(String(C.pixel || "")) ? String(C.pixel) : "";
  var CHAVE = "cf_consentimento";
  var robo = !!navigator.webdriver;
  var T = PT ? {
    texto: "Usamos cookies do Meta para medir nossos anúncios, só se você aceitar. Sem eles o site funciona igual.",
    mais: "Saiba mais", aceitar: "Aceitar", recusar: "Recusar", cookies: "Cookies", privacidade: "Privacidade",
    pagina: "/privacidade.html"
  } : {
    texto: "We use Meta cookies to measure our ads, only if you accept. The site works the same without them.",
    mais: "Learn more", aceitar: "Accept", recusar: "Decline", cookies: "Cookies", privacidade: "Privacy",
    pagina: "/privacy.html"
  };

  function limpa(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40); }
  function guarda(tipo, k, v) { try { window[tipo].setItem(k, v); } catch (_) {} }
  function le(tipo, k) { try { return window[tipo].getItem(k); } catch (_) { return null; } }

  // marca do anúncio -------------------------------------------------------------------------------------------------
  var marca = { campanha: "", criativo: "" };
  try {
    var q = new URLSearchParams(location.search);
    if (q.get("utm_campaign") || q.get("utm_content")) {
      marca = { campanha: limpa(q.get("utm_campaign")), criativo: limpa(q.get("utm_content")) };
      guarda("sessionStorage", "cf_marca", JSON.stringify(marca));
    } else {
      var s = JSON.parse(le("sessionStorage", "cf_marca") || "null");
      if (s) marca = { campanha: limpa(s.campanha), criativo: limpa(s.criativo) };
    }
  } catch (_) {}

  // contador ----------------------------------------------------------------------------------------------------------
  function evento(nome) {
    if (robo || !C.site) return;
    var origem = "";
    try {
      var h = document.referrer ? new URL(document.referrer).hostname : "";
      origem = h === location.hostname ? "" : h;
    } catch (_) {}
    try {
      navigator.sendBeacon(CAPTURA + "/evento", new Blob([JSON.stringify({
        site: C.site, evento: nome, origem: origem, campanha: marca.campanha, criativo: marca.criativo
      })], { type: "text/plain" }));
    } catch (_) {}
  }

  // pixel -------------------------------------------------------------------------------------------------------------
  var ligado = false, fila = [];
  function consentimento() { return le("localStorage", CHAVE); }
  function pixel(nome, dados, id) {
    if (!PIXEL || robo) return;
    if (ligado) window.fbq("track", nome, dados || {}, id ? { eventID: id } : {});
    else if (consentimento() !== "nao") fila.push([nome, dados, id]);
  }
  function ligaPixel() {
    if (ligado || !PIXEL || robo) return;
    ligado = true;
    /* código base do pixel do meta */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", PIXEL);
    window.fbq("track", "PageView");
    fila.splice(0).forEach(function (x) { window.fbq("track", x[0], x[1] || {}, x[2] ? { eventID: x[2] } : {}); });
  }
  function apagaCookiesMeta() {
    var partes = location.hostname.split(".");
    ["_fbp", "_fbc"].forEach(function (n) {
      for (var i = 0; i < partes.length - 1; i++) {
        var dom = partes.slice(i).join(".");
        document.cookie = n + "=; Max-Age=0; path=/; domain=." + dom;
      }
      document.cookie = n + "=; Max-Age=0; path=/";
    });
  }

  // aviso de cookies --------------------------------------------------------------------------------------------------
  var aviso = null;
  function estilo() {
    var css = ".cf-aviso{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:560px;margin:0 auto;" +
      "background:#fff;color:#1a1a1a;border:1px solid rgba(0,0,0,.15);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.18);" +
      "padding:16px 18px;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif}" +
      ".cf-aviso p{margin:0 0 12px}.cf-aviso a{color:inherit;text-decoration:underline}" +
      ".cf-aviso .cf-bt{display:flex;gap:10px}.cf-aviso button{flex:1;font:600 15px/1 inherit;font-family:inherit;padding:12px 14px;" +
      "border-radius:10px;border:1.5px solid #1a1a1a;background:#fff;color:#1a1a1a;cursor:pointer}" +
      ".cf-aviso button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}" +
      ".cf-links{display:inline-flex;gap:12px;margin-left:12px}.cf-links a,.cf-links button{color:inherit;font:inherit;" +
      "background:none;border:0;padding:0;text-decoration:underline;cursor:pointer}";
    var st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
  }
  function escolhe(valor) {
    var antes = consentimento();
    guarda("localStorage", CHAVE, valor);
    fechaAviso();
    if (valor === "sim") ligaPixel();
    else {
      fila = [];
      apagaCookiesMeta();
      if (antes === "sim" && ligado) location.reload();  // tira o pixel que já estava carregado
    }
  }
  function fechaAviso() { if (aviso) { aviso.remove(); aviso = null; } }
  function abreAviso() {
    if (aviso || !PIXEL) return;
    aviso = document.createElement("div");
    aviso.className = "cf-aviso";
    aviso.setAttribute("role", "dialog");
    aviso.setAttribute("aria-label", T.cookies);
    var p = document.createElement("p");
    p.textContent = T.texto + " ";
    var a = document.createElement("a");
    a.href = T.pagina; a.textContent = T.mais;
    p.appendChild(a);
    var bt = document.createElement("div");
    bt.className = "cf-bt";
    // recusar e aceitar com o mesmo peso: mesmo tamanho, mesma cor, nada marcado de antemão
    [["nao", T.recusar], ["sim", T.aceitar]].forEach(function (x) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = x[1];
      b.addEventListener("click", function () { escolhe(x[0]); });
      bt.appendChild(b);
    });
    aviso.appendChild(p);
    aviso.appendChild(bt);
    document.body.appendChild(aviso);
  }
  function linksDoRodape() {
    var alvo = document.querySelector("footer .wrap") || document.querySelector("footer");
    if (!alvo) return;
    var box = document.createElement("span");
    box.className = "cf-links";
    var a = document.createElement("a");
    a.href = T.pagina; a.textContent = T.privacidade;
    box.appendChild(a);
    if (PIXEL) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = T.cookies;
      b.addEventListener("click", abreAviso);
      box.appendChild(b);
    }
    var ultimo = alvo.lastElementChild || alvo;
    ultimo.appendChild(box);
  }

  // botões de comprar -------------------------------------------------------------------------------------------------
  function marcaCompra(a) {
    var ref = ["cf", limpa(C.site), marca.campanha || "0", marca.criativo || "0"].join("_");
    try {
      var u = new URL(a.href);
      if (/(^|\.)buy\.stripe\.com$/.test(u.hostname)) u.searchParams.set("client_reference_id", ref);
      else if (/(^|\.)hotmart\.com$/.test(u.hostname)) u.searchParams.set("sck", ref);
      else return;
      a.href = u.toString();
    } catch (_) {}
  }
  var valor = C.preco ? { value: Number(C.preco), currency: C.moeda || "USD" } : {};
  function compras() {
    document.querySelectorAll('a[href*="buy.stripe.com"], a[href*="hotmart.com"]').forEach(function (a) {
      marcaCompra(a);
      a.addEventListener("click", function () {
        evento("clique_comprar");
        pixel("InitiateCheckout", valor, "checkout_" + Date.now());
      });
    });
  }
  function interesse() {
    var el = C.secao && document.getElementById(C.secao);
    if (!el || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); pixel("ViewContent", valor); }
    }, { threshold: 0.3 });
    io.observe(el);
  }
  // página de obrigado: a stripe volta com ?session_id=... (configurado no link de pagamento)
  function compra() {
    if (!C.compra) return;
    var sid = "";
    try { sid = (new URLSearchParams(location.search).get("session_id") || "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 100); } catch (_) {}
    if (!sid || le("localStorage", "cf_compra_" + sid)) return;
    guarda("localStorage", "cf_compra_" + sid, "1");
    evento("compra");
    pixel("Purchase", valor, "compra_" + sid);
  }

  window.cf = { evento: evento, pixel: pixel, abreAviso: abreAviso };

  function inicio() {
    if (PIXEL) {
      estilo();
      var c = consentimento();
      if (c === "sim") ligaPixel();
      else if (c !== "nao") abreAviso();
    }
    linksDoRodape();
    compras();
    interesse();
    evento("visita");  // o PageView do meta sai no ligaPixel, depois do aceitar
    compra();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicio);
  else inicio();
})();
