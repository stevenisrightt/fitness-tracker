import {
  supabaseClient,
  getCurrentUser,
  onAuthStateChange,
} from "./supabase-client.js"
import "./components/auth-component.js"
import "./components/workout-form.js"
import "./components/workout-list.js"
import "./components/dashboard-component.js"
import "./components/goals-component.js"

class App {
  constructor() {
    this.init()
  }

  async init() {
    // Vérifier l'état de connexion au chargement
    const user = await getCurrentUser()
    this.updateUI(user)

    // Écouter les changements d'authentification
    onAuthStateChange((event, session) => {
      this.updateUI(session?.user || null)
    })

    // Gérer la déconnexion
    const logoutBtn = document.getElementById("logout-btn")
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => this.handleLogout())
    }
  }

  updateUI(user) {
    const authComponent = document.querySelector("auth-component")
    const mainContent = document.getElementById("main-content")

    if (user) {
      authComponent.style.display = "none"
      mainContent.style.display = "block"
    } else {
      authComponent.style.display = "block"
      mainContent.style.display = "none"
    }
  }

  async handleLogout() {
    try {
      const { error } = await supabaseClient.auth.signOut()
      if (error) throw error
    } catch (error) {
      console.error("Erreur lors de la déconnexion:", error)
      alert("Erreur lors de la déconnexion: " + error.message)
    }
  }
}

// Démarrer l'application
new App()
