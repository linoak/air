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

// --- 應用程式主要邏輯與常數 ---

// 替換成您自己的 API Key 和 API 網址 (台灣環境部 AQI 資料集)
const API_URL = 'https://data.moenv.gov.tw/api/v2/aqx_p_432?';
const API_KEY = '4df3446d-bc3d-4d93-810e-7f2958474c6d'; // <-- ⭐ 請確保這裡填入了正確的 API Key ⭐

// ⭐ 修正 4: 統一使用 API 實際回傳的欄位名稱 (小寫) ⭐
const STATION_NAME_FIELD = 'sitename';
const COUNTY_FIELD = 'county';
const AQI_FIELD = 'aqi';
const PM25_FIELD = 'pm25';

// ⭐ 修正 5: 台灣縣市地理順序定義 (用於選單排序) ⭐
const GEOGRAPHICAL_ORDER = [
    '基隆市', '臺北市', '新北市', '桃園市', '新竹市', '新竹縣', '宜蘭縣',
    '苗栗縣', '臺中市', '彰化縣', '南投縣', '雲林縣',
    '嘉義市', '嘉義縣', '臺南市', '高雄市', '屏東縣',
    '花蓮縣', '臺東縣', '澎湖縣', '金門縣', '連江縣'
];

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
    healthAdviceEl.className = 'box mt-6 has-text-danger'; // 設為紅色
    adviceTextEl.innerHTML = `<strong>錯誤：</strong> ${message}`;
    // 確保選單啟用，即使有錯誤
    stationSelect.disabled = false;
}


// 取得所有站點資料並填充下拉選單 (含地理排序邏輯)
async function fetchStations() {
    loadingEl.classList.remove('is-hidden');
    stationSelect.disabled = true;

    try {
        const url = `${API_URL}limit=1000&api_key=${API_KEY}&sort=sitename&format=json`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`API 請求失敗，狀態碼: ${response.status}`);
        }

        const data = await response.json();
        const records = data.records;

        if (!records || records.length === 0) {
            displayError('API 回傳的資料為空。請確認 API Key 是否有效。');
            return;
        }

        // 1. 按縣市分組並去重
        const groupedStations = {};
        const seenStations = new Set();

        records.forEach(record => {
            const county = record[COUNTY_FIELD];
            const siteName = record[STATION_NAME_FIELD];

            if (county && siteName && siteName.trim() !== '' && !seenStations.has(siteName)) {
                if (!groupedStations[county]) {
                    groupedStations[county] = [];
                }

                groupedStations[county].push({
                    name: siteName,
                    value: siteName
                });
                seenStations.add(siteName);
            }
        });

        // 2. 清空選單並新增初始選項
        stationSelect.innerHTML = '<option value="">請選擇站點...</option>';

        // 3. 依照 GEOGRAPHICAL_ORDER 順序填充選單 (使用 <optgroup>)
        GEOGRAPHICAL_ORDER.forEach(countyName => {
            const stations = groupedStations[countyName];

            if (stations && stations.length > 0) {
                const optgroup = document.createElement('optgroup');
                optgroup.label = countyName;

                // 同一縣市內的站點按名稱排序
                stations.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-TW', { sensitivity: 'base' }));

                stations.forEach(station => {
                    const option = document.createElement('option');
                    option.value = station.value;
                    option.textContent = station.name;
                    optgroup.appendChild(option);
                });

                stationSelect.appendChild(optgroup);
            }
        });

        // 將所有資料儲存到 localStorage
        localStorage.setItem('airQualityData', JSON.stringify(records));
        stationSelect.disabled = false;

    } catch (error) {
        console.error('獲取站點資料時發生錯誤:', error);
        displayError(`無法載入空氣品質站點資料。詳情: ${error.message} (請檢查 API Key 權限)`);
    } finally {
        loadingEl.classList.add('is-hidden');
    }
}

// 根據 AQI 值調整卡片顏色和建議
function updateUI(aqi, pm25) {
    const card = aqiValueEl.closest('.aqi-card');
    const pm25Card = pm25ValueEl.closest('.aqi-card');
    let colorClass = 'has-background-grey-lighter has-text-dark';
    let advice = '空氣品質數據異常或無資料，請注意。';
    let pm25Color = 'has-background-grey-lighter has-text-dark';

    // 重設健康建議區塊樣式
    healthAdviceEl.className = 'box mt-6';

    // 判斷 AQI 顏色和建議
    if (aqi === '--' || isNaN(aqi)) {
        // 如果無效，使用預設灰色
        colorClass = 'has-background-grey-lighter has-text-dark';
        advice = '無即時 AQI 數據。';
    } else if (aqi <= 50) {
        colorClass = 'has-background-success has-text-white';
        advice = '空氣品質優良，適合所有戶外活動。';
    } else if (aqi <= 100) {
        colorClass = 'has-background-warning has-text-dark';
        advice = '空氣品質普通，對極少數敏感者可能出現輕微症狀。';
    } else if (aqi <= 150) {
        // 使用自定義的 orange 顏色
        colorClass = 'has-background-orange has-text-white';
        advice = '空氣品質對敏感族群不健康，心臟、呼吸道疾病患者及老人、小孩應減少體力消耗。';
    } else if (aqi <= 200) {
        colorClass = 'has-background-danger has-text-white';
        advice = '空氣品質不健康，所有人都應減少戶外活動。敏感族群應待在室內。';
    } else {
        colorClass = 'has-background-dark has-text-white';
        advice = '空氣品質非常不健康或有害，所有人都應避免戶外活動。';
    }

    // 更新 AQI 卡片
    card.className = 'card aqi-card ' + colorClass;

    // 判斷 PM2.5 顏色提示
    if (pm25 === '--' || isNaN(pm25)) {
        pm25Color = 'has-background-grey-lighter has-text-dark';
    } else if (pm25 <= 15) {
        pm25Color = 'has-background-success has-text-white';
    } else if (pm25 <= 35) {
        pm25Color = 'has-background-warning has-text-dark';
    } else {
        pm25Color = 'has-background-danger has-text-white';
    }

    // 更新 PM2.5 卡片
    pm25Card.className = 'card aqi-card ' + pm25Color;

    // 更新數值與文字
    aqiValueEl.textContent = aqi;
    pm25ValueEl.textContent = pm25;
    adviceTextEl.textContent = advice;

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
        displayError('資料遺失，請重新載入頁面。');
        return;
    }

    // ⭐ 修正 6: 確保尋找資料時使用正確的 sitename 欄位
    const stationData = records.find(r => r[STATION_NAME_FIELD] === selectedStation);

    if (stationData) {
        // ⭐ 修正 7: 確保取得 AQI 和 PM2.5 時使用正確的小寫欄位名稱
        const aqi = parseInt(stationData[AQI_FIELD]) || parseInt(stationData.AQI_FIELD) || '--';
        const pm25 = parseFloat(stationData[PM25_FIELD])
            || parseFloat(stationData['pm2.5'])
            || parseFloat(stationData.PM25_AVG)
            || '--';

        // 檢查數據是否真的無效
        if (aqi === '--' || pm25 === '--') {
            updateUI('--', '--');
            displayError('該站點的 AQI 或 PM2.5 數據為空或無效。');
            return;
        }

        updateUI(aqi, pm25);
    } else {
        displayError('內部錯誤：找不到選定的站點資料。');
        aqiResultEl.classList.add('is-hidden');
    }
});

// 初始化
fetchStations();
