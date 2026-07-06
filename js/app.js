// ═══════════════════════════════════════════════════════════════════
// Ciudadania English Coach — logica de la aplicacion
// Depende de js/data.js (QS, N400_QS, ENG_SENTENCES)
// ═══════════════════════════════════════════════════════════════════

// ── ESTADO ────────────────────────────────────────────────────────────
var prIdx = 0, prShow = false, prVerFilter = "all";
var prAnswered = false, prOpts = [], prSel = -1;
var fcIdx = 0, fcFlip = false;
var learned = [];
var answerMode = "choice";           // "choice" | "write"  (examen y entrevista)
var exVer = "2008", exQs = [], exIdx = 0, exAns = [];
var activeCat = "Todas", listVer = "all";
var intMode = "", intQs = [], intIdx = 0, intScore = 0, intGraded = [];

try { learned = JSON.parse(localStorage.getItem("cec_l") || "[]"); } catch(e) {}

function saveL() { try { localStorage.setItem("cec_l", JSON.stringify(learned)); } catch(e) {} }
function isL(n) { return learned.indexOf(n) >= 0; }
function toggleL(n) { var i = learned.indexOf(n); if(i>=0) learned.splice(i,1); else learned.push(n); saveL(); updateStats(); }

function updateStats() {
  document.getElementById("st1").textContent = learned.length;
  document.getElementById("st2").textContent = QS.length - learned.length;
}

// ── UTILIDADES COMPARTIDAS ────────────────────────────────────────────
function spk(txt) {
  if(!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  var u = new SpeechSynthesisUtterance(txt);
  u.lang = "en-US"; u.rate = 0.82;
  window.speechSynthesis.speak(u);
}

// Normaliza texto para comparar respuestas (minusculas, sin acentos ni signos)
function norm(s){
  return (s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")
    .replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
}
var STOP = {the:1,a:1,an:1,of:1,and:1,or:1,to:1,in:1,is:1,are:1,for:1,on:1,at:1,we:1,us:1,one:1,united:1,states:1,my:1,i:1};

// Valida una respuesta escrita contra la respuesta correcta (por palabras clave)
function checkAns(userText, correct){
  var u = norm(userText);
  if(!u) return false;
  if(/vary|varies/i.test(correct)) return true;               // "answers will vary"
  var opts = String(correct).split(/,|;|\/|\bor\b|\band\b/i).map(norm).filter(function(x){return x;});
  for(var i=0;i<opts.length;i++){
    var opt = opts[i]; if(!opt) continue;
    if(u.indexOf(opt) >= 0) return true;
    var words = opt.split(" ").filter(function(w){return w.length>2 && !STOP[w];});
    if(words.length && words.every(function(w){return u.indexOf(w) >= 0;})) return true;
    var nums = opt.match(/\d+/g);
    if(nums && nums.every(function(x){return u.indexOf(x) >= 0;})) return true;
  }
  return false;
}

// Genera n opciones (1 correcta + distractores) desde el banco de respuestas
function makeOpts(correct, n){
  var pool = QS.filter(function(x){return x.a!==correct;}).map(function(x){return x.a;});
  var seen = {}, uniq = [];
  for(var i=0;i<pool.length;i++){ if(!seen[pool[i]]){ seen[pool[i]]=1; uniq.push(pool[i]); } }
  uniq.sort(function(){return Math.random()-.5;});
  var opts = [correct];
  for(var i=0;i<uniq.length && opts.length<n;i++) opts.push(uniq[i]);
  return opts.sort(function(){return Math.random()-.5;});
}

// Dictado por voz (Web Speech API) — cae a texto si el navegador no lo soporta
function startVoice(inputEl, micBtn){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ alert("Tu navegador no permite dictado por voz (comun en algunos iPhone). Escribe tu respuesta."); return; }
  try{
    var r = new SR();
    r.lang = "en-US"; r.interimResults = false; r.maxAlternatives = 1;
    micBtn.textContent = "🔴"; micBtn.style.background = "#dc2626";
    r.onresult = function(e){ inputEl.value = e.results[0][0].transcript; };
    r.onend = function(){ micBtn.textContent = "🎤"; micBtn.style.background = ""; };
    r.onerror = function(){ micBtn.textContent = "🎤"; micBtn.style.background = ""; };
    r.start();
  }catch(err){ micBtn.textContent = "🎤"; micBtn.style.background = ""; }
}

// Modo de respuesta (elección múltiple / escribir) — compartido por examen y entrevista
function setAnswerMode(m){
  answerMode = m;
  ["ex-mode-choice","int-mode-choice"].forEach(function(id){ var e=document.getElementById(id); if(e) e.className = "vbtn" + (m==="choice"?" on":""); });
  ["ex-mode-write","int-mode-write"].forEach(function(id){ var e=document.getElementById(id); if(e) e.className = "vbtn" + (m==="write"?" on":""); });
}

// ── NAVEGACION DE PESTAÑAS ────────────────────────────────────────────
function showTab(id) {
  var ids = ["practice","flash","exam","interview","process","list"];
  var tabs = document.querySelectorAll(".tab");
  for(var i=0;i<ids.length;i++){
    document.getElementById(ids[i]).className = "page" + (ids[i]===id?" on":"");
    tabs[i].className = "tab" + (ids[i]===id?" on":"");
  }
  if(id==="list") { buildCatBtns(); buildList(); }
  if(id==="flash") updateFC();
  if(id==="process") buildProcess();
}

// ── PRACTICA (opción múltiple + validación) ───────────────────────────
function getPrQs() {
  return QS.filter(function(q){
    if(prVerFilter==="2008") return q.v===1;
    if(prVerFilter==="2025") return q.v===2;
    return true;
  });
}

function updatePR() {
  var qs = getPrQs();
  if(prIdx >= qs.length) prIdx = 0;
  var q = qs[prIdx];
  document.getElementById("pr-cat").textContent = q.cat;
  document.getElementById("pr-ver").textContent = q.v===1 ? "2008" : "2025";
  document.getElementById("pr-ver").className = q.v===1 ? "badge badge-y" : "badge badge-g";
  document.getElementById("pr-num").textContent = "Pregunta #" + q.n + " de " + QS.length;
  document.getElementById("pr-q").textContent = q.q;
  document.getElementById("pr-a").textContent = q.a;
  document.getElementById("pr-a2").textContent = q.a2;
  document.getElementById("pr-bar").style.width = Math.round((prIdx+1)/qs.length*100) + "%";
  document.getElementById("pr-ans").className = "atxt" + (prShow?" show":"");
  var lb = document.getElementById("pr-lbtn");
  if(isL(q.n)) { lb.textContent = "Aprendida"; lb.className = "btn bg"; }
  else { lb.textContent = "Marcar"; lb.className = "btn bo"; }
  lb.style.marginLeft = "auto";
  renderPrOpts();
}

function newPrOpts() {
  prAnswered = false; prShow = false; prSel = -1;
  var qs = getPrQs();
  if(prIdx >= qs.length) prIdx = 0;
  prOpts = makeOpts(qs[prIdx].a, 3);
}

function renderPrOpts() {
  var box = document.getElementById("pr-opts");
  if(!box) return;
  box.innerHTML = "";
  var q = getPrQs()[prIdx];
  for(var i=0;i<prOpts.length;i++){
    var btn = document.createElement("button");
    btn.className = "opt";
    btn.textContent = String.fromCharCode(65+i) + ". " + prOpts[i];
    btn.setAttribute("data-i", i);
    if(prAnswered){
      btn.onclick = null;
      if(prOpts[i]===q.a) btn.className = "opt ok";
      else if(prSel===i) btn.className = "opt no";
    } else {
      btn.onclick = function(){ prAnswer(parseInt(this.getAttribute("data-i"))); };
    }
    box.appendChild(btn);
  }
}

function prAnswer(i) {
  if(prAnswered) return;
  prAnswered = true; prSel = i; prShow = true;
  updatePR();
}

function prGo() { newPrOpts(); updatePR(); }

function setVerFilter(v) {
  prVerFilter = v; prIdx = 0;
  var ids = ["vf-all","vf-2008","vf-2025"], vals = ["all","2008","2025"];
  for(var i=0;i<ids.length;i++) {
    var on = vals[i]===v;
    var b = document.getElementById(ids[i]);
    b.className = "btn bo" + (on?" bp":"");
    b.style.color = on ? "white" : "";
    b.style.background = on ? "#0b2f6b" : "";
  }
  prGo();
}

function prNext() { var qs=getPrQs(); prIdx=(prIdx+1)%qs.length; prGo(); }
function prPrev() { var qs=getPrQs(); prIdx=(prIdx-1+qs.length)%qs.length; prGo(); }
function prRand() { prIdx=Math.floor(Math.random()*getPrQs().length); prGo(); }
function toggleLearnedCur() { toggleL(getPrQs()[prIdx].n); updatePR(); }

// ── TARJETAS ──────────────────────────────────────────────────────────
function updateFC() {
  var q = QS[fcIdx];
  document.getElementById("fc-card").className = "fc" + (fcFlip?" flip":"");
  document.getElementById("fc-hint").textContent = fcFlip ? "Respuesta" : "Pregunta";
  document.getElementById("fc-txt").textContent = fcFlip ? q.a : q.q;
  document.getElementById("fc-prog").textContent = (fcIdx+1) + " / " + QS.length;
  document.getElementById("fc-bar").style.width = Math.round((fcIdx+1)/QS.length*100) + "%";
}
function flipFC() { fcFlip = !fcFlip; updateFC(); }
function fcNext() { fcIdx=(fcIdx+1)%QS.length; fcFlip=false; updateFC(); }
function fcPrev() { fcIdx=(fcIdx-1+QS.length)%QS.length; fcFlip=false; updateFC(); }

// ── EXAMEN (elección múltiple o escribir) ─────────────────────────────
function selExVer(v) {
  exVer = v;
  var ids = ["ex-v1","ex-v2","ex-v3"], vals = ["2008","2025","full"];
  for(var i=0;i<3;i++) document.getElementById(ids[i]).className = "vbtn" + (vals[i]===v?" on":"");
}

function startExam() {
  var pool;
  if(exVer==="2008") pool = QS.filter(function(q){return q.v===1;}).sort(function(){return Math.random()-.5;}).slice(0,10);
  else if(exVer==="2025") pool = QS.slice().sort(function(){return Math.random()-.5;}).slice(0,20);
  else pool = QS.slice().sort(function(){return Math.random()-.5;});

  exQs = pool.map(function(q){
    var opts = makeOpts(q.a, 4);
    return {n:q.n, cat:q.cat, q:q.q, a:q.a, a2:q.a2, opts:opts, correct:opts.indexOf(q.a)};
  });
  exIdx = 0; exAns = [];
  document.getElementById("ex-start").className = "card hidden";
  document.getElementById("ex-result").className = "card hidden";
  document.getElementById("ex-q").className = "card";
  showExQ();
}

function showExQ() {
  var q = exQs[exIdx];
  document.getElementById("ex-cat").textContent = q.cat;
  document.getElementById("ex-prog").textContent = (exIdx+1) + "/" + exQs.length;
  document.getElementById("ex-bar").style.width = Math.round((exIdx+1)/exQs.length*100)+"%";
  document.getElementById("ex-qtxt").textContent = q.q;
  document.getElementById("ex-fb").className = "hidden";
  document.getElementById("ex-nxt").className = "hidden";

  var optBox = document.getElementById("ex-opts");
  var wrBox = document.getElementById("ex-write");
  optBox.innerHTML = "";

  if(answerMode==="write"){
    optBox.style.display = "none";
    wrBox.style.display = "block";
    var inp = document.getElementById("ex-input");
    inp.value = ""; inp.disabled = false;
    document.getElementById("ex-submit").style.display = "inline-block";
    try{ inp.focus(); }catch(e){}
  } else {
    wrBox.style.display = "none";
    optBox.style.display = "block";
    for(var i=0;i<q.opts.length;i++){
      var btn = document.createElement("button");
      btn.className = "opt";
      btn.textContent = String.fromCharCode(65+i) + ". " + q.opts[i];
      btn.setAttribute("data-i", i);
      btn.onclick = function(){ ansEx(parseInt(this.getAttribute("data-i"))); };
      optBox.appendChild(btn);
    }
  }
}

function ansEx(i) {
  if(exAns[exIdx] !== undefined) return;
  exAns[exIdx] = i;
  var q = exQs[exIdx];
  var opts = document.getElementById("ex-opts").querySelectorAll(".opt");
  for(var j=0;j<opts.length;j++){
    opts[j].onclick = null;
    if(j===q.correct) opts[j].className = "opt ok";
    else if(j===i) opts[j].className = "opt no";
  }
  exAfterAnswer(i===q.correct, q);
}

function exSubmit() {
  if(exAns[exIdx] !== undefined) return;
  var inp = document.getElementById("ex-input");
  var txt = (inp.value||"").trim();
  if(!txt) return;
  var q = exQs[exIdx];
  var ok = checkAns(txt, q.a);
  exAns[exIdx] = ok ? q.correct : -1;
  inp.disabled = true;
  document.getElementById("ex-submit").style.display = "none";
  exAfterAnswer(ok, q);
}

function exMic() { startVoice(document.getElementById("ex-input"), document.getElementById("ex-mic")); }

function exAfterAnswer(ok, q) {
  var fb = document.getElementById("ex-fb");
  fb.className = "";
  fb.style.background = ok ? "#dcfce7" : "#fee2e2";
  fb.style.color = ok ? "#166534" : "#991b1b";
  fb.textContent = ok ? "Correcto!" : ("Incorrecto. Respuesta: " + q.a);
  document.getElementById("ex-nxt").className = "";
  var nbt = document.getElementById("ex-nxt-btn");
  if(exIdx >= exQs.length-1){ nbt.textContent = "Ver resultados"; nbt.onclick = showResult; }
  else { nbt.textContent = "Siguiente"; nbt.onclick = exNext; }
}

function exNext() { exIdx++; showExQ(); }

function showResult() {
  var correct = 0;
  for(var i=0;i<exAns.length;i++) if(exAns[i]===exQs[i].correct) correct++;
  var total = exQs.length;
  var pct = Math.round(correct/total*100);
  var pass;
  if(exVer==="full") pass = pct>=60;
  else if(exVer==="2025") pass = correct>=12;
  else pass = correct>=6;

  document.getElementById("ex-q").className = "card hidden";
  document.getElementById("ex-result").className = "card";
  var circ = document.getElementById("ex-circ");
  circ.className = "circle " + (pass?"cpass":"cfail");
  document.getElementById("ex-sn").textContent = correct + "/" + total;
  document.getElementById("ex-sl").textContent = pass ? "APROBADO" : "REPROBADO";
  document.getElementById("ex-pct").textContent = pct + "%";
  document.getElementById("ex-pct").style.color = pass ? "#166534" : "#991b1b";
  document.getElementById("ex-msg").textContent = pass ? "Felicidades! Estas listo para la entrevista." : "Sigue practicando. Tu puedes lograrlo!";

  var catMap = {};
  for(var i=0;i<exQs.length;i++){
    var c = exQs[i].cat;
    if(!catMap[c]) catMap[c]={total:0,correct:0};
    catMap[c].total++;
    if(exAns[i]===exQs[i].correct) catMap[c].correct++;
  }
  var bd = document.getElementById("ex-breakdown");
  bd.innerHTML = "";
  var bTitle = document.createElement("div");
  bTitle.style.cssText = "font-size:12px;font-weight:700;color:#0b2f6b;margin-bottom:6px;";
  bTitle.textContent = "Resultado por categoria:";
  bd.appendChild(bTitle);
  for(var cat in catMap){
    var row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:space-between;font-size:12px;padding:4px 0;border-bottom:1px solid #f0f4fb;";
    var cpct = Math.round(catMap[cat].correct/catMap[cat].total*100);
    row.innerHTML = "<span style='color:#444'>" + cat + "</span><span style='color:" + (cpct>=60?"#166534":"#991b1b") + ";font-weight:700'>" + catMap[cat].correct + "/" + catMap[cat].total + " (" + cpct + "%)</span>";
    bd.appendChild(row);
  }

  var rev = document.getElementById("ex-review");
  rev.innerHTML = "";
  var revTitle = document.createElement("div");
  revTitle.style.cssText = "font-size:12px;font-weight:700;color:#0b2f6b;margin-bottom:6px;";
  revTitle.textContent = "Revision de respuestas:";
  rev.appendChild(revTitle);
  for(var i=0;i<exQs.length;i++){
    var ok = exAns[i]===exQs[i].correct;
    var d = document.createElement("div");
    d.style.cssText = "padding:8px;border-radius:8px;margin-bottom:5px;background:" + (ok?"#f0fdf4":"#fff1f2") + ";";
    d.innerHTML = "<div style='font-size:11px;font-weight:700;color:" + (ok?"#166534":"#991b1b") + ";margin-bottom:2px'>" + (ok?"Correcto":"Incorrecto") + " #" + exQs[i].n + "</div><div style='font-size:12px;color:#333'>" + exQs[i].q + "</div>" + (!ok?"<div style='font-size:11px;color:#1565c0;margin-top:2px'>Respuesta: " + exQs[i].a + "</div>":"");
    rev.appendChild(d);
  }

  try { localStorage.setItem("cec_score", JSON.stringify({c:correct,t:total,pct:pct})); } catch(e){}
  document.getElementById("st3").textContent = correct+"/"+total;
  document.getElementById("st4").textContent = pct+"%";
}

function resetExam() {
  document.getElementById("ex-result").className = "card hidden";
  document.getElementById("ex-start").className = "card";
}

// ── SIMULADOR DE ENTREVISTA ───────────────────────────────────────────
var OFFICER_OK = ["That's correct.","Very good.","Correct.","Well done.","Good, thank you."];

function startInterview(mode) {
  intMode = mode; intIdx = 0; intScore = 0; intGraded = [];
  if(mode==="civics")
    intQs = QS.slice().sort(function(){return Math.random()-.5;}).slice(0,10).map(function(q){return {n:q.n,q:q.q,a:q.a,a2:q.a2,cat:q.cat,kind:"civics"};});
  else if(mode==="n400")
    intQs = N400_QS.map(function(q,i){return {n:i+1,q:q.q,a:q.tip,a2:"",cat:"N-400",kind:"n400"};});
  else if(mode==="english")
    intQs = ENG_SENTENCES.map(function(s,i){return {n:i+1,q:(s.type==="read"?"Read this sentence out loud: ":"Write this sentence: ")+s.s,a:s.s,a2:s.es,cat:"Ingles",kind:"english"};});
  else {
    var civics = QS.slice().sort(function(){return Math.random()-.5;}).slice(0,10).map(function(q){return {n:q.n,q:q.q,a:q.a,a2:q.a2,cat:q.cat,kind:"civics"};});
    var n400 = N400_QS.slice(0,5).map(function(q,i){return {n:i+200,q:q.q,a:q.tip,a2:"",cat:"N-400",kind:"n400"};});
    var eng = ENG_SENTENCES.slice(0,3).map(function(s,i){return {n:i+300,q:(s.type==="read"?"Read: ":"Write: ")+s.s,a:s.s,a2:s.es,cat:"Ingles",kind:"english"};});
    intQs = n400.concat(civics).concat(eng);
  }

  document.getElementById("int-start-msg").style.display = "none";
  document.getElementById("int-answer-box").className = "";
  var chat = document.getElementById("chat-box");
  chat.innerHTML = "";
  addMsg("officer", "Good morning! I am Officer Rodriguez from USCIS. Please have a seat and raise your right hand. Do you promise to tell the truth? ... Thank you. Let's begin.");
  spk("Good morning. I am Officer Rodriguez. Let's begin.");
  showIntQ();
}

function addMsg(who, text) {
  var chat = document.getElementById("chat-box");
  var d = document.createElement("div");
  d.className = "msg " + (who==="officer"?"msg-off":"msg-usr");
  d.textContent = text;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
}

function updateIntStatus() {
  document.getElementById("int-prog").textContent = "Pregunta " + Math.min(intIdx+1, intQs.length) + " de " + intQs.length;
  document.getElementById("int-score-badge").textContent = intScore + " correctas";
}

function showIntQ() {
  if(intIdx >= intQs.length) { endInterview(); return; }
  var q = intQs[intIdx];
  updateIntStatus();
  addMsg("officer", q.q);
  spk(q.q);
  document.getElementById("int-feedback").className = "hidden";
  document.getElementById("int-selfcheck").className = "hidden";
  document.getElementById("int-next-btn").style.display = "none";
  document.getElementById("int-reveal-btn").style.display = "inline-block";

  var optBox = document.getElementById("int-opts");
  var wrRow = document.getElementById("int-write");
  optBox.innerHTML = "";

  var useChoice = (answerMode==="choice" && q.kind==="civics");
  if(useChoice){
    optBox.style.display = "block";
    wrRow.style.display = "none";
    document.getElementById("int-send-btn").style.display = "none";
    var opts = makeOpts(q.a, 3);
    q._opts = opts; q._correct = opts.indexOf(q.a);
    for(var i=0;i<opts.length;i++){
      var b = document.createElement("button");
      b.className = "opt";
      b.textContent = String.fromCharCode(65+i) + ". " + opts[i];
      b.setAttribute("data-i", i);
      b.onclick = function(){ intChoose(parseInt(this.getAttribute("data-i"))); };
      optBox.appendChild(b);
    }
  } else {
    optBox.style.display = "none";
    wrRow.style.display = "flex";
    document.getElementById("int-send-btn").style.display = "inline-block";
    var inp = document.getElementById("int-input");
    inp.value = ""; inp.disabled = false;
    try{ inp.focus(); }catch(e){}
  }
}

function intChoose(i) {
  var q = intQs[intIdx];
  addMsg("user", q._opts[i]);
  var btns = document.getElementById("int-opts").querySelectorAll(".opt");
  for(var j=0;j<btns.length;j++){
    btns[j].onclick = null;
    if(j===q._correct) btns[j].className = "opt ok";
    else if(j===i) btns[j].className = "opt no";
  }
  document.getElementById("int-reveal-btn").style.display = "none";
  intResult(i===q._correct, q, false);
}

function intSubmit() {
  var inp = document.getElementById("int-input");
  var txt = (inp.value||"").trim();
  if(!txt) return;
  var q = intQs[intIdx];
  addMsg("user", txt);
  inp.disabled = true;
  document.getElementById("int-write").style.display = "none";
  document.getElementById("int-send-btn").style.display = "none";
  document.getElementById("int-reveal-btn").style.display = "none";

  if(q.kind==="n400"){ intResultPersonal(q); return; }
  var ok = checkAns(txt, q.a);
  intResult(ok, q, true);            // en modo escribir permite auto-correccion si fallo el matcher
}

function intMic() { startVoice(document.getElementById("int-input"), document.getElementById("int-mic")); }

function appendHint(fb, q){
  if(q.a2){
    var h = document.createElement("div");
    h.style.cssText = "font-size:11px;color:#555;margin-top:6px;font-weight:400;";
    h.textContent = q.a2;
    fb.appendChild(h);
  }
}

function intResult(ok, q, allowSelf) {
  var fb = document.getElementById("int-feedback");
  fb.className = "";
  if(ok){
    var m = OFFICER_OK[Math.floor(Math.random()*OFFICER_OK.length)];
    addMsg("officer", m); spk(m);
    fb.style.background = "#dcfce7"; fb.style.color = "#166534";
    fb.innerHTML = "✅ Correcto. Respuesta: <b>" + q.a + "</b>";
    appendHint(fb, q);
    intMarkGraded(true); showIntNext();
  } else {
    addMsg("officer", "That's not quite right. The correct answer is: " + q.a);
    spk("The correct answer is " + q.a);
    fb.style.background = "#fee2e2"; fb.style.color = "#991b1b";
    fb.innerHTML = "❌ Respuesta correcta: <b>" + q.a + "</b>";
    appendHint(fb, q);
    if(allowSelf){ document.getElementById("int-selfcheck").className = ""; }
    else { intMarkGraded(false); showIntNext(); }
  }
}

function intResultPersonal(q) {
  addMsg("officer", "Thank you.");
  var fb = document.getElementById("int-feedback");
  fb.className = "";
  fb.style.background = "#eff6ff"; fb.style.color = "#1e40af";
  fb.innerHTML = "ℹ️ " + (q.a || "Responde con tu informacion personal.") + " <span style='font-weight:400;color:#555'>¿Respondiste correctamente?</span>";
  document.getElementById("int-selfcheck").className = "";
}

function intReveal() {
  var q = intQs[intIdx];
  addMsg("user", "(No lo se)");
  addMsg("officer", "The answer is: " + q.a);
  spk("The answer is " + q.a);
  document.getElementById("int-write").style.display = "none";
  document.getElementById("int-opts").innerHTML = "";
  document.getElementById("int-send-btn").style.display = "none";
  document.getElementById("int-reveal-btn").style.display = "none";
  var fb = document.getElementById("int-feedback");
  fb.className = ""; fb.style.background = "#fee2e2"; fb.style.color = "#991b1b";
  fb.innerHTML = "Respuesta correcta: <b>" + q.a + "</b>";
  appendHint(fb, q);
  intMarkGraded(false); showIntNext();
}

function intSelfGrade(ok) {
  document.getElementById("int-selfcheck").className = "hidden";
  intMarkGraded(ok); showIntNext();
}

function intMarkGraded(ok) {
  if(intGraded[intIdx] === undefined){
    intGraded[intIdx] = ok;
    if(ok) intScore++;
  }
  updateIntStatus();
}

function showIntNext() {
  var btn = document.getElementById("int-next-btn");
  btn.style.display = "inline-block";
  btn.textContent = (intIdx >= intQs.length-1) ? "Ver resultado ▶" : "Siguiente ▶";
}

function intNext() {
  intIdx++;
  document.getElementById("int-feedback").className = "hidden";
  document.getElementById("int-selfcheck").className = "hidden";
  if(intIdx >= intQs.length) { endInterview(); return; }
  showIntQ();
}

function endInterview() {
  document.getElementById("int-answer-box").className = "hidden";
  var total = intQs.length, pass, summary;
  if(intMode==="civics"){
    pass = intScore>=6;
    summary = "Civismo: " + intScore + " de " + total + " correctas. " + (pass?"Aprobaste (necesitas 6).":"No alcanzaste las 6 necesarias.");
  } else {
    var pct = Math.round(intScore/total*100);
    pass = pct>=60;
    summary = "Obtuviste " + intScore + " de " + total + " (" + pct + "%).";
  }
  addMsg("officer", pass
    ? "Congratulations! You did very well. Your English and civics are strong. You will receive your decision by mail. Have a great day!"
    : "Thank you for your time. Keep practicing your answers. You will receive your decision by mail.");
  spk(pass ? "Congratulations. You did very well." : "Thank you. Keep practicing.");
  document.getElementById("int-start-msg").style.display = "block";
  document.getElementById("int-start-msg").innerHTML =
    "<div style='font-size:15px;font-weight:800;color:" + (pass?"#166534":"#991b1b") + ";margin-bottom:4px'>" + (pass?"✅ Aprobado":"📚 Sigue practicando") + "</div>"
    + "<div style='color:#555'>" + summary + "</div>"
    + "<div style='margin-top:6px;color:#888;font-size:12px'>Selecciona una entrevista para practicar de nuevo.</div>";
}

function spkCurrent() { if(intIdx < intQs.length) spk(intQs[intIdx].q); }

// ── PROCESO ───────────────────────────────────────────────────────────
function buildProcess() {
  var docs = [
    "Green Card (Permanent Resident Card)",
    "Pasaporte vigente o vencido",
    "Licencia de manejar",
    "Historial de viajes: todos los viajes fuera de EE.UU. en los ultimos 5 anos",
    "Acta de matrimonio (si aplica)",
    "Acta de divorcio o muerte del conyugue (si aplica)",
    "Constancias de pago de impuestos (tax returns)",
    "Carta de cita de USCIS",
    "Foto de identificacion"
  ];
  var dl = document.getElementById("docs-list");
  if(dl) {
    dl.innerHTML = "";
    for(var i=0;i<docs.length;i++){
      var d = document.createElement("div");
      d.style.cssText = "padding:8px 0;border-bottom:1px solid #f0f4fb;font-size:13px;color:#333;display:flex;gap:8px;align-items:center;";
      d.innerHTML = "<span style='color:#0b2f6b;font-weight:700'>✓</span>" + docs[i];
      dl.appendChild(d);
    }
  }

  var phrases = [
    {e:"I understand the question.", s:"Entiendo la pregunta."},
    {e:"Could you please repeat that?", s:"Puede repetir eso, por favor?"},
    {e:"I was born in Mexico.", s:"Naci en Mexico."},
    {e:"I have been a resident for 5 years.", s:"He sido residente por 5 anos."},
    {e:"I pay my taxes every year.", s:"Pago mis impuestos cada ano."},
    {e:"I have never been arrested.", s:"Nunca he sido arrestado."},
    {e:"I support the Constitution.", s:"Apoyo la Constitucion."},
    {e:"I am ready for the interview.", s:"Estoy listo para la entrevista."}
  ];
  var pl = document.getElementById("phrases-list");
  if(pl){
    pl.innerHTML = "";
    for(var i=0;i<phrases.length;i++){
      var d = document.createElement("div");
      d.style.cssText = "padding:9px;background:#f8fafc;border-radius:8px;margin-bottom:6px;";
      var eng = document.createElement("div");
      eng.style.cssText = "font-size:14px;font-weight:700;color:#0b2f6b;margin-bottom:2px;";
      eng.textContent = phrases[i].e;
      var esp = document.createElement("div");
      esp.style.cssText = "font-size:12px;color:#888;";
      esp.textContent = phrases[i].s;
      var spkb = document.createElement("button");
      spkb.className = "spk";
      spkb.style.cssText = "width:32px;height:32px;font-size:13px;float:right;";
      spkb.textContent = "🔊";
      spkb.setAttribute("data-txt", phrases[i].e);
      spkb.onclick = function(){ spk(this.getAttribute("data-txt")); };
      d.appendChild(spkb);
      d.appendChild(eng);
      d.appendChild(esp);
      pl.appendChild(d);
    }
  }
}

// ── LISTA ─────────────────────────────────────────────────────────────
function setListVer(v) {
  listVer = v;
  var ids = ["lv-all","lv-2008","lv-2025"], vals = ["all","2008","2025"];
  for(var i=0;i<3;i++) document.getElementById(ids[i]).className = "catb" + (vals[i]===v?" on":"");
  buildList();
}

function buildList() {
  var srch = document.getElementById("srch").value.toLowerCase();
  var items = document.getElementById("list-items");
  items.innerHTML = "";
  var count = 0;
  for(var i=0;i<QS.length;i++){
    var q = QS[i];
    if(activeCat!=="Todas" && q.cat!==activeCat) continue;
    if(listVer==="2008" && q.v!==1) continue;
    if(listVer==="2025" && q.v!==2) continue;
    if(srch && q.q.toLowerCase().indexOf(srch)<0 && q.a.toLowerCase().indexOf(srch)<0 && String(q.n).indexOf(srch)<0) continue;
    count++;
    var d = document.createElement("div");
    d.className = "litem";
    var top = document.createElement("div");
    top.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:8px;";
    var left = document.createElement("div");
    left.style.cssText = "flex:1;";
    var meta = document.createElement("div");
    meta.style.cssText = "display:flex;align-items:center;gap:5px;margin-bottom:4px;";
    var catEl = document.createElement("span");
    catEl.className = "badge"; catEl.textContent = q.cat;
    var numEl = document.createElement("span");
    numEl.style.cssText = "font-size:10px;color:#aaa;"; numEl.textContent = "#" + q.n;
    var verEl = document.createElement("span");
    verEl.className = q.v===1 ? "badge badge-y" : "badge badge-g";
    verEl.style.cssText = "font-size:9px;"; verEl.textContent = q.v===1 ? "2008" : "2025";
    meta.appendChild(catEl); meta.appendChild(numEl); meta.appendChild(verEl);
    var qt = document.createElement("div");
    qt.style.cssText = "font-size:14px;font-weight:700;color:#0b2f6b;margin-bottom:4px;line-height:1.4;";
    qt.textContent = q.q;
    var at = document.createElement("div");
    at.style.cssText = "font-size:12px;color:#555;"; at.textContent = q.a;
    left.appendChild(meta); left.appendChild(qt); left.appendChild(at);
    var right = document.createElement("div");
    right.style.cssText = "display:flex;flex-direction:column;gap:5px;align-items:center;flex-shrink:0;";
    var sb = document.createElement("button");
    sb.className = "spk"; sb.style.cssText = "width:34px;height:34px;font-size:13px;";
    sb.textContent = "🔊"; sb.setAttribute("data-q", q.q);
    sb.onclick = function(){ spk(this.getAttribute("data-q")); };
    var lb = document.createElement("button");
    lb.className = "spk";
    lb.style.cssText = "width:34px;height:34px;font-size:13px;background:" + (isL(q.n)?"#166534":"#64748b") + ";";
    lb.textContent = isL(q.n) ? "OK" : "+";
    lb.setAttribute("data-n", q.n);
    lb.onclick = function(){
      toggleL(parseInt(this.getAttribute("data-n")));
      this.style.background = isL(parseInt(this.getAttribute("data-n"))) ? "#166534" : "#64748b";
      this.textContent = isL(parseInt(this.getAttribute("data-n"))) ? "OK" : "+";
    };
    right.appendChild(sb); right.appendChild(lb);
    top.appendChild(left); top.appendChild(right);
    d.appendChild(top);
    items.appendChild(d);
  }
  document.getElementById("list-count").textContent = count + " preguntas";
}

function filterList() { buildList(); }

function buildCatBtns() {
  var cats = ["Todas","Democracia","Derechos","Gobierno","Congreso","Presidente","Cortes","Historia","Geografia","Simbolos","Feriados"];
  var el = document.getElementById("cat-btns");
  el.innerHTML = "";
  for(var i=0;i<cats.length;i++){
    var btn = document.createElement("button");
    btn.className = "catb" + (cats[i]===activeCat?" on":"");
    btn.textContent = cats[i];
    btn.setAttribute("data-c", cats[i]);
    btn.onclick = function(){
      activeCat = this.getAttribute("data-c");
      var all = document.querySelectorAll(".catb");
      for(var j=0;j<all.length;j++) all[j].className = "catb" + (all[j].getAttribute("data-c")===activeCat?" on":"");
      buildList();
    };
    el.appendChild(btn);
  }
}

// ── ARRANQUE ──────────────────────────────────────────────────────────
try {
  var saved = JSON.parse(localStorage.getItem("cec_score") || "null");
  if(saved) {
    document.getElementById("st3").textContent = saved.c + "/" + saved.t;
    document.getElementById("st4").textContent = saved.pct + "%";
  }
} catch(e) {}

setAnswerMode("choice");
updateStats();
prGo();
updateFC();
buildCatBtns();
buildList();
buildProcess();
