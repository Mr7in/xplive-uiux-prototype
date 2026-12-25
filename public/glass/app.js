/* xp.live glass concept. Plain JS, no build step. Everything marked PLACEHOLDER is a real system later. */
const $ = s => document.querySelector(s), now = () => Date.now();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const m2 = n => n.toLocaleString("en-US", { minimumFractionDigits:2, maximumFractionDigits:2 });
const vw = n => n >= 1000 ? (n / 1000).toFixed(1) + "K" : String(n);
const cd = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; };
const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" });
const phone = () => innerWidth <= 760;
const R = Object.fromEntries(STREAMS.map(s => [s.h, s]));
const pic = (h, k = "hq") => `https://i.ytimg.com/vi/${R[h].yt}/${k}${R[h].f}.jpg`; // hq 480px cards, mq 320px light, maxres the stream
const usd = n => `<span class="num">${m2(n)}</span> USDC`;
const av = (h, s = 40) => `<img class="av" src="a/${h}.svg" width="${s}" height="${s}" alt="">`;
const P = { home:"M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z", live:"M3 6h13v12H3zM16 10l5-3v10l-5-3", ask:"M12 21a9 9 0 1 0-8-5l-1 5 5-1a9 9 0 0 0 4 1zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .8-1 1.700M12 16.500v.01", mine:"M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h6", wallet:"M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13h.01", search:"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4 4", x:"M6 6l12 12M18 6L6 18", ok:"M5 13l4.500 4.500L19 7", back:"M15 5l-7 7 7 7", send:"M5 12h14M13 6l6 6-6 6", mic:"M12 15a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3zM6 12a6 6 0 0 0 12 0M12 18v3", hide:"M4 4h16v16H4zM15 4v16", vol:"M5 10v4h3l4 4V6L8 10zM16 9a4 4 0 0 1 0 6", mute:"M5 10v4h3l4 4V6L8 10zM16 10l5 5M21 10l-5 5", flows:"M5 5h5v5H5zM14 14h5v5h-5zM10 7.500h6.500V14", plus:"M12 5v14M5 12h14", down:"M12 5v14M6 13l6 6 6-6", up:"M12 19V5M6 11l6-6 6 6", bell:"M6 16V11a6 6 0 1 1 12 0v5l1.500 2h-15zM10 21h4", info:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01" };
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- state ---------- */
let S, Q, uid, chatLog, run = 0;
function reset() {
  uid = 1; chatLog = {}; run++;
  S = { user:null, tx:[], pos:[], follow:new Set(), notify:new Set(), pick:null, sheet:null, search:"", only:false, bare:false, sound:false, stu:{ text:"", dur:3 } };
  Q = QUESTIONS.map(q => ({ ...q, st:"open", closes:now() + q.s * 1000 }));
}
const bal = () => Math.round(S.tx.reduce((a, t) => a + t.a, 0) * 100) / 100;
const total = q => q.y + q.n, pool = (q, s) => s === "YES" ? q.y : q.n;
const FEE = .04; // PLACEHOLDER: platform fee on the pool, same as the main prototype
const odds = (q, s) => pool(q, s) ? total(q) * (1 - FEE) / pool(q, s) : 0;
const ox = (q, s) => q.y && q.n ? "×" + odds(q, s).toFixed(2) : ""; // no price until both sides have funds
const est = (q, s, a) => a * (total(q) + a) * (1 - FEE) / (pool(q, s) + a);        // before confirming
const back = p => { const q = Qof(p.q); return p.amt * total(q) * (1 - FEE) / pool(q, p.side); }; // once it is in the pool
const Qof = id => Q.find(q => q.id === id), posOf = q => S.pos.find(p => p.q === q.id);
const left = q => (q.closes - now()) / 1000;
const active = h => Q.filter(q => q.h === h && !q.arch && (q.st === "open" || posOf(q) || q.st === "waiting"));
const openQs = () => Q.filter(q => q.st === "open" && !q.arch).sort((a, b) => a.closes - b.closes);
const tx = (a, n, k, t = now()) => S.tx.unshift({ a, n, k, t });
const hash = () => "0x" + [...Array(40)].map(() => "0123456789abcdef"[Math.random() * 16 | 0]).join("");
function login(n = "martin") { S.user = { n }; ["renoblitz","mirelasun","marblerally"].forEach(h => S.follow.add(h)); }
function seedHistory() {
  const T = now(), H = 36e5, D = 24 * H;
  const old = (h, q, side, res, amt, y, n, ago, ev) => { const id = "h" + uid++; Q.push({ id, h, q, rule:"", y, n, st:"paid", arch:true, res, evid:ev, closes:T - ago, resAt:T - ago + 24e4, paidAt:T - ago + 24e4 + 18e5 }); S.pos.push({ id:"p" + uid++, q:id, side, amt, t:T - ago - 12e4, hash:hash() }); };
  old("kovac","Will Kovac's team win the first half?","YES","YES",10,1180,1030,D + 2 * H,"Half time score 8 to 4");
  old("marblerally","Will the green marble finish top 3?","YES","NO",5,240,310,D + 3 * H,"Green finished 5th");
  old("diegoferraz","Will Diego score in the first half?","NO","NO",20,520,380,2 * D,"Half time score 0 to 0");
  const p = S.pos, o = i => Qof(p[i].q);
  S.tx = []; tx(100, "Added by card", "in", T - 3 * D);
  tx(-20, o(2).q, "out", p[2].t); tx(back(p[2]), o(2).q, "won", o(2).paidAt);
  tx(-5, o(1).q, "out", p[1].t); tx(-10, o(0).q, "out", p[0].t); tx(back(p[0]), o(0).q, "won", o(0).paidAt);
}
function place(q, side, amt) {
  let p = posOf(q);
  if (p) p.amt += amt; else { p = { id:"p" + uid++, q:q.id, side, amt, t:now(), hash:hash(), saving:true }; S.pos.unshift(p); }
  side === "YES" ? q.y += amt : q.n += amt;
  tx(-amt, q.q, "out"); return p;
}

/* ---------- life of a question ---------- */
function say(h, m) { (chatLog[h] ||= []).push(m); if (chatLog[h].length > 60) chatLog[h].shift(); const l = $("#log"); if (l && l.dataset.h === h) { const near = l.scrollHeight - l.scrollTop - l.clientHeight < 80; l.insertAdjacentHTML("beforeend", msg(m)); if (near) l.scrollTop = 1e6; } }
function close(q) { q.st = "waiting"; q.closes = Math.min(q.closes, now()); q.wAt = now(); if (S.pick?.q === q.id) S.pick = { ...S.pick, late:true }; say(q.h, { ev:"Predictions closed", s:q.q }); draw(); }
function settle(q, res) {
  const p = posOf(q); q.res = res || (p && !q.lose ? p.side : Math.random() > .5 ? "YES" : "NO"); q.evid ||= q.ev?.[q.res] || "Seen on stream";
  q.st = "review"; q.resAt = now(); q.payAt = now() + 18e5; // 30 minutes to challenge
  (PAST[q.h] ||= []).unshift([q.q, q.res, Math.round(total(q)), clock(now())]);
  say(q.h, { ev:"Result: " + q.res, s:q.q });
  if (p) toast(p.side === q.res ? `You were right. <b class="num pos">${m2(back(p))}</b> comes back to you at ${clock(q.payAt)}` : `The result is ${q.res}. This one was not yours`);
  if (NEXT_Q[q.h] && !q.next) { q.next = 1; const at = run; setTimeout(() => at === run && ask(q.h, ...NEXT_Q[q.h], 300), 9000); }
  draw();
}
function pay(q) { q.st = "paid"; q.paidAt = now(); const p = posOf(q); if (p && p.side === q.res) { tx(back(p), q.q, "won"); toast(`<b class="num pos">+${m2(back(p))}</b> USDC is in your wallet`); } draw(); flash(); }
function ask(h, q, rule, d, extra) { const n = { id:"n" + uid++, h, q, rule, y:40 + Math.random() * 60 | 0, n:40 + Math.random() * 60 | 0, st:"open", d, closes:now() + d * 1000, ...extra }; Q.push(n); say(h, { ev:"New prediction", s:q }); draw(); return n; }
function skip(q) { q.st === "open" ? close(q) : q.st === "waiting" ? settle(q) : q.st === "review" && pay(q); }

/* ---------- pieces ---------- */
const cl = q => `<div class="cl"><i data-cl="${q.id}" style="width:${Math.min(100, left(q) / q.d * 100)}%"></i></div>`;
const tube = q => { const t = total(q) || 1, k = S.pick?.q === q.id ? S.pick.side : null, b = s => `<button class="${s === "YES" ? "y" : "o"}" data-a="pick" data-q="${q.id}" data-s="${s}" ${k ? `aria-pressed="${k === s}"` : ""} style="flex-grow:${(pool(q, s) / t).toFixed(3)}" data-w="${q.id}${s}"><span>${s === "YES" ? "Yes" : "No"}</span><span class="num" data-o="${q.id}${s}">${ox(q, s)}</span></button>`; return `<div class="tube${k ? " has" : ""}">${b("YES")}${b("NO")}</div>`; };
const chip = s => `<span class="chip ${s === "YES" ? "y" : "o"}">${s === "YES" ? "Yes" : "No"}</span>`;
const hot = q => left(q) < 30 ? " hot" : "";
const qrow = q => `<div class="qr${hot(q)}" data-hot="${q.id}"><div><h3>${esc(q.q)}</h3>${cl(q)}<div class="meta"><span>Closes in <span class="num cd" data-cd="${q.id}">${cd(left(q))}</span></span><button class="ln" data-a="rule" data-q="${q.id}">How it is decided</button></div></div>${tube(q)}</div>`;
function ticket(q) {
  const k = S.pick, a = k.amt, b = bal(), e = est(q, k.side, a), short = !S.user || a > b, max = Math.max(50, Math.min(100, Math.floor(b)));
  if (k.late) return `<h3>This one closed before you confirmed</h3><p class="note" style="margin:8px 0 16px">No funds were taken. The next prediction on this stream opens soon.</p><button class="b" data-a="unpick">Got it</button>`;
  const btn = !S.user ? `<button class="b p big w" data-a="sheet" data-k="signup">Sign up to predict</button>` : a > b ? `<button class="b p big w" data-a="sheet" data-k="fund">Add funds to predict</button>` : `<button class="b p big w" data-a="confirm" ${a >= 1 ? "" : "disabled"}>Predict ${k.side === "YES" ? "Yes" : "No"} for ${m2(a)}</button>`;
  return `<button class="ib m-only tx" data-a="unpick" aria-label="Cancel">${I("x")}</button>` + qrow(q) + `<div class="tick"><div class="ain"><label class="amt"><span class="sr">Amount in USDC</span><input id="amt" name="amount" inputmode="decimal" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" value="${a || ""}"><span style="color:var(--t2)">USDC</span></label>
  <input type="range" id="rng" min="1" max="${max}" value="${Math.min(a, max)}" style="--p:${Math.min(a, max) / max * 100}%" aria-label="Amount">
  <div class="quick">${[5, 10, 25, 50].map(n => `<button class="b s" data-a="amt" data-n="${n}">${n}</button>`).join("")}</div></div>
  <div class="aout"><dl id="sum">${sum(q, k)}</dl>${btn}</div></div><p class="note d-only" style="margin-top:14px">An estimate until it closes. It moves as others join. <button class="ln" data-a="unpick">Cancel</button></p>`;
}
const sum = (q, k) => `<div class="hi"><dt>Back to you if ${k.side === "YES" ? "Yes" : "No"}</dt><dd class="num">${m2(est(q, k.side, k.amt))}</dd></div><p class="note m-only">Profit <span class="num">+${m2(est(q, k.side, k.amt) - k.amt)}</span>${S.user && k.amt <= bal() ? `, balance after <span class="num">${m2(bal() - k.amt)}</span>` : ""}. An estimate until it closes.</p><div class="d-only"><dt>Profit</dt><dd class="num">+${m2(est(q, k.side, k.amt) - k.amt)}</dd></div><div class="d-only"><dt>If not, you lose</dt><dd class="num">${m2(k.amt)}</dd></div>${S.user ? `<div class="d-only"><dt>Balance after</dt><dd class="num">${k.amt > bal() ? "not enough" : m2(bal() - k.amt)}</dd></div>` : ""}`;
const stage = q => ["open","waiting","review","paid"].indexOf(q.st);
const steps = q => `<ol class="steps">${["Predicted","Closed","Result","Paid"].map((n, i) => { const k = stage(q); const won = posOf(q)?.side === q.res; if (i === 3 && q.res && !won) n = "Finished"; return `<li class="${i === k ? "d at" : i < k ? "d" : i === k + 1 ? "c" : ""}">${n}</li>`; }).join("")}</ol>`;
function mine(q) {
  const p = posOf(q), won = p.side === q.res, k = q.st;
  const line = k === "open" ? `Closes in <span class="num cd" data-cd="${q.id}">${cd(left(q))}</span>` : k === "waiting" ? `${R[q.h].n} is posting the result` : k === "review" ? (won ? `Paid at ${clock(q.payAt)} unless someone challenges it` : `Final at ${clock(q.payAt)} unless someone challenges it`) : won ? "In your wallet" : "Finished";
  return `<div class="mine${hot(q)}" data-hot="${q.id}"><div class="qr"><div><h3>${esc(q.q)}</h3><div class="meta">${chip(p.side)}<span>${usd(p.amt)}</span><span>${p.saving ? "Saving your prediction" : line}</span>${k !== "paid" && !p.saving ? `<button class="ln" data-a="skip" data-q="${q.id}">Preview: skip</button>` : ""}</div></div>
  <div style="display:flex;align-items:center;justify-content:space-between;gap:16px"><div>${q.res ? `<p class="note">${won ? "Back to you" : "Result was " + (q.res === "YES" ? "Yes" : "No")}</p><p class="num ${won ? "pos" : ""}" style="font-size:28px;font-weight:700">${won ? m2(back(p)) : "0.00"}</p>` : `<p class="note">Back to you if ${p.side === "YES" ? "Yes" : "No"}</p><p class="num pos" style="font-size:28px;font-weight:700" data-bk="${p.id}">${m2(back(p))}</p>`}</div>
  <div style="display:grid;gap:8px"><button class="b s" data-a="detail" data-p="${p.id}">Details</button>${k === "open" ? `<button class="b s" data-a="pick" data-q="${q.id}" data-s="${p.side}">Add more</button>` : k === "paid" ? `<button class="b s" data-a="arch" data-q="${q.id}">Done</button>` : ""}</div></div></div>
  <div style="margin-top:12px">${steps(q)}</div></div>`;
}
function dock(h) {
  if (S.pick && Qof(S.pick.q).h === h) return ticket(Qof(S.pick.q));
  const a = active(h).sort((x, y) => !!posOf(y) - !!posOf(x));
  if (a.length) return a.map(q => posOf(q) ? mine(q) : q.st === "open" ? qrow(q) : `<div class="qr"><div><h3>${esc(q.q)}</h3><p class="meta">Closed. ${R[h].n} is posting the result.</p></div></div>`).join(`<div style="height:18px"></div>`);
  const on = S.notify.has(h);
  return `<div class="qr"><div><h3>No open prediction right now</h3><p class="meta">${R[h].n} asks during the stream. It will show up here.</p></div><div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="b" data-a="past" data-h="${h}">Past results</button><button class="b" data-a="notify" data-h="${h}" aria-pressed="${on}">${I(on ? "ok" : "bell")}${on ? "We'll tell you" : "Tell me when it opens"}</button></div></div>`;
}
const msg = m => m.ev ? `<div class="ev"><small>${esc(m.ev)}</small>${esc(m.s)}</div>` : `<div><b style="color:${m.me ? "var(--lime)" : ["#8ff5dc","#cdbcff","#ffb0bd","#ffe29a","#c9d2ff"][m.u.length % 5]}">${esc(m.u)}</b> ${esc(m.s)}</div>`;
const card = s => { const q = openQs().find(q => q.h === s.h); return `<a class="card" href="#/s/${s.h}"><div class="pic"><img src="${pic(s.h)}" alt="" loading="lazy"><div class="plate g cp">${av(s.h, 26)}<span>${s.n}</span><span class="num">${vw(s.v)}</span></div></div><div class="tx2"><h3>${esc(s.t)}</h3><p><span class="m-only">${s.n}, </span>${s.g}${q ? `, prediction open <span class="num" data-cd="${q.id}">${cd(left(q))}</span>` : ""}</p></div></a>`; };
const oq = q => `<article class="oq g"><a href="#/s/${q.h}" class="pic" aria-label="Watch ${R[q.h].n}"><img src="${pic(q.h)}" alt="" loading="lazy"></a><div class="in"><a href="#/s/${q.h}"><h3>${esc(q.q)}</h3><p class="meta"><span>${R[q.h].n}</span><span class="num cd" data-cd="${q.id}">${cd(left(q))}</span></p></a>${posOf(q) ? `<div class="meta">${chip(posOf(q).side)}<span>${usd(posOf(q).amt)}</span></div>` : tube(q)}</div></article>`;
const orow = q => `<a class="row" href="#/s/${q.h}">${av(q.h)}<p>${esc(q.q)}</p><span class="num" data-cd="${q.id}">${cd(left(q))}</span></a>`;

function backlog(h) { // what was said before you arrived
  const l = chatLog[h] ||= []; if (l.seen) return l; l.seen = 1; const q = active(h)[0], c = [...(CHAT[h] || []), ...CHAT._].slice(0, 26).map((s, i) => ({ u:NAMES[(i * 5 + h.length) % NAMES.length], s }));
  if (q) c.splice(-5, 0, { ev:"New prediction", s:q.q }); l.unshift(...c); return l;
}

const chatBox = h => `<aside class="chat g" aria-label="Chat"><div class="log" id="log" data-h="${h}">${backlog(h).map(msg).join("")}</div><form class="say" data-f="chat" data-h="${h}"><input id="chatin" name="message" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" aria-label="Chat message" placeholder="${S.user ? "Say something" : "Log in to chat"}"><button type="button" class="b s ph" data-a="sheet" data-k="tip" ${h === ME && S.user ? "hidden" : ""} data-h="${h}">Tip</button><button class="ib" aria-label="Send">${I("send")}</button></form></aside>`;

/* ---------- pages ---------- */
const route = () => { const p = (location.hash.slice(2) || "home").split("/"); return { p:p[0], a:p[1] }; };
const HERO = "renoblitz";
const V = {
  home() {
    const s = R[HERO];
    return `<section class="hero">${S.user ? "" : `<h1>Watch live. Call what happens next.</h1>`}<div class="who">${av(s.h, 48)}<p><strong>${s.n}</strong><span>${esc(s.t)}</span></p><a class="b" style="text-decoration:none" href="#/s/${s.h}">Watch</a></div><div class="dock g" id="dock" data-h="${HERO}" style="max-width:1040px">${dock(HERO)}</div></section>
    <section class="sec"><header><h2>Live now</h2><a class="ln" href="#/streams">All streams</a></header><div class="grid">${STREAMS.slice(1, phone() ? 7 : 9).map(card).join("")}</div></section>
    <section class="sec"><header><h2>Open predictions</h2><a class="ln" href="#/open">All open</a></header><div class="rows two g">${openQs().filter(q => q.h !== HERO).slice(0, phone() ? 4 : 6).map(orow).join("")}</div></section>`;
  },
  streams() {
    const t = S.search.toLowerCase(), l = STREAMS.filter(s => (!t || (s.n + s.g + s.t).toLowerCase().includes(t)) && (!S.only || openQs().some(q => q.h === s.h)));
    return `<div class="page"><h1>${t ? `Results for "${esc(S.search)}"` : "Streams"}</h1><div class="seg g"><button data-a="only" data-n="" aria-pressed="${!S.only}">All</button><button data-a="only" data-n="1" aria-pressed="${S.only}">With an open prediction</button></div>${l.length ? `<div class="grid">${l.map(card).join("")}</div>` : `<div class="empty g"><h2>No stream matches that</h2><p>Try a creator or a game, like Fortnite.</p><button class="b" data-a="clear">Show all streams</button></div>`}</div>`;
  },
  open() { return `<div class="page"><h1>Open predictions</h1>${phone() ? `<div class="rows g">${openQs().map(orow).join("")}</div>` : `<div class="grid">${openQs().map(oq).join("")}</div>`}</div>`; },
  mine() {
    if (!S.user) return gate("My predictions", "Log in to see your predictions and where your funds are.");
    const G = [["Open", p => Qof(p.q).st === "open"], ["Waiting for the result", p => Qof(p.q).st === "waiting"], ["Result is in, payout next", p => Qof(p.q).st === "review"], ["Finished", p => Qof(p.q).st === "paid"]];
    const row = p => { const q = Qof(p.q), won = p.side === q.res, s = p.side === "YES" ? "Yes" : "No";
      const when = q.st === "open" ? `closes in <span class="num" data-cd="${q.id}">${cd(left(q))}</span>` : q.st === "waiting" ? "waiting for the result" : q.st === "review" ? (won ? `paid at ${clock(q.payAt)}` : `final at ${clock(q.payAt)}`) : new Date(q.paidAt).toLocaleDateString("en-GB", { day:"numeric", month:"short" });
      return `<button class="row pr" data-a="detail" data-p="${p.id}">${av(q.h)}<p>${esc(q.q)}<br><small><span class="d-only">${R[q.h].n}</span><span class="m-only">${s}, ${when}</span></small></p><span class="d-only">${chip(p.side)}</span><span class="d-only num rt">${m2(p.amt)}</span><span class="d-only when">${when}</span><span class="rt num ${!q.res || won ? "pos" : ""}" ${q.st === "open" ? `data-bk="${p.id}"` : ""} style="font-weight:700">${q.res && !won ? "0.00" : m2(back(p))}</span></button>`; };
    return `<div class="page"><h1>My predictions</h1>${S.pos.length ? `<div class="row pr ph2 d-only" aria-hidden="true"><span></span><span>Prediction</span><span>Your pick</span><span class="rt">You put in</span><span class="when">Status</span><span class="rt">Back to you</span></div>` + G.map(([n, f]) => { const l = S.pos.filter(f); return l.length ? `<section><h2 class="grp">${n}</h2><div class="rows g">${l.map(row).join("")}</div></section>` : ""; }).join("") + `<p class="note m-only" style="margin:14px 8px">The number on the right is what comes back to you.</p>` : `<div class="empty g"><h2>Nothing here yet</h2><p>Pick a side on any open prediction and follow it here until it is paid.</p><a class="b p" style="text-decoration:none" href="#/open">See open predictions</a></div>`}</div>`;
  },
  wallet() {
    if (!S.user) return gate("Wallet", "Log in to add funds, withdraw and see your history.");
    const day = t => { const d = Math.round((new Date().setHours(0,0,0,0) - new Date(t).setHours(0,0,0,0)) / 864e5); return d === 0 ? "Today" : d === 1 ? "Yesterday" : new Date(t).toLocaleDateString("en-GB", { day:"numeric", month:"long" }); };
    const inplay = S.pos.filter(p => Qof(p.q).st !== "paid").reduce((a, p) => a + p.amt, 0); let d = "";
    const body = [...S.tx].sort((a, b) => b.t - a.t).map(t => { const k = day(t.t), h = k !== d ? `${d ? "</div>" : ""}<h2 class="grp">${d = k}</h2><div class="rows g">` : ""; return h + `<div class="row"><span class="ico">${I(t.k === "won" ? "ok" : t.k === "in" ? "down" : t.k === "wd" ? "up" : "ask")}</span><p>${esc(t.n)}<br><small>${{ won:"Won", in:"Added", out:"Prediction", wd:t.p || "Withdrawal" }[t.k]}, ${clock(t.t)}</small></p><span class="num rt ${t.a > 0 ? "pos" : ""}" style="font-weight:700">${t.a > 0 ? "+" : ""}${m2(t.a)}</span></div>`; }).join("");
    return `<div class="page"><h1>Wallet</h1><div class="wal"><div>${body ? body + "</div>" : `<div class="empty g"><h2>No history yet</h2><p>Everything you add, predict, win and withdraw is listed here.</p></div>`}</div><aside class="g"><p style="color:var(--t2)">Balance</p><p class="bigb"><span class="num">${m2(bal())}</span> <span style="font-size:17px;font-weight:500;color:var(--t2)">USDC</span></p><div style="display:grid;gap:10px"><button class="b p big" data-a="sheet" data-k="fund">Add funds</button><button class="b big" data-a="sheet" data-k="out" ${bal() < 1 ? "disabled" : ""}>Withdraw</button></div>${inplay ? `<dl style="margin-top:20px"><div><dt>In open predictions</dt><dd class="num">${m2(inplay)}</dd></div></dl>` : ""}</aside></div></div>`;
  },
  s(h) {
    const s = R[h], f = S.follow.has(h);
    return `<div class="stream" data-stream="${h}"><section class="low"><div class="who g">${av(h, 44)}<p><strong>${esc(s.t)}</strong><span>${s.n}, ${s.g}, <span class="num">${s.v.toLocaleString("en-US")}</span> watching</span></p><button class="b s" data-a="follow" data-h="${h}">${f ? "Following" : "Follow"}</button><button class="b s" data-a="sheet" data-k="tip" data-h="${h}">Tip</button><div class="ctl g"><button class="ib" data-a="sound" aria-label="Sound">${I(S.sound ? "vol" : "mute")}</button><button class="ib" data-a="bare" aria-label="Hide or show panels" title="Hide panels">${I("hide")}</button></div></div><div class="dock g" id="dock" data-h="${h}">${dock(h)}</div></section>
    ${chatBox(h)}</div>`;
  },
  studio() { return `<div class="stream stu"><section class="low"><div class="who g">${av(ME, 44)}<p><strong>You are live</strong><span><span class="num">842</span> watching, bonus hunt 212</span></p></div></section><div class="col"><section class="deck g" id="deck">${deck()}</section>${chatBox(ME)}</div></div>`; },
};
const gate = (t, d) => `<div class="page"><h1>${t}</h1><div class="empty g"><h2>Log in first</h2><p>${d}</p><button class="b p" data-a="sheet" data-k="login">Log in</button></div></div>`;

/* Streamer: one thing to do at every moment */
const ME = "nordic-slots-god";
function deck() {
  const q = Q.filter(q => q.own && !q.arch).pop(), s = S.stu;
  const list = Q.filter(x => x.own && x.res).slice(-3).reverse();
  let top;
  if (!q || q.st === "review") top = `<h2 style="font-size:23px">Ask your viewers</h2><form class="ask" data-f="ask"><label class="sr" for="askin">Your question</label><textarea id="askin" placeholder="${s.rec ? "Listening" : "Will the next bonus pay over 200x?"}">${esc(s.text)}</textarea><button type="button" class="ib ${s.rec ? "rec" : ""}" data-a="mic" aria-label="Ask by voice">${I("mic")}</button></form><div><p class="note" style="margin-bottom:8px">Closes after</p><div class="quick">${[1, 3, 5, 10].map(n => `<button class="b s" data-a="dur" data-n="${n}" aria-pressed="${s.dur === n}" ${s.dur === n ? `style="background:#fff;color:#111"` : ""}>${n} min</button>`).join("")}</div></div><button class="b p big" data-a="askgo" ${s.text.trim().length > 5 ? "" : "disabled"} id="askbtn">Ask now</button>`;
  else if (q.st === "open") top = `<div><h2 style="font-size:23px">${esc(q.q)}</h2><p class="num" style="font-size:54px;font-weight:700;line-height:1.1;margin-top:14px" data-cd="${q.id}">${cd(left(q))}</p>${cl(q)}</div><div>${tube(q).replace(/<button /g, "<button disabled style-o ").replace(/ style-o/g, "")}<p class="note" style="margin-top:10px"><span class="num" data-pool="${q.id}">${m2(total(q))}</span> USDC in from viewers</p></div><div class="opt"><button class="b" data-a="more" data-q="${q.id}">Add 1 minute</button><button class="b" data-a="close" data-q="${q.id}">Close now</button></div>`;
  else top = `<div><p class="note" style="margin-bottom:6px">What happened?</p><h2 style="font-size:23px">${esc(q.q)}</h2></div><div class="set"><button class="y" data-a="settle" data-q="${q.id}" data-s="YES">Yes</button><button class="o" data-a="settle" data-q="${q.id}" data-s="NO">No</button></div><p class="note">The last 30 seconds are saved as a clip with your answer. Viewers have 30 minutes to challenge it, then winners are paid.</p><button class="ln" data-a="refund" data-q="${q.id}">It can't be decided, refund everyone</button>`;
  return top + (list.length ? `<div style="border-top:1px solid var(--line);padding-top:16px"><h3 style="font-size:16px;margin-bottom:8px">Your results</h3>${list.map(x => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto;padding:8px 0;min-height:0"><p>${esc(x.q)}<br><small>${x.res === "REFUND" ? "Refunded" : x.st === "paid" ? "Winners paid" : `Pays out at ${clock(x.payAt)}`}</small></p>${x.res === "REFUND" ? "" : chip(x.res)}</div>`).join("")}</div>` : "");
}

/* ---------- sheets ---------- */
const head = t => `<header><h2>${t}</h2><button class="ib" data-a="shut" aria-label="Close">${I("x")}</button></header>`;
const done = (t, d, b) => `<div class="st" style="justify-items:start"><div class="done">${I("ok")}</div><h2>${t}</h2><p style="color:var(--t2)">${d}</p>${b}</div>`;
const SH = {
  signup() { return head("Create your account") + `<form class="st" data-f="signup"><button type="button" class="b big w" data-a="oauth">Continue with Google</button><div class="f"><label for="un">Username</label><input id="un" autocomplete="username" required minlength="3" placeholder="How chat will see you"></div><div class="f"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required placeholder="you@example.com"></div><label class="ck"><input type="checkbox" required>I am 18 or older and accept the terms</label><button class="b p big w">Create account</button><p class="note">Have an account? <button type="button" class="ln" data-a="sheet" data-k="login">Log in</button></p></form>`; },
  login() { return head("Welcome back") + `<form class="st" data-f="login"><button type="button" class="b big w" data-a="oauth" data-n="1">Continue with Google</button><div class="f"><label for="em">Email</label><input id="em" name="email" type="email" autocomplete="username" required placeholder="you@example.com"></div><button class="b p big w">Email me a login link</button><p class="note">New here? <button type="button" class="ln" data-a="sheet" data-k="signup">Create an account</button></p></form>`; },
  fund(x) {
    x.way ||= "card"; x.amt ||= 50;
    if (x.done) return head("") + done(`${m2(x.amt)} USDC added`, "Your balance is ready to use.", `<button class="b p big w" data-a="shut">${S.pick ? "Back to my prediction" : "Done"}</button>`);
    if (x.busy) return head("Add funds") + `<div class="st"><p>Waiting for the payment to be confirmed.</p><div class="cl"><i style="width:60%"></i></div><p class="note">This usually takes a few seconds.</p></div>`;
    return head("Add funds") + `<div class="st"><div class="opt"><button data-a="way" data-n="card" aria-pressed="${x.way === "card"}">Card<small>Apple Pay, Google Pay</small></button><button data-a="way" data-n="usdc" aria-pressed="${x.way === "usdc"}">Crypto<small>USDC on Polygon</small></button></div>${x.way === "card" ? `<div class="opt three">${[20, 50, 100].map(n => `<button class="num" data-a="famt" data-n="${n}" aria-pressed="${x.amt === n}">${n}</button>`).join("")}</div><button class="b p big w" data-a="fundgo">Continue to payment</button><p class="note">You see the final price and any fee before you pay. The payment goes through our payment partner.</p>` : `<div><p class="note" style="margin-bottom:8px">Send USDC to your address</p><div class="addr"><code>0x4c1E7a90bD35f28C6e41A7c0D92b6F83a51E09d7</code><button class="b s" data-a="copy" data-t="0x4c1E7a90bD35f28C6e41A7c0D92b6F83a51E09d7">Copy</button></div></div><p class="note">Only USDC, only on Polygon. Anything else sent here is lost.</p><button class="b p big w" data-a="fundgo">I have sent it</button>`}</div>`;
  },
  out(x) {
    if (x.step === 2) return head("Check your email") + `<form class="st" data-f="code"><p style="color:var(--t2)">We sent a 6 digit code. You only do this the first time.</p><div class="f"><label for="code">Code</label><input id="code" class="num" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required style="font-size:26px;letter-spacing:.3em"></div>${x.err ? `<p class="err">That code did not match. Try 246810.</p>` : ""}<button class="b p big w">Withdraw ${m2(x.amt)} USDC</button><p class="note">Preview code: 246810</p></form>`;
    if (x.step === 3) return head("") + done(`${m2(x.amt)} USDC is on its way`, "It usually arrives within a few minutes. You can follow it in your wallet.", `<button class="b p big w" data-a="shut">Done</button>`);
    return head("Withdraw") + `<form class="st" data-f="out"><div class="f"><label for="oa">Amount, up to <span class="num">${m2(bal())}</span> USDC</label><input id="oa" name="amount" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" class="num" inputmode="decimal" required value="${x.amt || ""}" placeholder="0.00"></div><div class="f"><label for="ow">Your wallet address on Polygon</label><input id="ow" name="address" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" required placeholder="0x" value="${esc(x.to || "")}"></div>${x.err ? `<p class="err">${x.err}</p>` : ""}<button class="b p big w">Continue</button></form>`;
  },
  detail(x) {
    const p = S.pos.find(p => p.id === x.p), q = Qof(p.q), won = p.side === q.res, k = stage(q), li = (i, t, s) => `<li class="${k >= i ? "d" : ""}">${t}${s ? `<small>${s}</small>` : ""}</li>`;
    if (x.ch) return head("Challenge this result") + `<form class="st" data-f="challenge"><p style="color:var(--t2)">Say what really happened. Payouts wait until a person has checked it.</p><div class="f"><label for="cw">What did you see?</label><input id="cw" required minlength="8" placeholder="At 2:14 the screen shows"></div><button class="b p big w">Send challenge</button></form>`;
    return head(esc(q.q)) + `<div class="st"><div class="meta" style="margin:0">${chip(p.side)}<span>${R[q.h].n}</span></div><dl><div class="hi"><dt>${q.res && !won ? "Back to you" : q.res ? "Back to you" : "Back to you if right"}</dt><dd class="num" ${q.res && !won ? `style="color:#fff"` : ""}>${q.res && !won ? "0.00" : m2(back(p))}</dd></div><div><dt>You put in</dt><dd class="num">${m2(p.amt)}</dd></div></dl>
    <ol class="tl">${li(0, "Predicted", `${clock(p.t)}, <span class="num">${p.hash.slice(0, 6)}…${p.hash.slice(-4)}</span> <button class="ln" data-a="copy" data-t="${p.hash}">Copy record</button>`)}${li(1, "Closed", k >= 1 ? clock(q.closes) : `in <span class="num" data-cd="${q.id}">${cd(left(q))}</span>`)}${li(2, q.res ? `Result: ${q.res === "YES" ? "Yes" : "No"}` : "Result", q.res ? `Posted by ${R[q.h].n} at ${clock(q.resAt)}. ${esc(q.evid)}.` : `Posted by ${R[q.h].n}, with a clip`)}${li(3, q.res && !won ? "Finished" : "Paid to your wallet", q.ch ? "On hold while your challenge is checked" : k === 3 ? clock(q.paidAt) : q.res ? `${clock(q.payAt)}, after 30 minutes to challenge` : "30 minutes after the result")}</ol>
    ${q.res ? `<a class="pic" href="#/s/${q.h}" style="display:block;aspect-ratio:16/7" aria-label="Clip"><img src="${pic(q.h)}" alt=""><div class="plate g"><span class="num">0:30</span><span>Clip of the result</span></div></a>` : ""}
    ${q.st === "review" && !q.ch ? `<button class="ln" style="justify-self:start" data-a="challenge">This result is wrong</button>` : ""}<a class="b w" style="text-decoration:none" href="#/s/${q.h}">Go to the stream</a></div>`;
  },
  rule(x) { const q = Qof(x.q), l = PAST[q.h] || []; return head("How it is decided") + `<div class="st"><p>${esc(q.rule)}</p><ol class="tl"><li class="d">${R[q.h].n} posts the result<small>With a clip from the stream</small></li><li class="d">30 minutes to challenge it<small>A challenge stops the payout until a person has checked it</small></li><li class="d">Winners share the pool<small>By how much each put in, after a 4% fee</small></li></ol>${l.length ? `<button class="b w" data-a="past" data-h="${q.h}">Past results from ${R[q.h].n}</button>` : ""}</div>`; },
  past(x) { const l = PAST[x.h] || []; return head(`Past results`) + `<div class="flows">${l.length ? l.map(p => `<div class="row"><p>${esc(p[0])}<br><small>${p[3]}, <span class="num">${p[2].toLocaleString("en-US")}</span> USDC pool</small></p>${chip(p[1])}</div>`).join("") : `<p style="padding:0 12px;color:var(--t2)">${R[x.h].n} has no finished predictions yet.</p>`}</div>`; },
  tip(x) { x.amt ||= 5; if (x.done) return head("") + done("Tip sent", `${R[x.h].n} sees it on stream now.`, `<button class="b p big w" data-a="shut">Done</button>`); const sh = x.amt > bal(); return head(`Tip ${R[x.h].n}`) + `<div class="st"><div class="opt three">${[2, 5, 20].map(n => `<button class="num" data-a="famt" data-n="${n}" aria-pressed="${x.amt === n}">${n}</button>`).join("")}</div>${!S.user ? `<button class="b p big w" data-a="sheet" data-k="signup">Sign up to tip</button>` : sh ? `<button class="b p big w" data-a="sheet" data-k="fund">Add funds to tip</button>` : `<button class="b p big w" data-a="tipgo">Send ${m2(x.amt)} USDC</button>`}</div>`; },
  account() { return head(esc(S.user.n)) + `<div class="flows"><a class="row" style="text-decoration:none" href="#/mine"><p>My predictions</p></a><a class="row" style="text-decoration:none" href="#/wallet"><p>Wallet</p><span class="num">${m2(bal())}</span></a><a class="row" style="text-decoration:none" href="#/studio"><p>Go to my stream</p></a><button class="row" data-a="logout"><p>Log out</p></button></div>`; },
  flows() { return head("Preview flows") + `<div class="flows">${FLOWS.map((f, i) => `<button class="row" data-a="flow" data-n="${i}"><p>${f[0]}<br><small>${f[1]}</small></p></button>`).join("")}</div><p class="note" style="margin-top:14px">Demo data. Each flow starts fresh, no real money moves.</p>`; },
};
const FLOWS = [
  ["First visit","Logged out, home page", "home", () => {}],
  ["First prediction","Pick a side, sign up, add funds, confirm", "s/renoblitz", () => { S.pick = { q:"q1", side:"YES", amt:10 }; }],
  ["Predict with a balance","Logged in, funds ready", "s/novadrift", () => { login(); seedHistory(); }],
  ["Follow it to the payout","Closed, result, 30 minutes, paid", "s/renoblitz", () => { login(); seedHistory(); place(Qof("q1"), "YES", 10).saving = false; close(Qof("q1")); Qof("q1").hold = 1; }],
  ["My predictions","Open, waiting and finished", "mine", () => { login(); seedHistory(); place(Qof("q2"), "YES", 15).saving = false; place(Qof("q5"), "NO", 10).saving = false; place(Qof("q6"), "YES", 5).saving = false; const w = Qof("q5"); close(w); w.hold = 1; const r = Qof("q6"); close(r); settle(r, "YES"); r.resAt -= 6e5; r.payAt -= 6e5; $("#toast").innerHTML = ""; }],
  ["Withdraw","From wallet to your own address", "wallet", () => { login(); seedHistory(); S.sheet = { k:"out" }; }],
  ["Stream with no prediction","What viewers see in between", "s/sophie-carter", () => { login(); seedHistory(); }],
  ["Streamer: ask and post a result","Voice or text, then one tap", "studio", () => { login(); seedHistory(); }],
];

/* ---------- drawing ---------- */
function chrome() {
  const r = route(); $("#top").className = phone() ? "m" : ""; const nav = [["home","Home","home"],["streams","Streams","live"],["open",phone() ? "Open" : "Open predictions","ask"],["mine",phone() ? "Mine" : "My predictions","mine"],["wallet","Wallet","wallet"]];
  const links = nav.map(n => `<a class="n" href="#/${n[0]}" ${r.p === n[0] ? 'aria-current="page"' : ""}>${I(n[2])}<span>${n[1]}</span></a>`).join("");
  const logo = `<a class="logo" href="#/home" aria-label="xp.live home"><span><b>x</b><em>p</em></span><small>.live</small></a>`;
  $("#rail").innerHTML = logo + links + `<div class="faces">${["renoblitz","mirelasun","marblerally"].map(h => `<a href="#/s/${h}" title="${R[h].n} is live" aria-label="${R[h].n} is live">${av(h, 42)}</a>`).join("")}</div><button class="b s fl" style="padding:0" data-a="sheet" data-k="flows">Flows</button>`;
  $("#tabs").innerHTML = links;
  const s = r.p === "s" ? R[r.a] : null, keep = document.activeElement?.id === "find";
  if (!keep) $("#top").innerHTML = `<a class="back" style="text-decoration:none" href="#/streams">${I("back")}${s ? av(s.h, 32) + `<span>${s.n}</span>` : "<span>Streams</span>"}</a>${s && phone() ? `<button class="b s g" data-a="follow" data-h="${s.h}">${S.follow.has(s.h) ? "Following" : "Follow"}</button>` : ""}${phone() ? logo + `<button class="ln fl2" data-a="sheet" data-k="flows">Flows</button>` : ""}<label class="srch g">${I("search")}<span class="sr">Search</span><input id="find" type="search" name="q" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" readonly onfocus="this.readOnly=false" placeholder="Creator or game" value="${esc(S.search)}"></label><div class="r g">${S.user ? `<a class="bal" style="text-decoration:none" href="#/wallet" aria-label="Wallet balance"><span class="num" id="bal" style="font-weight:700">${m2(bal())}</span></a><button class="ib" data-a="sheet" data-k="account" aria-label="Account">${av("me", 36)}</button>` : `${phone() ? "" : `<button class="b" style="background:none;box-shadow:none" data-a="sheet" data-k="login">Log in</button>`}<button class="b x ${S.pick ? "" : "p"}" data-a="sheet" data-k="signup">Sign up</button>`}</div>`;
}
let shown = "";
function draw() {
  const r = route(), key = r.p + "/" + (r.a || ""), f = document.activeElement?.id, sel = f && /^(amt|askin)$/.test(f) ? document.activeElement.selectionStart : null;
  document.body.classList.toggle("onstream", r.p === "s"); document.body.classList.toggle("home", r.p === "home" && scrollY < 200); document.body.classList.toggle("lock", (r.p === "s" || r.p === "studio") || !!S.sheet); document.body.classList.toggle("ticketing", r.p === "s" && !!S.pick);
  if (r.p === "s" && shown === key) { $("#dock").innerHTML = dock(r.a); }
  else if (r.p === "studio" && shown === key) $("#deck").innerHTML = deck();
  else { $("#view").innerHTML = (V[r.p] || V.home)(r.a); if ($("#log")) $("#log").scrollTop = 1e6; }
  $(".stream")?.classList.toggle("bare", S.bare); document.body.classList.toggle("wide", S.bare); document.body.classList.toggle("instudio", r.p === "studio");
  if (shown !== key) { scrollTo(0, 0); shown = key; }
  chrome(); drawSheet();
  if (f) { const e = document.getElementById(f); if (e && e !== document.activeElement) { e.focus({ preventScroll:true }); if (sel != null) e.setSelectionRange(sel, sel); } }
  if (!S.pick && r.p === "s" && !S.bare) document.body.style.setProperty("--low", $(".low").offsetHeight + "px"); // the picture takes whatever the panels leave
  scene(r);
}
let lastSheet = "", opener;
function drawSheet() {
  const s = S.sheet, el = $("#sheet"), k = s ? s.k + (s.step || "") + (s.done || "") + (s.ch || "") : "";
  if (!s) { if (lastSheet) { el.className = ""; el.innerHTML = ""; lastSheet = ""; opener?.isConnected && opener.focus?.(); } return; }
  const t = el.querySelector(".sh")?.scrollTop, vals = [...el.querySelectorAll("input")].map(i => [i.id, i.value, i.checked]), same = k === lastSheet;
  el.className = "on"; el.innerHTML = `<div class="sh g" role="dialog" aria-modal="true" ${same ? 'style="animation:none"' : ""}>${SH[s.k](s)}</div>`;
  if (same) { vals.forEach(([i, v, c]) => { const n = i && document.getElementById(i); if (n) { n.value = v; } }); el.querySelector(".sh").scrollTop = t; el.querySelector("input[type=checkbox]") && (el.querySelector("input[type=checkbox]").checked = vals.find(v => !v[0])?.[2] || false); }
  else (el.querySelector(phone() ? ".ib" : ".sh input:not([type=checkbox]), .sh .p, .ib"))?.focus({ preventScroll:true });
  lastSheet = k;
}
const open = (k, x = {}) => { if (!S.sheet) opener = document.activeElement; S.sheet = { k, ...x }; draw(); };
function toast(h) { const d = document.createElement("div"); d.className = "g"; d.innerHTML = h; $("#toast").replaceChildren(d); setTimeout(() => d.remove(), 5200); }
const flash = () => { const b = $("#bal"); if (b) { b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash"); } };

/* The stream (PLACEHOLDER: Mux/HLS player) and the light it throws on the page */
let onAir = "", lit = "", frame;
function scene(r) {
  const h = r.p === "s" ? r.a : r.p === "home" ? HERO : r.p === "studio" ? ME : null, st = $("#stage"), light = h || (r.p === "wallet" || r.p === "mine" ? "novadrift" : HERO);
  st.dataset.m = r.p === "home" ? "hero" : h ? "full" : "none";
  if (light !== lit) { lit = light; const i = document.createElement("i"); i.style.backgroundImage = `url(${pic(light, "mq")})`; $("#amb").append(i); requestAnimationFrame(() => requestAnimationFrame(() => i.classList.add("on"))); const o = [...$("#amb").children].slice(0, -1); setTimeout(() => o.forEach(x => x.remove()), 1100); }
  if ((h || "") !== onAir) {
    onAir = h || ""; st.innerHTML = ""; S.sound = false; if (!h) return;
    st.style.backgroundImage = `url(${pic(h, "maxres")})`; const s = R[h];
    const p = new URLSearchParams({ autoplay:1, mute:1, controls:0, disablekb:1, fs:0, iv_load_policy:3, playsinline:1, rel:0, loop:1, playlist:s.yt, start:s.at, enablejsapi:1, origin:location.origin });
    st.innerHTML = `<iframe title="${s.n} live video" tabindex="-1" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/${s.yt}?${p}"></iframe>`; frame = st.firstChild;
    const f = frame, ping = () => f.contentWindow?.postMessage(JSON.stringify({ event:"listening", id:1, channel:"widget" }), "*"); f.onload = () => [0, 500, 1500, 3000].forEach(t => setTimeout(ping, t));
  }
}
addEventListener("message", e => { if (!frame || e.source !== frame.contentWindow) return; try { const d = JSON.parse(e.data); if (d.info?.playerState === 1) setTimeout(() => frame.classList.add("on"), 900); } catch {} });
const yt = (func, args = []) => frame?.contentWindow?.postMessage(JSON.stringify({ event:"command", func, args }), "*");
new ResizeObserver(([e]) => { e.target.style.setProperty("--sw", e.contentRect.width + "px"); e.target.style.setProperty("--sh", e.contentRect.height + "px"); }).observe($("#stage"));

/* ---------- actions ---------- */
function signedIn(n) { login(n || "martin"); S.sheet = null; shown = ""; toast(`Welcome, ${esc(S.user.n)}`); if (S.pick && bal() < S.pick.amt) S.sheet = { k:"fund" }; draw(); }
const A = {
  pick(d) { const q = Qof(d.q), same = S.pick?.q === q.id && S.pick.side === d.s; if (q.st !== "open") return; if (same) S.pick = null; else S.pick = { q:q.id, side:d.s, amt:S.pick?.amt || 10 }; const to = "#/s/" + q.h; if (location.hash !== to && S.pick) location.hash = to; else draw(); },
  unpick() { S.pick = null; draw(); }, amt(d) { S.pick.amt = +d.n; draw(); },
  confirm() { const k = S.pick, q = Qof(k.q); if (q.st !== "open" || k.amt > bal() || k.amt < 1) return; const p = place(q, k.side, k.amt); p.saving = true; S.pick = null; draw(); flash(); setTimeout(() => { p.saving = false; draw(); toast(`You predicted ${k.side === "YES" ? "Yes" : "No"}. We'll tell you the result`); }, 1500); /* PLACEHOLDER: chain confirmation */ },
  skip(d) { skip(Qof(d.q)); }, arch(d) { Qof(d.q).arch = true; draw(); },
  sheet(d) { open(d.k, d.h ? { h:d.h } : {}); }, shut() { S.sheet = null; draw(); },
  rule(d) { open("rule", { q:d.q }); }, past(d) { open("past", { h:d.h }); }, detail(d) { open("detail", { p:d.p }); }, challenge() { S.sheet.ch = 1; draw(); },
  oauth(d) { if (d.n) seedHistory(); signedIn(); }, logout() { reset(); location.hash = "#/home"; draw(); },
  way(d) { S.sheet.way = d.n; draw(); }, famt(d) { S.sheet.amt = +d.n; draw(); },
  fundgo() { const s = S.sheet; s.busy = 1; draw(); setTimeout(() => { s.busy = 0; s.done = 1; tx(s.amt, s.way === "card" ? "Added by card" : "USDC received", "in"); draw(); flash(); }, 1600); },
  tipgo() { const s = S.sheet; tx(-s.amt, "Tip to " + R[s.h].n, "wd"); S.tx[0].p = "Tip"; s.done = 1; say(s.h, { ev:`${S.user.n} tipped ${s.amt} USDC`, s:"Thank you!" }); draw(); flash(); },
  async copy(d, b) { try { await navigator.clipboard.writeText(d.t); b.textContent = "Copied"; } catch { toast("Copy did not work. Select the text and copy it."); } },
  follow(d) { if (!S.user) return open("signup"); S.follow.has(d.h) ? S.follow.delete(d.h) : S.follow.add(d.h); document.querySelectorAll("[data-a=follow]").forEach(b => b.textContent = S.follow.has(d.h) ? "Following" : "Follow"); },
  notify(d) { if (!S.user) return open("signup"); S.notify.has(d.h) ? S.notify.delete(d.h) : S.notify.add(d.h); draw(); },
  sound(d, b) { S.sound = !S.sound; yt(S.sound ? "unMute" : "mute"); b.innerHTML = I(S.sound ? "vol" : "mute"); }, bare() { S.bare = !S.bare; draw(); },
  only(d) { S.only = !!d.n; draw(); }, clear() { S.search = ""; S.only = false; $("#find").value = ""; draw(); },
  flow(d) { const f = FLOWS[d.n]; reset(); S.sheet = null; shown = ""; f[3](); const to = "#/" + f[2]; if (location.hash !== to) { S.keep = 1; location.hash = to; } else draw(); },
  dur(d) { S.stu.dur = +d.n; draw(); },
  mic() { const s = S.stu; if (s.rec) return; s.rec = 1; s.text = ""; draw(); const t = "Will the next bonus pay over 200x?".split(" "); let i = 0; const go = setInterval(() => { s.text += (i ? " " : "") + t[i++]; if (i === t.length) { clearInterval(go); s.rec = 0; } if (route().p === "studio") draw(); }, 230); /* PLACEHOLDER: speech to text */ },
  askgo() { const s = S.stu; Q.filter(q => q.own).forEach(q => q.arch = true); ask(ME, s.text.trim(), "As shown on stream.", s.dur * 60, { own:1, y:0, n:0 }); s.text = ""; draw(); },
  more(d) { const q = Qof(d.q); q.closes += 6e4; q.d += 60; draw(); }, close(d) { close(Qof(d.q)); }, settle(d) { settle(Qof(d.q), d.s); toast("Result posted. Winners are paid in 30 minutes"); },
  refund(d) { const q = Qof(d.q); q.st = "review"; q.res = "REFUND"; toast("Everyone gets their funds back"); draw(); },
};
document.addEventListener("click", e => { if (e.target.id === "sheet") return A.shut(); const a = e.target.closest("a[href^='#']"); if (a && S.sheet) { S.sheet = null; if (a.hash === location.hash) draw(); } const b = e.target.closest("[data-a]"); if (b && !b.disabled) A[b.dataset.a](b.dataset, b); });
document.addEventListener("keydown", e => { const sh = $("#sheet .sh"); if (e.key === "Escape") S.sheet ? A.shut() : S.pick && A.unpick(); if (e.key === "Tab" && sh) { const f = [...sh.querySelectorAll("button:not(:disabled),a,input")]; if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } } });
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "amt" || t.id === "rng") { const v = Math.max(0, Math.round((parseFloat(t.value.replace(",", ".")) || 0) * 100) / 100), was = S.pick.amt > bal(); S.pick.amt = v; if (t.id === "rng") { t.style.setProperty("--p", v / t.max * 100 + "%"); $("#amt").value = v; } else { const r = $("#rng"); r.value = v; r.style.setProperty("--p", Math.min(100, v / r.max * 100) + "%"); } $("#sum").innerHTML = sum(Qof(S.pick.q), S.pick); const b = $("[data-a=confirm]"); if (was !== v > bal()) { if (t.id === "amt") draw(); } else if (b) { b.textContent = `Predict ${S.pick.side === "YES" ? "Yes" : "No"} for ${m2(v)}`; b.disabled = v < 1; } }
  if (t.id === "find") { S.search = t.value; if (route().p !== "streams") location.hash = "#/streams"; else $("#view").innerHTML = V.streams(); }
  if (t.id === "askin") { S.stu.text = t.value; $("#askbtn").disabled = t.value.trim().length < 6; }
});
document.addEventListener("change", e => { if (e.target.id === "rng") draw(); });
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target.dataset.f, s = S.sheet;
  if (f === "signup") signedIn($("#un").value.trim());
  if (f === "login") { seedHistory(); signedIn(); }
  if (f === "chat") { const i = $("#chatin"), h = e.target.dataset.h; if (!S.user) return open("signup"); if (i.value.trim()) { say(h, { u:S.user.n, s:i.value.trim(), me:1 }); i.value = ""; $("#log").scrollTop = 1e6; } }
  if (f === "out") { const a = Math.round(parseFloat($("#oa").value.replace(",", ".")) * 100) / 100, to = $("#ow").value.trim(); s.amt = a; s.to = to; s.err = !(a > 0) ? "Enter an amount." : a > bal() ? `You have ${m2(bal())} USDC. Enter that or less.` : !/^0x[0-9a-fA-F]{40}$/.test(to) ? "That is not a Polygon address. It starts with 0x and has 42 characters." : ""; if (!s.err) s.step = S.verified ? 3 : 2; if (s.step === 3) wd(s); draw(); }
  if (f === "code") { if ($("#code").value !== "246810") s.err = 1; else { s.err = 0; s.step = 3; S.verified = 1; wd(s); } draw(); flash(); }
  if (f === "challenge") { const q = Qof(S.pos.find(p => p.id === s.p).q); q.ch = 1; S.sheet = null; toast("Challenge sent. The payout waits until it is checked"); draw(); }
});
const wd = s => { tx(-s.amt, "To " + s.to.slice(0, 6) + "…" + s.to.slice(-4), "wd"); };

/* ---------- clock ---------- */
const all = (s, f) => document.querySelectorAll(s).forEach(f);
let n = 0;
setInterval(() => {
  n++;
  for (const q of [...Q]) {
    if (q.st === "open" && left(q) <= 0) close(q);
    else if (q.st === "waiting" && !q.own && !q.hold && now() - q.wAt > 20000) settle(q);
    else if (q.st === "review" && !q.ch && now() > q.payAt && q.res !== "REFUND") pay(q);
    // PLACEHOLDER: other viewers joining. Pools and estimates move until the question closes.
    if (q.st === "open" && Math.random() < (q.own ? .7 : .14)) { const a = [2, 5, 10, 15, 25][Math.random() * 5 | 0]; Math.random() < .5 ? q.y += a : q.n += a; moved(q); }
  }
  all("[data-cd]", e => e.textContent = cd(left(Qof(e.dataset.cd)))); all("[data-cl]", e => { const q = Qof(e.dataset.cl); e.style.width = Math.max(0, Math.min(100, left(q) / q.d * 100)) + "%"; });
  all("[data-hot]", e => { const q = Qof(e.dataset.hot); e.classList.toggle("hot", q.st === "open" && left(q) < 30); });
  const h = $("#log")?.dataset.h; if (h && n % 3 === 0) { const c = [...CHAT._, ...(CHAT[h] || []), ...(CHAT[h] || [])]; say(h, { u:NAMES[Math.random() * NAMES.length | 0], s:c[Math.random() * c.length | 0] }); }
}, 1000);
function moved(q) {
  for (const s of ["YES", "NO"]) { all(`[data-o="${q.id}${s}"]`, e => e.textContent = ox(q, s)); all(`[data-w="${q.id}${s}"]`, e => e.style.flexGrow = (pool(q, s) / total(q)).toFixed(3)); }
  all(`[data-pool="${q.id}"]`, e => e.textContent = m2(total(q))); const p = posOf(q); if (p) all(`[data-bk="${p.id}"]`, e => e.textContent = m2(back(p)));
  if (S.pick?.q === q.id && $("#sum")) { $("#sum").innerHTML = sum(q, S.pick); $("#sum .hi dd").classList.add("flash"); }
}
function enter() {
  const r = route(); if (r.p === "flow") { const i = Math.min(FLOWS.length, Math.max(1, +r.a || 1)) - 1; history.replaceState(0, "", "#/" + FLOWS[i][2]); return A.flow({ n:i }); }
  if (r.p === "s" && !R[r.a]) return void (location.hash = "#/streams");
  
  if (S.pick && (r.p !== "s" || Qof(S.pick.q).h !== r.a)) S.pick = null;
  S.bare = false; if (S.keep) S.keep = 0; else S.sheet = null; $("#toast").innerHTML = ""; draw();
}
addEventListener("hashchange", enter); let wide = phone(); addEventListener("resize", () => { if (wide !== phone()) { wide = phone(); shown = ""; draw(); } });
reset(); enter();
addEventListener("scroll", () => document.body.classList.toggle("home", route().p === "home" && scrollY < 200), { passive:true });

/* Phones: pull a sheet down to close it */
let ty = null;
addEventListener("touchstart", e => { const s = e.target.closest(".sh"); ty = s && phone() && s.scrollTop <= 0 && !e.target.closest("input") ? e.touches[0].clientY : null; }, { passive:true });
addEventListener("touchmove", e => { const s = $("#sheet .sh"); if (ty == null || !s) return; const d = e.touches[0].clientY - ty; if (d > 0) s.style.transform = `translateY(${d}px)`; }, { passive:true });
addEventListener("touchend", e => { const s = $("#sheet .sh"); if (ty == null || !s) return; const d = e.changedTouches[0].clientY - ty; ty = null; if (d > 90) A.shut(); else s.style.transform = ""; });
