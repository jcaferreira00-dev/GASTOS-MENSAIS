// =====================================================
// FIREBASE — LOGIN + SINCRONIZAÇÃO NA NUVEM
// Este arquivo não mexe na lógica do app (script.js).
// Ele só expõe window.CloudSync com funções prontas pra usar.
// =====================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  enableIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

// ===========================
// CONFIGURAÇÃO DO SEU PROJETO
// ===========================

const firebaseConfig = {
  apiKey: "AIzaSyCQBwZU8NK9YTGrnI-1-XDUhRGcmn3vMHs",
  authDomain: "ajuste-financeiro.firebaseapp.com",
  projectId: "ajuste-financeiro",
  storageBucket: "ajuste-financeiro.firebasestorage.app",
  messagingSenderId: "1084264963597",
  appId: "1:1084264963597:web:fbf369dfa8e5dcb1d1bf44"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Permite o app funcionar offline e sincronizar quando voltar a internet
try {
  enableIndexedDbPersistence(db);
} catch (e) {
  // Ignora: acontece se o site estiver aberto em mais de uma aba, por exemplo
}

let pararDeOuvirSnapshot = null;
let pararDeOuvirHolerite = null;

function referenciaDoUsuario(uid) {
  // Coleção exclusiva deste app — cada app da mesma conta Firebase
  // deve usar seu próprio nome de coleção aqui pra não sobrescrever os outros.
  return doc(db, "gastosmensais_usuarios", uid);
}

// ===========================
// API EXPOSTA PRO script.js
// ===========================

window.CloudSync = {

  onAuthStateChanged(callback) {
    return onAuthStateChanged(auth, callback);
  },

  login(email, senha) {
    return signInWithEmailAndPassword(auth, email, senha);
  },

  cadastrar(email, senha) {
    return createUserWithEmailAndPassword(auth, email, senha);
  },

  logout() {
    return signOut(auth);
  },

  async salvarNaNuvem(uid, dados) {
    await setDoc(referenciaDoUsuario(uid), dados);
  },

  async buscarDaNuvem(uid) {
    const snap = await getDoc(referenciaDoUsuario(uid));
    return snap.exists() ? snap.data() : null;
  },

  ouvirMudancas(uid, callback) {
    if (pararDeOuvirSnapshot) pararDeOuvirSnapshot();
    pararDeOuvirSnapshot = onSnapshot(referenciaDoUsuario(uid), (snap) => {
      if (snap.exists()) callback(snap.data());
    });
  },

  // Lê (só leitura) o resumo que o app Holerite grava em cardholerite_usuarios/{uid}.
  ouvirHolerite(uid, callback, aoFalhar) {
    if (pararDeOuvirHolerite) pararDeOuvirHolerite();
    pararDeOuvirHolerite = onSnapshot(doc(db, "cardholerite_usuarios", uid), (snap) => {
      const d = snap.exists() ? snap.data() : null;
      callback(d && d.resumo ? d.resumo : null);
    }, (erro) => { if (aoFalhar) aoFalhar(erro); });
  },

  // Lê (só leitura) as cobranças do app A Receber em fiado_usuarios/{uid} (campo "caderneta").
  ouvirFiado(uid, callback, aoFalhar) {
    return onSnapshot(doc(db, "fiado_usuarios", uid), (snap) => {
      const d = snap.exists() ? snap.data() : null;
      callback(d && d.caderneta && Array.isArray(d.caderneta.pessoas) ? d.caderneta : null);
    }, (erro) => { if (aoFalhar) aoFalhar(erro); });
  },

  // Lê (só leitura) o Meu Bolso em meubolso_usuarios/{uid} (campo "dadosJson": envelopes, transacoes, config).
  ouvirBolso(uid, callback, aoFalhar) {
    return onSnapshot(doc(db, "meubolso_usuarios", uid), (snap) => {
      let r = null;
      try {
        const d = snap.exists() ? snap.data() : null;
        const j = d && d.dadosJson ? JSON.parse(d.dadosJson) : null;
        if (j && Array.isArray(j.transacoes)) r = { transacoes: j.transacoes, envelopes: Array.isArray(j.envelopes) ? j.envelopes : [], config: j.config || {}, ts: Number(d.atualizadoEm || 0) };
      } catch (e) {}
      callback(r);
    }, (erro) => { if (aoFalhar) aoFalhar(erro); });
  },

  // Avisa o A Receber que uma renda foi recebida: grava só o campo "pedidos" de fiado_usuarios/{uid}
  // (o A Receber nunca mexe nesse campo ao salvar as cobranças, então nada é sobrescrito).
  async pedirRecebimento(uid, chave, pedido) {
    await setDoc(doc(db, "fiado_usuarios", uid), { pedidos: { [chave]: pedido } }, { merge: true });
  },

  pararDeOuvir() {
    if (pararDeOuvirSnapshot) {
      pararDeOuvirSnapshot();
      pararDeOuvirSnapshot = null;
    }
  }
};

// Avisa o script.js que já pode usar o CloudSync
window.dispatchEvent(new Event("cloudsync-pronto"));
