import { supabaseClient, getCurrentUser } from "../supabase-client.js"
import { MET_VALUES } from "../config.js"

class GoalsComponent extends HTMLElement {
  constructor() {
    super()
    this.goals = []
    this.workouts = []
    this.userProfile = null
  }

  connectedCallback() {
    this.render()
    this.loadData()

    // Écouter les mises à jour
    document.addEventListener("workout-updated", () => this.checkGoals())
  }

  render() {
    this.innerHTML = `
            <div class="card">
                <h2>Mes objectifs</h2>
                
                <form id="goal-form">
                    <div class="form-group">
                        <label for="goal-type">Type d'objectif</label>
                        <select id="goal-type" required>
                            <option value="">Sélectionner...</option>
                            <option value="calories">Calories brûlées (par semaine)</option>
                            <option value="sessions">Nombre de séances (par semaine)</option>
                            <option value="duration">Temps d'entraînement (minutes par semaine)</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label for="goal-target">Objectif</label>
                        <input type="number" id="goal-target" min="1" required>
                    </div>

                    <button type="submit" class="btn-success">Ajouter un objectif</button>
                </form>

                <div id="goals-container" style="margin-top: 20px;"></div>
                <div id="alerts-container"></div>
            </div>
        `

    this.attachEventListeners()
  }

  attachEventListeners() {
    const form = this.querySelector("#goal-form")
    form.addEventListener("submit", (e) => this.handleSubmit(e))
  }

  async loadData() {
    const user = await getCurrentUser()
    if (!user) return

    try {
      // Charger le profil
      const { data: profile } = await supabaseClient
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single()

      this.userProfile = profile

      // Charger les objectifs
      const { data: goals } = await supabaseClient
        .from("goals")
        .select("*")
        .eq("user_id", user.id)

      this.goals = goals || []

      // Charger les entraînements
      const { data: workouts } = await supabaseClient
        .from("workouts")
        .select("*")
        .eq("user_id", user.id)

      this.workouts = workouts || []

      this.renderGoals()
      this.checkGoals()
    } catch (error) {
      console.error("Erreur:", error)
    }
  }

  async handleSubmit(e) {
    e.preventDefault()

    const user = await getCurrentUser()
    if (!user) return

    const goalData = {
      user_id: user.id,
      type: this.querySelector("#goal-type").value,
      target: parseInt(this.querySelector("#goal-target").value),
    }

    try {
      const { error } = await supabaseClient.from("goals").insert([goalData])

      if (error) throw error

      e.target.reset()
      await this.loadData()
    } catch (error) {
      console.error("Erreur:", error)
      alert("Erreur lors de l'enregistrement: " + error.message)
    }
  }

  renderGoals() {
    const container = this.querySelector("#goals-container")

    if (this.goals.length === 0) {
      container.innerHTML = "<p>Aucun objectif défini.</p>"
      return
    }

    container.innerHTML = this.goals
      .map((goal) => {
        const progress = this.calculateProgress(goal)
        const percentage = Math.min((progress.current / goal.target) * 100, 100)
        const isWarning = progress.current < goal.target

        return `
                <div class="goal-item ${isWarning ? "warning" : ""}">
                    <h3>${this.formatGoalType(goal.type)}</h3>
                    <p><strong>Objectif:</strong> ${goal.target} ${this.getUnit(
          goal.type
        )}</p>
                    <p><strong>Progression:</strong> ${Math.round(
                      progress.current
                    )} / ${goal.target}</p>
                    <div class="goal-progress">
                        <div class="goal-progress-bar ${
                          percentage >= 100
                            ? "complete"
                            : isWarning
                            ? "warning"
                            : ""
                        }" 
                             style="width: ${percentage}%"></div>
                    </div>
                    <button class="btn-danger" onclick="goalsComponent.deleteGoal(${
                      goal.id
                    })">
                        Supprimer
                    </button>
                </div>
            `
      })
      .join("")
  }

  calculateProgress(goal) {
    // Calculer la progression pour la semaine en cours
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    weekStart.setHours(0, 0, 0, 0)

    const weekWorkouts = this.workouts.filter((w) => {
      const workoutDate = new Date(w.date)
      return workoutDate >= weekStart
    })

    let current = 0

    switch (goal.type) {
      case "calories":
        current = this.calculateCalories(weekWorkouts)
        break
      case "sessions":
        current = weekWorkouts.length
        break
      case "duration":
        current = weekWorkouts.reduce((sum, w) => sum + w.duration, 0)
        break
    }

    return { current }
  }

  calculateCalories(workouts) {
    if (!this.userProfile) return 0

    return workouts.reduce((sum, workout) => {
      const met = MET_VALUES[workout.type] || 5
      const calories = met * this.userProfile.weight * (workout.duration / 60)
      return sum + calories
    }, 0)
  }

  checkGoals() {
    const alerts = []

    this.goals.forEach((goal) => {
      const progress = this.calculateProgress(goal)
      if (progress.current < goal.target) {
        const remaining = goal.target - progress.current
        alerts.push({
          type: goal.type,
          remaining: Math.round(remaining),
          unit: this.getUnit(goal.type),
        })
      }
    })

    this.renderAlerts(alerts)
  }

  renderAlerts(alerts) {
    const container = this.querySelector("#alerts-container")

    if (alerts.length === 0) {
      container.innerHTML = ""
      return
    }

    container.innerHTML = `
            <h3>Alertes</h3>
            ${alerts
              .map(
                (alert) => `
                <div class="alert">
                    ⚠️ Il vous reste ${alert.remaining} ${
                  alert.unit
                } à atteindre pour votre objectif de ${this.formatGoalType(
                  alert.type
                )} cette semaine.
                </div>
            `
              )
              .join("")}
        `
  }

  async deleteGoal(id) {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cet objectif ?")) {
      return
    }

    try {
      const { error } = await supabaseClient.from("goals").delete().eq("id", id)

      if (error) throw error

      await this.loadData()
    } catch (error) {
      console.error("Erreur:", error)
      alert("Erreur lors de la suppression: " + error.message)
    }
  }

  formatGoalType(type) {
    const types = {
      calories: "Calories brûlées",
      sessions: "Nombre de séances",
      duration: "Temps d'entraînement",
    }
    return types[type] || type
  }

  getUnit(type) {
    const units = {
      calories: "calories",
      sessions: "séances",
      duration: "minutes",
    }
    return units[type] || ""
  }
}

customElements.define("goals-component", GoalsComponent)

// Rendre accessible globalement
window.goalsComponent = document.querySelector("goals-component")
setTimeout(() => {
  window.goalsComponent = document.querySelector("goals-component")
}, 100)
