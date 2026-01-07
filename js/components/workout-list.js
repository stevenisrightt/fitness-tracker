import { supabaseClient, getCurrentUser } from "../supabase-client.js"

class WorkoutList extends HTMLElement {
  constructor() {
    super()
    this.workouts = []
    this.filteredWorkouts = []
    this.currentFilter = "all"
  }

  connectedCallback() {
    this.render()
    this.loadWorkouts()

    // Écouter les mises à jour
    document.addEventListener("workout-updated", () => this.loadWorkouts())

    // Écouter les changements de filtre
    document.addEventListener("filter-changed", (e) => {
      this.currentFilter = e.detail.filter
      this.filterWorkouts()
    })
  }

  render() {
    this.innerHTML = `
            <div class="card">
                <h2>Historique des séances</h2>
                <div id="workouts-container"></div>
            </div>
        `
  }

  async loadWorkouts() {
    const user = await getCurrentUser()
    if (!user) return

    try {
      const { data, error } = await supabaseClient
        .from("workouts")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false })

      if (error) throw error

      this.workouts = data
      this.filterWorkouts()
    } catch (error) {
      console.error("Erreur:", error)
    }
  }

  filterWorkouts() {
    if (this.currentFilter === "all") {
      this.filteredWorkouts = this.workouts
    } else {
      this.filteredWorkouts = this.workouts.filter(
        (w) => w.type === this.currentFilter
      )
    }
    this.renderWorkouts()
  }

  renderWorkouts() {
    const container = this.querySelector("#workouts-container")

    if (this.filteredWorkouts.length === 0) {
      container.innerHTML = "<p>Aucune séance enregistrée.</p>"
      return
    }

    container.innerHTML = this.filteredWorkouts
      .map(
        (workout) => `
            <div class="workout-item">
                <h3>${this.formatType(workout.type)}</h3>
                <p><strong>Date:</strong> ${this.formatDate(workout.date)}</p>
                <p><strong>Durée:</strong> ${workout.duration} minutes</p>
                ${
                  workout.comment
                    ? `<p><strong>Commentaire:</strong> ${workout.comment}</p>`
                    : ""
                }
                <div class="workout-actions">
                    <button onclick="workoutList.editWorkout(${
                      workout.id
                    })">Modifier</button>
                    <button class="btn-danger" onclick="workoutList.deleteWorkout(${
                      workout.id
                    })">Supprimer</button>
                </div>
            </div>
        `
      )
      .join("")
  }

  formatType(type) {
    const types = {
      musculation: "Musculation",
      cardio: "Cardio",
      yoga: "Yoga",
      natation: "Natation",
    }
    return types[type] || type
  }

  formatDate(date) {
    return new Date(date).toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  editWorkout(id) {
    const workout = this.workouts.find((w) => w.id === id)
    if (workout) {
      const workoutForm = document.querySelector("workout-form")
      workoutForm.editWorkout(workout)
    }
  }

  async deleteWorkout(id) {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette séance ?")) {
      return
    }

    try {
      const { error } = await supabaseClient
        .from("workouts")
        .delete()
        .eq("id", id)

      if (error) throw error

      await this.loadWorkouts()
      document.dispatchEvent(new CustomEvent("workout-updated"))
    } catch (error) {
      console.error("Erreur:", error)
      alert("Erreur lors de la suppression: " + error.message)
    }
  }
}

customElements.define("workout-list", WorkoutList)

// Rendre accessible globalement pour les onclick
window.workoutList = document.querySelector("workout-list")
setTimeout(() => {
  window.workoutList = document.querySelector("workout-list")
}, 100)
