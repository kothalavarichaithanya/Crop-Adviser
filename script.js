document.addEventListener('DOMContentLoaded', () => {

    // --- 1. Map Initialization (Leaflet) ---
    const map = L.map('map').setView([20.5937, 78.9629], 5);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    let marker;

    // --- 2. Map Interaction & Reverse Geocoding ---
    // --- 2. Map Interaction & Geolocation ---

    // Function to handle location updates (visual + data)
    async function updateLocation(lat, lng) {
        // Update Marker
        if (marker) {
            marker.setLatLng([lat, lng]);
        } else {
            marker = L.marker([lat, lng]).addTo(map);
        }

        map.setView([lat, lng], 10); // Zoom in

        // Update Hidden Inputs
        document.getElementById('lat').value = lat;
        document.getElementById('lng').value = lng;

        // UI Feedback - Loading state
        const locText = document.getElementById('locationText');
        const rainVal = document.getElementById('rainVal');
        const tempVal = document.getElementById('tempVal');

        locText.textContent = "Fetching info...";
        locText.style.color = "#6B7280";

        // --- A. Reverse Geocoding (Nominatim) ---
        try {
            const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
            const geoData = await geoRes.json();

            if (geoData && geoData.display_name) {
                const addressParts = geoData.display_name.split(', ');
                const shortAddress = addressParts.slice(0, 3).join(', ');
                locText.textContent = shortAddress;
                locText.style.color = '#15803d';
            } else {
                locText.textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            }
        } catch (error) {
            console.error("Geocoding failed:", error);
            locText.textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        }

        // --- B. Auto-Weather (Open-Meteo) ---
        // Fetch historical avg for this location (Approximation using archive API or current forecast)
        // Using "forecast" API for current context might be simpler, but let's use a static approx for demo
        // OR better: Open-Meteo Climate API (requires different endpoint).
        // Let's use standard forecast API to get "current" context as a proxy, or hardcode ranges based on latitude for stability if API fails.

        // Actually, Open-Meteo has a free historical API. Let's try to get annual avg from a simple "climate" endpoint if available.
        // Fallback: Use Current Weather as "Average" (Not scientifically accurate but functional for demo)

        try {
            // Fetching current weather + elevation to estimate climate
            const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&daily=temperature_2m_max,precipitation_sum&timezone=auto`);
            const weatherData = await weatherRes.json();

            if (weatherData && weatherData.current_weather) {
                const temp = weatherData.current_weather.temperature;

                // Estimate Annual Rainfall from daily forecast sum (multiplying for demo effect since we only get 7 days)
                // Real app would use historical data. Here we simulate "Annual" based on region logic or random for demo dynamics.
                // Better approach: Randomize slightly based on latitude to show "Detection" effect.

                // Let's rely on the temperature from API
                document.getElementById('temperature').value = temp;
                tempVal.textContent = `${temp} °C`;

                // Mocking rainfall based on coordinate zones for better demo UX than just 0
                // simple heuristic: closer to equator/tropic = more rain?
                let estimatedRain = 1000;
                if (lat < 20 && lat > 8) estimatedRain = 2000; // Tropics
                if (lat > 25) estimatedRain = 800; // Drier north

                document.getElementById('rainfall').value = estimatedRain;
                rainVal.textContent = `${estimatedRain} mm`;

                // Blink effect to show update
                rainVal.style.color = "#2E7D32";
                tempVal.style.color = "#2E7D32";
                setTimeout(() => {
                    rainVal.style.color = "var(--primary-green)";
                    tempVal.style.color = "var(--primary-green)";
                }, 1000);
            }
        } catch (e) {
            console.error("Weather fetch failed", e);
        }
    }

    // Click Event
    map.on('click', function (e) {
        const { lat, lng } = e.latlng;
        updateLocation(lat, lng);
    });

    // Geolocation Button Event
    const locateBtn = document.getElementById('locateBtn');
    if (locateBtn) {
        locateBtn.addEventListener('click', () => {
            if (!navigator.geolocation) {
                alert("Geolocation is not supported by your browser.");
                return;
            }

            locateBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i>';
            lucide.createIcons();

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    updateLocation(latitude, longitude);

                    // Reset Icon
                    locateBtn.innerHTML = '<i data-lucide="crosshair"></i>';
                    lucide.createIcons();
                },
                () => {
                    alert("Unable to retrieve your location.");
                    locateBtn.innerHTML = '<i data-lucide="crosshair"></i>';
                    lucide.createIcons();
                }
            );
        });
    }

    // --- 3. Slider Interaction ---
    const rainSlider = document.getElementById('rainfall');
    const rainVal = document.getElementById('rainVal');
    rainSlider.addEventListener('input', (e) => {
        rainVal.textContent = `${e.target.value} mm`;
    });

    const tempSlider = document.getElementById('temperature');
    const tempVal = document.getElementById('tempVal');
    tempSlider.addEventListener('input', (e) => {
        tempVal.textContent = `${e.target.value} °C`;
    });

    // --- 4. Recommendation Logic ---
    const form = document.getElementById('cropForm');
    const resultsSection = document.getElementById('results');
    const cropsGrid = document.getElementById('cropsGrid');

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        // Get Inputs
        const soil = document.getElementById('soil').value;
        const season = document.getElementById('season').value;
        const rain = parseInt(document.getElementById('rainfall').value);
        const temp = parseInt(document.getElementById('temperature').value);
        const budget = document.getElementById('budget').value;
        const prevCropFamily = document.getElementById('prevCrop').value;

        if (!soil || !season) {
            alert('Please select both Soil Type and Season.');
            return;
        }

        // Scoring Logic (Replaces simple Filter)
        const scoredCrops = cropData.map(crop => {
            let score = 0;
            let maxScore = 100;
            let reasons = [];

            // 1. Soil Match (30 pts)
            if (crop.soil.includes(soil) || crop.soil.includes("all")) {
                score += 30;
            }

            // 2. Season Match (30 pts)
            if (crop.season.includes(season) || crop.season.includes("all") || crop.season.includes("annual")) {
                score += 30;
            }

            // 3. Rainfall Match (20 pts)
            // Perfect match: Inside range
            if (rain >= crop.rainfall[0] && rain <= crop.rainfall[1]) {
                score += 20;
            } else if (rain >= crop.rainfall[0] - 200 && rain <= crop.rainfall[1] + 300) {
                // Loose match
                score += 10;
            }

            // 4. Temp Match (10 pts)
            if (temp >= crop.temperature[0] && temp <= crop.temperature[1]) {
                score += 10;
            } else if (temp >= crop.temperature[0] - 5 && temp <= crop.temperature[1] + 5) {
                score += 5;
            }

            // 5. Budget Fit (5 pts)
            // Bonus if crop budget is lower or equal to user budget (saving money is good)
            if (budget !== 'any') {
                const levels = { "Low": 1, "Medium": 2, "High": 3 };
                const userLevel = levels[budget];
                const cropLevel = levels[crop.budget];
                if (cropLevel <= userLevel) score += 5;
            } else {
                score += 5; // Default bonus
            }

            // 6. Risk Profile (5 pts)
            // Bonus for Low Risk
            if (crop.risk === 'Low') score += 5;

            // 7. Rotation Rule (Penalty)
            // If same family as previous crop, heavily penalize or exclude
            if (prevCropFamily !== 'none' && crop.family === prevCropFamily) {
                score -= 50; // Huge penalty
            }

            return { ...crop, score: Math.min(score, 100) };
        });

        // Filter out very low scores and sort by highest score
        const recommendations = scoredCrops
            .filter(c => c.score > 40)
            .sort((a, b) => b.score - a.score); // Highest first

        // Fallback or Top Results
        displayResults(recommendations);
    });

    // --- 5. UI Rendering & Routing ---
    function displayResults(crops) {
        cropsGrid.innerHTML = ''; // Clear previous
        resultsSection.classList.remove('hidden');

        // Scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth' });

        if (crops.length === 0) {
            cropsGrid.innerHTML = `
                <div class="no-results" style="grid-column: 1/-1; text-align: center; padding: 2rem; color: #666;">
                    <p style="font-size: 1.2rem;">No suitable crops found.</p>
                    <small>Try adjusting your Soil, Season, or Budget filters.</small>
                </div>
            `;
            return;
        }

        crops.forEach(crop => {
            const card = document.createElement('div');
            card.className = 'crop-card';

            // Risk Color
            let riskColor = '#10b981'; // green
            if (crop.risk === 'Medium') riskColor = '#f59e0b';
            if (crop.risk === 'High') riskColor = '#ef4444';

            // Match Color
            let matchColor = '#22c55e';
            if (crop.score < 80) matchColor = '#fbbf24'; // yellow
            if (crop.score < 60) matchColor = '#fb923c'; // orange

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:start; margin-bottom:0.5rem;">
                    <div>
                        <h4 style="margin:0;">${crop.name}</h4>
                        <div style="font-style: italic; color: #2E7D32; font-size: 0.85rem;">${crop.scientificName}</div>
                    </div>
                    <div style="text-align:right;">
                        <div style="background:${matchColor}; color:white; font-weight:700; padding:4px 8px; border-radius:8px; font-size:0.9rem; margin-bottom:4px;">
                            ${crop.score}% Match
                        </div>
                        <span style="font-size:0.7rem; padding:2px 6px; border-radius:4px; background:${riskColor}20; color:${riskColor}; border:1px solid ${riskColor}">
                            ${crop.risk} Risk
                        </span>
                    </div>
                </div>

                <div style="margin-bottom: 0.8rem; display:flex; gap:0.5rem;">
                     <span class="tag" style="background:#f3f4f6; border:1px solid #e5e7eb; color:#6b7280;">💰 ${crop.budget} Cost</span>
                </div>

                <p>${crop.description}</p>
                <div class="crop-tags">
                    <span class="tag match">💧 ${crop.rainfall[0]}-${crop.rainfall[1]}mm</span>
                    <span class="tag match">🌡️ ${crop.temperature[0]}-${crop.temperature[1]}°C</span>
                    <span class="tag">🌱 ${crop.soil.join(', ')}</span>
                </div>
                <div style="margin-top: 1rem; color: #2E7D32; font-weight: 600; font-size: 0.9rem; display: flex; align-items: center; gap: 0.3rem;">
                    View Details <i data-lucide="arrow-right" style="width: 16px;"></i>
                </div>
            `;

            // Navigate to Details Page on Click
            card.addEventListener('click', (e) => {
                localStorage.setItem('selectedCrop', JSON.stringify(crop));
                window.location.href = 'details.html';
            });

            cropsGrid.appendChild(card);
        });

        lucide.createIcons();
    }

    // --- 6. Market Data & News (Mock) ---
    function initMarketData() {
        // News Ticker
        const newsTicker = document.getElementById('newsTicker');
        const news = [
            "Govt announces new subsidy for Wheat farmers.",
            "Monsoon expected to be normal this year.",
            "Organic farming exports rise by 15%.",
            "New cold storage facility opened in Punjab."
        ];
        if (newsTicker) {
            newsTicker.innerHTML = news.map(n => `<span style="margin-right: 50px;">📰 ${n}</span>`).join('');
        }

        // Live Prices
        const priceList = document.getElementById('priceList');
        const prices = [
            { crop: "Wheat", price: "2,150", trend: "up" },
            { crop: "Rice", price: "3,200", trend: "down" },
            { crop: "Cotton", price: "6,500", trend: "up" },
            { crop: "Maize", price: "2,050", trend: "stable" }
        ];
        if (priceList) {
            priceList.innerHTML = prices.map(p => {
                let icon = p.trend === 'up' ? 'text-green-600' : (p.trend === 'down' ? 'text-red-500' : 'text-gray-500');
                let arrow = p.trend === 'up' ? '▲' : (p.trend === 'down' ? '▼' : '▬');
                return `
                <div class="price-item">
                    <span>${p.crop}</span>
                    <span style="font-weight:600;">₹${p.price}/q <span class="${icon}">${arrow}</span></span>
                </div>`;
            }).join('');
        }

        // Dealer Network
        const dealerList = document.getElementById('dealerList');
        const dealers = [
            { name: "AgriCare Sol.", type: "Buyer", location: "Pune District" },
            { name: "GreenField Seeds", type: "Seller", location: "Nagpur Zone" },
            { name: "Kisan Mart", type: "Both", location: "Nashik Hub" }
        ];
        if (dealerList) {
            dealerList.innerHTML = dealers.map(d => `
            <div class="dealer-card">
                <div class="dealer-avatar">🏢</div>
                <div>
                    <div style="font-weight:600; color:var(--text-dark);">${d.name}</div>
                    <div style="font-size:0.8rem; color:var(--text-light);">${d.type} • ${d.location}</div>
                </div>
            </div>`).join('');
        }
    }

    // Initialize Market Data
    initMarketData();

});