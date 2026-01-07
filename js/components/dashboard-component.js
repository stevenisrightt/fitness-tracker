import { supabaseClient, getCurrentUser } from "../supabase-client.js"
import { MET_VALUES } from "../config.js"

class DashboardComponent extends HTMLElement {
  constructor() {
    super()
    this.workouts = []
    this.userProfile = null
    this.pieChart = null
    this.timeChart = null
    this.caloriesChart = null
  }

  connectedCallback() {
    this.render()
    this.loadData()

    // Écouter les mises à jour en temps réel
    document.addEventListener("workout-updated", () => this.loadData())
  }

  render() {
    this.innerHTML = `
            <div class="card">
                <h2>Tableau de bord</h2>
                
                <div class="filter-section">
                    <label for="category-filter">Filtrer par catégorie:</label>
                    <select id="category-filter">
                        <option value="all">Toutes les activités</option>
                        <option value="musculation">Musculation</option>
                        <option value="cardio">Cardio</option>
                        <option value="yoga">Yoga</option>
                        <option value="natation">Natation</option>
                    </select>
                </div>

                <div class="dashboard-grid">
                    <div class="stats-card">
                        <h3>Calories brûlées (total)</h3>
                        <div class="value" id="total-calories">0</div>
                    </div>
                    <div class="stats-card">
                        <h3>Temps d'entraînement (total)</h3>
                        <div class="value" id="total-time">0h</div>
                    </div>
                    <div class="stats-card">
                        <h3>Nombre de séances</h3>
                        <div class="value" id="total-sessions">0</div>
                    </div>
                </div>

                <div class="dashboard-grid">
                    <div class="card">
                        <h3>Répartition des activités</h3>
                        <div class="chart-container">
                            <canvas id="pie-chart"></canvas>
                        </div>
                    </div>
                    <div class="card">
                        <h3>Temps passé par jour</h3>
                        <div class="chart-container">
                            <canvas id="time-chart"></canvas>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <h3>Calories brûlées par jour</h3>
                    <div class="chart-container">
                        <canvas id="calories-chart"></canvas>
                    </div>
                </div>
            </div>
        `

    this.attachEventListeners()
  }

  attachEventListeners() {
    const filterSelect = this.querySelector("#category-filter")
    filterSelect.addEventListener("change", (e) => {
      const filter = e.target.value
      document.dispatchEvent(
        new CustomEvent("filter-changed", {
          detail: { filter },
        })
      )
      this.updateCharts(filter)
    })
  }

  async loadData() {
    const user = await getCurrentUser()
    if (!user) return

    try {
      // Charger le profil utilisateur
      const { data: profile } = await supabaseClient
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single()

      this.userProfile = profile

      // Charger les entraînements
      const { data: workouts } = await supabaseClient
        .from("workouts")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: true })

      this.workouts = workouts || []
      this.updateStats()
      this.updateCharts("all")
    } catch (error) {
      console.error("Erreur:", error)
    }
  }

  updateStats() {
    const totalCalories = this.calculateTotalCalories(this.workouts)
    const totalTime = this.workouts.reduce((sum, w) => sum + w.duration, 0)
    const totalSessions = this.workouts.length

    this.querySelector("#total-calories").textContent =
      Math.round(totalCalories)
    this.querySelector("#total-time").textContent =
      Math.round(totalTime / 60) + "h"
    this.querySelector("#total-sessions").textContent = totalSessions
  }

  calculateTotalCalories(workouts) {
    if (!this.userProfile) return 0

    return workouts.reduce((sum, workout) => {
      const met = MET_VALUES[workout.type] || 5
      const calories = met * this.userProfile.weight * (workout.duration / 60)
      return sum + calories
    }, 0)
  }

  updateCharts(filter) {
    const filteredWorkouts =
      filter === "all"
        ? this.workouts
        : this.workouts.filter((w) => w.type === filter)

    this.updatePieChart(filteredWorkouts)
    this.updateTimeChart(filteredWorkouts)
    this.updateCaloriesChart(filteredWorkouts)
  }

  updatePieChart(workouts) {
    const ctx = this.querySelector("#pie-chart").getContext("2d")

    // Compter les activités par catégorie
    const categories = {}
    workouts.forEach((workout) => {
      categories[workout.type] = (categories[workout.type] || 0) + 1
    })

    if (this.pieChart) {
      this.pieChart.destroy()
    }

    this.pieChart = new Chart(ctx, {
      type: "pie",
      data: {
        labels: Object.keys(categories).map((k) => this.formatType(k)),
        datasets: [
          {
            data: Object.values(categories),
            backgroundColor: ["#3498db", "#e74c3c", "#2ecc71", "#f39c12"],
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
          },
        },
      },
    })
  }

  updateTimeChart(workouts) {
    const ctx = this.querySelector("#time-chart").getContext("2d")

    // Grouper par date
    const timeByDate = this.groupByDate(workouts, "duration")

    if (this.timeChart) {
      this.timeChart.destroy()
    }

    this.timeChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: Object.keys(timeByDate),
        datasets: [
          {
            label: "Temps (minutes)",
            data: Object.values(timeByDate),
            borderColor: "#3498db",
            backgroundColor: "rgba(52, 152, 219, 0.1)",
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
          },
        },
      },
    })
  }

  updateCaloriesChart(workouts) {
    const ctx = this.querySelector("#calories-chart").getContext("2d")

    // Calculer les calories par date
    const caloriesByDate = {}
    workouts.forEach((workout) => {
      const met = MET_VALUES[workout.type] || 5
      const calories = this.userProfile
        ? met * this.userProfile.weight * (workout.duration / 60)
        : 0

      if (!caloriesByDate[workout.date]) {
        caloriesByDate[workout.date] = 0
      }
      caloriesByDate[workout.date] += calories
    })

    if (this.caloriesChart) {
      this.caloriesChart.destroy()
    }

    this.caloriesChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: Object.keys(caloriesByDate),
        datasets: [
          {
            label: "Calories brûlées",
            data: Object.values(caloriesByDate),
            borderColor: "#e74c3c",
            backgroundColor: "rgba(231, 76, 60, 0.1)",
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
          },
        },
      },
    })
  }

  groupByDate(workouts, field) {
    const grouped = {}
    workouts.forEach((workout) => {
      if (!grouped[workout.date]) {
        grouped[workout.date] = 0
      }
      grouped[workout.date] += workout[field]
    })
    return grouped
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
}

customElements.define("dashboard-component", DashboardComponent)
