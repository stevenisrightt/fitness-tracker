import { supabaseClient } from "../supabase-client.js"

class AuthComponent extends HTMLElement {
  constructor() {
    super()
    this.currentTab = "login"
  }

  connectedCallback() {
    this.render()
    this.attachEventListeners()
  }

  render() {
    this.innerHTML = `
            <div class="auth-container">
                <h2>Suivi d'activité physique</h2>
                
                <div class="auth-tabs">
                    <div class="auth-tab ${
                      this.currentTab === "login" ? "active" : ""
                    }" data-tab="login">
                        Connexion
                    </div>
                    <div class="auth-tab ${
                      this.currentTab === "signup" ? "active" : ""
                    }" data-tab="signup">
                        Inscription
                    </div>
                </div>

                <div id="auth-message"></div>

                <form id="auth-form">
                    <div class="form-group">
                        <label for="email">Email</label>
                        <input type="email" id="email" required>
                    </div>

                    <div class="form-group">
                        <label for="password">Mot de passe</label>
                        <input type="password" id="password" required>
                    </div>

                    ${
                      this.currentTab === "signup"
                        ? `
                        <div class="form-group">
                            <label for="weight">Poids (kg)</label>
                            <input type="number" id="weight" required>
                        </div>

                        <div class="form-group">
                            <label for="height">Taille (cm)</label>
                            <input type="number" id="height" required>
                        </div>

                        <div class="form-group">
                            <label for="age">Âge</label>
                            <input type="number" id="age" required>
                        </div>
                    `
                        : ""
                    }

                    <button type="submit">
                        ${
                          this.currentTab === "login"
                            ? "Se connecter"
                            : "S'inscrire"
                        }
                    </button>
                </form>
            </div>
        `
  }

  attachEventListeners() {
    const tabs = this.querySelectorAll(".auth-tab")
    tabs.forEach((tab) => {
      tab.addEventListener("click", (e) => {
        this.currentTab = e.target.dataset.tab
        this.render()
        this.attachEventListeners()
      })
    })

    const form = this.querySelector("#auth-form")
    form.addEventListener("submit", (e) => this.handleSubmit(e))
  }

  async handleSubmit(e) {
    e.preventDefault()

    const email = this.querySelector("#email").value
    const password = this.querySelector("#password").value

    if (this.currentTab === "login") {
      await this.handleLogin(email, password)
    } else {
      const weight = parseFloat(this.querySelector("#weight").value)
      const height = parseFloat(this.querySelector("#height").value)
      const age = parseInt(this.querySelector("#age").value)
      await this.handleSignup(email, password, weight, height, age)
    }
  }

  async handleLogin(email, password) {
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      })

      if (error) throw error

      this.showMessage("Connexion réussie !", "success")
    } catch (error) {
      this.showMessage(error.message, "error")
    }
  }

  async handleSignup(email, password, weight, height, age) {
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
      })

      if (error) throw error

      if (!data.user) {
        throw new Error("Erreur lors de la création du compte")
      }

      // Attendre un peu pour que la session soit établie
      await new Promise((resolve) => setTimeout(resolve, 1000))

      // Créer le profil utilisateur
      const { error: profileError } = await supabaseClient
        .from("user_profiles")
        .insert([{ user_id: data.user.id, weight, height, age }])

      if (profileError) throw profileError

      this.showMessage(
        "Inscription réussie ! Vous pouvez maintenant vous connecter.",
        "success"
      )
      this.currentTab = "login"
      this.render()
      this.attachEventListeners()
    } catch (error) {
      this.showMessage(error.message, "error")
    }
  }

  showMessage(message, type) {
    const messageDiv = this.querySelector("#auth-message")
    messageDiv.className =
      type === "error" ? "error-message" : "success-message"
    messageDiv.textContent = message
  }
}

customElements.define("auth-component", AuthComponent)
