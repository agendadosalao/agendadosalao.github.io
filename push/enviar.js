/* Robô de notificações da Agenda do Salão.
   Roda no GitHub Actions a cada 5 minutos: lê a fila (fila/{id}) que os apps gravam,
   monta a mensagem e manda para os celulares pelo Firebase Cloud Messaging.
   "node enviar.js lembrete" (uma vez por dia, 18h) avisa as clientes do horário de amanhã.
   Precisa do segredo FIREBASE_SA (JSON da conta de serviço) no GitHub. */
const SITE = 'https://agendadosalao.github.io';
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const fmt = (d, h) => {
  if (!d) return '';
  const [y, m, dd] = String(d).split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
  return `${DIAS[w]} ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}${h ? ' às ' + h : ''}`;
};
const corta = (t, n) => (t = String(t || '')).length > n ? t.slice(0, n - 1) + '…' : t;
const hojeBR = (mais = 0) => {
  const d = new Date(Date.now() + mais * 864e5);
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
};

function iniciar(sa) {
  const { initializeApp, cert } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  const { getMessaging } = require('firebase-admin/messaging');
  initializeApp({ credential: cert(sa) });
  return { db: getFirestore(), fcm: getMessaging() };
}

function criaRobo({ db, fcm }) {
  const cache = {};
  async function salao(sid) {
    if (cache[sid]) return cache[sid];
    const [r, i] = await Promise.all([
      db.collection('saloes').doc(sid).get(),
      db.collection('saloes').doc(sid).collection('publico').doc('info').get(),
    ]);
    const x = r.exists ? r.data() : {}, inf = i.exists ? i.data() : {};
    return (cache[sid] = { ativo: x.ativo === true, nome: inf.nome || x.nome || 'Salão', profs: inf.profs || [] });
  }
  const nomeProf = (s, id) => (s.profs.find(p => p.id === id) || {}).nome || '';

  // tokens: [{token, ref}] — tokens que o Firebase diz que não valem mais são apagados
  async function envia(tokens, title, body, link, tag) {
    const vistos = new Set();
    tokens = tokens.filter(t => t.token && !vistos.has(t.token) && vistos.add(t.token));
    if (!tokens.length) return 0;
    const r = await fcm.sendEachForMulticast({
      tokens: tokens.map(t => t.token),
      webpush: {
        notification: { title, body, icon: SITE + '/icons/icon-192.png', badge: SITE + '/icons/icon-192.png', tag: tag || undefined, renotify: !!tag },
        fcm_options: { link },
      },
    });
    r.responses.forEach((x, i) => {
      if (!x.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test((x.error && x.error.code) || ''))
        tokens[i].ref.delete().catch(() => {});
    });
    return r.successCount;
  }
  async function equipe(sid, menos) {
    const q = await db.collection('saloes').doc(sid).collection('push').get();
    return q.docs.filter(d => d.id !== menos).map(d => ({ token: d.data().token, ref: d.ref }));
  }
  async function cliente(sid, uid) {
    if (!uid) return [];
    const d = await db.collection('saloes').doc(sid).collection('pushCli').doc(uid).get();
    return d.exists ? [{ token: d.data().token, ref: d.ref }] : [];
  }

  async function trata(f) {
    const { sid, tipo, ref, por } = f;
    if (!sid || !ref) return 'sem dados';
    const s = await salao(sid);
    if (!s.ativo) return 'salão inativo';
    const base = db.collection('saloes').doc(sid);
    if (tipo === 'urgente') {
      const a = await base.collection('avisos').doc(ref).get();
      if (!a.exists) return 'aviso sumiu';
      const v = a.data();
      return envia(await equipe(sid, por), '🚨 Urgente no Mural', corta(`${v.autor || ''}: ${v.texto || ''}`, 180), SITE + '/#mural', 'urg-' + ref);
    }
    const pd = await base.collection('pedidos').doc(ref).get();
    if (!pd.exists) return 'pedido sumiu';
    const p = pd.data(), prof = Array.isArray(p.itens) && p.itens.length > 1 ? '' : nomeProf(s, p.profId), quando = fmt(p.data, p.hora);
    if (tipo === 'pedido') {
      if (p.status !== 'pendente') return 'já respondido';
      return envia(await equipe(sid, por), p.sugestaoAceita ? '✅ Cliente aceitou o horário sugerido' : '📅 Novo pedido de horário',
        corta(`${p.cliente} · ${p.servico} · ${quando}${prof ? ' com ' + prof : ''}`, 180), SITE + '/#pedidos', 'ped-' + ref);
    }
    if (tipo === 'cancelou') {
      return envia(await equipe(sid, por), '❌ A cliente cancelou o pedido', corta(`${p.cliente} · ${p.servico} · ${quando}`, 180), SITE + '/#pedidos', 'ped-' + ref);
    }
    if (tipo === 'resposta') {
      const link = SITE + '/' + encodeURIComponent(sid);
      const tk = await cliente(sid, p.clienteUid);
      if (p.status === 'aceito')
      {
        const fora = (Array.isArray(p.itens) ? p.itens : []).filter(x => x.fora).map(x => x.servico).join(', ');
        return envia(tk, p.remarcado ? '🔁 Seu horário mudou' : fora ? '✅ Horário confirmado (em parte)' : '✅ Horário confirmado!',
          corta(`${p.servico} · ${quando}${prof ? ' com ' + prof : ''} · ${s.nome}${fora ? '. Não vai dar: ' + fora : ''}`, 230), link, 'ped-' + ref);
      }
      if (p.status === 'sugerido' && p.sugestao)
        return envia(tk, '🕐 O salão sugeriu outro horário', `${p.servico} · ${fmt(p.sugestao.data, p.sugestao.hora)}. Toque para aceitar ou recusar.`, link, 'ped-' + ref);
      if (p.status === 'recusado')
        return envia(tk, '😕 O salão não pôde atender', corta(`${p.servico} · ${quando}${p.motivo ? ' · ' + p.motivo : ''}. Toque para escolher outro horário.`, 180), link, 'ped-' + ref);
      if (p.status === 'cancelado_salao')
        return envia(tk, '❌ O salão cancelou seu horário', corta(`${p.servico} · ${quando}${p.motivo ? ' · ' + p.motivo : ''}`, 180), link, 'ped-' + ref);
      return 'status ' + p.status;
    }
    return 'tipo desconhecido';
  }

  async function fila() {
    const q = await db.collection('fila').orderBy('ts').limit(300).get();
    for (const d of q.docs) {
      let r;
      try { r = await trata(d.data()); } catch (e) { r = 'erro: ' + e.message; }
      console.log(d.data().tipo, d.data().sid, '→', r);
      await d.ref.delete().catch(() => {});
    }
    return q.size;
  }

  async function lembrete() {
    const amanha = hojeBR(1);
    const saloes = await db.collection('saloes').where('ativo', '==', true).get();
    let n = 0;
    for (const sd of saloes.docs) {
      const s = await salao(sd.id);
      const q = await sd.ref.collection('pedidos').where('data', '==', amanha).get();
      for (const d of q.docs) {
        const p = d.data();
        if (p.status !== 'aceito') continue;
        const prof = Array.isArray(p.itens) && p.itens.length > 1 ? '' : nomeProf(s, p.profId);
        n += await envia(await cliente(sd.id, p.clienteUid), `⏰ Amanhã às ${p.hora}: ${p.servico}`,
          `${prof ? 'Com ' + prof + ' · ' : ''}${s.nome}. Te esperamos!`, SITE + '/' + encodeURIComponent(sd.id), 'lemb-' + d.id);
      }
    }
    return n;
  }
  return { trata, fila, lembrete, fmt };
}

module.exports = { criaRobo, fmt, hojeBR };

if (require.main === module) {
  (async () => {
    const raw = process.env.FIREBASE_SA;
    if (!raw) { console.log('Segredo FIREBASE_SA ainda não cadastrado no GitHub. Nada a fazer.'); return; }
    let sa;
    try { sa = JSON.parse(raw); } catch (e) { console.log('FIREBASE_SA não é um JSON válido.'); return; }
    const robo = criaRobo(iniciar(sa));
    if (process.argv[2] === 'lembrete') console.log('lembretes enviados:', await robo.lembrete());
    console.log('itens da fila:', await robo.fila());
  })().catch(e => { console.log('Falhou:', e.message); });
}
