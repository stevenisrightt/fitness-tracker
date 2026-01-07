import { supabaseClient, getCurrentUser } from "../supabase-client.js"

class WorkoutForm extends HTMLElement {
  constructor() {
    super()
    this.editMode = false
    this.editId = null
  }

  connectedCallback() {
    this.render()
    this.attachEventListeners()
  }

  render() {
    this.innerHTML = `
            <div class="card">
                <h2>${
                  this.editMode ? "Modifier" : "Ajouter"
                } une séance d'entraînement</h2>
                
                <form id="workout-form">
                    <div class="form-group">
                        <label for="workout-type">Type d'activité</label>
                        <select id="workout-type" required>
                            <option value="">Sélectionner...</option>
                            <option value="musculation">Musculation</option>
                            <option value="cardio">Cardio</option>
                            <option value="yoga">Yoga</option>
                            <option value="natation">Natation</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label for="workout-duration">Durée (minutes)</label>
                        <input type="number" id="workout-duration" min="1" required>
                    </div>

                    <div class="form-group">
                        <label for="workout-date">Date</label>
                        <input type="date" id="workout-date" required>
                    </div>

                    <div class="form-group">
                        <label for="workout-comment">Commentaire</label>
                        <textarea id="workout-comment"></textarea>
                    </div>

                    <button type="submit" class="btn-success">
                        ${this.editMode ? "Modifier" : "Ajouter"}
                    </button>
                    ${
                      this.editMode
                        ? '<button type="button" id="cancel-edit" class="btn-danger">Annuler</button>'
                        : ""
                    }
                </form>
            </div>
        `
  }

  attachEventListeners() {
    const form = this.querySelector("#workout-form")
    form.addEventListener("submit", (e) => this.handleSubmit(e))

    if (this.editMode) {
      const cancelBtn = this.querySelector("#cancel-edit")
      cancelBtn.addEventListener("click", () => this.cancelEdit())
    }
  }

  async handleSubmit(e) {
    e.preventDefault()

    const user = await getCurrentUser()
    if (!user) return

    const workoutData = {
      user_id: user.id,
      type: this.querySelector("#workout-type").value,
      duration: parseInt(this.querySelector("#workout-duration").value),
      date: this.querySelector("#workout-date").value,
      comment: this.querySelector("#workout-comment").value,
    }

    try {
      if (this.editMode) {
        const { error } = await supabaseClient
          .from("workouts")
          .update(workoutData)
          .eq("id", this.editId)

        if (error) throw error
        this.cancelEdit()
      } else {
        const { error } = await supabaseClient
          .from("workouts")
          .insert([workoutData])

        if (error) throw error
        e.target.reset()
      }

      // Déclencher un événement pour mettre à jour la liste
      this.dispatchEvent(new CustomEvent("workout-updated", { bubbles: true }))
    } catch (error) {
      console.error("Erreur:", error)
      alert("Erreur lors de l'enregistrement: " + error.message)
    }
  }

  editWorkout(workout) {
    this.editMode = true
    this.editId = workout.id
    this.render()
    this.attachEventListeners()

    // Remplir le formulaire
    this.querySelector("#workout-type").value = workout.type
    this.querySelector("#workout-duration").value = workout.duration
    this.querySelector("#workout-date").value = workout.date
    this.querySelector("#workout-comment").value = workout.comment || ""
  }

  cancelEdit() {
    this.editMode = false
    this.editId = null
    this.render()
    this.attachEventListeners()
  }
}

customElements.define("workout-form", WorkoutForm)
