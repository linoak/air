// --- PWA Service Worker 註冊 (保持不變) ---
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
const API_KEY = '4df3446d-bc3d-4d93-810e-7f2958474c6d'; // <-- **請確保這裡填入了正確的 API Key**

const stationSelect = document.getElementById('station-select');
const aqiValueEl = document.getElementById('aqi-value');
const pm25ValueEl = document.getElementById('pm25-value');
const aqiResultEl = document.getElementById('aqi-result');
const loadingEl = document.getElementById('loading');
const healthAdviceEl = document.getElementById('health-advice');
const adviceTextEl = document.getElementById('advice-text');

// 顯示錯誤訊息的函式
function displayError(message) {
    loadingEl.classList.add('is-hidden');
    aqiResultEl.classList.add('is-hidden');
    healthAdviceEl.classList.remove('is-hidden');
    healthAdviceEl.classList.add('has-text-danger');
    adviceTextEl.innerHTML = `<strong>錯誤：</strong> ${message}`;
}


// 取得所有站點資料並填充下拉選單
async function fetchStations() {
    loadingEl.classList.remove('is-hidden');
    stationSelect.disabled = true; // 禁用選單直到資料載入完成

    try {
        // 確保 API URL 包含您的金鑰和需要的參數
        const url = `${API_URL}limit=1000&api_key=${API_KEY}&sort=SiteName&format=json`;
        // const url = `https://data.moenv.gov.tw/api/v2/aqx_p_432?api_key=4df3446d-bc3d-4d93-810e-7f2958474c6d&format=json`;

        const response = await fetch(url);

        if (!response.ok) {
            // 處理 HTTP 錯誤 (例如 404, 500)
            throw new Error(`API 請求失敗，狀態碼: ${response.status}`);
        }

        const data = await response.json();
        const records = data.records;

        if (!records || records.length === 0) {
            displayError('API 回傳的資料為空。請確認 API Key 是否有效，以及資料來源是否有更新。');
            return;
        }

        // 清空現有選項
        stationSelect.innerHTML = '<option value="">請選擇站點...</option>';

        // 用 Set 確保站點名稱不重複
        const stationNames = new Set();
        records.forEach(record => {
            if (record.sitename && !stationNames.has(record.sitename)) { // 確保 SiteName 存在
                stationNames.add(record.sitename);
                const option = document.createElement('option');
                option.value = record.sitename;
                option.textContent = record.sitename;
                stationSelect.appendChild(option);
            }
        });

        // 將所有資料儲存，以便選中站點時可以直接查詢
        localStorage.setItem('airQualityData', JSON.stringify(records));
        stationSelect.disabled = false; // 啟用選單

    } catch (error) {
        console.error('獲取站點資料時發生錯誤:', error);
        // 向使用者顯示詳細錯誤
        displayError(`無法載入空氣品質站點資料。請檢查 API Key 或網路連線。詳情: ${error.message}`);
    } finally {
        loadingEl.classList.add('is-hidden');
    }
}

// 根據 AQI 值調整卡片顏色和建議 (此函式內容保持不變，但包含客製化的 orange 邏輯)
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
        // 使用自定義的 orange 顏色
        colorClass = 'has-background-orange has-text-white';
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
    healthAdviceEl.classList.remove('has-text-danger'); // 移除錯誤時的紅色
}

// 處理選單變更事件 (保持不變)
stationSelect.addEventListener('change', (event) => {
    const selectedStation = event.target.value;

    if (!selectedStation) {
        aqiResultEl.classList.add('is-hidden');
        healthAdviceEl.classList.add('is-hidden');
        return;
    }

    const records = JSON.parse(localStorage.getItem('airQualityData'));
    if (!records) {
        displayError('資料遺失，請重新載入頁面。');
        return;
    }

    // 找到選定站點的資料
    const stationData = records.find(r => r.SiteName === selectedStation);

    if (stationData) {
        const aqi = parseInt(stationData.AQI) || '--';
        const pm25 = parseFloat(stationData['PM2.5']) || parseFloat(stationData.PM25_AVG) || '--';

        updateUI(aqi, pm25);
    } else {
        displayError('找不到該站點的即時資料。');
        aqiResultEl.classList.add('is-hidden');
    }
});

// 初始化
fetchStations();