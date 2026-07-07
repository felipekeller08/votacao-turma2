import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";

import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";
import { TURMA, GRUPOS } from "./dados.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const listaGrupos = document.getElementById("listaGrupos");
const btnVotar = document.getElementById("btnVotar");
const mensagem = document.getElementById("mensagem");
const statusUsuario = document.getElementById("statusUsuario");
const infoVoto = document.getElementById("infoVoto");

let usuarioAtual = null;
let grupoSelecionadoId = null;
let votoAtualId = null;

signInAnonymously(auth).catch((erro) => {
  console.error(erro);

  statusUsuario.textContent = "Erro de conexão";
  mensagem.textContent = "Não foi possível iniciar a votação. Tente recarregar a página.";
});

onAuthStateChanged(auth, async (user) => {
  if (!user) return;

  usuarioAtual = user;
  statusUsuario.textContent = "Pronto para votar";

  await carregarVotoAtual();
  renderizarGrupos();
});

async function carregarVotoAtual() {
  const votoRef = doc(db, TURMA.colecaoVotos, usuarioAtual.uid);
  const votoSnap = await getDoc(votoRef);

  if (votoSnap.exists()) {
    votoAtualId = votoSnap.data().groupId;
    grupoSelecionadoId = votoAtualId;

    infoVoto.textContent = "Você já votou. Caso queira, selecione outro grupo para trocar seu voto.";
  } else {
    infoVoto.textContent = "Selecione um dos projetos abaixo para votar.";
  }
}

function renderizarGrupos() {
  listaGrupos.innerHTML = GRUPOS.map((grupo, index) => {
    const selecionado = grupoSelecionadoId === grupo.id;
    const votoAtual = votoAtualId === grupo.id;

    return `
      <button 
        class="grupo-card ${selecionado ? "selecionado" : ""} ${votoAtual ? "voto-atual" : ""}" 
        data-id="${grupo.id}"
      >
        <div class="grupo-topo">
          <div>
            <h3>${grupo.nome}</h3>
            <p>${grupo.descricao}</p>
          </div>

          <span class="numero-grupo">${index + 1}</span>
        </div>

        <small>
          <strong>Integrantes:</strong> ${grupo.integrantes}
        </small>

        ${votoAtual ? `<span class="tag-voto">Seu voto atual</span>` : ""}
      </button>
    `;
  }).join("");

  document.querySelectorAll(".grupo-card").forEach((card) => {
    card.addEventListener("click", () => {
      grupoSelecionadoId = card.dataset.id;
      mensagem.textContent = "";

      renderizarGrupos();
      atualizarBotao();
    });
  });

  atualizarBotao();
}

function atualizarBotao() {
  if (!usuarioAtual || !grupoSelecionadoId) {
    btnVotar.disabled = true;
    btnVotar.textContent = "Confirmar voto";
    return;
  }

  if (grupoSelecionadoId === votoAtualId) {
    btnVotar.disabled = true;
    btnVotar.textContent = "Voto já confirmado";
    return;
  }

  btnVotar.disabled = false;

  if (votoAtualId) {
    btnVotar.textContent = "Trocar meu voto";
  } else {
    btnVotar.textContent = "Confirmar voto";
  }
}

btnVotar.addEventListener("click", async () => {
  if (!usuarioAtual || !grupoSelecionadoId) return;

  const grupoSelecionado = GRUPOS.find((grupo) => grupo.id === grupoSelecionadoId);

  if (!grupoSelecionado) {
    mensagem.textContent = "Grupo inválido.";
    return;
  }

  const jaTinhaVoto = Boolean(votoAtualId);

  btnVotar.disabled = true;
  btnVotar.textContent = "Salvando...";

  try {
    const votoRef = doc(db, TURMA.colecaoVotos, usuarioAtual.uid);

    await setDoc(votoRef, {
      turmaId: TURMA.id,
      groupId: grupoSelecionado.id,
      groupName: grupoSelecionado.nome,
      updatedAt: serverTimestamp()
    }, { merge: true });

    votoAtualId = grupoSelecionado.id;
    grupoSelecionadoId = grupoSelecionado.id;

    if (jaTinhaVoto) {
      mensagem.textContent = "Seu voto foi trocado com sucesso.";
    } else {
      mensagem.textContent = "Seu voto foi registrado com sucesso.";
    }

    infoVoto.textContent = "Você já votou. Caso queira, selecione outro grupo para trocar seu voto.";

    renderizarGrupos();
  } catch (erro) {
    console.error(erro);

    mensagem.textContent = "Erro ao salvar o voto. Tente novamente.";
    atualizarBotao();
  }
});