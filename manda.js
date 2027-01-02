/* Kairos · manda.js (27/12): il modulo «Pubblica il tuo evento» del sito manda l'evento a Kairos.
   Arriva nella pagina admin («Eventi mandati»), dove Kairos lo approva. Qui non si pubblica niente.
   Entra chi ha un locale (email e password) o chi organizza (codice via email): stesso accesso di Kairos Locali.
   «Leggi la locandina» riempie il modulo: la legge l'AI sul server (leggi-locandina), chi manda controlla. Serve lo stesso accesso.
   Foto e tipi di evento sono quelli di aggiungi.js. Se il server non risponde, il modulo prepara la mail come prima.
   Pacchetto a parte, usato da sito-pagine.js: se manca, resta la mail. Tutto si scrive solo come testo (funzione h). */
(function () {
  "use strict";
  const K = window.KairosSito, A = window.KairosAggiungi;
  if (!K || !A || !A.prepara) return;
  const { h, T, bottone } = K;
  const URL_SB = "https://mjpyyvculoxcpdsymezd.supabase.co", KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw", SKEY = "kairos_gestione_sessione";
  const EN = { giorno: "Daytime", aperitivo: "Aperitivo & dinner", dopocena: "Evening & night", club: "Club", cultura: "Culture" };

  // ---- Server ----
  // e.stato: la risposta del server; senza stato = non ha risposto. «fuori» = bisogna entrare di nuovo.
  async function chiama(via, corpo, chi) {
    const r = await fetch(URL_SB + via, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY, ...(chi ? { Authorization: "Bearer " + chi } : {}) }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30000) });
    const b = await r.json().catch(() => null);
    if (r.ok) return b;
    const e = new Error((b && (b.message || b.msg || b.error_description)) || "");
    e.stato = r.status; e.codice = (b && (b.error_code || b.code)) || "";
    throw e;
  }
  // Codice e password: con il controllo «non sono un robot» acceso (umano.js) si aggiunge la prova.
  const chiamaU = async (via, corpo) => chiama(via, window.KairosUmano ? await window.KairosUmano.conProva(corpo) : corpo);
  const leggi = () => { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (err) { return null; } };
  let sess = null;
  function tieni(b) {
    sess = b && b.access_token ? { at: b.access_token, rt: b.refresh_token, exp: Date.now() + (b.expires_in || 3600) * 1000 } : null;
    try { if (sess) localStorage.setItem(SKEY, JSON.stringify(sess)); else localStorage.removeItem(SKEY); } catch (err) {}
  }
  const fuori = () => { tieni(null); return Object.assign(new Error("fuori"), { fuori: true }); };
  async function fidato(via, corpo) {
    sess = leggi() || sess;
    if (!sess) throw fuori();
    if (Date.now() > sess.exp - 120000) {
      try { tieni(await chiama("/auth/v1/token?grant_type=refresh_token", { refresh_token: sess.rt })); }
      catch (e) { if ([400, 401, 403].includes(e.stato)) throw fuori(); throw e; }
    }
    try { return await chiama(via, corpo, sess.at); } catch (e) { throw e.stato === 401 ? fuori() : e; }
  }

  const rpc = (nome, corpo) => fidato("/rest/v1/rpc/" + nome, corpo);

  // ---- La finestra: un passo alla volta ----
  // Prima si entra, se serve; poi parte opera(passo, finestra). riserva(): quando il server non va.
  function conAccesso(t0, testi, opera, riserva) {
    const corpo = h("div"), finestra = K.finestra(t0, corpo), titolo = finestra.querySelector("h2");
    const passo = (t, ...x) => { titolo.textContent = t; finestra.setAttribute("aria-label", t); corpo.replaceChildren(...x.flat().filter(Boolean)); const i = corpo.querySelector("input"); if (i) i.focus(); };
    const guasto = () => { if (finestra.isConnected) { finestra.close(); finestra.remove(); } riserva(); };
    // Un errore del server o la funzione che manca: niente vicoli ciechi, si passa alla mail.
    const rotto = e => !e.stato || e.stato === 404 || e.stato >= 500;

    function modulo(t, testo, campi, tasto, fai, ...sotto) {
      const err = h("p.er2", { role: "alert" }), b = h("button.bt", { type: "submit" }, tasto);
      const f = h("form", { novalidate: true, onsubmit: async ev => {
        ev.preventDefault(); err.textContent = "";
        const v = {}; campi.forEach(c => { v[c[0]] = f.elements[c[0]].value.trim(); });
        b.disabled = true;
        try { await fai(v); }
        catch (e) { if (e.dillo) err.textContent = e.dillo; else if (rotto(e)) guasto(); else err.textContent = T("Non è andata. Riprova.", "That didn't work. Try again."); }
        b.disabled = false;
      } }, campi.map(([k, nome, attr]) => h("label", null, nome, h("input", { ...attr, name: k }))), err, h("div.az", null, b, sotto));
      passo(t, h("p", null, testo), f);
    }
    const dico = t => Object.assign(new Error(t), { dillo: t });
    const perOrg = () => bottone(T("Non ho un locale", "I don't have a venue"), chiediEmail, "lk"), perLocale = () => bottone(T("Ho già una password", "I have a password"), password, "lk");
    function chiediEmail() {
      modulo(testi.chi, testi.perche,
        [["email", "Email", { type: "email", autocomplete: "email" }]], T("Mandami il codice", "Send me the code"), async v => {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) throw dico(T("Scrivi un'email valida.", "Enter a valid email."));
          try { await chiamaU("/auth/v1/otp", { email: v.email, create_user: true }); }
          catch (e) {
            if (e.stato === 429) throw dico(T("Aspetta un minuto e riprova.", "Wait a minute and try again."));
            if (/signup|otp_disabled|provider_disabled/.test(e.codice)) return guasto();
            throw rotto(e) ? e : dico(T("Il codice non è partito. Controlla l'email.", "The code wasn't sent. Check your email address."));
          }
          chiediCodice(v.email);
        }, perLocale());
    }
    function chiediCodice(email) {
      modulo(T("Scrivi il codice", "Enter the code"), T("L'abbiamo mandato a ", "We sent it to ") + email + T(". Se non lo vedi, guarda nella posta indesiderata.", ". If you can't see it, check your spam folder."),
        [["codice", T("Codice", "Code"), { type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 10 }]], testi.entra, async v => {
          if (!/^\d{6,10}$/.test(v.codice)) throw dico(T("Scrivi tutti i numeri del codice.", "Enter all the digits of the code."));
          try { tieni(await chiama("/auth/v1/verify", { type: "email", email: email, token: v.codice })); }
          catch (e) { throw rotto(e) ? e : dico(T("Codice sbagliato o scaduto.", "Wrong or expired code.")); }
          await parti();
        }, bottone(T("Cambia email", "Change email"), chiediEmail, "lk"));
    }
    function password() {
      modulo(T("Entra con il tuo locale", "Sign in with your venue"), T("Email e password di Kairos Locali.", "Your Kairos Locali email and password."),
        [["email", "Email", { type: "email", autocomplete: "username" }], ["password", "Password", { type: "password", autocomplete: "current-password" }]], testi.entra, async v => {
          try { tieni(await chiamaU("/auth/v1/token?grant_type=password", v)); }
          catch (e) { throw rotto(e) ? e : dico(T("Email o password sbagliate.", "Wrong email or password.")); }
          await parti();
        }, perOrg());
    }
    function iscrizione() {
      modulo(T("Come ti chiami?", "What's your name?"), T("Il tuo nome, o quello di chi organizza. Il telefono serve solo a noi, se c'è un dubbio.", "Your name, or the organiser's. We only use the phone if we have a question."),
        [["nome", T("Nome di chi organizza", "Organiser's name"), { type: "text", autocomplete: "organization", maxlength: 80 }], ["tel", T("Telefono", "Phone"), { type: "tel", autocomplete: "tel", maxlength: 20 }]], testi.fine, async v => {
          if (v.nome.length < 2) throw dico(T("Scrivi il nome di chi organizza.", "Enter the organiser's name."));
          if (!/^\d{8,15}$/.test(v.tel.replace(/\D/g, ""))) throw dico(T("Scrivi un numero di telefono valido.", "Enter a valid phone number."));
          await rpc("organizzatore_iscrivi", { p_nome: v.nome, p_telefono: v.tel });
          await parti();
        });
      corpo.append(h("p.nt", null, T("Email e telefono li vede solo Kairos. ", "Only Kairos sees your email and phone. "), h("a.lk", { href: "privacy.html" }, "Privacy")));
    }
    async function parti() {
      try { await opera(passo, finestra); }
      catch (e) {
        if (!finestra.isConnected) return testi.zitto ? null : riserva(); // chiusa mentre aspettava
        if (e.fuori) return chiediEmail();
        if (/non iscritto/.test(e.message)) return iscrizione();
        if (/sospeso/.test(e.message)) return passo(T("Accesso sospeso", "Access suspended"), h("p", null, T("Scrivi a Kairos per sapere perché.", "Write to Kairos to find out why.")));
        if (e.codice === "54000") return passo(T("Troppi eventi in controllo", "Too many events under review"), h("p", null, T("Aspetta la risposta su quelli già mandati, poi riprova.", "Wait for an answer on the ones you sent, then try again.")));
        return guasto(e);
      }
    }
    if (leggi()) parti(); else chiediEmail();
  }

  // evento: i dati del modulo. riserva(): la mail di prima. fatto(): l'evento è partito, il modulo si svuota.
  function manda(evento, riserva, fatto) {
    let foto;
    conAccesso(T("Manda l'evento", "Send your event"), {
      chi: T("Chi manda l'evento?", "Who is sending the event?"), perche: T("Scrivi la tua email: ti mandiamo un codice, senza password. Serve solo la prima volta.", "Enter your email and we'll send you a code, no password. You only do this once."),
      entra: T("Entra e manda", "Sign in and send"), fine: T("Manda l'evento", "Send your event") }, async (passo, finestra) => {
      passo(T("Mando l'evento…", "Sending your event…"), h("p", { role: "status" }, T("Un momento.", "One moment.")));
      if (foto === undefined) foto = evento.file ? await A.prepara(evento.file) : null;
      const p = evento.punto || [];
      await rpc("proponi_serata", { ...(evento.cosa ? { p_cosa: evento.cosa, p_voce: evento.voce || null } : {}), p_id: null, p_titolo: evento.titolo, p_giorno: evento.giorno, p_ora: evento.ora, p_dove: evento.dove, p_via: evento.via, p_categoria: evento.categoria, p_genere: evento.genere || null, p_dress: evento.dress || null, p_link: null,
        p_locandina: foto && foto.foto, p_mini: foto && foto.mini, p_foto_stessa: false, p_permesso: !!foto, p_lat: p[0] ?? null, p_lon: p[1] ?? null });
      if (finestra.isConnected) finestra.addEventListener("close", fatto); else { fatto(); K.avviso(T("Evento mandato", "Event sent")); }
      K.conta("clic/locali/evento-mandato");
      passo(T("Evento mandato", "Event sent"), h("p", null, h("b", null, evento.titolo)), h("p", null, T("Adesso Kairos lo controlla. Se va bene, esce con il prossimo aggiornamento.", "Kairos will check it now. If everything is fine, it goes live with the next update.")),
        h("div.az", null, bottone(T("Ho capito", "Got it"), () => finestra.close()), h("a.lk", { href: "gestione.html" }, T("Guarda a che punto è", "See its status"))));
    }, riserva);
  }

  // ---- La locandina letta dall'AI ----
  const PAESI = ["Olbia", "Golfo Aranci", "Porto Rotondo", "Porto Cervo", "San Teodoro", "San Pantaleo", "Porto San Paolo", "Arzachena"];
  // La città sta spesso in fondo alla via o al nome del locale: si prende solo se c'è scritta.
  function campi(r) {
    const l = A.pulisci(r), o = {}, dove = l.dove || "", via = l.via || "";
    const paese = PAESI.find(x => x.toLowerCase() === (l.citta || "").toLowerCase()) || PAESI.find(x => new RegExp("(^|[\\s,(-])" + x + "([\\s,)-]|$)", "i").test(via)) || PAESI.find(x => new RegExp("[,-]\\s*" + x + "\\s*$", "i").test(dove));
    const senza = t => paese ? t.replace(new RegExp("[\\s,(-]+(\\d{5}\\s+)?" + paese + "(\\s*\\(?(OT|SS)\\)?)?\\s*$", "i"), "") : t;
    const metti = (k, v, max) => { if (v) o[k] = v.slice(0, max); };
    metti("evento", l.titolo, 80); metti("locale", dove && senza(dove), 80); metti("via", via && senza(via), 120); metti("citta", paese || l.citta, 60);
    metti("data", l.giorno, 10); metti("ora", l.ora, 5); metti("categoria", l.categoria, 20); metti("genere", l.genere, 30); metti("dress", l.dress, 40);
    return o;
  }
  // esito(campi, testo): i campi letti (anche nessuno) e cosa dire. Se si chiude la finestra non cambia niente.
  function leggiFoto(file, esito) {
    let foto;
    const fine = (o, t, f) => { if (f.isConnected) { f.close(); esito(o, t); } };
    const mano = T("Adesso la lettura non risponde. Scrivi tu i dati, la locandina resta.", "The reader isn't responding right now. Fill in the details yourself, your poster stays.");
    conAccesso(T("Leggi la locandina", "Read the poster"), {
      zitto: true, chi: T("Prima dicci chi sei", "First, tell us who you are"), perche: T("Scrivi la tua email: ti mandiamo un codice, senza password. Poi leggiamo la locandina e riempiamo i campi. Serve solo la prima volta.", "Enter your email and we'll send you a code, no password. Then we read the poster and fill in the form. You only do this once."),
      entra: T("Entra e leggi", "Sign in and read"), fine: T("Leggi la locandina", "Read the poster") }, async (passo, finestra) => {
      passo(T("Leggo la locandina…", "Reading the poster…"), h("p", { role: "status" }, T("Pochi secondi. Poi controlli tu.", "Just a few seconds. Then you check it.")), h("div.az", null, bottone(T("Non aspettare, scrivo io", "Don't wait, I'll type it"), () => finestra.close(), "lk")));
      await rpc("serate_proposte", {}); // chi non è iscritto scrive prima nome e telefono
      if (!foto) foto = (await A.prepara(file)).foto;
      let r;
      try { r = await fidato("/functions/v1/leggi-locandina", { foto: foto }); }
      catch (e) {
        if (e.fuori) throw e;
        return fine({}, e.stato === 429 ? T("Per oggi hai letto tante locandine. Scrivi tu i dati, la locandina resta.", "You've read a lot of posters today. Fill in the details yourself, your poster stays.") : mano, finestra);
      }
      const o = campi(r); K.conta("clic/locali/locandina-letta");
      fine(o, Object.keys(o).length ? T("Abbiamo letto la locandina. Controlla ogni riga: l'AI può sbagliare.", "We've read the poster. Check every line: AI can make mistakes.") : T("Non siamo riusciti a leggerla. Scrivi tu i dati, la locandina resta.", "We couldn't read it. Fill in the details yourself, your poster stays."), finestra);
    }, () => esito({}, mano));
  }
  // I generi del catalogo unico (generi.js), a famiglie. Se manca, il campo non c'è.
  const generi = () => { const G = window.KairosGeneri, en = T("it", "en"); return !G ? [] : G.famiglie.map(f => [f[en], G.ordine.filter(id => G.dati(id).famiglia === f.id).map(id => [id, G.etichetta(id, en)])]); };
  window.KairosManda = { tipoDaOra: A.daOra, generi: generi, manda: manda, leggi: leggiFoto, entrato: () => !!leggi(), tipi: () => A.categorie.map(([k, it]) => [k, T(it, EN[k] || it)]), giorni: A.giorni };
})();
