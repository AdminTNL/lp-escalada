import { chamarStandalone, sessaoDe, json } from "../_lib/standalone.js";
import { logAcesso } from "../_lib/audit.js";

// Tabela de inscritos do modal de detalhe de fonte (clique no KPI
// "Inscritos"). Mesmos inscritos e mesma trava de UF do "Baixar contatos"
// (dashboard_fonte_inscritos_v1 chama dashboard_fonte_contatos_v1), com
// acoes e indicados ativos por pessoa. O e-mail e' sempre o da sessao.
export async function onRequestGet(context) {
  const { request, env, waitUntil } = context;
  const session = await sessaoDe(request, env);
  if (!session) return json({ ok: false, erro: "nao_autenticado" }, 401);

  const q = new URL(request.url).searchParams;
  const params = {
    family: q.get("family") || null,
    fonte: q.get("fonte") || null,
    date_from: q.get("date_from") || null,
    date_to: q.get("date_to") || null,
    uf: q.get("uf") || null,
    publico: q.get("publico") || null,
    email: session.email,
  };
  if (!params.fonte) return json({ ok: false, erro: "fonte_obrigatoria" }, 400);

  const data = await chamarStandalone(env, "fonte_inscritos", params);
  waitUntil(logAcesso(request, {
    email: session.email,
    acao: "api_call",
    report: "fonte_inscritos",
    detalhamento: { family: params.family, fonte: params.fonte, date_from: params.date_from, date_to: params.date_to, uf: params.uf, publico: params.publico },
  }));
  return json(data);
}
