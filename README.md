# Station — Live Weather Instrument

A Flask web app that visualizes live weather data from the free [Open-Meteo](https://open-meteo.com/) API — no API key required.

Search any city to see:
- Current conditions (temperature, "feels like", description)
- A wind compass and humidity/pressure gauges
- An hourly temperature + precipitation-probability chart for the next 24 hours
- A 7-day forecast strip

## Setup

```bash
cd weather_app
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Run

```bash
python app.py
```

Then open **http://localhost:5000** in your browser.

## How it works

- `app.py` — Flask backend. `/api/geocode` looks up city coordinates via Open-Meteo's geocoding API; `/api/weather` fetches current, hourly, and daily forecast data for those coordinates and reshapes it into a simpler JSON response for the frontend.
- `templates/index.html` + `static/style.css` + `static/app.js` — a single-page dashboard styled like an analog instrument panel, using Chart.js (loaded from a CDN) for the hourly chart.

No API key or `.env` file is needed — Open-Meteo's forecast and geocoding endpoints are free and open for non-commercial use.
