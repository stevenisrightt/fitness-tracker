import { SUPABASE_CONFIG } from "./config.js"

// Initialisation du client Supabase
const { createClient } = supabase
export const supabaseClient = createClient(
  SUPABASE_CONFIG.url,
  SUPABASE_CONFIG.anonKey
)

// Vérifier si l'utilisateur est connecté
export async function getCurrentUser() {
  const {
    data: { user },
  } = await supabaseClient.auth.getUser()
  return user
}

// Écouter les changements d'authentification
export function onAuthStateChange(callback) {
  return supabaseClient.auth.onAuthStateChange((event, session) => {
    callback(event, session)
  })
}
