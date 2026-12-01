// =====================================================================
//  app.js — página do cliente
// =====================================================================

let dataDisp = hoje();

const irPara = criarNavegacao((tab) => {
  if (tab === "horarios") renderHorarios();
  if (tab === "agendar") form.atualizarSlots();
});

const form = montarFormAgendamento($("#form-container"), {
  onSalvo: (a) => {
    toast(`✅ Agendado! ${a.barbeiro}, ${fmtData(a.data, { day: "2-digit", month: "2-digit" })} às ${a.hora}`);
    dataDisp = a.data;
    irPara("horarios");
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

// Atualiza a tela quando o admin muda algo em outra aba
function onDadosAtualizados() {
  renderPrecos();
  renderHorarios();
  form.atualizarServicos();
  form.atualizarSlots();
}

renderPrecos();
renderHorarios();
