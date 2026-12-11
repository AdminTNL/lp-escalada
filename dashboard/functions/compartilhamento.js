import { chamarStandalone, sessaoDe } from "./_lib/standalone.js";
import { logAcesso } from "./_lib/audit.js";

// Entrada do link de compartilhamento de acesso (/compartilhamento?t=...).
// Rota publica (ver PUBLIC_PREFIXES no _middleware.js).
//   * link invalido/desativado -> pagina explicando.
//   * ja logado -> resgata na hora e vai pro painel.
//   * sem sessao -> guarda o token num cookie (dash_share, 1 dia) e mostra
//     "Criar conta" / "Entrar". O /auth/callback resgata depois do login.
const SHARE_COOKIE = "dash_share";

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function listaUfs(ufs) {
  const arr = (ufs || []).map(String);
  if (arr.length <= 1) return arr.join("");
  return arr.slice(0, -1).join(", ") + " e " + arr[arr.length - 1];
}

function pagina({ titulo, texto, acoes = "" }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${escapeHtml(titulo)} · Painel Escalada</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px;
    font-family: Figtree, system-ui, sans-serif; color: oklch(96% 0.01 270);
    background: radial-gradient(120% 80% at 100% 0%, oklch(30% 0.12 266 / .55), transparent 60%), oklch(19.42% 0.0758 271.71);
  }
  main {
    width: min(440px, 100%); padding: 32px 28px 28px; border-radius: 24px;
    border: 1px solid oklch(100% 0 0 / .12); background: oklch(23% 0.08 272 / .85);
    box-shadow: 0 28px 88px rgb(8 11 46 / .3);
  }
  img { height: 28px; display: block; margin-bottom: 28px; }
  h1 { margin: 0 0 10px; font-size: 22px; line-height: 1.25; font-weight: 700; letter-spacing: -0.01em; text-wrap: balance; }
  p { margin: 0; font-size: 15px; line-height: 1.55; color: oklch(86% 0.02 270); text-wrap: pretty; }
  .acoes { display: grid; gap: 10px; margin-top: 26px; }
  a.btn {
    display: flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 18px;
    border-radius: 14px; font-weight: 600; font-size: 15px; text-decoration: none;
    transition: transform 160ms cubic-bezier(.2,.8,.2,1), background-color 160ms ease;
  }
  a.btn:active { transform: scale(.98); }
  a.primario { background: oklch(49.58% 0.2158 266.44); color: #fff; }
  a.primario:hover { background: oklch(54% 0.21 266); }
  a.secundario { color: oklch(92% 0.02 270); border: 1px solid oklch(100% 0 0 / .16); }
  a.secundario:hover { background: oklch(100% 0 0 / .06); }
  a:focus-visible { outline: 3px solid oklch(77% 0.22 149 / .6); outline-offset: 2px; }
  .nota { margin-top: 18px; font-size: 13px; color: oklch(75% 0.02 270); }
  @media (prefers-reduced-motion: reduce) { a.btn { transition: none; } }
</style>
</head>
<body>
<main>
  <img src="/assets/logo_branca_sem_fundo.png" alt="Escalada" />
  <h1>${escapeHtml(titulo)}</h1>
  <p>${texto}</p>
  ${acoes}
</main>
</body>
</html>`;
}

function html(body, status = 200, cookies = []) {
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  cookies.forEach((c) => headers.append("Set-Cookie", c));
  return new Response(body, { status, headers });
}

export async function onRequestGet(context) {
  const { request, env, waitUntil } = context;
  const url = new URL(request.url);
  const token = (url.searchParams.get("t") || "").trim();

  const invalido = () => html(pagina({
    titulo: "Este link não vale mais",
    texto: "O link de acesso foi trocado ou desativado por quem o compartilhou. Peça um link novo para a pessoa que convidou você.",
    acoes: `<div class="acoes"><a class="btn secundario" href="/">Ir para o painel</a></div>`,
  }), 404);

  if (!/^[a-f0-9]{32,128}$/i.test(token)) return invalido();

  const info = await chamarStandalone(env, "link_info", { token });
  if (!info || info.ok !== true || info.valido !== true) return invalido();

  const session = await sessaoDe(request, env);
  if (session) {
    const r = await chamarStandalone(env, "link_resgatar", { token, email: session.email });
    waitUntil(logAcesso(request, { email: session.email, acao: "link_acesso_resgatar", detalhamento: { ok: r && r.ok, ufs: r && r.ufs } }));
    return new Response(null, {
      status: 302,
      headers: { Location: r && r.ok ? "/?acesso=liberado" : "/?acesso=falhou", "Cache-Control": "no-store" },
    });
  }

  const ufs = listaUfs(info.ufs);
  const shareCookie = `${SHARE_COOKIE}=${token}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax`;
  return html(pagina({
    titulo: `Acesso ao painel de ${ufs}`,
    texto: `<strong>${escapeHtml(info.convidado_por)}</strong> convidou você para acompanhar os dados do Escalada em ${escapeHtml(ufs)}. Crie sua conta ou entre com uma que você já tem: o acesso é liberado assim que você entrar.`,
    acoes: `<div class="acoes">
      <a class="btn primario" href="/auth/cadastro?redirect=%2F">Criar conta</a>
      <a class="btn secundario" href="/auth/login?redirect=%2F">Já tenho conta · Entrar</a>
    </div>
    <p class="nota">Use o mesmo e-mail nas próximas vezes que entrar no painel.</p>`,
  }), 200, [shareCookie]);
}
