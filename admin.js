// =====================================================================
//  admin.js — painel do administrador
// =====================================================================

// ---------------- AUTENTICAÇÃO ----------------
const SESSAO = "admin_sessao";
const CRED_PADRAO = { usuario: "admin", senha: "barao123" };
let tentativas = 0;

async function hash(texto) {
  if (window.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("barbearia:" + texto));
    return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  // reserva para navegadores sem crypto.subtle
  let h = 0;
  for (const c of "barbearia:" + texto) h = (h * 31 + c.charCodeAt(0)) | 0;
  return "x" + h;
}

async function getCred() {
  let c = DB.get("admin_cred", null);
  if (!c) {
    c = { usuario: CRED_PADRAO.usuario, hash: await hash(CRED_PADRAO.senha), padrao: true };
    DB.set("admin_cred", c);
  }
  return c;
}

$("#ver-senha").addEventListener("click", () => {
  const i = $("#form-login").elements.senha;
  i.type = i.type === "password" ? "text" : "password";
});

$("#form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  const el = e.target.elements;
  const c = await getCred();
  if (el.usuario.value.trim() === c.usuario && (await hash(el.senha.value)) === c.hash) {
    sessionStorage.setItem(SESSAO, "1");
    tentativas = 0;
    e.target.reset();
    entrar();
  } else {
    tentativas++;
    el.senha.value = "";
    if (tentativas >= 5) {
      const btn = $("#btn-entrar");
      btn.disabled = true;
      toast("🔒 Muitas tentativas. Aguarde 30 segundos.");
      setTimeout(() => { btn.disabled = false; tentativas = 0; }, 30000);
    } else {
      toast("❌ Usuário ou senha incorretos");
    }
  }
});

function sair() {
  sessionStorage.removeItem(SESSAO);
  location.reload();
}
$("#btn-sair").addEventListener("click", sair);
$("#btn-sair2").addEventListener("click", sair);

// ---------------- NAVEGAÇÃO ----------------
let dataDisp = hoje();
let form; // formulário de agendamento

const irPara = criarNavegacao((tab) => {
  if (tab === "agenda") renderAgenda();
  if (tab === "horarios") renderDisp();
  if (tab === "agendar") form.atualizarSlots();
});

function entrar() {
  $("#login-view").classList.add("hidden");
  $("#admin-view").classList.remove("hidden");

  form = montarFormAgendamento($("#form-container"), {
    admin: true,
    onSalvo: (_, editando) => {
      toast(editando ? "✅ Agendamento atualizado" : "✅ Agendamento criado");
      $("#form-title").textContent = "Novo agendamento";
      irPara("agenda");
    },
    onCancelar: () => { $("#form-title").textContent = "Novo agendamento"; irPara("agenda"); },
  });

  $("[data-goto='agendar']").addEventListener("click", () => {
    $("#form-title").textContent = "Novo agendamento";
    form.reset();
  });

  renderTudo();
}

function renderTudo() {
  renderAgenda();
  renderDisp();
  renderConfig();
  renderBloqueios();
  renderServicos();
  getCred().then((c) => ($("#form-conta").elements.usuario.value = c.usuario));
}

function onDadosAtualizados() {
  if (!sessionStorage.getItem(SESSAO)) return;
  renderTudo();
  form.atualizarServicos();
  form.atualizarSlots();
}

// ---------------- AGENDA ----------------
function renderStats() {
  const deHoje = agendamentos.filter((a) => a.data === hoje());
  const fat = deHoje.reduce((t, a) => t + (servicos.find((s) => s.id === a.servicoId)?.preco || 0), 0);
  const count = (b) => deHoje.filter((a) => a.barbeiro === b).length;
  $("#stats").innerHTML = `
    <div class="stat"><b>${deHoje.length}</b><span>Hoje</span></div>
    <div class="stat"><b>${count("Barão")}</b><span>Barão</span></div>
    <div class="stat"><b>${count("Guilherme")}</b><span>Guilherme</span></div>
    <div class="stat wide"><b>${brl(fat)}</b><span>Previsto hoje</span></div>`;
}

function renderAgenda() {
  renderStats();
  const busca = $("#busca").value.toLowerCase();
  const barb = $('input[name="fb"]:checked').value;
  const periodo = $("#filtro-periodo").value;
  const h = hoje();

  const lista = agendamentos
    .filter((a) => !barb || a.barbeiro === barb)
    .filter((a) => a.cliente.toLowerCase().includes(busca) || a.telefone.includes(busca))
    .filter((a) => periodo === "todos" || (periodo === "hoje" && a.data === h) ||
      (periodo === "proximos" && a.data >= h) || (periodo === "passados" && a.data < h))
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora) * (periodo === "passados" ? -1 : 1));

  const ul = $("#lista-agendamentos");
  if (!lista.length) { ul.innerHTML = '<li class="empty">Nenhum agendamento encontrado ✂️</li>'; return; }

  let ultimaData = "";
  ul.innerHTML = lista.map((a) => {
    const sv = servicos.find((s) => s.id === a.servicoId);
    const header = a.data !== ultimaData ? `<li class="date-group">${a.data === h ? "Hoje · " : ""}${fmtData(a.data)}</li>` : "";
    ultimaData = a.data;
    const zap = a.telefone.replace(/\D/g, "");
    return `${header}
      <li class="item ${a.data < h ? "past" : ""}">
        <div class="item-head">
          <div>
            <h4>${esc(a.cliente)}</h4>
            <div class="meta">
              💈 ${esc(a.barbeiro)}<br/>
              ✂️ ${sv ? esc(sv.nome) + " — " + brl(sv.preco) : "Serviço removido"}<br/>
              📞 <a href="https://wa.me/55${zap}" target="_blank" rel="noopener">${esc(a.telefone)}</a>
              ${a.obs ? `<br/>📝 ${esc(a.obs)}` : ""}
            </div>
          </div>
          <span class="badge">${a.hora}</span>
        </div>
        <div class="actions">
          <button data-edit="${a.id}">✏️ Editar</button>
          <button class="del" data-del="${a.id}">🗑️ Excluir</button>
        </div>
      </li>`;
  }).join("");
}

function editarAgendamento(id) {
  const a = agendamentos.find((x) => x.id === id);
  if (!a) return;
  form.editar(a);
  $("#form-title").textContent = "Editar agendamento";
  irPara("agendar");
}

$("#lista-agendamentos").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-del]");
  if (ed) editarAgendamento(ed.dataset.edit);
  if (del) {
    const a = agendamentos.find((x) => x.id === del.dataset.del);
    if (!(await confirmar(`Excluir o agendamento de ${a.cliente} (${a.hora})?`))) return;
    agendamentos = agendamentos.filter((x) => x.id !== a.id);
    salvar();
    renderAgenda();
    toast("🗑️ Agendamento excluído");
  }
});

$("#busca").addEventListener("input", renderAgenda);
$("#filtro-periodo").addEventListener("change", renderAgenda);
$$('input[name="fb"]').forEach((r) => r.addEventListener("change", renderAgenda));

// ---------------- HORÁRIOS: disponibilidade ----------------
function renderDisp() {
  renderDias($("#disp-dias"), dataDisp, (d) => { dataDisp = d; renderDisp(); });
  renderDisponibilidade($("#disp"), dataDisp, {
    admin: true,
    onLivre: (barbeiro, data, hora) => {
      form.preencher({ barbeiro, data, hora });
      $("#form-title").textContent = "Novo agendamento";
      irPara("agendar");
    },
    onOcupado: editarAgendamento,
  });
}

// ---------------- HORÁRIOS: expediente ----------------
function renderConfig() {
  const intervalos = [15, 20, 30, 40, 45, 60];
  $("#cfg-horarios").innerHTML = BARBEIROS.map((b, i) => {
    const c = horarios[b];
    return `
    <form class="card form cfg mb" data-barbeiro="${b}">
      <h3>💈 ${b}</h3>
      <div class="field">Dias de atendimento
        <div class="chips days">${DIAS.map((d, n) => `
          <input type="checkbox" id="d${i}-${n}" name="dias" value="${n}" ${c.dias.includes(n) ? "checked" : ""} />
          <label for="d${i}-${n}">${d}</label>`).join("")}
        </div>
      </div>
      <div class="row">
        <label>Abre <input type="time" name="inicio" value="${c.inicio}" required /></label>
        <label>Fecha <input type="time" name="fim" value="${c.fim}" required /></label>
      </div>
      <div class="row">
        <label>Almoço início <input type="time" name="almocoInicio" value="${c.almocoInicio || ""}" /></label>
        <label>Almoço fim <input type="time" name="almocoFim" value="${c.almocoFim || ""}" /></label>
      </div>
      <label>Duração de cada horário
        <select name="intervalo">${intervalos.map((m) => `<option value="${m}" ${+c.intervalo === m ? "selected" : ""}>${m} minutos</option>`).join("")}</select>
      </label>
      <button class="btn primary" type="submit">Salvar expediente de ${b}</button>
    </form>`;
  }).join("");
}

$("#cfg-horarios").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const el = f.elements;
  const b = f.dataset.barbeiro;
  if (toMin(el.inicio.value) >= toMin(el.fim.value)) return toast("⚠️ O horário de abertura deve ser antes do fechamento");
  if ((el.almocoInicio.value && !el.almocoFim.value) || (!el.almocoInicio.value && el.almocoFim.value))
    return toast("⚠️ Preencha início e fim do almoço (ou deixe os dois vazios)");
  if (el.almocoInicio.value && toMin(el.almocoInicio.value) >= toMin(el.almocoFim.value))
    return toast("⚠️ Início do almoço deve ser antes do fim");

  horarios[b] = {
    dias: $$('[name="dias"]:checked', f).map((x) => +x.value),
    inicio: el.inicio.value,
    fim: el.fim.value,
    almocoInicio: el.almocoInicio.value,
    almocoFim: el.almocoFim.value,
    intervalo: +el.intervalo.value,
  };
  salvar();
  renderDisp();
  toast(`✅ Expediente de ${b} salvo`);
});

// ---------------- HORÁRIOS: folgas e bloqueios (CRUD) ----------------
const formBl = $("#form-bloqueio");

function resetBloqueio() {
  formBl.reset();
  formBl.elements.id.value = "";
  formBl.elements.data.value = hoje();
  $("#bl-submit").textContent = "Adicionar bloqueio";
  $("#bl-cancelar").classList.add("hidden");
}

formBl.addEventListener("submit", (e) => {
  e.preventDefault();
  const el = formBl.elements;
  const dados = { barbeiro: el.barbeiro.value, data: el.data.value, hora: el.hora.value, motivo: el.motivo.value.trim() };

  const afetados = agendamentos.filter((a) =>
    (dados.barbeiro === "Todos" || a.barbeiro === dados.barbeiro) && a.data === dados.data && (!dados.hora || a.hora === dados.hora));

  if (el.id.value) bloqueios = bloqueios.map((b) => (b.id === el.id.value ? { ...b, ...dados } : b));
  else bloqueios.push({ id: uid(), ...dados });
  salvar();
  resetBloqueio();
  renderBloqueios();
  renderDisp();
  toast(afetados.length
    ? `⚠️ Bloqueio salvo — existem ${afetados.length} agendamento(s) nesse período`
    : "✅ Bloqueio salvo");
});

$("#bl-cancelar").addEventListener("click", resetBloqueio);

function renderBloqueios() {
  const lista = [...bloqueios].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  $("#lista-bloqueios").innerHTML = lista.length
    ? lista.map((b) => `
      <li class="item bloq ${b.data < hoje() ? "past" : ""}">
        <div class="item-head">
          <div>
            <h4>${b.barbeiro === "Todos" ? "🏪 Barbearia fechada" : "💈 " + esc(b.barbeiro)}</h4>
            <div class="meta">📅 ${fmtData(b.data)}${b.motivo ? `<br/>📝 ${esc(b.motivo)}` : ""}</div>
          </div>
          <span class="badge">${b.hora || "Dia todo"}</span>
        </div>
        <div class="actions">
          <button data-edit="${b.id}">✏️ Editar</button>
          <button class="del" data-del="${b.id}">🗑️ Excluir</button>
        </div>
      </li>`).join("")
    : '<li class="empty">Nenhuma folga ou bloqueio</li>';
}

$("#lista-bloqueios").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-del]");
  if (ed) {
    const b = bloqueios.find((x) => x.id === ed.dataset.edit);
    const el = formBl.elements;
    el.id.value = b.id; el.barbeiro.value = b.barbeiro; el.data.value = b.data; el.hora.value = b.hora; el.motivo.value = b.motivo;
    $("#bl-submit").textContent = "Salvar bloqueio";
    $("#bl-cancelar").classList.remove("hidden");
    formBl.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  if (del) {
    if (!(await confirmar("Remover este bloqueio?"))) return;
    bloqueios = bloqueios.filter((x) => x.id !== del.dataset.del);
    salvar();
    renderBloqueios();
    renderDisp();
    toast("🗑️ Bloqueio removido");
  }
});

// ---------------- SERVIÇOS (CRUD) ----------------
const formSv = $("#form-servico");

formSv.addEventListener("submit", (e) => {
  e.preventDefault();
  const el = formSv.elements;
  const dados = { nome: el.nome.value.trim(), preco: parseFloat(el.preco.value) };
  if (el.id.value) {
    servicos = servicos.map((s) => (s.id === el.id.value ? { ...s, ...dados } : s));
    toast("✅ Serviço atualizado");
  } else {
    servicos.push({ id: uid(), ...dados });
    toast("✅ Serviço adicionado");
  }
  salvar();
  formSv.reset();
  el.id.value = "";
  $("#sv-submit").textContent = "Adicionar";
  renderServicos();
});

function renderServicos() {
  $("#lista-servicos").innerHTML = servicos.length
    ? servicos.map((s) => `
      <li class="item">
        <div class="item-head">
          <h4>${esc(s.nome)}</h4>
          <span class="badge">${brl(s.preco)}</span>
        </div>
        <div class="actions">
          <button data-edit="${s.id}">✏️ Editar</button>
          <button class="del" data-del="${s.id}">🗑️ Excluir</button>
        </div>
      </li>`).join("")
    : '<li class="empty">Nenhum serviço cadastrado</li>';
  if (form) form.atualizarServicos();
}

$("#lista-servicos").addEventListener("click", async (e) => {
  const ed = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-del]");
  if (ed) {
    const s = servicos.find((x) => x.id === ed.dataset.edit);
    const el = formSv.elements;
    el.id.value = s.id; el.nome.value = s.nome; el.preco.value = s.preco;
    $("#sv-submit").textContent = "Atualizar";
    el.nome.focus();
  }
  if (del) {
    const s = servicos.find((x) => x.id === del.dataset.del);
    if (!(await confirmar(`Excluir o serviço "${s.nome}"?`))) return;
    servicos = servicos.filter((x) => x.id !== s.id);
    salvar();
    renderServicos();
    toast("🗑️ Serviço excluído");
  }
});

// ---------------- CONTA ----------------
$("#form-conta").addEventListener("submit", async (e) => {
  e.preventDefault();
  const el = e.target.elements;
  const c = await getCred();
  if ((await hash(el.atual.value)) !== c.hash) return toast("❌ Senha atual incorreta");
  if (el.nova.value !== el.confirma.value) return toast("⚠️ As senhas novas não conferem");
  DB.set("admin_cred", { usuario: el.usuario.value.trim(), hash: await hash(el.nova.value), padrao: false });
  el.atual.value = el.nova.value = el.confirma.value = "";
  toast("✅ Login e senha atualizados");
});

$("#btn-exportar").addEventListener("click", () => {
  const backup = { versao: 1, exportadoEm: new Date().toISOString(), servicos, agendamentos, horarios, bloqueios };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `backup-barbearia-${hoje()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast("⬇️ Backup baixado");
});

$("#input-importar").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.agendamentos) || !Array.isArray(d.servicos)) throw new Error();
    if (!(await confirmar("Restaurar o backup? Os dados atuais serão substituídos.", "Restaurar"))) return;
    DB.set("servicos", d.servicos);
    DB.set("agendamentos", d.agendamentos);
    DB.set("horarios", d.horarios || {});
    DB.set("bloqueios", d.bloqueios || []);
    carregarDados();
    renderTudo();
    toast("✅ Backup restaurado");
  } catch {
    toast("❌ Arquivo de backup inválido");
  }
});

// ---------------- INÍCIO ----------------
(async () => {
  const c = await getCred();
  if (c.padrao) $("#dica-login").classList.remove("hidden");
  if (sessionStorage.getItem(SESSAO)) entrar();
})();
