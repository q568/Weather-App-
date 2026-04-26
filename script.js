const locationInput = document.getElementById("locationInput");
const searchButton = document.getElementById("searchButton");
const weatherResult = document.getElementById("weatherResult");
const statusMessage = document.getElementById("statusMessage");

const primaryMetrics = document.getElementById("primaryMetrics");
const precipitationMetrics = document.getElementById("precipitationMetrics");
const cloudRadiationMetrics = document.getElementById("cloudRadiationMetrics");
const stabilityMetrics = document.getElementById("stabilityMetrics");
const soilMetrics = document.getElementById("soilMetrics");
const layerCards = document.getElementById("layerCards");

const weatherCodeMap = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail"
};

function setStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.classList.toggle("error", isError);
}

function createMetricCard(label, value, unit = "") {
    return `
        <div class="metric-card">
            <span>${label}</span>
            <strong>${value}${unit}</strong>
        </div>
    `;
}

function createMetricRow(label, value, unit = "") {
    return `
        <div class="metric-row">
            <span>${label}</span>
            <strong>${value}${unit}</strong>
        </div>
    `;
}

function formatNumber(value, digits = 1) {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return "N/A";
    }

    return Number(value).toFixed(digits);
}

function directionFromDegrees(degrees) {
    if (degrees === null || degrees === undefined || Number.isNaN(degrees)) {
        return "N/A";
    }

    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
}

function describePrecipitation(current) {
    const types = [];

    if ((current.rain || 0) > 0 || (current.showers || 0) > 0) {
        types.push("Rain");
    }

    if ((current.snowfall || 0) > 0) {
        types.push("Snow");
    }

    if ([56, 57, 66, 67].includes(current.weather_code)) {
        types.push("Freezing precipitation");
    }

    if ([95, 96, 99].includes(current.weather_code)) {
        types.push("Thunderstorm");
    }

    return types.length ? types.join(", ") : "None detected";
}

function computeStability(surfaceTemp, temp850, temp700, windSpeed, cloudCover, solarRadiation, cape, liftedIndex) {
    const lapse850 = (surfaceTemp - temp850) / 1.5;
    const lapse700 = (surfaceTemp - temp700) / 3.0;
    const mixedForcing = (solarRadiation || 0) >= 500 || (windSpeed || 0) >= 20;
    const cloudDamping = (cloudCover || 0) >= 80;

    let classification = "Neutral";
    let summary = "Limited convective forcing right now.";

    if ((cape || 0) >= 1000 || (liftedIndex || 0) <= -3 || lapse850 >= 8 || lapse700 >= 7) {
        classification = mixedForcing ? "Unstable" : "Conditionally unstable";
        summary = mixedForcing
            ? "Steep temperature decrease with height suggests active vertical mixing."
            : "The lapse rate supports rising air if additional lifting develops.";
    } else if ((cape || 0) < 100 && (liftedIndex || 0) >= 2 && lapse850 <= 5 && cloudDamping) {
        classification = "Stable";
        summary = "Weak lapse rate and dense cloud cover point to suppressed vertical motion.";
    } else if (lapse850 <= 4.5) {
        classification = "Very stable";
        summary = "Temperature is changing slowly with height, which discourages turbulence and convection.";
    }

    return {
        classification,
        summary,
        lapse850: formatNumber(lapse850, 1),
        lapse700: formatNumber(lapse700, 1)
    };
}

function renderMetrics(target, metrics, cardLayout = false) {
    target.innerHTML = metrics.map((metric) => {
        if (cardLayout) {
            return createMetricCard(metric.label, metric.value, metric.unit);
        }

        return createMetricRow(metric.label, metric.value, metric.unit);
    }).join("");
}

function renderLayers(hourly) {
    const layers = [
        {
            name: "Surface Layer",
            pressure: "1000 hPa",
            altitude: "~110 m",
            temperature: hourly.temperature_1000hPa?.[0],
            humidity: hourly.relative_humidity_1000hPa?.[0],
            windSpeed: hourly.wind_speed_1000hPa?.[0],
            windDirection: hourly.wind_direction_1000hPa?.[0],
            cloudCover: hourly.cloud_cover_1000hPa?.[0]
        },
        {
            name: "Lower Troposphere",
            pressure: "850 hPa",
            altitude: "~1.5 km",
            temperature: hourly.temperature_850hPa?.[0],
            humidity: hourly.relative_humidity_850hPa?.[0],
            windSpeed: hourly.wind_speed_850hPa?.[0],
            windDirection: hourly.wind_direction_850hPa?.[0],
            cloudCover: hourly.cloud_cover_850hPa?.[0]
        },
        {
            name: "Mid Troposphere",
            pressure: "700 hPa",
            altitude: "~3 km",
            temperature: hourly.temperature_700hPa?.[0],
            humidity: hourly.relative_humidity_700hPa?.[0],
            windSpeed: hourly.wind_speed_700hPa?.[0],
            windDirection: hourly.wind_direction_700hPa?.[0],
            cloudCover: hourly.cloud_cover_700hPa?.[0]
        },
        {
            name: "Upper Mid Level",
            pressure: "500 hPa",
            altitude: "~5.6 km",
            temperature: hourly.temperature_500hPa?.[0],
            humidity: hourly.relative_humidity_500hPa?.[0],
            windSpeed: hourly.wind_speed_500hPa?.[0],
            windDirection: hourly.wind_direction_500hPa?.[0],
            cloudCover: hourly.cloud_cover_500hPa?.[0]
        }
    ];

    layerCards.innerHTML = layers.map((layer) => `
        <article class="layer-card">
            <p class="layer-title">${layer.name}</p>
            <p class="layer-meta">${layer.pressure} | ${layer.altitude}</p>
            <div class="layer-values">
                <span>Temp <strong>${formatNumber(layer.temperature, 1)}degC</strong></span>
                <span>RH <strong>${formatNumber(layer.humidity, 0)}%</strong></span>
                <span>Wind <strong>${formatNumber(layer.windSpeed, 1)} km/h ${directionFromDegrees(layer.windDirection)}</strong></span>
                <span>Clouds <strong>${formatNumber(layer.cloudCover, 0)}%</strong></span>
            </div>
        </article>
    `).join("");
}

async function getCoordinates(location) {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`);
    const data = await response.json();

    if (!data.results || !data.results.length) {
        throw new Error("Location not found.");
    }

    return data.results[0];
}

async function getWeather() {
    const location = locationInput.value.trim();

    if (!location) {
        setStatus("Enter a city name to continue.", true);
        return;
    }

    searchButton.disabled = true;
    setStatus(`Looking up atmospheric data for ${location}...`);

    try {
        const place = await getCoordinates(location);
        const params = new URLSearchParams({
            latitude: place.latitude,
            longitude: place.longitude,
            current: [
                "temperature_2m",
                "relative_humidity_2m",
                "dew_point_2m",
                "apparent_temperature",
                "pressure_msl",
                "surface_pressure",
                "wind_speed_10m",
                "wind_direction_10m",
                "weather_code",
                "cloud_cover",
                "visibility",
                "is_day",
                "precipitation",
                "rain",
                "showers",
                "snowfall"
            ].join(","),
            hourly: [
                "shortwave_radiation",
                "direct_radiation",
                "diffuse_radiation",
                "cape",
                "lifted_index",
                "boundary_layer_height",
                "temperature_1000hPa",
                "temperature_850hPa",
                "temperature_700hPa",
                "temperature_500hPa",
                "relative_humidity_1000hPa",
                "relative_humidity_850hPa",
                "relative_humidity_700hPa",
                "relative_humidity_500hPa",
                "cloud_cover_1000hPa",
                "cloud_cover_850hPa",
                "cloud_cover_700hPa",
                "cloud_cover_500hPa",
                "wind_speed_1000hPa",
                "wind_speed_850hPa",
                "wind_speed_700hPa",
                "wind_speed_500hPa",
                "wind_direction_1000hPa",
                "wind_direction_850hPa",
                "wind_direction_700hPa",
                "wind_direction_500hPa",
                "soil_temperature_0cm",
                "soil_temperature_6cm",
                "soil_temperature_18cm",
                "soil_temperature_54cm",
                "soil_moisture_0_to_1cm",
                "soil_moisture_1_to_3cm",
                "soil_moisture_3_to_9cm",
                "soil_moisture_9_to_27cm"
            ].join(","),
            forecast_hours: 1,
            timezone: "auto"
        });

        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
        const data = await response.json();

        if (!data.current || !data.hourly) {
            throw new Error("Weather service returned an incomplete response.");
        }

        const current = data.current;
        const hourly = data.hourly;
        const stability = computeStability(
            current.temperature_2m,
            hourly.temperature_850hPa?.[0],
            hourly.temperature_700hPa?.[0],
            current.wind_speed_10m,
            current.cloud_cover,
            hourly.shortwave_radiation?.[0],
            hourly.cape?.[0],
            hourly.lifted_index?.[0]
        );

        document.getElementById("city").textContent =
            `${place.name}, ${place.admin1 ? `${place.admin1}, ` : ""}${place.country}`;
        document.getElementById("observationTime").textContent =
            `Observation time: ${current.time || "N/A"} (${data.timezone_abbreviation || data.timezone || "local"})`;
        document.getElementById("condition").textContent =
            `Condition: ${weatherCodeMap[current.weather_code] || "Unknown"}`;
        document.getElementById("temperature").textContent =
            `Temperature: ${formatNumber(current.temperature_2m, 1)}degC`;

        renderMetrics(primaryMetrics, [
            { label: "Humidity", value: formatNumber(current.relative_humidity_2m, 0), unit: "%" },
            { label: "Dew Point", value: formatNumber(current.dew_point_2m, 1), unit: "degC" },
            { label: "Wind Speed", value: formatNumber(current.wind_speed_10m, 1), unit: " km/h" },
            { label: "Wind Direction", value: `${formatNumber(current.wind_direction_10m, 0)}deg ${directionFromDegrees(current.wind_direction_10m)}` },
            { label: "Atmospheric Pressure", value: formatNumber(current.pressure_msl, 1), unit: " hPa" },
            { label: "Visibility", value: formatNumber((current.visibility || 0) / 1000, 1), unit: " km" }
        ], true);

        renderMetrics(precipitationMetrics, [
            { label: "Precipitation Rate", value: formatNumber(current.precipitation, 2), unit: " mm" },
            { label: "Rain", value: formatNumber(current.rain, 2), unit: " mm" },
            { label: "Showers", value: formatNumber(current.showers, 2), unit: " mm" },
            { label: "Snowfall", value: formatNumber(current.snowfall, 2), unit: " cm" },
            { label: "Precipitation Types", value: describePrecipitation(current) }
        ]);

        renderMetrics(cloudRadiationMetrics, [
            { label: "Cloud Cover", value: formatNumber(current.cloud_cover, 0), unit: "%" },
            { label: "Shortwave Radiation", value: formatNumber(hourly.shortwave_radiation?.[0], 0), unit: " W/m2" },
            { label: "Direct Radiation", value: formatNumber(hourly.direct_radiation?.[0], 0), unit: " W/m2" },
            { label: "Diffuse Radiation", value: formatNumber(hourly.diffuse_radiation?.[0], 0), unit: " W/m2" },
            { label: "Daylight State", value: current.is_day ? "Day" : "Night" }
        ]);

        document.getElementById("stabilitySummary").textContent =
            `${stability.classification}: ${stability.summary}`;
        renderMetrics(stabilityMetrics, [
            { label: "Surface Pressure", value: formatNumber(current.surface_pressure, 1), unit: " hPa" },
            { label: "Apparent Temperature", value: formatNumber(current.apparent_temperature, 1), unit: "degC" },
            { label: "CAPE", value: formatNumber(hourly.cape?.[0], 0), unit: " J/kg" },
            { label: "Lifted Index", value: formatNumber(hourly.lifted_index?.[0], 1), unit: " K" },
            { label: "Boundary Layer Height", value: formatNumber(hourly.boundary_layer_height?.[0], 0), unit: " m" },
            { label: "0-850 hPa Lapse Rate", value: stability.lapse850, unit: " degC/km" },
            { label: "0-700 hPa Lapse Rate", value: stability.lapse700, unit: " degC/km" }
        ]);

        renderMetrics(soilMetrics, [
            { label: "Soil Temp 0 cm", value: formatNumber(hourly.soil_temperature_0cm?.[0], 1), unit: "degC" },
            { label: "Soil Temp 6 cm", value: formatNumber(hourly.soil_temperature_6cm?.[0], 1), unit: "degC" },
            { label: "Soil Temp 18 cm", value: formatNumber(hourly.soil_temperature_18cm?.[0], 1), unit: "degC" },
            { label: "Soil Temp 54 cm", value: formatNumber(hourly.soil_temperature_54cm?.[0], 1), unit: "degC" },
            { label: "Soil Moisture 0-1 cm", value: formatNumber(hourly.soil_moisture_0_to_1cm?.[0], 3), unit: " m3/m3" },
            { label: "Soil Moisture 1-3 cm", value: formatNumber(hourly.soil_moisture_1_to_3cm?.[0], 3), unit: " m3/m3" },
            { label: "Soil Moisture 3-9 cm", value: formatNumber(hourly.soil_moisture_3_to_9cm?.[0], 3), unit: " m3/m3" },
            { label: "Soil Moisture 9-27 cm", value: formatNumber(hourly.soil_moisture_9_to_27cm?.[0], 3), unit: " m3/m3" }
        ]);

        renderLayers(hourly);

        weatherResult.classList.remove("hidden");
        setStatus(`Loaded atmospheric profile for ${place.name}.`);
    } catch (error) {
        weatherResult.classList.add("hidden");
        setStatus(error.message || "Error fetching weather data.", true);
        console.error(error);
    } finally {
        searchButton.disabled = false;
    }
}

searchButton.addEventListener("click", getWeather);
locationInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        getWeather();
    }
});
