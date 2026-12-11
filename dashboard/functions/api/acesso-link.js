import { chamarStandalone, sessaoDe, json } from "../_lib/standalone.js";
import { logAcesso } from "../_lib/audit.js";

// Link de compartilhamento de acesso de quem esta logado.
//   GET            -> estado (pode gerar? link ativo? usos)
//   POST {acao:"gerar", uf?} -> gera (ou troca) o link
//   POST {acao:"revogar"}    -> desativa o link
// So existe dentro de uma sessao verificada: o token nasce com o e-mail da
// sessao como criador (dashboard_link_acesso_gerar).
function comUrl(data, origin) {
  if (data && data.link && data.link.token) {
    data.link.url = `${origin}/compartilhamento?t=${data.link.token}`;
  }
  return data;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const session = await sessaoDe(request, env);
  if (!session) return json({ ok: false, erro: "nao_autenticado" }, 401);
  const data = await chamarStandalone(env, "link_obter", { email: session.email });
  return json(comUrl(data, new URL(request.url).origin));
}

export async function onRequestPost(context) {
  const { request, env, waitUntil } = context;
  const session = await sessaoDe(request, env);
  if (!session) return json({ ok: false, erro: "nao_autenticado" }, 401);

  let body = {};
  try { body = await request.json(); } catch (_) { body = {}; }
  const acao = String(body.acao || "");
  let data;
  if (acao === "gerar") {
    data = await chamarStandalone(env, "link_gerar", { email: session.email, uf: body.uf || null });
  } else if (acao === "revogar") {
    data = await chamarStandalone(env, "link_revogar", { email: session.email });
  } else {
    return json({ ok: false, erro: "acao_invalida" }, 400);
  }
  waitUntil(logAcesso(request, {
    email: session.email,
    acao: acao === "gerar" ? "link_acesso_gerar" : "link_acesso_revogar",
    detalhamento: acao === "gerar" ? { uf: body.uf || null, ok: data && data.ok } : null,
  }));
  return json(comUrl(data, new URL(request.url).origin));
}
