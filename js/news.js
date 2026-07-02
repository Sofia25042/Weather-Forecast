const GNEWS_API_URL = "/api/news";
const CACHE_TTL_MS = 15 * 60 * 1000;
const NEWS_QUERY = '(weather OR storm OR flood OR cyclone OR heatwave OR climate OR drought OR wildfire)';

const TOPIC_KEYWORDS = {
    all: [],
    storm: ["storm", "cyclone", "hurricane", "typhoon"],
    flood: ["flood", "flash flood", "inundation"],
    heat: ["heat", "heatwave", "hot weather"],
    climate: ["climate", "warming", "el nino", "la nina"],
    drought: ["drought", "dry spell", "water shortage"]
};

const elements = {
    newsGrid: document.getElementById("newsGrid"),
    newsSearch: document.getElementById("newsSearch"),
    dayFilter: document.getElementById("dayFilter"),
    topicPills: Array.from(document.querySelectorAll(".topic-pill")),
    refreshButton: document.getElementById("refreshButton"),
    statusMessage: document.getElementById("statusMessage"),
    articleCount: document.getElementById("articleCount"),
    rangeLabel: document.getElementById("rangeLabel"),
    dataBadge: document.getElementById("dataBadge"),
    newsModal: document.getElementById("newsModal"),
    modalContent: document.getElementById("modalContent"),
    closeModalButton: document.getElementById("closeModalButton")
};

let allArticles = [];
let activeTopic = "all";

document.addEventListener("DOMContentLoaded", async () => {
    bindEvents();
    await loadNews();
});

function bindEvents() {
    elements.refreshButton.addEventListener("click", async () => {
        clearNewsCache();
        setStatus("Đang làm mới dữ liệu tin tức...", "success");
        await loadNews(true);
    });

    elements.newsSearch.addEventListener("input", renderNews);
    elements.dayFilter.addEventListener("change", async () => {
        await loadNews(true);
    });

    elements.topicPills.forEach((button) => {
        button.addEventListener("click", () => {
            activeTopic = button.dataset.topic;
            elements.topicPills.forEach((pill) => pill.classList.toggle("topic-pill--active", pill === button));
            renderNews();
        });
    });

    elements.closeModalButton.addEventListener("click", closeModal);
    elements.newsModal.addEventListener("click", (event) => {
        if (event.target === elements.newsModal) {
            closeModal();
        }
    });
}

async function loadNews(forceRefresh = false) {
    try {
        setStatus("Đang tải tin tức thời tiết thế giới từ GNews...", "success");
        const data = await fetchNews(forceRefresh);
        allArticles = normalizeArticles(data.articles || []);
        renderNews();
        elements.dataBadge.textContent = data._source === "cache" ? "Cache 15 phút" : "GNews API";
        setStatus(`Đã nạp ${allArticles.length} bài từ GNews.`, "success");
    } catch (error) {
        console.error(error);
        setStatus(getReadableError(error), "error");
        elements.newsGrid.innerHTML = createEmptyState(
            "Chưa thể tải tin từ API",
            "Hãy thử lại sau hoặc kiểm tra key/quyền truy cập của GNews."
        );
        elements.articleCount.textContent = "0";
    }
}

async function fetchNews(forceRefresh = false) {
    const dayRange = Number(elements.dayFilter.value);
    const cacheKey = `weather_news_gnews_${dayRange}`;

    if (!forceRefresh) {
        const cached = getCache(cacheKey);
        if (cached) {
            return { ...cached, _source: "cache" };
        }
    }

    const fromDate = new Date(Date.now() - dayRange * 24 * 60 * 60 * 1000).toISOString();
    const params = new URLSearchParams({
        q: NEWS_QUERY,
        lang: "en",
        max: "25",
        sortby: "publishedAt",
        from: fromDate
    });

    const response = await fetch(`${GNEWS_API_URL}?${params.toString()}`);
    if (!response.ok) {
        throw new Error(`GNEWS_HTTP_${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data.articles)) {
        throw new Error("GNEWS_INVALID_RESPONSE");
    }

    setCache(cacheKey, data);
    return { ...data, _source: "network" };
}

function normalizeArticles(items) {
    return items.map((item, index) => {
        const title = item.title || "Untitled article";
        const description = item.description || "Không có mô tả ngắn.";
        const content = item.content || description;
        const sourceName = item.source?.name || "GNews";
        const sourceUrl = item.source?.url || item.url || "#";
        const searchable = [title, description, content, sourceName].join(" ").toLowerCase();

        return {
            id: `${index}-${item.url || title}`,
            title,
            summary: description,
            content,
            source: sourceName,
            country: "Global",
            createdAt: item.publishedAt || null,
            url: item.url || "#",
            sourceUrl,
            image: item.image || "",
            topicHints: inferTopics(searchable),
            searchable
        };
    });
}

function renderNews() {
    const searchTerm = elements.newsSearch.value.trim().toLowerCase();
    const dayRange = Number(elements.dayFilter.value);
    const filtered = allArticles.filter((article) => {
        const matchesSearch =
            !searchTerm ||
            article.title.toLowerCase().includes(searchTerm) ||
            article.content.toLowerCase().includes(searchTerm) ||
            article.source.toLowerCase().includes(searchTerm);

        const matchesTopic =
            activeTopic === "all" ||
            article.topicHints.includes(activeTopic) ||
            TOPIC_KEYWORDS[activeTopic].some((keyword) => article.searchable.includes(keyword));

        return matchesSearch && matchesTopic;
    });

    elements.newsGrid.innerHTML = "";
    elements.articleCount.textContent = String(filtered.length);
    elements.rangeLabel.textContent = dayRange === 1 ? "Hôm nay" : `${dayRange} ngày`;

    if (!filtered.length) {
        elements.newsGrid.innerHTML = createEmptyState(
            "Không có tin phù hợp",
            "Hãy đổi từ khóa hoặc chọn chủ đề khác để xem thêm kết quả."
        );
        return;
    }

    filtered.forEach((article) => {
        const card = document.createElement("article");
        card.className = "news-card";
        card.innerHTML = `
            <span class="news-card__meta">${formatDate(article.createdAt)} • ${escapeHtml(article.source)}</span>
            <h3>${escapeHtml(article.title)}</h3>
            <p class="news-card__summary">${escapeHtml(article.summary)}</p>
            <div class="news-card__tags">${renderTags(article.topicHints)}</div>
            <button class="news-card__button" type="button">Xem chi tiết</button>
        `;

        card.querySelector(".news-card__button").addEventListener("click", () => openModal(article));
        elements.newsGrid.appendChild(card);
    });
}

function openModal(article) {
    const imageMarkup = article.image
        ? `<img src="${article.image}" alt="${escapeHtml(article.title)}" style="width:100%;border-radius:18px;object-fit:cover;max-height:320px;">`
        : "";

    elements.modalContent.innerHTML = `
        <p class="section-label">Chi tiết bài báo</p>
        ${imageMarkup}
        <h2>${escapeHtml(article.title)}</h2>
        <p class="muted">${formatDate(article.createdAt)} • ${escapeHtml(article.source)}</p>
        <p>${escapeHtml(article.content)}</p>
        <a href="${article.url}" target="_blank" rel="noopener noreferrer">Mở bài gốc</a>
    `;
    elements.newsModal.classList.add("is-open");
}

function closeModal() {
    elements.newsModal.classList.remove("is-open");
}

function inferTopics(text) {
    const matchedTopics = Object.entries(TOPIC_KEYWORDS)
        .filter(([topic, keywords]) => topic !== "all" && keywords.some((keyword) => text.includes(keyword)))
        .map(([topic]) => topic);

    return matchedTopics.length ? matchedTopics : ["climate"];
}

function renderTags(tags) {
    return tags
        .slice(0, 3)
        .map((tag) => `<span class="news-card__tag">${escapeHtml(mapTopicLabel(tag))}</span>`)
        .join("");
}

function mapTopicLabel(topic) {
    const labels = {
        storm: "Bão",
        flood: "Lũ lụt",
        heat: "Nắng nóng",
        climate: "Khí hậu",
        drought: "Hạn hán"
    };

    return labels[topic] || "Thời tiết";
}

function formatDate(dateString) {
    if (!dateString) {
        return "--";
    }

    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(new Date(dateString));
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function createEmptyState(title, description) {
    return `
        <article class="news-card">
            <h3>${escapeHtml(title)}</h3>
            <p class="news-card__summary">${escapeHtml(description)}</p>
        </article>
    `;
}

function getReadableError(error) {
    const message = error?.message || "";
    if (message === "GNEWS_HTTP_401") {
        return "GNews API key không hợp lệ hoặc đã bị từ chối.";
    }
    if (message === "GNEWS_HTTP_403") {
        return "GNews từ chối request này. Có thể do CORS hoặc gói hiện tại không hỗ trợ.";
    }
    if (message === "GNEWS_HTTP_429") {
        return "Bạn đã vượt giới hạn request của GNews.";
    }
    if (message === "GNEWS_INVALID_RESPONSE") {
        return "Dữ liệu trả về từ GNews không đúng định dạng mong đợi.";
    }
    if (message === "GNEWS_MISSING_KEY") {
        return "Chưa cấu hình GNews API key. Hãy tạo file js/config.js từ js/config.example.js và điền key của bạn.";
    }
    return "Không thể tải tin tức từ GNews lúc này.";
}

function getCache(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw);
        if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
            localStorage.removeItem(key);
            return null;
        }

        return parsed.value;
    } catch (error) {
        console.error("Failed to parse news cache", error);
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

function clearNewsCache() {
    Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("weather_news_gnews_")) {
            localStorage.removeItem(key);
        }
    });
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
