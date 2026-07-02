const API_BASE = "https://open.er-api.com/v6/latest";
const CACHE_TTL_MS = 30 * 60 * 1000;
const MARKET_CODES = ["VND", "EUR", "JPY", "GBP", "SGD", "THB", "CNY", "AUD"];

const KNOWN_CURRENCY_NAMES = {
    AED: "UAE Dirham",
    AFN: "Afghan Afghani",
    ALL: "Albanian Lek",
    AMD: "Armenian Dram",
    ANG: "Netherlands Antillean Guilder",
    AOA: "Angolan Kwanza",
    ARS: "Argentine Peso",
    AUD: "Australian Dollar",
    AWG: "Aruban Florin",
    AZN: "Azerbaijani Manat",
    BAM: "Bosnia and Herzegovina Mark",
    BBD: "Barbados Dollar",
    BDT: "Bangladeshi Taka",
    BGN: "Bulgarian Lev",
    BHD: "Bahraini Dinar",
    BIF: "Burundian Franc",
    BMD: "Bermudian Dollar",
    BND: "Brunei Dollar",
    BOB: "Bolivian Boliviano",
    BRL: "Brazilian Real",
    BSD: "Bahamian Dollar",
    BTN: "Bhutanese Ngultrum",
    BWP: "Botswana Pula",
    BYN: "Belarusian Ruble",
    BZD: "Belize Dollar",
    CAD: "Canadian Dollar",
    CDF: "Congolese Franc",
    CHF: "Swiss Franc",
    CLP: "Chilean Peso",
    CNY: "Chinese Renminbi",
    COP: "Colombian Peso",
    CRC: "Costa Rican Colon",
    CUP: "Cuban Peso",
    CZK: "Czech Koruna",
    DJF: "Djiboutian Franc",
    DKK: "Danish Krone",
    DOP: "Dominican Peso",
    DZD: "Algerian Dinar",
    EGP: "Egyptian Pound",
    ETB: "Ethiopian Birr",
    EUR: "Euro",
    FJD: "Fiji Dollar",
    GBP: "Pound Sterling",
    GEL: "Georgian Lari",
    GHS: "Ghanaian Cedi",
    GMD: "Gambian Dalasi",
    GTQ: "Guatemalan Quetzal",
    HKD: "Hong Kong Dollar",
    HNL: "Honduran Lempira",
    HTG: "Haitian Gourde",
    HUF: "Hungarian Forint",
    IDR: "Indonesian Rupiah",
    ILS: "Israeli New Shekel",
    INR: "Indian Rupee",
    IQD: "Iraqi Dinar",
    IRR: "Iranian Rial",
    ISK: "Icelandic Krona",
    JMD: "Jamaican Dollar",
    JOD: "Jordanian Dinar",
    JPY: "Japanese Yen",
    KES: "Kenyan Shilling",
    KGS: "Kyrgyzstani Som",
    KHR: "Cambodian Riel",
    KRW: "South Korean Won",
    KWD: "Kuwaiti Dinar",
    KZT: "Kazakhstani Tenge",
    LAK: "Lao Kip",
    LBP: "Lebanese Pound",
    LKR: "Sri Lanka Rupee",
    MAD: "Moroccan Dirham",
    MDL: "Moldovan Leu",
    MGA: "Malagasy Ariary",
    MKD: "Macedonian Denar",
    MMK: "Myanmar Kyat",
    MNT: "Mongolian Tugrik",
    MOP: "Macanese Pataca",
    MUR: "Mauritian Rupee",
    MVR: "Maldivian Rufiyaa",
    MXN: "Mexican Peso",
    MYR: "Malaysian Ringgit",
    MZN: "Mozambican Metical",
    NAD: "Namibian Dollar",
    NGN: "Nigerian Naira",
    NIO: "Nicaraguan Cordoba",
    NOK: "Norwegian Krone",
    NPR: "Nepalese Rupee",
    NZD: "New Zealand Dollar",
    OMR: "Omani Rial",
    PAB: "Panamanian Balboa",
    PEN: "Peruvian Sol",
    PHP: "Philippine Peso",
    PKR: "Pakistani Rupee",
    PLN: "Polish Zloty",
    PYG: "Paraguayan Guarani",
    QAR: "Qatari Riyal",
    RON: "Romanian Leu",
    RSD: "Serbian Dinar",
    RUB: "Russian Ruble",
    SAR: "Saudi Riyal",
    SEK: "Swedish Krona",
    SGD: "Singapore Dollar",
    THB: "Thai Baht",
    TND: "Tunisian Dinar",
    TRY: "Turkish Lira",
    TWD: "New Taiwan Dollar",
    TZS: "Tanzanian Shilling",
    UAH: "Ukrainian Hryvnia",
    UGX: "Ugandan Shilling",
    USD: "US Dollar",
    UYU: "Uruguayan Peso",
    UZS: "Uzbekistani Som",
    VND: "Vietnamese Dong",
    XAF: "Central African CFA Franc",
    XOF: "West African CFA Franc",
    YER: "Yemeni Rial",
    ZAR: "South African Rand",
    ZMW: "Zambian Kwacha"
};

const elements = {
    converterForm: document.getElementById("converterForm"),
    amount: document.getElementById("amount"),
    fromCurrency: document.getElementById("fromCurrency"),
    toCurrency: document.getElementById("toCurrency"),
    swapButton: document.getElementById("swapButton"),
    refreshRatesButton: document.getElementById("refreshRatesButton"),
    resultCard: document.getElementById("resultCard"),
    resultAmount: document.getElementById("resultAmount"),
    resultSummary: document.getElementById("resultSummary"),
    resultRate: document.getElementById("resultRate"),
    updatedAt: document.getElementById("updatedAt"),
    statusMessage: document.getElementById("statusMessage"),
    dataBadge: document.getElementById("dataBadge"),
    marketGrid: document.getElementById("marketGrid"),
    quickPairs: Array.from(document.querySelectorAll(".quick-pair"))
};

let currentMeta = {
    source: "network",
    updatedAt: null
};

let supportedCurrencies = [];

document.addEventListener("DOMContentLoaded", async () => {
    bindEvents();
    await initializeCurrencyPage();
});

function bindEvents() {
    elements.converterForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        await handleConvert();
    });

    elements.swapButton.addEventListener("click", () => {
        const from = elements.fromCurrency.value;
        const to = elements.toCurrency.value;
        elements.fromCurrency.value = to;
        elements.toCurrency.value = from;
        persistSelections();
    });

    elements.refreshRatesButton.addEventListener("click", async () => {
        clearRatesCache();
        setStatus("Đang làm mới danh sách tiền tệ và tỷ giá...", "success");
        await initializeCurrencyPage(true);
    });

    elements.quickPairs.forEach((button) => {
        button.addEventListener("click", async () => {
            elements.fromCurrency.value = button.dataset.from;
            elements.toCurrency.value = button.dataset.to;
            if (!elements.amount.value) {
                elements.amount.value = "1";
            }
            persistSelections();
            await handleConvert();
        });
    });

    [elements.fromCurrency, elements.toCurrency].forEach((select) => {
        select.addEventListener("change", persistSelections);
    });
}

async function initializeCurrencyPage(forceRefresh = false) {
    try {
        if (forceRefresh) {
            clearRatesCache();
        }

        setStatus("Đang tải danh sách tiền tệ từ API...", "success");
        const bootstrapData = await fetchRates("USD");
        supportedCurrencies = buildCurrencyList(bootstrapData.rates);
        populateCurrencySelects(supportedCurrencies);
        restoreSelections();
        currentMeta = {
            source: bootstrapData._source,
            updatedAt: bootstrapData.time_last_update_utc || null
        };
        await renderMarketCards();
        setStatus(`Đã nạp ${supportedCurrencies.length} loại tiền tệ từ API.`, "success");
    } catch (error) {
        console.error(error);
        setStatus("Không tải được danh sách tiền tệ từ API mới.", "error");
    }
}

function buildCurrencyList(rates) {
    const codes = Object.keys(rates || {});
    if (!codes.includes("USD")) {
        codes.push("USD");
    }

    return codes
        .sort((a, b) => a.localeCompare(b))
        .map((code) => ({
            code,
            name: KNOWN_CURRENCY_NAMES[code] || code
        }));
}

function populateCurrencySelects(currencyList) {
    const optionsMarkup = currencyList
        .map((currency) => `<option value="${currency.code}">${currency.code} - ${currency.name}</option>`)
        .join("");

    elements.fromCurrency.innerHTML = optionsMarkup;
    elements.toCurrency.innerHTML = optionsMarkup;
    elements.fromCurrency.value = "USD";
    elements.toCurrency.value = "VND";
}

function restoreSelections() {
    const savedFrom = localStorage.getItem("currency_from");
    const savedTo = localStorage.getItem("currency_to");
    const savedAmount = localStorage.getItem("currency_amount");

    if (savedFrom && supportedCurrencies.some((item) => item.code === savedFrom)) {
        elements.fromCurrency.value = savedFrom;
    }

    if (savedTo && supportedCurrencies.some((item) => item.code === savedTo)) {
        elements.toCurrency.value = savedTo;
    }

    if (savedAmount) {
        elements.amount.value = savedAmount;
    }
}

function persistSelections() {
    localStorage.setItem("currency_from", elements.fromCurrency.value);
    localStorage.setItem("currency_to", elements.toCurrency.value);
    localStorage.setItem("currency_amount", elements.amount.value || "");
}

async function handleConvert() {
    const amount = Number(elements.amount.value);
    const fromCurrency = elements.fromCurrency.value;
    const toCurrency = elements.toCurrency.value;

    if (!Number.isFinite(amount) || amount <= 0) {
        setStatus("Vui lòng nhập số tiền hợp lệ lớn hơn 0.", "error");
        return;
    }

    persistSelections();

    try {
        setStatus("Đang lấy tỷ giá mới nhất...", "success");

        let rate = 1;
        if (fromCurrency !== toCurrency) {
            const data = await fetchRates(fromCurrency);
            rate = data.rates[toCurrency];
            currentMeta = {
                source: data._source,
                updatedAt: data.time_last_update_utc || null
            };
        } else {
            currentMeta = {
                source: "local",
                updatedAt: new Date().toUTCString()
            };
        }

        if (!rate || !Number.isFinite(rate)) {
            throw new Error("Không nhận được tỷ giá hợp lệ từ API.");
        }

        const convertedAmount = amount * rate;
        renderResult({
            amount,
            fromCurrency,
            toCurrency,
            convertedAmount,
            rate
        });

        setStatus(`Đã quy đổi ${fromCurrency} sang ${toCurrency}.`, "success");
    } catch (error) {
        console.error(error);
        setStatus("Không thể quy đổi lúc này. Có thể API đang rate limit hoặc mạng đang lỗi.", "error");
    }
}

async function renderMarketCards() {
    elements.marketGrid.innerHTML = "";

    try {
        const data = await fetchRates("USD");
        currentMeta = {
            source: data._source,
            updatedAt: data.time_last_update_utc || null
        };

        MARKET_CODES.forEach((code) => {
            const card = document.createElement("article");
            card.className = "market-card";
            card.innerHTML = `
                <div class="market-card__top">
                    <strong>${code}</strong>
                    <i class="fas fa-arrow-trend-up"></i>
                </div>
                <div class="market-card__rate">${formatRate(data.rates[code], code)}</div>
                <p class="muted">1 USD = ${formatRate(data.rates[code], code)} ${code}</p>
            `;
            elements.marketGrid.appendChild(card);
        });

        elements.dataBadge.textContent = data._source === "cache" ? "Cache 30 phút" : "Open API";
    } catch (error) {
        console.error(error);
        setStatus("Không tải được bảng tỷ giá nổi bật từ API.", "error");
        MARKET_CODES.forEach((code) => {
            const card = document.createElement("article");
            card.className = "market-card";
            card.innerHTML = `
                <div class="market-card__top">
                    <strong>${code}</strong>
                    <i class="fas fa-circle-exclamation"></i>
                </div>
                <div class="market-card__rate">--</div>
                <p class="muted">Chưa có dữ liệu</p>
            `;
            elements.marketGrid.appendChild(card);
        });
    }
}

function renderResult({ amount, fromCurrency, toCurrency, convertedAmount, rate }) {
    elements.resultCard.classList.remove("result-panel--hidden");
    elements.resultAmount.textContent = formatCurrency(convertedAmount, toCurrency);
    elements.resultSummary.textContent = `${formatCurrency(amount, fromCurrency)} bằng ${formatCurrency(convertedAmount, toCurrency)}.`;
    elements.resultRate.textContent = `Tỷ giá: 1 ${fromCurrency} = ${formatRate(rate, toCurrency)} ${toCurrency}`;
    elements.updatedAt.textContent = `Cập nhật: ${formatDateTime(currentMeta.updatedAt)}`;
    elements.dataBadge.textContent =
        currentMeta.source === "cache" ? "Cache 30 phút" : currentMeta.source === "local" ? "Same currency" : "Open API";
}

async function fetchRates(baseCurrency) {
    const cacheKey = `currency:${baseCurrency}`;
    const cached = getCache(cacheKey);

    if (cached) {
        return { ...cached, _source: "cache" };
    }

    const response = await fetch(`${API_BASE}/${encodeURIComponent(baseCurrency)}`);
    if (!response.ok) {
        throw new Error("API tỷ giá không phản hồi.");
    }

    const data = await response.json();
    if (data.result !== "success" || !data.rates) {
        throw new Error(data["error-type"] || "Dữ liệu tỷ giá trả về không hợp lệ.");
    }

    setCache(cacheKey, data);
    return { ...data, _source: "network" };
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
        console.error("Failed to parse currency cache", error);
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

function clearRatesCache() {
    Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("currency:")) {
            localStorage.removeItem(key);
        }
    });
}

function formatCurrency(amount, currency) {
    if (currency === "VND") {
        return new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND",
            maximumFractionDigits: 0
        }).format(amount);
    }

    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

function formatRate(rate, currency) {
    if (!Number.isFinite(rate)) {
        return "--";
    }

    const fractionDigits = currency === "VND" ? 2 : rate >= 100 ? 2 : 4;
    return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: fractionDigits
    }).format(rate);
}

function formatDateTime(utcString) {
    if (!utcString) {
        return "--";
    }

    return new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit"
    }).format(new Date(utcString));
}

function setStatus(message, type = "") {
    elements.statusMessage.textContent = message;
    elements.statusMessage.classList.remove("is-error", "is-success");

    if (type === "error") {
        elements.statusMessage.classList.add("is-error");
    }

    if (type === "success") {
        elements.statusMessage.classList.add("is-success");
    }
}
