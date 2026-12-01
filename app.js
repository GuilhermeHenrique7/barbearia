// =====================================================================
//  app.js — página do cliente
// =====================================================================

let dataDisp = hoje();
const soNumeros = (t = "") => t.replace(/\D/g, "");
let meuTelefone = DB.get("cliente_telefone", "");

const irPara = criarNavegacao((tab) => {
  if (tab === "horarios") renderHorarios();
  if (tab === "agendar") form.atualizarSlots();
  if (tab === "meus") renderMeus();
});

const form = montarFormAgendamento($("#form-container"), {
  onSalvo: (a) => {
    // lembra o telefone do cliente para mostrar em "Meus cortes"
    meuTelefone = a.telefone;
    DB.set("cliente_telefone", meuTelefone);
    toast(`✅ Agendado! ${a.barbeiro}, ${fmtData(a.data, { day: "2-digit", month: "2-digit" })} às ${a.hora}`);
    irPara("meus");
  },
});

function renderPrecos() {
  $("#lista-precos").innerHTML = servicos.length
    ? servicos.map((s) => `<li><span>${esc(s.nome)}</span><b>${brl(s.preco)}</b></li>`).join("")
    : '<li class="empty">Em breve</li>';
}

function renderHorarios() {
  renderDias($("#disp-dias"), dataDisp, (d) => { dataDisp = d; renderHorarios(); });
  renderDisponibilidade($("#disp"), dataDisp, {
    onLivre: (barbeiro, data, hora) => {
      form.preencher({ barbeiro, data, hora });
      irPara("agendar");
      toast(`🕒 ${barbeiro} às ${hora} — preencha seus dados`);
    },
  });
}

// ---------------- MEUS CORTES ----------------
function renderMeus() {
  const ul = $("#lista-meus");
  $("#form-meus").elements.telefone.value = meuTelefone;
  const tel = soNumeros(meuTelefone);
  if (tel.length < 10) {
    ul.innerHTML = '<li class="empty">Digite seu telefone para ver os cortes agendados ✂️</li>';
    return;
  }

  const h = hoje();
  const meus = agendamentos
    .filter((a) => soNumeros(a.telefone) === tel)
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  const proximos = meus.filter((a) => a.data >= h);
  const anteriores = meus.filter((a) => a.data < h).reverse();

  if (!meus.length) {
    ul.innerHTML = '<li class="empty">Nenhum corte agendado com esse telefone.<br/><br/><button class="btn primary" data-goto-agendar>Agendar agora</button></li>';
    return;
  }

  const card = (a, passado) => {
    const sv = servicos.find((s) => s.id === a.servicoId);
    return `
      <li class="item ${passado ? "past" : ""}">
        <div class="item-head">
          <div>
            <h4>✂️ ${sv ? esc(sv.nome) : "Serviço removido"}</h4>
            <div class="meta">
              💈 ${esc(a.barbeiro)}<br/>
              📅 ${a.data === h ? "Hoje" : fmtData(a.data)} às ${a.hora}
              ${sv ? `<br/>💰 ${brl(sv.preco)}` : ""}
              ${a.obs ? `<br/>📝 ${esc(a.obs)}` : ""}
            </div>
          </div>
          <span class="badge">${a.hora}</span>
        </div>
        ${passado ? "" : `<div class="actions"><button class="del" data-cancelar="${a.id}">❌ Cancelar agendamento</button></div>`}
      </li>`;
  };

  ul.innerHTML =
    (proximos.length
      ? `<li class="date-group">Próximos (${proximos.length})</li>` + proximos.map((a) => card(a, false)).join("")
      : '<li class="empty">Nenhum corte marcado para os próximos dias.</li>') +
    (anteriores.length
      ? `<li class="date-group">Anteriores</li>` + anteriores.map((a) => card(a, true)).join("")
      : "");
}

$("#form-meus").addEventListener("submit", (e) => {
  e.preventDefault();
  const tel = e.target.elements.telefone.value.trim();
  if (soNumeros(tel).length < 10) return toast("⚠️ Telefone inválido");
  meuTelefone = tel;
  DB.set("cliente_telefone", meuTelefone);
  renderMeus();
});

$("#lista-meus").addEventListener("click", async (e) => {
  if (e.target.closest("[data-goto-agendar]")) return irPara("agendar");
  const btn = e.target.closest("[data-cancelar]");
  if (!btn) return;
  const a = agendamentos.find((x) => x.id === btn.dataset.cancelar);
  if (!a) return;
  if (!(await confirmar(`Cancelar seu horário com ${a.barbeiro} em ${fmtData(a.data, { day: "2-digit", month: "2-digit" })} às ${a.hora}?`, "Cancelar horário"))) return;
  carregarDados();
  agendamentos = agendamentos.filter((x) => x.id !== a.id);
  salvar();
  renderMeus();
  toast("❌ Agendamento cancelado");
});

// Atualiza a tela quando o admin muda algo em outra aba
function onDadosAtualizados() {
  renderPrecos();
  renderHorarios();
  renderMeus();
  form.atualizarServicos();
  form.atualizarSlots();
}

renderPrecos();
renderHorarios();
renderMeus();
