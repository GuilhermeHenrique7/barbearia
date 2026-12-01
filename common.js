// =====================================================================
//  common.js — código compartilhado entre o site (index) e o admin
// =====================================================================

// ---------- "Banco de dados" no navegador (localStorage) ----------
const DB = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
};

// ---------- Utilidades ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
const toMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const toHora = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const addDias = (data, n) => { const d = new Date(data + "T00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
const fmtData = (data, opts = { weekday: "long", day: "2-digit", month: "short" }) =>
  new Date(data + "T00:00").toLocaleDateString("pt-BR", opts);

const BARBEIROS = ["Barão", "Guilherme"];
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const HORARIO_PADRAO = { dias: [1, 2, 3, 4, 5, 6], inicio: "09:00", fim: "19:00", intervalo: 30, almocoInicio: "12:00", almocoFim: "13:00" };

// ---------- Dados ----------
let servicos, agendamentos, horarios, bloqueios;

function carregarDados() {
  servicos = DB.get("servicos", null) || [
    { id: uid(), nome: "Corte", preco: 40 },
    { id: uid(), nome: "Barba", preco: 30 },
    { id: uid(), nome: "Corte + Barba", preco: 60 },
    { id: uid(), nome: "Sobrancelha", preco: 15 },
  ];
  agendamentos = DB.get("agendamentos", []);
  horarios = DB.get("horarios", {});
  BARBEIROS.forEach((b) => (horarios[b] = { ...HORARIO_PADRAO, ...(horarios[b] || {}) }));
  bloqueios = DB.get("bloqueios", []); // { id, barbeiro ("Todos" | nome), data, hora ("" = dia todo), motivo }
}

function salvar() {
  DB.set("servicos", servicos);
  DB.set("agendamentos", agendamentos);
  DB.set("horarios", horarios);
  DB.set("bloqueios", bloqueios);
}

carregarDados();
salvar();

// Se o admin e o site estiverem abertos em abas diferentes, sincroniza
window.addEventListener("storage", () => {
  carregarDados();
  if (typeof onDadosAtualizados === "function") onDadosAtualizados();
});

// ---------- Horários disponíveis ----------
const bloqueioVale = (b, barbeiro, data) => b.data === data && (b.barbeiro === barbeiro || b.barbeiro === "Todos");

/**
 * Gera os horários de um barbeiro em um dia.
 * Retorna { fechado: string|null, slots: [{ hora, status }] }
 * status: "livre" | "ocupado" | "bloqueado" | "passado"
 */
function slotsDoDia(barbeiro, data, { ignorarId = "", permitirPassado = false } = {}) {
  const cfg = horarios[barbeiro];
  if (!data) return { fechado: "Escolha uma data", slots: [] };
  if (!permitirPassado && data < hoje()) return { fechado: "Essa data já passou", slots: [] };

  const dia = new Date(data + "T00:00").getDay();
  if (!cfg.dias.includes(dia)) return { fechado: `${barbeiro} não atende ${DIAS_LONGOS[dia]}`, slots: [] };

  const folga = bloqueios.find((b) => bloqueioVale(b, barbeiro, data) && !b.hora);
  if (folga) return { fechado: `${barbeiro} indisponível neste dia${folga.motivo ? " — " + folga.motivo : ""}`, slots: [] };

  const agora = new Date();
  const minAgora = !permitirPassado && data === hoje() ? agora.getHours() * 60 + agora.getMinutes() : -1;
  const passo = Number(cfg.intervalo) || 30;
  const aI = cfg.almocoInicio ? toMin(cfg.almocoInicio) : null;
  const aF = cfg.almocoFim ? toMin(cfg.almocoFim) : null;
  const slots = [];

  for (let m = toMin(cfg.inicio); m + passo <= toMin(cfg.fim); m += passo) {
    if (aI !== null && aF !== null && m < aF && m + passo > aI) continue; // horário de almoço
    const hora = toHora(m);
    let status = "livre";
    if (m <= minAgora) status = "passado";
    else if (agendamentos.some((a) => a.id !== ignorarId && a.barbeiro === barbeiro && a.data === data && a.hora === hora)) status = "ocupado";
    else if (bloqueios.some((b) => bloqueioVale(b, barbeiro, data) && b.hora === hora)) status = "bloqueado";
    slots.push({ hora, status });
  }
  return { fechado: slots.length ? null : "Sem horários neste dia", slots };
}

// ---------- Componentes visuais ----------
function renderDias(container, selecionado, onPick, qtd = 14) {
  const dias = Array.from({ length: qtd }, (_, i) => addDias(hoje(), i));
  container.innerHTML = dias.map((d) => {
    const fechadoTodos = BARBEIROS.every((b) => slotsDoDia(b, d).fechado);
    return `<button type="button" class="day ${d === selecionado ? "active" : ""} ${fechadoTodos ? "off" : ""}" data-d="${d}">
      <small>${d === hoje() ? "Hoje" : DIAS[new Date(d + "T00:00").getDay()]}</small>
      <b>${d.slice(8)}</b>
    </button>`;
  }).join("");
  container.onclick = (e) => {
    const btn = e.target.closest(".day");
    if (btn) onPick(btn.dataset.d);
  };
}

/** Mostra os horários de todos os barbeiros num dia */
function renderDisponibilidade(container, data, { onLivre, onOcupado, admin = false } = {}) {
  container.innerHTML = BARBEIROS.map((b) => {
    const r = slotsDoDia(b, data);
    const livres = r.slots.filter((s) => s.status === "livre").length;
    const corpo = r.fechado
      ? `<p class="hint">🚫 ${esc(r.fechado)}</p>`
      : `<div class="slots">${r.slots.map((s) => {
          const ag = s.status === "ocupado" ? agendamentos.find((a) => a.barbeiro === b && a.data === data && a.hora === s.hora) : null;
          const clicavel = s.status === "livre" || (admin && ag);
          return `<button type="button" class="slot ${s.status}" data-b="${b}" data-h="${s.hora}" ${ag ? `data-id="${ag.id}"` : ""}
            ${clicavel ? "" : "disabled"} title="${ag && admin ? esc(ag.cliente) : s.status}">${s.hora}${admin && ag ? `<small>${esc(ag.cliente.split(" ")[0])}</small>` : ""}</button>`;
        }).join("")}</div>`;
    return `<div class="card disp-card">
      <h3><span>💈 ${b}</span><span class="badge">${livres} livre${livres === 1 ? "" : "s"}</span></h3>
      ${corpo}
    </div>`;
  }).join("");

  container.onclick = (e) => {
    const s = e.target.closest(".slot");
    if (!s || s.disabled) return;
    if (s.dataset.id) onOcupado && onOcupado(s.dataset.id);
    else onLivre && onLivre(s.dataset.b, data, s.dataset.h);
  };
}

/** Formulário de agendamento (usado no site e no admin) */
function montarFormAgendamento(container, { admin = false, onSalvo = () => {}, onCancelar = () => {} } = {}) {
  container.innerHTML = `
  <form class="card form" autocomplete="off">
    <label>Nome do cliente<input name="cliente" required placeholder="Ex: João Silva" /></label>
    <label>Telefone (WhatsApp)<input name="telefone" type="tel" inputmode="tel" required placeholder="(11) 99999-9999" /></label>
    <div class="field">Barbeiro
      <div class="chips">${BARBEIROS.map((b, i) => `<input type="radio" name="barbeiro" id="ag-b${i}" value="${b}" ${i === 0 ? "required" : ""} /><label for="ag-b${i}">${b}</label>`).join("")}</div>
    </div>
    <label>Serviço<select name="servico" required></select></label>
    <label>Data<input type="date" name="data" required ${admin ? "" : `min="${hoje()}"`} /></label>
    <div class="field">Horário disponível<div data-slots></div></div>
    <label>Observações<textarea name="obs" rows="2" placeholder="Opcional"></textarea></label>
    <button class="btn primary" type="submit" data-submit>Confirmar agendamento</button>
    <button class="btn ghost hidden" type="button" data-cancelar>Cancelar edição</button>
  </form>`;

  const f = $("form", container);
  const el = f.elements;
  const box = $("[data-slots]", f);
  const st = { hora: "", editId: "" };

  function atualizarServicos() {
    const atual = el.servico.value;
    el.servico.innerHTML = '<option value="" disabled selected>Escolha o serviço</option>' +
      servicos.map((s) => `<option value="${s.id}">${esc(s.nome)} — ${brl(s.preco)}</option>`).join("");
    if (atual) el.servico.value = atual;
  }

  function atualizarSlots() {
    const b = el.barbeiro.value;
    if (!b) { box.innerHTML = '<p class="hint">Escolha o barbeiro para ver os horários.</p>'; return; }
    const r = slotsDoDia(b, el.data.value, { ignorarId: st.editId, permitirPassado: admin });
    if (r.fechado) { box.innerHTML = `<p class="hint">🚫 ${esc(r.fechado)}</p>`; return; }
    box.innerHTML = `<div class="slots">${r.slots.map((s) => {
      const sel = s.hora === st.hora;
      return `<button type="button" class="slot ${s.status} ${sel ? "sel" : ""}" data-h="${s.hora}" ${s.status !== "livre" && !sel ? "disabled" : ""}>${s.hora}</button>`;
    }).join("")}</div>`;
  }

  box.addEventListener("click", (e) => {
    const s = e.target.closest(".slot");
    if (!s || s.disabled) return;
    st.hora = s.dataset.h;
    atualizarSlots();
  });
  f.addEventListener("change", (e) => {
    if (e.target.name === "barbeiro" || e.target.name === "data") { st.hora = ""; atualizarSlots(); }
  });

  function reset() {
    f.reset();
    st.hora = ""; st.editId = "";
    el.data.value = hoje();
    $("[data-submit]", f).textContent = "Confirmar agendamento";
    $("[data-cancelar]", f).classList.add("hidden");
    atualizarServicos();
    atualizarSlots();
  }

  function editar(a) {
    reset();
    st.editId = a.id; st.hora = a.hora;
    el.cliente.value = a.cliente;
    el.telefone.value = a.telefone;
    el.barbeiro.value = a.barbeiro;
    el.servico.value = a.servicoId;
    el.data.value = a.data;
    el.obs.value = a.obs || "";
    $("[data-submit]", f).textContent = "Salvar alterações";
    $("[data-cancelar]", f).classList.remove("hidden");
    atualizarSlots();
  }

  function preencher({ barbeiro, data, hora }) {
    reset();
    if (barbeiro) el.barbeiro.value = barbeiro;
    if (data) el.data.value = data;
    if (hora) st.hora = hora;
    atualizarSlots();
  }

  $("[data-cancelar]", f).addEventListener("click", () => { reset(); onCancelar(); });

  f.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!st.hora) return toast("⚠️ Escolha um horário");
    const dados = {
      cliente: el.cliente.value.trim(),
      telefone: el.telefone.value.trim(),
      barbeiro: el.barbeiro.value,
      servicoId: el.servico.value,
      data: el.data.value,
      hora: st.hora,
      obs: el.obs.value.trim(),
    };
    if (dados.telefone.replace(/\D/g, "").length < 10) return toast("⚠️ Telefone inválido");

    carregarDados(); // garante dados atualizados antes de gravar
    const conflito = agendamentos.find((a) => a.id !== st.editId && a.barbeiro === dados.barbeiro && a.data === dados.data && a.hora === dados.hora);
    if (conflito) { st.hora = ""; atualizarSlots(); return toast("⚠️ Esse horário acabou de ser ocupado"); }

    const editando = !!st.editId;
    if (editando) agendamentos = agendamentos.map((a) => (a.id === st.editId ? { ...a, ...dados } : a));
    else agendamentos.push({ id: uid(), ...dados, criadoEm: new Date().toISOString() });
    salvar();
    reset();
    onSalvo(dados, editando);
  });

  reset();
  return { editar, preencher, reset, atualizarServicos, atualizarSlots };
}

// ---------- Toast e modal de confirmação ----------
document.body.insertAdjacentHTML("beforeend", `
  <div class="modal hidden" id="modal">
    <div class="modal-box">
      <p id="modal-text">Tem certeza?</p>
      <div class="row">
        <button class="btn ghost" id="modal-nao">Cancelar</button>
        <button class="btn danger" id="modal-sim">Confirmar</button>
      </div>
    </div>
  </div>
  <div class="toast" id="toast"></div>`);

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2600);
}

function confirmar(texto, botao = "Excluir") {
  return new Promise((resolve) => {
    $("#modal-text").textContent = texto;
    $("#modal-sim").textContent = botao;
    $("#modal").classList.remove("hidden");
    const fechar = (r) => { $("#modal").classList.add("hidden"); resolve(r); };
    $("#modal-sim").onclick = () => fechar(true);
    $("#modal-nao").onclick = () => fechar(false);
  });
}

// ---------- Navegação por abas ----------
function criarNavegacao(onTrocar = () => {}) {
  const irPara = (tab) => {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + tab));
    $$(".bottom-nav button").forEach((b) => b.classList.toggle("active", b.dataset.goto === tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
    onTrocar(tab);
  };
  $$("[data-goto]").forEach((b) => b.addEventListener("click", () => irPara(b.dataset.goto)));
  return irPara;
}
