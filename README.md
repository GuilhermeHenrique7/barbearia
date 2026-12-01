# 💈 Barbearia do Barão

Site mobile para agendamentos com os barbeiros **Barão** e **Guilherme**.

## Páginas
| Página | Para quem | O que faz |
|---|---|---|
| `index.html` | Clientes | Vê serviços/preços, **horários disponíveis** e agenda |
| `admin.html` | Administrador | Login e senha + CRUD completo |

## Painel do administrador
- **Login:** primeiro acesso com usuário `admin` e senha `barao123` (troque na aba *Conta*)
- **Agenda:** listar, filtrar (barbeiro/período/busca), editar e excluir agendamentos
- **Novo:** criar agendamentos escolhendo um horário livre
- **Horários:**
  - Grade do dia com horários livres/ocupados de cada barbeiro
  - Expediente de cada barbeiro (dias, abertura, fechamento, almoço, duração)
  - Folgas e bloqueios (dia inteiro ou horário específico) com CRUD
- **Serviços:** CRUD com preços
- **Conta:** trocar login/senha e fazer backup/restauração dos dados

## Arquivos
- `common.js` – dados, cálculo de horários disponíveis e componentes compartilhados
- `app.js` – página do cliente
- `admin.js` – painel do administrador
- `style.css` – visual

## ⚠️ Limitações (site estático)
- Os dados ficam salvos no **navegador** (localStorage) de cada aparelho.
- O login protege a tela, mas não é segurança real de servidor.
- Para dados compartilhados e login seguro, use um backend (ex: Firebase).

## Rodar localmente
Abra o `index.html` no navegador.
