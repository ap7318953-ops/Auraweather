const API_KEY = 'b1e0d81dd3a4f6add80521063fdba053';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/';
let currentWeatherData = null;
let fullForecastList = [];
let selectedDate = null;

// DOM Elements
const searchInput = document.getElementById('citySearch');
const searchBtn = document.getElementById('searchBtn');
const cityNameEl = document.getElementById('cityName');
const dateTimeDisplay = document.getElementById('dateTimeDisplay');
const temperatureEl = document.getElementById('temperature');
const descriptionEl = document.getElementById('description');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('windSpeed');
const feelsLikeEl = document.getElementById('feelsLike');
const pressureEl = document.getElementById('pressure');
const forecastContainer = document.getElementById('forecastContainer');
const suggestionsEl = document.getElementById('suggestions');
const loader = document.getElementById('loader');
const refreshBtn = document.getElementById('refreshBtn');
const lastUpdatedEl = document.getElementById('lastUpdated');
const detailModal = document.getElementById('detailModal');
const closeModal = document.getElementById('closeModal');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const detailCards = document.querySelectorAll('.detail-card');

let clockInterval;

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    const lastCity = localStorage.getItem('lastCity') || 'Mumbai';
    const now = new Date();
    selectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    getWeatherData(lastCity);
    
    // Start Clock
    startClock();
});

// Modal Events
closeModal.addEventListener('click', () => detailModal.classList.add('hidden'));
window.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.add('hidden');
});

// Detail Card Listeners
detailCards.forEach(card => {
    card.addEventListener('click', () => {
        const label = card.querySelector('.label').textContent;
        const type = label.toLowerCase().replace(' ', '');
        show24hDetails(label, type);
    });
});

function startClock() {
    if (clockInterval) clearInterval(clockInterval);
    updateDateTime();
    clockInterval = setInterval(updateDateTime, 1000);
}

// Refresh listener
refreshBtn.addEventListener('click', () => {
    const currentCity = cityNameEl.textContent.split(',')[0].trim();
    if (currentCity) getWeatherData(currentCity);
});

function updateDateTime() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    
    const display = document.getElementById('dateTimeDisplay');
    if (display) {
        display.textContent = dateStr + " • " + timeStr;
    }
}

// Debounce helper
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Event Listeners
searchBtn.addEventListener('click', () => {
    const city = searchInput.value.trim();
    if (city) {
        getWeatherData(city);
        suggestionsEl.classList.remove('active');
    }
});

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const city = searchInput.value.trim();
        if (city) {
            getWeatherData(city);
            suggestionsEl.classList.remove('active');
        }
    }
});

searchInput.addEventListener('input', debounce(async (e) => {
    const query = e.target.value.trim();
    if (query.length < 3) {
        suggestionsEl.classList.remove('active');
        return;
    }

    try {
        const response = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${query}&limit=5&appid=${API_KEY}`);
        const data = await response.json();
        
        if (data.length > 0) {
            displaySuggestions(data);
        } else {
            suggestionsEl.classList.remove('active');
        }
    } catch (error) {
        console.error('Suggestions error:', error);
    }
}, 400));

// Hide suggestions when clicking outside
document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !suggestionsEl.contains(e.target)) {
        suggestionsEl.classList.remove('active');
    }
});

function displaySuggestions(data) {
    suggestionsEl.innerHTML = '';
    suggestionsEl.classList.add('active');

    data.forEach(place => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        const state = place.state ? `, ${place.state}` : '';
        item.innerHTML = `
            <span class="place-name">${place.name}</span>
            <span class="place-details">${state}, ${place.country}</span>
        `;
        item.addEventListener('click', () => {
            getWeatherDataByCoords(place.lat, place.lon, `${place.name}${state}`);
            searchInput.value = `${place.name}${state}`;
            suggestionsEl.classList.remove('active');
        });
        suggestionsEl.appendChild(item);
    });
}

async function getWeatherData(city) {
    showLoader();
    try {
        const geoResponse = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${API_KEY}`);
        const geoData = await geoResponse.json();

        if (geoData.length > 0) {
            const { lat, lon, name, state } = geoData[0];
            const displayName = state ? `${name}, ${state}` : name;
            await getWeatherDataByCoords(lat, lon, displayName);
        } else {
            const query = city.toLowerCase().includes(',') ? city : `${city},IN`;
            const response = await fetch(`${BASE_URL}weather?q=${query}&units=metric&appid=${API_KEY}`);
            if (!response.ok) throw new Error('Location not found');
            
            const data = await response.json();
            updateUI(data);
            getForecast(data.coord.lat, data.coord.lon);
            localStorage.setItem('lastCity', data.name);
        }
    } catch (error) {
        alert(error.message);
    } finally {
        hideLoader();
    }
}

async function getWeatherDataByCoords(lat, lon, displayName) {
    showLoader();
    try {
        const response = await fetch(`${BASE_URL}weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`);
        if (!response.ok) throw new Error('Weather data unavailable');
        
        const data = await response.json();
        if (displayName) data.name = displayName; 
        updateUI(data);
        getForecast(lat, lon);
        localStorage.setItem('lastCity', data.name);
    } catch (error) {
        alert(error.message);
    } finally {
        hideLoader();
    }
}

async function getForecast(lat, lon) {
    try {
        const response = await fetch(`${BASE_URL}forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`);
        const data = await response.json();
        fullForecastList = data.list;
        displayForecast(data.list);
    } catch (error) {
        console.error('Error fetching forecast:', error);
    }
}

function show24hDetails(label, type) {
    modalTitle.textContent = `${label} - 24 Hour Breakdown`;
    modalBody.innerHTML = '';
    
    // Convert selectedDate (YYYY-MM-DD) to a comparable timestamp range
    const [year, month, day] = selectedDate.split('-').map(Number);
    const startOfDay = new Date(year, month - 1, day, 0, 0, 0).getTime();
    const endOfDay = new Date(year, month - 1, day, 23, 59, 59).getTime();

    // Filter data that falls within the LOCAL day (12 AM to 12 PM)
    const dayData = fullForecastList.filter(item => {
        const itemTime = item.dt * 1000;
        return itemTime >= startOfDay && itemTime <= endOfDay;
    });
    
    if (dayData.length === 0) {
        modalBody.innerHTML = '<p style="text-align:center; color:var(--text-dim);">No detailed hourly data available for this date yet.</p>';
        detailModal.classList.remove('hidden');
        return;
    }

    dayData.forEach(item => {
        const time = new Date(item.dt * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
        let value, unit, maxVal;

        switch(type) {
            case 'humidity':
                value = item.main.humidity;
                unit = '%';
                maxVal = 100;
                break;
            case 'windspeed':
                value = Math.round(item.wind.speed * 3.6);
                unit = ' km/h';
                maxVal = 50; 
                break;
            case 'feelslike':
                value = Math.round(item.main.feels_like);
                unit = '°C';
                maxVal = 50;
                break;
            case 'pressure':
                value = item.main.pressure;
                unit = ' hPa';
                maxVal = 1100;
                break;
        }

        const barWidth = Math.min((value / maxVal) * 100, 100);
        
        const row = document.createElement('div');
        row.className = 'hourly-row';
        row.innerHTML = `
            <div class="hourly-time">${time}</div>
            <div class="hourly-bar-container">
                <div class="hourly-bar" style="width: ${barWidth}%"></div>
            </div>
            <div class="hourly-value">${value}${unit}</div>
        `;
        modalBody.appendChild(row);
    });

    detailModal.classList.remove('hidden');
}

function updateUI(data) {
    currentWeatherData = data;
    cityNameEl.textContent = data.name;
    const now = new Date();
    selectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    updateMainCard(data);
    
    const timeNow = new Date();
    lastUpdatedEl.textContent = `Last updated: ${timeNow.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
}

function updateMainCard(data, dateLabel = null) {
    if (dateLabel) {
        if (clockInterval) clearInterval(clockInterval);
        dateTimeDisplay.textContent = dateLabel;
    }
    
    temperatureEl.textContent = Math.round(data.main.temp);
    descriptionEl.textContent = data.weather[0].description;
    humidityEl.textContent = `${data.main.humidity}%`;
    windSpeedEl.textContent = `${Math.round(data.wind.speed * 3.6)} km/h`;
    feelsLikeEl.textContent = `${Math.round(data.main.feels_like)}°C`;
    pressureEl.textContent = `${data.main.pressure} hPa`;

    initWeatherAnimation(data.weather[0].main.toLowerCase());
}

const animationContainer = document.getElementById('weatherAnimation');
let thunderInterval;

function initWeatherAnimation(condition) {
    animationContainer.innerHTML = '';
    if (thunderInterval) clearInterval(thunderInterval);

    if (condition.includes('rain')) {
        createParticles('rain-drop', 100);
    } else if (condition.includes('snow')) {
        createParticles('snowflake', 50);
    } else if (condition.includes('cloud')) {
        createParticles('cloud-particle', 10);
    } else if (condition.includes('clear')) {
        const sun = document.createElement('div');
        sun.className = 'sun-rays';
        animationContainer.appendChild(sun);
    } else if (condition.includes('thunderstorm')) {
        createParticles('rain-drop', 100);
        const flash = document.createElement('div');
        flash.className = 'thunder-flash';
        animationContainer.appendChild(flash);
        thunderInterval = setInterval(() => {
            flash.classList.add('thunder-active');
            setTimeout(() => flash.classList.remove('thunder-active'), 200);
        }, 5000);
    }
}

function createParticles(className, count) {
    for (let i = 0; i < count; i++) {
        const particle = document.createElement('div');
        particle.className = className;
        particle.style.left = Math.random() * 100 + 'vw';
        particle.style.animationDuration = (Math.random() * 2 + 1) + 's';
        particle.style.animationDelay = Math.random() * 2 + 's';
        
        if (className === 'snowflake') {
            const size = Math.random() * 5 + 2 + 'px';
            particle.style.width = size;
            particle.style.height = size;
            particle.style.opacity = Math.random();
        } else if (className === 'cloud-particle') {
            const size = Math.random() * 200 + 100 + 'px';
            particle.style.width = size;
            particle.style.height = size;
            particle.style.top = Math.random() * 50 + 'vh';
            particle.style.left = Math.random() * 120 - 20 + 'vw';
        }
        
        animationContainer.appendChild(particle);
    }
}

function displayForecast(list) {
    forecastContainer.innerHTML = '';
    
    const daysData = {};
    const now = new Date();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    list.forEach(item => {
        const date = item.dt_txt.split(' ')[0];
        if (date === todayDate) return;

        if (!daysData[date]) {
            daysData[date] = { temps: [], rawItems: [], maxPop: 0 };
        }
        daysData[date].temps.push(item.main.temp);
        daysData[date].rawItems.push(item);
        if (item.pop > daysData[date].maxPop) daysData[date].maxPop = item.pop;
    });

    const todayItem = document.createElement('div');
    todayItem.className = 'forecast-item active';
    todayItem.innerHTML = `
        <div class="forecast-day">Today</div>
        <img src="https://openweathermap.org/img/wn/${currentWeatherData.weather[0].icon}@2x.png" alt="icon">
        <div class="forecast-temp">${Math.round(currentWeatherData.main.temp)}°C</div>
        <div class="forecast-desc" style="font-size: 0.7rem; color: var(--text-dim); text-transform: capitalize;">
            ${currentWeatherData.weather[0].description}
        </div>
    `;
    todayItem.addEventListener('click', () => {
        document.querySelectorAll('.forecast-item').forEach(i => i.classList.remove('active'));
        todayItem.classList.add('active');
        selectedDate = todayDate;
        updateMainCard(currentWeatherData);
        startClock();
    });
    forecastContainer.appendChild(todayItem);

    Object.keys(daysData).slice(0, 5).forEach(date => {
        const day = daysData[date];
        const maxTemp = Math.max(...day.temps);
        
        const mostSignificant = day.rawItems.reduce((prev, curr) => {
            const getP = (item) => {
                const id = item.weather[0].id;
                if (id >= 200 && id < 300) return 100;
                if (id >= 500 && id < 600) return 90;
                if (id >= 300 && id < 400) return 80;
                if (id >= 600 && id < 700) return 70;
                if (id === 800) return 10;
                return 20;
            };
            return getP(curr) >= getP(prev) ? curr : prev;
        });

        const fullDateStr = new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
        const dayName = new Date(date).toLocaleDateString('en-IN', { weekday: 'short' });
        const rainChance = Math.round(day.maxPop * 100);
        
        const forecastItem = document.createElement('div');
        forecastItem.className = 'forecast-item';
        forecastItem.innerHTML = `
            <div class="forecast-day">${dayName}</div>
            <img src="https://openweathermap.org/img/wn/${mostSignificant.weather[0].icon}@2x.png" alt="icon">
            <div class="forecast-temp">${Math.round(maxTemp)}°C</div>
            <div class="forecast-desc" style="font-size: 0.7rem; color: var(--text-dim); text-transform: capitalize;">
                ${mostSignificant.weather[0].description}
            </div>
            ${rainChance > 10 ? `<div style="font-size: 0.65rem; color: #4dabf7; font-weight: 600; margin-top: 5px;">💧 ${rainChance}%</div>` : ''}
        `;
        
        forecastItem.addEventListener('click', () => {
            document.querySelectorAll('.forecast-item').forEach(i => i.classList.remove('active'));
            forecastItem.classList.add('active');
            selectedDate = date;
            const displayData = JSON.parse(JSON.stringify(mostSignificant));
            displayData.main.temp = maxTemp;
            updateMainCard(displayData, fullDateStr);
        });
        
        forecastContainer.appendChild(forecastItem);
    });
}

function showLoader() {
    loader.classList.remove('hidden');
}

function hideLoader() {
    loader.classList.add('hidden');
}
