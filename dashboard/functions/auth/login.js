import { redirectToKeycloak } from "../_lib/keycloak-redirect.js";

// Ver _lib/keycloak-redirect.js.
export async function onRequestGet(context) {
  return redirectToKeycloak(context.request, "auth");
}
