// --- PWA Service Worker 註冊 ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
            .then(registration => {
                console.log('ServiceWorker 註冊成功:', registration.scope);
            })
            .catch(error => {
                console.log('ServiceWorker 註冊失敗:', error);
            });
    });
}

// --- 應用程式主要邏輯 ---

// 替換成您自己的 API Key 和 API 網址 (以台灣環保署為例，請自行註冊取得)
const API_URL = 'https://data.moenv.gov.tw/api/v2/aqx_p_432?';
const API_KEY = '4df3446d-bc3d-4d93-810e-7f2958474c6d'; // <-- **請替換成您的實際 API Key**

const stationSelect = document.getElementById('station-select');
const aqiValueEl = document.getElementById('aqi-value');
const pm25ValueEl = document.getElementById('pm25-value');
const aqiResultEl = document.getElementById('aqi-result');
const loadingEl = document.getElementById('loading');
const healthAdviceEl = document.getElementById('health-advice');
const adviceTextEl = document.getElementById('advice-text');

// 取得所有站點資料並填充下拉選單
async function fetchStations() {
    loadingEl.classList.remove('is-hidden');

    try {
        const response = await fetch(`${API_URL}limit=1000&api_key=${API_KEY}&sort=SiteName&format=json`);
        if (!response.ok) {
            throw new Error('API 請求失敗');
        }
        const data = await response.json();
        const records = data.records;

        // 清空現有選項
        stationSelect.innerHTML = '<option value="">請選擇站點...</option>';

        // 用 Set 確保站點名稱不重複
        const stationNames = new Set();
        records.forEach(record => {
            if (!stationNames.has(record.SiteName)) {
                stationNames.add(record.SiteName);
                const option = document.createElement('option');
                option.value = record.SiteName;
                option.textContent = record.SiteName;
                stationSelect.appendChild(option);
            }
        });

        // 將所有資料儲存，以便選中站點時可以直接查詢
        localStorage.setItem('airQualityData', JSON.stringify(records));

    } catch (error) {
        console.error('獲取站點資料時發生錯誤:', error);
        alert('無法載入空氣品質站點資料。請檢查 API Key 和網路連線。');
    } finally {
        loadingEl.classList.add('is-hidden');
    }
}

// 根據 AQI 值調整卡片顏色和建議
function updateUI(aqi, pm25) {
    const card = aqiValueEl.closest('.aqi-card');
    const pm25Card = pm25ValueEl.closest('.aqi-card');
    let colorClass = 'has-background-grey-lighter'; // 預設
    let advice = '空氣品質數據異常或無資料，請注意。';
    let pm25Color = 'has-background-grey-lighter has-text-dark';

    // 根據 AQI 決定顏色和建議
    if (aqi <= 50) {
        colorClass = 'has-background-success has-text-white';
        advice = '空氣品質優良，適合所有戶外活動。';
    } else if (aqi <= 100) {
        colorClass = 'has-background-warning has-text-dark';
        advice = '空氣品質普通，極少數對污染物敏感者可能出現輕微症狀。';
    } else if (aqi <= 150) {
        colorClass = 'has-background-orange has-text-white'; // Bulma 預設沒有 orange，需要自定義
        advice = '空氣品質對敏感族群不健康，心臟、呼吸道疾病患者及老人、小孩應減少體力消耗，特別是戶外活動。';
    } else if (aqi <= 200) {
        colorClass = 'has-background-danger has-text-white';
        advice = '空氣品質不健康，所有人都應減少體力消耗，特別是戶外活動。敏感族群應待在室內並保持門窗緊閉。';
    } else {
        colorClass = 'has-background-dark has-text-white';
        advice = '空氣品質非常不健康或有害，所有人都應避免戶外活動。';
    }

    // 移除舊的顏色類別，並加入新的
    card.className = 'card aqi-card ' + colorClass;

    // 根據 PM2.5 濃度提供顏色提示（這裡使用簡易標準）
    if (pm25 <= 15) {
        pm25Color = 'has-background-success has-text-white';
    } else if (pm25 <= 35) {
        pm25Color = 'has-background-warning has-text-dark';
    } else {
        pm25Color = 'has-background-danger has-text-white';
    }
    pm25Card.className = 'card aqi-card ' + pm25Color;

    // 更新數值
    aqiValueEl.textContent = aqi;
    pm25ValueEl.textContent = pm25;
    adviceTextEl.textContent = advice;

    // 顯示結果區塊
    aqiResultEl.classList.remove('is-hidden');
    healthAdviceEl.classList.remove('is-hidden');
}

// 處理選單變更事件
stationSelect.addEventListener('change', (event) => {
    const selectedStation = event.target.value;

    if (!selectedStation) {
        aqiResultEl.classList.add('is-hidden');
        healthAdviceEl.classList.add('is-hidden');
        return;
    }

    const records = JSON.parse(localStorage.getItem('airQualityData'));
    if (!records) {
        alert('資料遺失，請重新載入頁面。');
        return;
    }

    // 找到選定站點的資料
    const stationData = records.find(r => r.SiteName === selectedStation);

    if (stationData) {
        // API 返回的數據類型可能是字串
        const aqi = parseInt(stationData.AQI) || '--';
        const pm25 = parseFloat(stationData['PM2.5']) || parseFloat(stationData.PM25_AVG) || '--';

        updateUI(aqi, pm25);
    } else {
        alert('找不到該站點的資料。');
        aqiResultEl.classList.add('is-hidden');
        healthAdviceEl.classList.add('is-hidden');
    }
});

// 初始化
fetchStations();