import { redirectToKeycloak } from "../_lib/keycloak-redirect.js";


// Abre direto a tela "Criar conta" do Keycloak (mesmo realm/tema do login).
// Depois do cadastro, o Keycloak volta pro /auth/callback como num login.
export async function onRequestGet(context) {
  return redirectToKeycloak(context.request, "registrations");
}
