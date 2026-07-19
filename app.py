from flask import Flask, render_template, request, jsonify
import requests

app = Flask(__name__)

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
WEATHER_URL = "https://api.open-meteo.com/v1/forecast"

WEATHER_CODES = {
    0: ("Clear sky", "clear"),
    1: ("Mainly clear", "clear"),
    2: ("Partly cloudy", "cloudy"),
    3: ("Overcast", "cloudy"),
    45: ("Fog", "fog"),
    48: ("Depositing rime fog", "fog"),
    51: ("Light drizzle", "rain"),
    53: ("Moderate drizzle", "rain"),
    55: ("Dense drizzle", "rain"),
    56: ("Light freezing drizzle", "rain"),
    57: ("Dense freezing drizzle", "rain"),
    61: ("Slight rain", "rain"),
    63: ("Moderate rain", "rain"),
    65: ("Heavy rain", "rain"),
    66: ("Light freezing rain", "rain"),
    67: ("Heavy freezing rain", "rain"),
    71: ("Slight snow fall", "snow"),
    73: ("Moderate snow fall", "snow"),
    75: ("Heavy snow fall", "snow"),
    77: ("Snow grains", "snow"),
    80: ("Slight rain showers", "rain"),
    81: ("Moderate rain showers", "rain"),
    82: ("Violent rain showers", "rain"),
    85: ("Slight snow showers", "snow"),
    86: ("Heavy snow showers", "snow"),
    95: ("Thunderstorm", "storm"),
    96: ("Thunderstorm with slight hail", "storm"),
    99: ("Thunderstorm with heavy hail", "storm"),
}


def describe_code(code):
    return WEATHER_CODES.get(code, ("Unknown", "clear"))


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/geocode")
def geocode():
    query = request.args.get("q", "").strip()
    if not query:
        return jsonify({"results": []})

    resp = requests.get(
        GEOCODE_URL,
        params={"name": query, "count": 5, "language": "en", "format": "json"},
        timeout=10,
    )
    resp.raise_for_status()
    data = resp.json()

    results = []
    for r in data.get("results", []):
        parts = [r.get("name")]
        if r.get("admin1"):
            parts.append(r["admin1"])
        if r.get("country"):
            parts.append(r["country"])
        results.append(
            {
                "label": ", ".join(parts),
                "lat": r["latitude"],
                "lon": r["longitude"],
                "timezone": r.get("timezone", "auto"),
            }
        )
    return jsonify({"results": results})


@app.route("/api/weather")
def weather():
    try:
        lat = float(request.args.get("lat"))
        lon = float(request.args.get("lon"))
    except (TypeError, ValueError):
        return jsonify({"error": "lat and lon are required"}), 400

    resp = requests.get(
        WEATHER_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,"
            "weather_code,wind_speed_10m,wind_direction_10m,surface_pressure",
            "hourly": "temperature_2m,precipitation_probability,weather_code",
            "daily": "temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max",
            "timezone": "auto",
            "forecast_days": 7,
        },
        timeout=10,
    )
    resp.raise_for_status()
    data = resp.json()

    current = data.get("current", {})
    code = current.get("weather_code")
    desc, condition = describe_code(code)

    # Next 24 hours of hourly data, starting from now
    hourly = data.get("hourly", {})
    hourly_times = hourly.get("time", [])
    now_iso = current.get("time")
    start_idx = hourly_times.index(now_iso) if now_iso in hourly_times else 0
    end_idx = start_idx + 24

    hourly_slice = {
        "time": hourly_times[start_idx:end_idx],
        "temperature_2m": hourly.get("temperature_2m", [])[start_idx:end_idx],
        "precipitation_probability": hourly.get("precipitation_probability", [])[start_idx:end_idx],
    }

    daily = data.get("daily", {})
    daily_out = []
    for i, day in enumerate(daily.get("time", [])):
        d_code = daily.get("weather_code", [None] * len(daily["time"]))[i]
        d_desc, d_cond = describe_code(d_code)
        daily_out.append(
            {
                "date": day,
                "max": daily.get("temperature_2m_max", [])[i],
                "min": daily.get("temperature_2m_min", [])[i],
                "precip_prob": daily.get("precipitation_probability_max", [])[i],
                "description": d_desc,
                "condition": d_cond,
            }
        )

    return jsonify(
        {
            "current": {
                "temperature": current.get("temperature_2m"),
                "apparent_temperature": current.get("apparent_temperature"),
                "humidity": current.get("relative_humidity_2m"),
                "wind_speed": current.get("wind_speed_10m"),
                "wind_direction": current.get("wind_direction_10m"),
                "pressure": current.get("surface_pressure"),
                "description": desc,
                "condition": condition,
                "time": current.get("time"),
            },
            "hourly": hourly_slice,
            "daily": daily_out,
            "timezone": data.get("timezone"),
        }
    )


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
