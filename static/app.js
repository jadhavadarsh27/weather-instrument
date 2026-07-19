const searchForm = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const suggestionsBox = document.getElementById("suggestions");
const heroEmpty = document.getElementById("heroEmpty");
const heroData = document.getElementById("heroData");
const skystrip = document.getElementById("skystrip");
const hourlySection = document.getElementById("hourlySection");
const dailySection = document.getElementById("dailySection");

let debounceTimer = null;
let hourlyChart = null;

const CONDITION_ICON = {
  clear: "☀",
  cloudy: "☁",
  fog: "▤",
  rain: "☂",
  snow: "❄",
  storm: "⚡",
};

cityInput.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  const q = cityInput.value.trim();
  if (q.length < 2) {
    suggestionsBox.classList.remove("active");
    return;
  }
  debounceTimer = setTimeout(() => fetchSuggestions(q), 300);
});

async function fetchSuggestions(q) {
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    renderSuggestions(data.results || []);
  } catch (e) {
    suggestionsBox.classList.remove("active");
  }
}

function renderSuggestions(results) {
  if (!results.length) {
    suggestionsBox.classList.remove("active");
    suggestionsBox.innerHTML = "";
    return;
  }
  suggestionsBox.innerHTML = results
    .map(
      (r, i) =>
        `<div class="suggestion-item" data-idx="${i}">${r.label}</div>`
    )
    .join("");
  suggestionsBox.classList.add("active");

  suggestionsBox.querySelectorAll(".suggestion-item").forEach((el, i) => {
    el.addEventListener("click", () => {
      const place = results[i];
      cityInput.value = place.label;
      suggestionsBox.classList.remove("active");
      loadWeather(place.lat, place.lon, place.label);
    });
  });
}

searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = cityInput.value.trim();
  if (!q) return;
  suggestionsBox.classList.remove("active");
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (data.results && data.results.length) {
      const place = data.results[0];
      loadWeather(place.lat, place.lon, place.label);
    }
  } catch (err) {
    console.error(err);
  }
});

document.addEventListener("click", (e) => {
  if (!searchForm.contains(e.target)) {
    suggestionsBox.classList.remove("active");
  }
});

async function loadWeather(lat, lon, label) {
  try {
    const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
    const data = await res.json();
    render(data, label);
  } catch (err) {
    console.error(err);
  }
}

function render(data, label) {
  const c = data.current;

  document.getElementById("placeName").textContent = label;
  document.getElementById("tempValue").textContent = Math.round(c.temperature);
  document.getElementById("descValue").textContent = c.description;
  document.getElementById("feelsValue").textContent = Math.round(c.apparent_temperature);
  document.getElementById("windValue").textContent = Math.round(c.wind_speed);
  document.getElementById("humidityValue").textContent = `${c.humidity}%`;
  document.getElementById("pressureValue").textContent = `${Math.round(c.pressure)} hPa`;

  document.getElementById("humidityBar").style.width = `${c.humidity}%`;
  const pressurePct = Math.max(0, Math.min(100, ((c.pressure - 970) / (1050 - 970)) * 100));
  document.getElementById("pressureBar").style.width = `${pressurePct}%`;

  document.getElementById("windNeedle").style.transform = `rotate(${c.wind_direction}deg)`;

  skystrip.className = `sky-${c.condition}`;

  heroEmpty.classList.add("hidden");
  heroData.classList.remove("hidden");
  hourlySection.classList.remove("hidden");
  dailySection.classList.remove("hidden");

  renderHourlyChart(data.hourly);
  renderDaily(data.daily);
}

function renderHourlyChart(hourly) {
  const labels = hourly.time.map((t) => {
    const d = new Date(t);
    return d.getHours() + ":00";
  });

  const ctx = document.getElementById("hourlyChart").getContext("2d");
  if (hourlyChart) hourlyChart.destroy();

  hourlyChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Temperature (°C)",
          data: hourly.temperature_2m,
          borderColor: "#e8a33d",
          backgroundColor: "rgba(232,163,61,0.12)",
          tension: 0.35,
          fill: true,
          pointRadius: 0,
          yAxisID: "y",
        },
        {
          label: "Precip. probability (%)",
          data: hourly.precipitation_probability,
          borderColor: "#6fcf97",
          borderDash: [4, 3],
          tension: 0.3,
          pointRadius: 0,
          fill: false,
          yAxisID: "y1",
        },
      ],
    },
    options: {
      responsive: true,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          labels: { color: "#8b939c", font: { family: "IBM Plex Mono", size: 11 } },
        },
      },
      scales: {
        x: {
          ticks: { color: "#8b939c", font: { family: "IBM Plex Mono", size: 10 }, maxTicksLimit: 8 },
          grid: { color: "#2a2f35" },
        },
        y: {
          position: "left",
          ticks: { color: "#8b939c", font: { family: "IBM Plex Mono", size: 10 } },
          grid: { color: "#2a2f35" },
        },
        y1: {
          position: "right",
          min: 0,
          max: 100,
          ticks: { color: "#8b939c", font: { family: "IBM Plex Mono", size: 10 } },
          grid: { display: false },
        },
      },
    },
  });
}

function renderDaily(daily) {
  const row = document.getElementById("dailyRow");
  row.innerHTML = daily
    .map((d) => {
      const date = new Date(d.date);
      const dayName = date.toLocaleDateString(undefined, { weekday: "short" });
      const icon = CONDITION_ICON[d.condition] || "•";
      return `
        <div class="day-card">
          <div class="day-name">${dayName}</div>
          <div class="day-icon">${icon}</div>
          <div class="day-max">${Math.round(d.max)}°</div>
          <div class="day-min">${Math.round(d.min)}°</div>
          <div class="day-precip">${d.precip_prob}% rain</div>
        </div>`;
    })
    .join("");
}
