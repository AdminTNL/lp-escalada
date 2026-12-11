import { chamarStandalone, sessaoDe, json } from "../_lib/standalone.js";
import { logAcesso } from "../_lib/audit.js";

// Indicados ativos de uma pessoa (tag "Convidado: <email>" + pelo menos 1
// acao). Trava: a UF do cadastro de quem indicou precisa estar nas UFs de
// quem pede (dashboard_indicados_v1).
export async function onRequestGet(context) {
  const { request, env, waitUntil } = context;
  const session = await sessaoDe(request, env);
  if (!session) return json({ ok: false, erro: "nao_autenticado" }, 401);

  const indicador = (new URL(request.url).searchParams.get("indicador") || "").trim().toLowerCase();
  if (!indicador) return json({ ok: false, erro: "indicador_obrigatorio" }, 400);

  const data = await chamarStandalone(env, "indicados", { indicador_email: indicador, email: session.email });
  waitUntil(logAcesso(request, {
    email: session.email,
    acao: "api_call",
    report: "indicados",
    detalhamento: { indicador },
  }));
  return json(data);
}
