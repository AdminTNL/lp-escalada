import { chamarStandalone, sessaoDe, json } from "../_lib/standalone.js";
import { logAcesso } from "../_lib/audit.js";

// Dados da "Planilha completa" de uma fonte: inscritos + indicados ativos,
// nivel por nivel (dashboard_fonte_arvore_v1). O XLSX e' montado no
// navegador. Mesma trava de UF da lista de inscritos; o e-mail e' sempre o
// da sessao. Todo download fica no log de auditoria.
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
    max_nivel: Number(q.get("max_nivel") || 3),
    email: session.email,
  };
  if (!params.fonte) return json({ ok: false, erro: "fonte_obrigatoria" }, 400);

  const data = await chamarStandalone(env, "fonte_arvore", params);
  waitUntil(logAcesso(request, {
    email: session.email,
    acao: "api_call",
    report: "fonte_arvore",
    detalhamento: {
      family: params.family, fonte: params.fonte, date_from: params.date_from, date_to: params.date_to,
      uf: params.uf, publico: params.publico, ok: data && data.ok, pessoas: Array.isArray(data?.contatos) ? data.contatos.length : 0,
    },
  }));
  return json(data);
}
