import { parseCookies, verifySession } from "./session.js";

// Chamadas ao fluxo n8n "Escalada | Dashboard Standalone (inscritos e links
// de acesso)" (webhook dashboard-standalone, id rGGz7a5lmhcTT5Ec). Diferente
// do dash-escalada, toda RPC desse fluxo exige a chave interna (p_chave,
// conferida no SQL contra public.dashboard_segredos): so estas Functions a
// conhecem (secret DASH_INTERNAL_KEY), entao ninguem chama essas RPCs com o
// e-mail de outra pessoa direto no webhook. Parametros vao em base64 de JSON
// UTF-8 (?p=...) pra acento nunca passar cru pelo n8n.
const N8N_STANDALONE_WEBHOOK = "https://webhookn8n.tnledu.shop/webhook/dashboard-standalone";
export const SESSION_COOKIE = "esc_dash_session";

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export async function chamarStandalone(env, action, params) {
  if (!env.DASH_INTERNAL_KEY) {
    return { ok: false, erro: "chave_nao_configurada" };
  }
  const url = new URL(N8N_STANDALONE_WEBHOOK);
  url.searchParams.set("action", action);
  url.searchParams.set("p", toBase64Utf8(JSON.stringify({ ...params, chave: env.DASH_INTERNAL_KEY })));
  const res = await fetch(url.toString(), { method: "GET" });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    return { ok: false, erro: "resposta_invalida", status: res.status };
  }
}

export async function sessaoDe(request, env) {
  const cookies = parseCookies(request.headers.get("Cookie"));
  return verifySession(cookies[SESSION_COOKIE], env.SESSION_SECRET);
}

export function json(body, status = 200, extraHeaders) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) headers.append(k, v);
  return new Response(JSON.stringify(body), { status, headers });
}
