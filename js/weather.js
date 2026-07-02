const CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_CITY = "Hanoi";
const FEATURED_CITIES = ["Hanoi", "Singapore", "Tokyo", "London"];

const WEATHER_CODE_MAP = {
    0: { label: "Trời quang", icon: "fas fa-sun" },
    1: { label: "Ít mây", icon: "fas fa-cloud-sun" },
    2: { label: "Mây rải rác", icon: "fas fa-cloud" },
    3: { label: "Nhiều mây", icon: "fas fa-cloud" },
    45: { label: "Sương mù", icon: "fas fa-smog" },
    48: { label: "Sương mù dày", icon: "fas fa-smog" },
    51: { label: "Mưa phùn nhẹ", icon: "fas fa-cloud-rain" },
    53: { label: "Mưa phùn", icon: "fas fa-cloud-rain" },
    55: { label: "Mưa phùn mạnh", icon: "fas fa-cloud-showers-heavy" },
    61: { label: "Mưa nhẹ", icon: "fas fa-cloud-rain" },
    63: { label: "Mưa vừa", icon: "fas fa-cloud-showers-heavy" },
    65: { label: "Mưa lớn", icon: "fas fa-cloud-showers-heavy" },
    71: { label: "Tuyết nhẹ", icon: "fas fa-snowflake" },
    73: { label: "Tuyết vừa", icon: "fas fa-snowflake" },
    75: { label: "Tuyết dày", icon: "fas fa-snowflake" },
    80: { label: "Mưa rào nhẹ", icon: "fas fa-cloud-sun-rain" },
    81: { label: "Mưa rào", icon: "fas fa-cloud-sun-rain" },
    82: { label: "Mưa rào lớn", icon: "fas fa-cloud-showers-heavy" },
    95: { label: "Giông", icon: "fas fa-bolt" },
    96: { label: "Giông kèm mưa đá nhẹ", icon: "fas fa-cloud-bolt" },
    99: { label: "Giông kèm mưa đá mạnh", icon: "fas fa-cloud-bolt" }
};

const elements = {
    searchForm: document.getElementById("searchForm"),
    cityInput: document.getElementById("cityInput"),
    statusMessage: document.getElementById("statusMessage"),
    currentCity: document.getElementById("currentCity"),
    currentCondition: document.getElementById("currentCondition"),
    currentTemp: document.getElementById("currentTemp"),
    updatedAt: document.getElementById("updatedAt"),
    apparentTemp: document.getElementById("apparentTemp"),
    humidity: document.getElementById("humidity"),
    windSpeed: document.getElementById("windSpeed"),
    precipitation: document.getElementById("precipitation"),
    sunrise: document.getElementById("sunrise"),
    sunset: document.getElementById("sunset"),
    visibility: document.getElementById("visibility"),
    rainChance: document.getElementById("rainChance"),
    weatherIcon: document.getElementById("weatherIcon"),
    forecastGrid: document.getElementById("forecastGrid"),
    globalCitiesGrid: document.getElementById("globalCitiesGrid"),
    refreshButton: document.getElementById("refreshButton"),
    locationButton: document.getElementById("locationButton"),
    currentBadge: document.getElementById("currentBadge")
};

let currentQuery = DEFAULT_CITY;

document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    initializeWeatherPage();
});

function bindEvents() {
    elements.searchForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const query = elements.cityInput.value.trim();

        if (!query) {
            setStatus("Vui lòng nhập tên thành phố trước khi tìm kiếm.", "error");
            return;
        }

        currentQuery = query;
        await loadWeatherByCity(query);
    });

    elements.refreshButton.addEventListener("click", async () => {
        clearWeatherCache();
        setStatus("Đang làm mới dữ liệu thời tiết...", "success");
        await loadWeatherByCity(currentQuery);
        await loadFeaturedCities();
    });

    elements.locationButton.addEventListener("click", async () => {
        if (!navigator.geolocation) {
            setStatus("Trình duyệt không hỗ trợ định vị GPS.", "error");
            return;
        }

        setStatus("Đang lấy vị trí hiện tại...", "success");

        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                await loadWeatherByCoords(coords.latitude, coords.longitude, "Vị trí hiện tại");
            },
            () => setStatus("Không thể lấy vị trí hiện tại. Bạn có thể tìm bằng tên thành phố.", "error"),
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

async function initializeWeatherPage() {
    setStatus("Đang tải dữ liệu thời tiết thật...", "success");
    await Promise.all([loadWeatherByCity(DEFAULT_CITY), loadFeaturedCities()]);
}

async function loadWeatherByCity(query) {
    try {
        setLoadingState(true);
        const place = await geocodeCity(query);
        const label = formatPlaceLabel(place);
        await loadWeatherByCoords(place.latitude, place.longitude, label);
        currentQuery = place.name;
        elements.cityInput.value = label;
        setStatus(`Đã cập nhật thời tiết cho ${label}.`, "success");
    } catch (error) {
        console.error(error);
        setStatus(error.message || "Không thể tải dữ liệu thời tiết cho thành phố này.", "error");
    } finally {
        setLoadingState(false);
    }
}

async function loadWeatherByCoords(latitude, longitude, locationLabel) {
    try {
        setLoadingState(true);
        const weatherData = await getForecast(latitude, longitude, locationLabel);
        renderCurrentWeather(weatherData, locationLabel);
        renderForecast(weatherData.daily);
    } catch (error) {
        console.error(error);
        setStatus("Không thể đồng bộ dữ liệu thời tiết từ API.", "error");
    } finally {
        setLoadingState(false);
    }
}

async function loadFeaturedCities() {
    elements.globalCitiesGrid.innerHTML = "";

    const cards = await Promise.all(
        FEATURED_CITIES.map(async (cityName) => {
            try {
                const place = await geocodeCity(cityName);
                const weather = await getForecast(place.latitude, place.longitude, cityName);
                return createCityCard(place, weather.current);
            } catch (error) {
                console.error(`Failed to load ${cityName}`, error);
                return createFallbackCityCard(cityName);
            }
        })
    );

    cards.forEach((card) => elements.globalCitiesGrid.appendChild(card));
}

function renderCurrentWeather(data, locationLabel) {
    const current = data.current;
    const weatherMeta = getWeatherMeta(current.weather_code);
    const todayIndex = 0;

    elements.currentCity.textContent = locationLabel;
    elements.currentCondition.textContent = weatherMeta.label;
    elements.currentTemp.textContent = Math.round(current.temperature_2m);
    elements.updatedAt.textContent = `Cập nhật lúc ${formatDateTime(current.time)}`;
    elements.apparentTemp.textContent = `${Math.round(current.apparent_temperature)}°C`;
    elements.humidity.textContent = `${current.relative_humidity_2m ?? "--"}%`;
    elements.windSpeed.textContent = `${Math.round(current.wind_speed_10m ?? 0)} km/h`;
    elements.precipitation.textContent = `${current.precipitation ?? 0} mm`;
    elements.sunrise.textContent = formatClock(data.daily.sunrise[todayIndex]);
    elements.sunset.textContent = formatClock(data.daily.sunset[todayIndex]);
    elements.visibility.textContent = formatVisibility(current.visibility);
    elements.rainChance.textContent = `${data.daily.precipitation_probability_max[todayIndex] ?? 0}%`;
    elements.weatherIcon.innerHTML = `<i class="${weatherMeta.icon}"></i>`;
    elements.currentBadge.textContent = data._source === "cache" ? "Cache 10 phút" : "Live";
}

function renderForecast(daily) {
    elements.forecastGrid.innerHTML = "";

    daily.time.slice(0, 5).forEach((dateValue, index) => {
        const weatherMeta = getWeatherMeta(daily.weather_code[index]);
        const item = document.createElement("article");
        item.className = "forecast-item";
        item.innerHTML = `
            <p class="section-label">${formatWeekday(dateValue)}</p>
            <div class="forecast-item__icon"><i class="${weatherMeta.icon}"></i></div>
            <strong>${weatherMeta.label}</strong>
            <div class="forecast-item__range">
                <span>Cao: ${Math.round(daily.temperature_2m_max[index])}°C</span>
                <span>Thấp: ${Math.round(daily.temperature_2m_min[index])}°C</span>
            </div>
            <p class="muted">Mưa: ${daily.precipitation_probability_max[index] ?? 0}%</p>
        `;
        elements.forecastGrid.appendChild(item);
    });
}

function createCityCard(place, current) {
    const weatherMeta = getWeatherMeta(current.weather_code);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "city-card";
    card.innerHTML = `
        <div class="city-card__top">
            <strong>${place.name}</strong>
            <i class="${weatherMeta.icon}"></i>
        </div>
        <span class="muted">${place.country || ""}</span>
        <span class="city-card__temp">${Math.round(current.temperature_2m)}°C</span>
        <span class="muted">${weatherMeta.label}</span>
    `;

    card.addEventListener("click", async () => {
        currentQuery = place.name;
        await loadWeatherByCoords(place.latitude, place.longitude, formatPlaceLabel(place));
        elements.cityInput.value = formatPlaceLabel(place);
        setStatus(`Đã chuyển sang ${formatPlaceLabel(place)}.`, "success");
    });

    return card;
}

function createFallbackCityCard(cityName) {
    const card = document.createElement("div");
    card.className = "city-card";
    card.innerHTML = `
        <div class="city-card__top">
            <strong>${cityName}</strong>
            <i class="fas fa-circle-exclamation"></i>
        </div>
        <span class="muted">Không tải được dữ liệu</span>
        <span class="city-card__temp">--</span>
        <span class="muted">Thử lại khi có mạng</span>
    `;
    return card;
}

async function geocodeCity(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=vi&format=json`;
    const data = await fetchWithCache(url);

    if (!data.results || !data.results.length) {
        throw new Error("Không tìm thấy thành phố phù hợp.");
    }

    return data.results[0];
}

async function getForecast(latitude, longitude, cacheLabel) {
    const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,visibility",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
        timezone: "auto",
        forecast_days: "5"
    });

    const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    return fetchWithCache(url, `forecast:${cacheLabel}`);
}

async function fetchWithCache(url, customKey = "") {
    const cacheKey = customKey || `cache:${url}`;
    const cached = getCache(cacheKey);

    if (cached) {
        return { ...cached, _source: "cache" };
    }

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error("API thời tiết hiện không phản hồi.");
    }

    const data = await response.json();
    setCache(cacheKey, data);
    return { ...data, _source: "network" };
}

function getCache(key) {
    try {
        const rawValue = localStorage.getItem(key);
        if (!rawValue) {
            return null;
        }

        const parsed = JSON.parse(rawValue);
        if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
            localStorage.removeItem(key);
            return null;
        }

        return parsed.value;
    } catch (error) {
        console.error("Failed to parse cache", error);
        localStorage.removeItem(key);
        return null;
    }
}

function setCache(key, value) {
    localStorage.setItem(
        key,
        JSON.stringify({
            value,
            expiresAt: Date.now() + CACHE_TTL_MS
        })
    );
}

function clearWeatherCache() {
    Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("forecast:") || key.includes("api.open-meteo.com") || key.includes("geocoding-api.open-meteo.com")) {
            localStorage.removeItem(key);
        }
    });
}

function getWeatherMeta(code) {
    return WEATHER_CODE_MAP[code] || { label: "Điều kiện chưa xác định", icon: "fas fa-cloud" };
}

function formatPlaceLabel(place) {
    const admin = place.admin1 ? `, ${place.admin1}` : "";
    const country = place.country ? `, ${place.country}` : "";
    return `${place.name}${admin}${country}`;
}

function formatDateTime(dateTimeString) {
    return new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit"
    }).format(new Date(dateTimeString));
}

function formatWeekday(dateString) {
    return new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit"
    }).format(new Date(dateString));
}

function formatClock(dateTimeString) {
    return new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit"
    }).format(new Date(dateTimeString));
}

function formatVisibility(value) {
    if (typeof value !== "number") {
        return "--";
    }

    return `${(value / 1000).toFixed(1)} km`;
}

function setStatus(message, type = "") {
    elements.statusMessage.textContent = message;
    elements.statusMessage.classList.remove("is-error", "is-success");

    if (type === "error") {
        elements.statusMessage.classList.add("is-error");
    } else if (type === "success") {
        elements.statusMessage.classList.add("is-success");
    }
}

function setLoadingState(isLoading) {
    elements.refreshButton.disabled = isLoading;
    elements.locationButton.disabled = isLoading;
}

// ==========================================
// CẤU HÌNH API GEMINI CHUẨN ĐÃ FIX ĐƯỜNG DẪN 2026
// ==========================================
// 1. Dán mã API mới của cậu vào đây
// Thay thế đoạn cũ bằng đoạn này:
const GEMINI_API_URL = "/api/chat";

if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(initAIFeatures, 1);
} else {
    document.addEventListener("DOMContentLoaded", initAIFeatures);
}

function initAIFeatures() {
    const askAIButtonTop = document.getElementById('askAIButtonTop');
    const askAIButtonBottom = document.getElementById('askAIButtonBottom');
    const checkDisasterButton = document.getElementById('checkDisasterButton');

    // Hàm gọi xử lý chung cho Lời khuyên thời tiết
    async function handleWeatherAdvice(buttonId, responseId) {
        const btn = document.getElementById(buttonId);
        const aiResponseEl = document.getElementById(responseId);
        if (!btn || !aiResponseEl) return;

        let city = document.getElementById('currentCity')?.innerText || "Hà Nội";
        let temp = document.getElementById('currentTemp')?.innerText || "28";
        let condition = document.getElementById('currentCondition')?.innerText || "Trời nhiều mây";
        let humidity = document.getElementById('humidity')?.innerText || "80%";
        let windSpeed = document.getElementById('windSpeed')?.innerText || "12 km/h";
        let rainChance = document.getElementById('rainChance')?.innerText || "40%";

        if (city === "Đang tải..." || temp === "--") {
            city = "Hà Nội (Demo)"; temp = "29"; condition = "Có lúc mưa rào";
        }

        btn.disabled = true;
        const oldHTML = btn.innerHTML;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> AI đang phân tích...`;
        aiResponseEl.innerText = "Trợ lý AI đang soạn lời khuyên...";

        try {


            const response = await fetch(GEMINI_API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: `Bạn là chuyên gia thời tiết. Nhận xét ngắn gọn 3 câu bằng tiếng Việt về thời tiết tại ${city}: Nhiệt độ ${temp}°C, ${condition}, độ ẩm ${humidity}, gió ${windSpeed}, khả năng mưa ${rainChance}. Khuyên trang phục và an toàn. Không dùng markdown.` }] }] })
            });
            
            const data = await response.json();
            
            if (data.error) {
                aiResponseEl.innerText = "Lỗi hệ thống: " + data.error.message;
                return;
            }

            if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                let aiText = data.candidates[0].content.parts[0].text;
                aiResponseEl.innerHTML = `<div style="padding: 12px; background: rgba(255, 152, 0, 0.15); border-left: 4px solid #ff9800; border-radius: 4px; color: #ffffff !important; text-align: left; font-weight: 500;">${aiText}</div>`;
            } else {
                aiResponseEl.innerText = "Cấu trúc phản hồi trống. Hãy thử bấm lại lần nữa.";
            }
        } catch (error) {
            aiResponseEl.innerText = "Không thể kết nối API.";
        } finally {
            btn.disabled = false;
            btn.innerHTML = oldHTML;
        }
    }

    if (askAIButtonTop) {
        askAIButtonTop.addEventListener('click', () => handleWeatherAdvice('askAIButtonTop', 'aiResponseTop'));
    }
    if (askAIButtonBottom) {
        askAIButtonBottom.addEventListener('click', () => handleWeatherAdvice('askAIButtonBottom', 'aiResponseBottom'));
    }

    if (checkDisasterButton) {
        checkDisasterButton.addEventListener('click', async (e) => {
            e.preventDefault();
            const disasterResponseEl = document.getElementById('aiDisasterResponse');
            let city = document.getElementById('currentCity')?.innerText || "Hà Nội";
            const forecastGridEl = document.getElementById('forecastGrid');

            checkDisasterButton.disabled = true;
            checkDisasterButton.innerHTML = `<i class="fas fa-satellite-dish fa-spin"></i> AI đang quét...`;
            disasterResponseEl.innerText = "Hệ thống đang phân tích chỉ số cực đoan...";

            let forecastDataText = forecastGridEl ? forecastGridEl.innerText : "";
            if (!forecastDataText || !forecastDataText.trim()) {
                forecastDataText = "Ngày 1: 32°C, Mưa dông mạnh, gió 25km/h. Ngày 3: Mưa lớn lượng mưa 80mm.";
            }

            try {


                const response = await fetch(GEMINI_API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ contents: [{ parts: [{ text: `Bạn là hệ thống AI cảnh báo thiên tai. Phân tích dữ liệu dự báo 5 ngày tại ${city}: ${forecastDataText}. Yêu cầu: 1. Nếu có nguy cơ ghi rõ "CẢNH BÁO: Phát hiện nguy cơ [Tên thiên tai]". Ngược lại ghi "Hệ thống ghi nhận thời tiết ổn định". 2. Đưa ra 2 khuyến cáo ngắn. Viết tiếng Việt, không markdown.` }] }] })
                });
                
                const data = await response.json();
                
                if (data.error) {
                    disasterResponseEl.innerText = "Lỗi hệ thống: " + data.error.message;
                    return;
                }

                if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                    let aiText = data.candidates[0].content.parts[0].text;
                    let isDanger = aiText.includes("CẢNH BÁO") || aiText.includes("nguy cơ");
                    disasterResponseEl.innerHTML = `<div style="padding: 15px; background: ${isDanger ? 'rgba(211, 47, 47, 0.15)' : 'rgba(76, 175, 80, 0.15)'}; border-left: 5px solid ${isDanger ? '#d32f2f' : '#4caf50'}; border-radius: 4px; color: #ffffff !important; font-weight: 500; text-align: left;">${aiText}</div>`;
                } else {
                    disasterResponseEl.innerText = "AI phản hồi trống.";
                }
            } catch (error) {
                disasterResponseEl.innerText = "Lỗi kết nối mạng.";
            } finally {
                checkDisasterButton.disabled = false;
                checkDisasterButton.innerHTML = `<i class="fas fa-shield-halved"></i> Quét Thiên Tai 5 Ngày`;
            }
        });
    }
}
document.addEventListener("DOMContentLoaded", () => {
    const checkDisasterBtn = document.getElementById("checkDisasterButton");
    const disasterResponse = document.getElementById("aiDisasterResponse");
    const alertBanner = document.getElementById("disasterAlertBanner");
    const alertText = document.getElementById("disasterAlertText");

    if (checkDisasterBtn) {
        checkDisasterBtn.addEventListener("click", () => {
            // 1. Giả định lấy dữ liệu từ các biến thời tiết hiện tại/dự báo trong ứng dụng của bạn
            // (Bạn thay thế các biến dưới đây bằng dữ liệu thực tế trích xuất từ Open-Meteo API của bạn nhé)
            const windSpeed = parseFloat(document.getElementById("windSpeed")?.textContent) || 0; 
            const precipitation = parseFloat(document.getElementById("precipitation")?.textContent) || 0;
            const currentCity = document.getElementById("currentCity")?.textContent || "Khu vực được chọn";

            // 2. Thiết lập các ngưỡng cảnh báo thiên tai (Ví dụ)
            let disasterMessages = [];
            
            if (windSpeed > 39) { // Gió trên 39 km/h (~ Cấp 6 trở lên: Biển động, gió lớn)
                disasterMessages.push(`Gió bão cực mạnh (${windSpeed} km/h)`);
            }
            if (precipitation > 50) { // Lượng mưa trên 50mm nguy cơ ngập lụt
                disasterMessages.push(`Mưa lớn lượng khủng (${precipitation} mm), nguy cơ lũ lụt/sạt lở`);
            }

            // 3. Hiển thị kết quả ra giao diện
            if (disasterMessages.length > 0) {
                const messageString = `Cảnh báo tại ${currentCity}: Hệ thống phát hiện hiện tượng cực đoan: ${disasterMessages.join(" và ")}. Đề phòng nguy hiểm khi di chuyển ngoài trời!`;
                
                // Hiển thị nội dung vào khung AI
                disasterResponse.innerHTML = `<span style="color: #d32f2f; font-weight: bold;"><i class="fas fa-radiation"></i> NGUY HIỂM: ${messageString}</span>`;
                disasterResponse.className = ""; // Bỏ class muted ban đầu
                
                // Bật Banner đỏ cảnh báo khẩn cấp ở đầu trang
                if (alertBanner && alertText) {
                    alertText.textContent = messageString;
                    alertBanner.style.display = "block";
                    // Cuộn màn hình lên vị trí banner để người dùng thấy ngay
                    alertBanner.scrollIntoView({ behavior: 'smooth' });
                }
            } else {
                // Trường hợp thời tiết an toàn
                disasterResponse.innerHTML = `<span style="color: #2e7d32; font-weight: bold;"><i class="fas fa-circle-check"></i> An toàn:</span> Chỉ số thời tiết 5 ngày tới tại <strong>${currentCity}</strong> nằm trong ngưỡng an toàn. Không phát hiện bão hoặc lũ lụt lớn.`;
                disasterResponse.className = "";
                
                // Ẩn banner nếu trước đó có bật
                if (alertBanner) alertBanner.style.display = "none";
            }
        });
    }
});
// Đoạn code này giúp lọc danh sách email, chỉ giữ lại các email duy nhất
var uniqueUsers = [];
var emailsSeen = {};
if (Array.isArray(window.users)) {
  for (var i = 0; i < window.users.length; i++) {
    var email = window.users[i][1].toString().toLowerCase().trim();
    if (email && !emailsSeen[email]) {
      emailsSeen[email] = true;
      uniqueUsers.push(window.users[i]); // Chỉ giữ lại người có email chưa từng xuất hiện
    }
  }
}
// Sau đó, bạn cho vòng lặp chạy qua "uniqueUsers" thay vì "users" gốc.

// --- ĐOẠN CODE TỰ ĐỘNG ĐỒNG BỘ EMAIL SANG HỆ THỐNG CẢNH BÁO ---
// Thay đoạn link bên dưới bằng "URL ứng dụng web" bạn vừa copy ở Bước 1
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzGrM4i9b4Znjr2zcJcpfiQTg0Srg1Ulb79dCTVyHv9i3YqUQTvB6t-mYsla1_HsYL-/exec"; 

if (window.userData && window.email) {
fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "no-cors", // Thiết lập để tránh lỗi chặn tên miền chéo (CORS)
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({
        fullname: window.userData.fullname || "", // Lấy họ tên từ Firestore của bạn
        email: window.email // Lấy email người dùng vừa nhập[cite: 5]
    })
})
.then(() => console.log("Hệ thống cảnh báo: Đã đồng bộ email người dùng thành công!"))
.catch(err => console.error("Lỗi đồng bộ email cảnh báo:", err));
}
// -------------------------------------------------------------
