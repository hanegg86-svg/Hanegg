// core.js (Phase 1 Upgraded)
// Service Worker Registration
if ('serviceWorker' in navigator) {
    let swRefreshing = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !swRefreshing) {
            swRefreshing = true;
            window.location.reload();
        }
    });
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
            .then((reg) => { if (reg && reg.update) reg.update(); })
            .catch((err) => console.log('Service Worker Registration Failed:', err));
    });
}

window.addEventListener('load', () => {
    setTimeout(() => {
        const splash = document.getElementById('ios-splash-screen');
        if (splash) splash.classList.add('fade-out');
    }, 1200);
});

const embeddedFirebaseConfig = {
    apiKey: "", authDomain: "han-vocab.firebaseapp.com",
    databaseURL: "https://han-vocab-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "han-vocab", storageBucket: "han-vocab.firebasestorage.app",
    messagingSenderId: "461536815804", appId: "1:461536815804:web:16e6286e8bc13350c0beb9",
    measurementId: "G-8N7Y0Z8BFR"
};

let defaultVocabEN = [
    { en: "Apple", th: "แอปเปิ้ล", phonetic: "แอบ-เปิ้ล", emoji: "🍎", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Dog", th: "สุนัข", phonetic: "ด็อก", emoji: "🐶", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Cat", th: "แมว", phonetic: "แคท", emoji: "🐱", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Bird", th: "นก", phonetic: "เบิร์ด", emoji: "🐦", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Fish", th: "ปลา", phonetic: "ฟิช", emoji: "🐟", image: null, assignees: ["พูน", "เพลิน"] }
];

let defaultVocabTH = [
    { en: "Banana", th: "กล้วย", phonetic: "กล้วย", emoji: "🍌", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Elephant", th: "ช้าง", phonetic: "ช้าง", emoji: "🐘", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "House", th: "บ้าน", phonetic: "บ้าน", emoji: "🏠", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Car", th: "รถยนต์", phonetic: "รถ-ยนต์", emoji: "🚗", image: null, assignees: ["พูน", "เพลิน"] },
    { en: "Sun", th: "พระอาทิตย์", phonetic: "พระ-อา-ทิตย์", emoji: "☀️", image: null, assignees: ["พูน", "เพลิน"] }
];

let defaultRewards = [
    { id: "1", name: "🍦 ไอศกรีม 1 ถ้วย", stars: 2, cost: 2, currencyType: "stars" },
    { id: "2", name: "🎮 เล่นเกม 15 นาที", stars: 3, cost: 3, currencyType: "trophies" },
    { id: "3", name: "🧸 ของขวัญพิเศษ 1 ชิ้น", stars: 5, cost: 5, currencyType: "stars" }
];

let defaultParentQuests = [
    { id: "1", title: "🧹 ช่วยเก็บของเล่นใส่กล่อง", stars: 2, skillType: "fitness", skillPoints: 5, assignees: ["พูน", "เพลิน"] },
    { id: "2", title: "📚 ทำการบ้านประจำวันเสร็จตรงเวลา", stars: 3, skillType: "knowledge", skillPoints: 5, assignees: ["พูน", "เพลิน"] }
];

let parentQuestsList = [];
let rewardsList = [];
let userInventoryList = [];
let subjectMode = "EN";
let rawVocabList = [];
let filteredVocabList = [];
let notificationsList = [];
let currentIndex = 0;
let setCorrectAnswers = 0;

// --- DUAL CURRENCY STATE ---
let totalStars = 0;
let totalTrophies = 0;

let isFlipped = false;
let currentResizedBase64 = null;

let currentUser = null;
let pendingProfile = null;
let isParentUser = false;
let currentMainTab = 'quest';
let currentMiniGame = 'vocab';

let isDailyLimitEnabled = true;
let dailyLimitRounds = 3;
let todayPlayedRounds = 0;

let maxLevel = 20;
let currentChildEXP = 0;
let currentChildLevel = 1;
let levelAvatarsConfig = { 'พูน': {}, 'เพลิน': {} };
let selectedLvlConfigChild = 'พูน';

let userSkillsList = {
    'พูน': { knowledge: 0, fitness: 0, wealth: 0 },
    'เพลิน': { knowledge: 0, fitness: 0, wealth: 0 }
};

let dbRefVocabEN, dbRefVocabTH, dbRefNotify, dbRefRewards, dbRefParentQuests, dbRefDailyConfig, dbRefLevelConfig, dbRefUserSkills;
let isFirebaseActive = false;

// --- Firebase Listener Unsubscribe References ---
let unsubUserStars = null;
let unsubUserTrophies = null;
let unsubUserExp = null;
let unsubUserDailyRounds = null;
let unsubUserInventory = null;
let unsubVocab = null;

function cleanupUserListeners() {
    if (unsubUserStars) { unsubUserStars(); unsubUserStars = null; }
    if (unsubUserTrophies) { unsubUserTrophies(); unsubUserTrophies = null; }
    if (unsubUserExp) { unsubUserExp(); unsubUserExp = null; }
    if (unsubUserDailyRounds) { unsubUserDailyRounds(); unsubUserDailyRounds = null; }
    if (unsubUserInventory) { unsubUserInventory(); unsubUserInventory = null; }
    if (typeof cleanupDailyHubListeners === "function") cleanupDailyHubListeners();
}

function attachVocabListener() {
    if (!isFirebaseActive) return;
    if (unsubVocab) { unsubVocab(); unsubVocab = null; }

    const { ref, onValue, set } = window.firebaseModules;
    const db = window.firebaseModules.getDatabase();
    dbRefVocabEN = ref(db, 'kids_vocab_en_shared');
    dbRefVocabTH = ref(db, 'kids_vocab_th_shared');

    const currentDbRef = subjectMode === 'EN' ? dbRefVocabEN : dbRefVocabTH;

    unsubVocab = onValue(currentDbRef, (snapshot) => {
        const data = snapshot.val();
        let parsedData = [];
        if (data) { parsedData = Array.isArray(data) ? data : Object.values(data); }
        if (parsedData.length > 0) {
            rawVocabList = parsedData;
        } else {
            rawVocabList = subjectMode === 'EN' ? [...defaultVocabEN] : [...defaultVocabTH];
            set(currentDbRef, rawVocabList);
        }
        if (typeof filterVocabForUser === 'function') filterVocabForUser();
        if (typeof updateCard === 'function') updateCard();
        if (typeof vocabSubMode !== 'undefined' && vocabSubMode === 'photo' && typeof setupBulkPhotoSheet === 'function') setupBulkPhotoSheet();
        if (typeof vocabSubMode !== 'undefined' && vocabSubMode === 'match' && typeof startMatchingGame === 'function') startMatchingGame();
    });
}

function switchSubjectMode(mode) {
    if (subjectMode === mode) return;
    subjectMode = mode;

    const btnEN = document.getElementById("mode-en-btn");
    const btnTH = document.getElementById("mode-th-btn");
    if (btnEN && btnTH) {
        if (mode === 'EN') {
            btnEN.className = "px-2.5 py-1 rounded-xl text-xs font-black bg-white text-indigo-800 shadow-sm transition";
            btnTH.className = "px-2.5 py-1 rounded-xl text-xs font-black text-white hover:bg-white/20 transition";
        } else {
            btnTH.className = "px-2.5 py-1 rounded-xl text-xs font-black bg-white text-indigo-800 shadow-sm transition";
            btnEN.className = "px-2.5 py-1 rounded-xl text-xs font-black text-white hover:bg-white/20 transition";
        }
    }

    currentIndex = 0;
    setCorrectAnswers = 0;

    if (isFirebaseActive) {
        attachVocabListener();
    } else {
        const localData = localStorage.getItem(`kids_vocab_${subjectMode.toLowerCase()}_data`);
        rawVocabList = localData ? JSON.parse(localData) : (subjectMode === 'EN' ? [...defaultVocabEN] : [...defaultVocabTH]);
        if (typeof filterVocabForUser === 'function') filterVocabForUser();
        if (typeof updateCard === 'function') updateCard();
        if (typeof vocabSubMode !== 'undefined' && vocabSubMode === 'match' && typeof startMatchingGame === 'function') startMatchingGame();
    }
}

function getTodayDateString() {
    const today = new Date();
    return `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function calculateSkillLevel(points) {
    const pts = points || 0;
    const level = Math.min(5, Math.floor(pts / 10));
    const currentLevelPoints = pts % 10;
    return { level, currentLevelPoints, isMax: level >= 5 };
}

function initData() {
    if (!rawVocabList || rawVocabList.length === 0) {
        const localData = localStorage.getItem(`kids_vocab_${subjectMode.toLowerCase()}_data`);
        rawVocabList = localData ? JSON.parse(localData) : (subjectMode === 'EN' ? [...defaultVocabEN] : [...defaultVocabTH]);
    }
    const savedKey = localStorage.getItem("gemini_api_key");
    const keyInput = document.getElementById("input-api-key");
    if (keyInput && savedKey) keyInput.value = savedKey;

    const savedPin = localStorage.getItem("parent_pin") || "1234";
    const pinInput = document.getElementById("input-parent-pin");
    if (pinInput) pinInput.value = savedPin;

    const fbConfigStr = localStorage.getItem("firebase_config");
    const fbInput = document.getElementById("input-firebase-config");
    if (fbInput) {
        if (fbConfigStr) {
            fbInput.value = fbConfigStr;
        } else if (embeddedFirebaseConfig && embeddedFirebaseConfig.apiKey) {
            fbInput.value = JSON.stringify(embeddedFirebaseConfig, null, 2);
        }
    }

    isDailyLimitEnabled = localStorage.getItem("enable_daily_limit") !== "false";
    dailyLimitRounds = parseInt(localStorage.getItem("daily_limit_rounds") || "3", 10);
    maxLevel = parseInt(localStorage.getItem("max_level") || "20", 10);

    const maxLvlInput = document.getElementById("input-max-level");
    if (maxLvlInput) maxLvlInput.value = maxLevel;

    const savedAvatars = localStorage.getItem("level_avatars_config");
    if (savedAvatars) levelAvatarsConfig = JSON.parse(savedAvatars);

    const dailyLimitCheck = document.getElementById("input-enable-daily-limit");
    if (dailyLimitCheck) dailyLimitCheck.checked = isDailyLimitEnabled;

    const dailyLimitInput = document.getElementById("input-daily-limit-rounds");
    if (dailyLimitInput) dailyLimitInput.value = dailyLimitRounds;

    setTimeout(initFirebase, 300);

    const lastUser = localStorage.getItem("last_active_user");
    const lastIsParent = localStorage.getItem("last_is_parent") === "true";
    if (lastUser) {
        setProfile(lastUser, lastIsParent);
        const pModal = document.getElementById("profile-modal");
        if (pModal) pModal.classList.add("hidden");
    } else {
        openProfileModal();
    }
}

function switchMainTab(tab) {
    currentMainTab = tab;

    if (tab !== 'game' && typeof stopAllActiveMiniGames === 'function') {
        try { stopAllActiveMiniGames(null); } catch (e) { console.error("stopAllActiveMiniGames error:", e); }
    }

    const navQuest = document.getElementById("nav-btn-quest");
    const navGame = document.getElementById("nav-btn-game");
    const navShop = document.getElementById("nav-btn-shop");
    const questSec = document.getElementById("main-quest-tab");
    const gameSec = document.getElementById("main-game-tab");
    const shopSec = document.getElementById("main-shop-tab");
    const langSwitchBox = document.getElementById("lang-switch-box");

    const activeNavCls = "flex flex-col items-center gap-0.5 text-pink-600 bg-pink-50 border-2 border-pink-200 rounded-2xl flex-1 py-1.5 mx-1 shadow-2xs transition scale-105";
    const inactiveNavCls = "flex flex-col items-center gap-0.5 text-slate-400 border-2 border-transparent rounded-2xl flex-1 py-1.5 mx-1 transition hover:text-slate-600 active:scale-95";

    [navQuest, navGame, navShop].forEach(n => {
        if (n) n.className = inactiveNavCls;
    });

    if (questSec) { questSec.classList.add("hidden"); questSec.classList.remove("flex"); }
    if (gameSec) { gameSec.classList.add("hidden"); gameSec.classList.remove("flex"); }
    if (shopSec) { shopSec.classList.add("hidden"); shopSec.classList.remove("flex"); }
    if (langSwitchBox) langSwitchBox.classList.add("hidden");

    try {
        if (tab === 'quest') {
            if (navQuest) navQuest.className = activeNavCls;
            if (questSec) { questSec.classList.remove("hidden"); questSec.classList.add("flex"); }
            if (typeof renderParentQuestsList === 'function') renderParentQuestsList();
            if (typeof renderDailyMissionHub === 'function') renderDailyMissionHub();
        } else if (tab === 'game') {
            if (navGame) navGame.className = activeNavCls;
            if (gameSec) { gameSec.classList.remove("hidden"); gameSec.classList.add("flex"); }
            if (typeof showGameHub === 'function') showGameHub();
        } else if (tab === 'shop') {
            if (navShop) navShop.className = activeNavCls;
            if (shopSec) { shopSec.classList.remove("hidden"); shopSec.classList.add("flex"); }

            const qStarsEl = document.getElementById("quest-user-stars");
            if (qStarsEl) qStarsEl.innerText = `⭐ ${totalStars}`;

            const qTrophiesEl = document.getElementById("quest-user-trophies");
            if (qTrophiesEl) qTrophiesEl.innerText = `🏆 ${totalTrophies}`;

            const parentAddSec = document.getElementById("parent-add-reward-section");
            if (parentAddSec) {
                if (isParentUser) parentAddSec.classList.remove("hidden");
                else parentAddSec.classList.add("hidden");
            }
            if (typeof switchRewardTab === 'function') switchRewardTab('shop');
            if (typeof renderRewardsList === 'function') renderRewardsList();
        }
        checkDailyLimitStatus();
    } catch (e) {
        console.error("switchMainTab error:", e);
    }
}

function initFirebase() {
    const configStr = localStorage.getItem("firebase_config");
    let firebaseConfig = embeddedFirebaseConfig;

    if (configStr) {
        try { firebaseConfig = JSON.parse(configStr); }
        catch (e) { console.error("Local config parse error, using embedded config", e); }
    }

    if (!firebaseConfig || !firebaseConfig.apiKey) {
        const localData = localStorage.getItem(`kids_vocab_${subjectMode.toLowerCase()}_data`);
        rawVocabList = localData ? JSON.parse(localData) : (subjectMode === 'EN' ? [...defaultVocabEN] : [...defaultVocabTH]);

        const localRewards = localStorage.getItem("kids_rewards_list");
        rewardsList = localRewards ? JSON.parse(localRewards) : [...defaultRewards];

        const localQuests = localStorage.getItem("kids_parent_quests");
        parentQuestsList = localQuests ? JSON.parse(localQuests) : [...defaultParentQuests];

        const localSkills = localStorage.getItem("kids_user_skills");
        if (localSkills) userSkillsList = JSON.parse(localSkills);

        const localNotify = localStorage.getItem("kids_notifications_local");
        if (localNotify) {
            try { notificationsList = JSON.parse(localNotify); } catch (e) {}
        }

        if (typeof filterVocabForUser === 'function') filterVocabForUser();
        if (typeof updateCard === 'function') updateCard();
        if (typeof renderRewardsList === 'function') renderRewardsList();
        if (typeof renderParentQuestsList === 'function') renderParentQuestsList();
        renderUserSkillsUI();
        return;
    }

    try {
        const { initializeApp, getDatabase, ref, onValue, set } = window.firebaseModules;
        const app = initializeApp(firebaseConfig);
        const db = getDatabase(app);

        dbRefVocabEN = ref(db, 'kids_vocab_en_shared');
        dbRefVocabTH = ref(db, 'kids_vocab_th_shared');
        dbRefNotify = ref(db, 'kids_notifications');
        dbRefRewards = ref(db, 'kids_rewards');
        dbRefParentQuests = ref(db, 'kids_parent_quests');
        dbRefDailyConfig = ref(db, 'kids_daily_config');
        dbRefLevelConfig = ref(db, 'kids_level_config');
        dbRefUserSkills = ref(db, 'user_skills');

        onValue(dbRefDailyConfig, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                isDailyLimitEnabled = data.enabled;
                dailyLimitRounds = data.rounds;
                const checkEl = document.getElementById("input-enable-daily-limit");
                if (checkEl) checkEl.checked = isDailyLimitEnabled;
                const roundsEl = document.getElementById("input-daily-limit-rounds");
                if (roundsEl) roundsEl.value = dailyLimitRounds;
                checkDailyLimitStatus();
            }
        });

        onValue(dbRefLevelConfig, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                maxLevel = data.maxLevel || 20;
                levelAvatarsConfig = data.levelAvatars || { 'พูน': {}, 'เพลิน': {} };
                const maxLvlInput = document.getElementById("input-max-level");
                if (maxLvlInput) maxLvlInput.value = maxLevel;
                updateUserLevelAndAvatarDisplay();
            }
        });

        onValue(dbRefUserSkills, (snapshot) => {
            const data = snapshot.val();
            if (data) {
                userSkillsList = data;
                renderUserSkillsUI();
            }
        });

        isFirebaseActive = true;
        attachVocabListener();

        onValue(dbRefRewards, (snapshot) => {
            const data = snapshot.val();
            let parsedRewards = [];
            if (data) { parsedRewards = Array.isArray(data) ? data : Object.values(data); }
            if (parsedRewards.length > 0) { rewardsList = parsedRewards; }
            else { rewardsList = [...defaultRewards]; set(dbRefRewards, rewardsList); }
            if (typeof renderRewardsList === 'function') renderRewardsList();
        });

        onValue(dbRefParentQuests, (snapshot) => {
            const data = snapshot.val();
            let parsedQuests = [];
            if (data) { parsedQuests = Array.isArray(data) ? data : Object.values(data); }
            if (parsedQuests.length > 0) { parentQuestsList = parsedQuests; }
            else { parentQuestsList = [...defaultParentQuests]; set(dbRefParentQuests, parentQuestsList); }
            if (typeof renderParentQuestsList === 'function') renderParentQuestsList();
        });

        onValue(dbRefNotify, (snapshot) => {
            const data = snapshot.val();
            notificationsList = [];
            if (data) {
                Object.keys(data).forEach(key => { notificationsList.push({ id: key, ...data[key] }); });
                notificationsList.sort((a, b) => b.timestamp - a.timestamp);
                const badge = document.getElementById("notify-badge");
                if (badge) badge.classList.remove("hidden");
                const dot = document.getElementById("notify-dot");
                if (dot) dot.classList.remove("hidden");
            }
            if (typeof renderNotifications === 'function') renderNotifications();
            if (typeof renderParentQuestsList === 'function') renderParentQuestsList();
        });

        if (currentUser) { loadUserStars(); if (typeof loadUserDailyHub === "function") loadUserDailyHub(); }

    } catch (e) {
        console.error("Firebase Error:", e);
    }
}

function openProfileModal() {
    const pModal = document.getElementById("profile-modal");
    if (pModal) pModal.classList.remove("hidden");
}

function selectProfile(name, requiresPin) {
    if (requiresPin) {
        pendingProfile = name;
        const targetName = document.getElementById("pin-target-name");
        if (targetName) targetName.innerText = `เข้าสู่ระบบสำหรับ ${name}`;
        const pinInput = document.getElementById("pin-input");
        if (pinInput) pinInput.value = "";
        const pinModal = document.getElementById("pin-modal");
        if (pinModal) pinModal.classList.remove("hidden");
    } else {
        const pModal = document.getElementById("profile-modal");
        if (pModal) pModal.classList.add("hidden");
        try {
            setProfile(name, false);
        } catch (err) {
            console.error("setProfile error:", err);
        }
    }
}

function verifyPin() {
    const pin = (document.getElementById("pin-input")?.value || "").trim();
    const currentSavedPin = localStorage.getItem("parent_pin") || "1234";

    if (pin === currentSavedPin) {
        const targetProfile = pendingProfile;
        closePinModal();
        const pModal = document.getElementById("profile-modal");
        if (pModal) pModal.classList.add("hidden");
        try {
            setProfile(targetProfile, true);
        } catch (err) {
            console.error("setProfile error:", err);
        }
    } else {
        showKidAlert("รหัสผ่านไม่ถูกต้อง! ลองใหม่อีกครั้งนะครับ", { type: 'error', emoji: '🔒' });
    }
}

function closePinModal() {
    const pinModal = document.getElementById("pin-modal");
    if (pinModal) pinModal.classList.add("hidden");
    pendingProfile = null;
}

function setProfile(name, isParent) {
    currentUser = name;
    isParentUser = isParent;

    localStorage.setItem("last_active_user", name);
    localStorage.setItem("last_is_parent", isParent ? "true" : "false");

    if (typeof applyUserTheme === 'function') {
        applyUserTheme(name, isParent);
    }

    const userNameEl = document.getElementById("user-name");
    if (userNameEl) userNameEl.innerText = name;

    const avatarImages = {
        'พ่อนะ': 'luigi.png',
        'แม่พัด': 'rosalina.png',
        'พูน': 'mario.png',
        'เพลิน': 'peach.png'
    };

    const avatarImgEl = document.getElementById("user-avatar-img");
    const avatarEmojiEl = document.getElementById("user-avatar");

    if (avatarImgEl && avatarEmojiEl) {
        if (avatarImages[name]) {
            avatarImgEl.src = avatarImages[name];
            avatarImgEl.classList.remove("hidden");
            avatarEmojiEl.classList.add("hidden");
        } else {
            avatarEmojiEl.innerText = '👤';
            avatarEmojiEl.classList.remove("hidden");
            avatarImgEl.classList.add("hidden");
        }
    }

    const addBtn = document.getElementById("btn-add-vocab");
    const btnKey = document.getElementById("btn-key");
    const parentControls = document.getElementById("parent-controls");
    const parentCreateQuestBox = document.getElementById("parent-create-quest-box");
    const parentManageStarsBox = document.getElementById("parent-manage-stars-box");
    const parentFilterBox = document.getElementById("parent-filter-box");

    if (isParent) {
        if (addBtn) { addBtn.classList.remove("hidden"); addBtn.classList.add("flex"); }
        if (btnKey) { btnKey.classList.remove("hidden"); btnKey.classList.add("flex"); }
        if (parentControls) parentControls.classList.remove("hidden");
        if (parentCreateQuestBox) parentCreateQuestBox.classList.remove("hidden");
        if (parentManageStarsBox) parentManageStarsBox.classList.remove("hidden");
        if (parentFilterBox) parentFilterBox.classList.remove("hidden");
    } else {
        if (addBtn) { addBtn.classList.add("hidden"); addBtn.classList.remove("flex"); }
        if (btnKey) { btnKey.classList.add("hidden"); btnKey.classList.remove("flex"); }
        if (parentControls) parentControls.classList.add("hidden");
        if (parentCreateQuestBox) parentCreateQuestBox.classList.add("hidden");
        if (parentManageStarsBox) parentManageStarsBox.classList.add("hidden");
        if (parentFilterBox) parentFilterBox.classList.add("hidden");
    }

    if (typeof switchVocabPlayMode === 'function') switchVocabPlayMode('cards');
    if (typeof filterVocabForUser === 'function') filterVocabForUser();

    currentIndex = 0;
    setCorrectAnswers = 0;
    loadUserStars();
    if (typeof loadUserDailyHub === "function") loadUserDailyHub();
    renderUserSkillsUI();
    if (typeof updateCard === 'function') updateCard();
    if (typeof renderParentQuestsList === 'function') renderParentQuestsList();
    if (typeof renderNotifications === 'function') renderNotifications();
}

function addSkillPointsToUser(childName, skillType, points) {
    if (!childName || !skillType || points <= 0) return;

    if (!userSkillsList[childName]) {
        userSkillsList[childName] = { knowledge: 0, fitness: 0, wealth: 0 };
    }

    userSkillsList[childName][skillType] = (userSkillsList[childName][skillType] || 0) + points;

    if (isFirebaseActive) {
        const { ref, set } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();
        set(ref(db, `user_skills/${childName}`), userSkillsList[childName]);
    } else {
        localStorage.setItem("kids_user_skills", JSON.stringify(userSkillsList));
    }
    renderUserSkillsUI();
}

function renderUserSkillsUI() {
    const container = document.getElementById("user-stats-skills-container");
    if (!container) return;

    if (!currentUser || isParentUser) {
        container.classList.add("hidden");
        return;
    }
    container.classList.remove("hidden");

    const skills = userSkillsList[currentUser] || { knowledge: 0, fitness: 0, wealth: 0 };

    const skillConfig = [
        { key: 'knowledge', name: '🧠 ความรู้', bar: 'from-sky-400 to-blue-500', card: 'bg-sky-50/90 border-sky-200', badge: 'bg-sky-500 text-white' },
        { key: 'fitness',   name: '💪 พลังกาย', bar: 'from-emerald-400 to-green-500', card: 'bg-emerald-50/90 border-emerald-200', badge: 'bg-emerald-500 text-white' },
        { key: 'wealth',    name: '🪙 ความร่ำรวย', bar: 'from-amber-400 to-orange-500', card: 'bg-amber-50/90 border-amber-200', badge: 'bg-amber-500 text-white' }
    ];

    let html = '';
    skillConfig.forEach(s => {
        const pts = skills[s.key] || 0;
        const lvlData = calculateSkillLevel(pts);
        const progressPct = lvlData.isMax ? 100 : (lvlData.currentLevelPoints / 10) * 100;

        html += `
            <div class="${s.card} p-3 rounded-2xl border-2 shadow-[0_3px_0_0_rgba(148,163,184,0.25)] space-y-1.5">
                <div class="flex justify-between items-center text-xs font-black font-kids">
                    <span class="text-slate-800">${s.name}</span>
                    <span class="${s.badge} px-2 py-0.5 rounded-full text-[10px] shadow-2xs">Lv.${lvlData.level}/5 (${pts} แต้ม)</span>
                </div>
                <div class="w-full bg-white h-3 rounded-full overflow-hidden border border-slate-200/80 p-0.5">
                    <div class="bg-gradient-to-r ${s.bar} h-full transition-all duration-500 rounded-full" style="width: ${progressPct}%"></div>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

function calculateLevelFromEXP(exp) {
    let lvl = 1;
    let req = 200;
    let currentExpAcc = exp;
    while (currentExpAcc >= req && lvl < maxLevel) {
        currentExpAcc -= req;
        lvl++;
        req = lvl * 200;
    }
    return { level: lvl, currentLevelEXP: currentExpAcc, nextLevelReqEXP: req };
}

function loadUserStars() {
    cleanupUserListeners();

    if (isFirebaseActive && currentUser) {
        const { ref, onValue } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();

        unsubUserStars = onValue(ref(db, `user_stars/${currentUser}`), (snapshot) => {
            const val = snapshot.val();
            totalStars = val !== null ? val : 0;
            const scoreEl = document.getElementById("score");
            if (scoreEl) scoreEl.innerText = totalStars;
            const qStarsEl = document.getElementById("quest-user-stars");
            if (qStarsEl) qStarsEl.innerText = `⭐ ${totalStars}`;
            if (typeof renderDailyMissionHub === "function") renderDailyMissionHub();
        });

        unsubUserTrophies = onValue(ref(db, `user_trophies/${currentUser}`), (snapshot) => {
            const val = snapshot.val();
            totalTrophies = val !== null ? val : 0;
            const trophyEl = document.getElementById("score-trophy");
            if (trophyEl) trophyEl.innerText = totalTrophies;
            const qTrophiesEl = document.getElementById("quest-user-trophies");
            if (qTrophiesEl) qTrophiesEl.innerText = `🏆 ${totalTrophies}`;
            if (typeof renderDailyMissionHub === "function") renderDailyMissionHub();
        });

        unsubUserExp = onValue(ref(db, `user_exp/${currentUser}`), (snapshot) => {
            const val = snapshot.val();
            currentChildEXP = val !== null ? val : 0;
            updateUserLevelAndAvatarDisplay();
        });

        const todayStr = getTodayDateString();
        unsubUserDailyRounds = onValue(ref(db, `user_daily_rounds/${currentUser}/${todayStr}`), (snapshot) => {
            const val = snapshot.val();
            todayPlayedRounds = val !== null ? val : 0;
            checkDailyLimitStatus();
        });

        if (isParentUser) {
            unsubUserInventory = onValue(ref(db, `user_inventory`), (snapshot) => {
                const val = snapshot.val();
                userInventoryList = [];
                if (val) {
                    Object.keys(val).forEach(childName => {
                        Object.keys(val[childName]).forEach(k => {
                            userInventoryList.push({ owner: childName, ...val[childName][k], originalInvId: val[childName][k].invId, invId: k });
                        });
                    });
                }
                if (typeof renderUserInventory === 'function') renderUserInventory();
            });
        } else {
            unsubUserInventory = onValue(ref(db, `user_inventory/${currentUser}`), (snapshot) => {
                const val = snapshot.val();
                userInventoryList = [];
                if (val) {
                    Object.keys(val).forEach(k => userInventoryList.push({ owner: currentUser, ...val[k], originalInvId: val[k].invId, invId: k }));
                }
                if (typeof renderUserInventory === 'function') renderUserInventory();
            });
        }
    } else {
        totalStars = parseInt(localStorage.getItem(`total_stars_${currentUser || 'guest'}`) || "0", 10);
        const scoreEl = document.getElementById("score");
        if (scoreEl) scoreEl.innerText = totalStars;
        const qStarsEl = document.getElementById("quest-user-stars");
        if (qStarsEl) qStarsEl.innerText = `⭐ ${totalStars}`;

        totalTrophies = parseInt(localStorage.getItem(`total_trophies_${currentUser || 'guest'}`) || "0", 10);
        const trophyEl = document.getElementById("score-trophy");
        if (trophyEl) trophyEl.innerText = totalTrophies;
        const qTrophiesEl = document.getElementById("quest-user-trophies");
        if (qTrophiesEl) qTrophiesEl.innerText = `🏆 ${totalTrophies}`;

        currentChildEXP = parseInt(localStorage.getItem(`user_exp_${currentUser || 'guest'}`) || "0", 10);
        updateUserLevelAndAvatarDisplay();

        const todayStr = getTodayDateString();
        todayPlayedRounds = parseInt(localStorage.getItem(`daily_rounds_${currentUser}_${todayStr}`) || "0", 10);

        if (isParentUser) {
            userInventoryList = [];
            ['พูน', 'เพลิน'].forEach(c => {
                const localInv = localStorage.getItem(`user_inventory_${c}`);
                if (localInv) {
                    const parsed = JSON.parse(localInv);
                    parsed.forEach(item => userInventoryList.push({ ...item, owner: c }));
                }
            });
        } else {
            const localInv = localStorage.getItem(`user_inventory_${currentUser}`);
            userInventoryList = localInv ? JSON.parse(localInv).map(i => ({ ...i, owner: currentUser })) : [];
        }
        if (typeof renderUserInventory === 'function') renderUserInventory();
        checkDailyLimitStatus();
    }
}

function updateUserLevelAndAvatarDisplay() {
    const lvlData = calculateLevelFromEXP(currentChildEXP);
    currentChildLevel = lvlData.level;

    const expBarContainer = document.getElementById("exp-bar-container");
    const userLevelTag = document.getElementById("user-level-tag");

    if (isParentUser || !currentUser) {
        if (expBarContainer) expBarContainer.classList.add("hidden");
        if (userLevelTag) userLevelTag.classList.add("hidden");
    } else {
        if (userLevelTag) {
            userLevelTag.innerText = `Lv.${currentChildLevel}`;
            userLevelTag.classList.remove("hidden");
        }
        if (expBarContainer) {
            expBarContainer.classList.remove("hidden");
            const expLvlText = document.getElementById("exp-level-text");
            if (expLvlText) expLvlText.innerText = `Lv.${currentChildLevel}`;

            const pct = Math.min(100, Math.round((lvlData.currentLevelEXP / lvlData.nextLevelReqEXP) * 100));
            const expProg = document.getElementById("exp-progress");
            if (expProg) expProg.style.width = `${pct}%`;
            const expValText = document.getElementById("exp-val-text");
            if (expValText) expValText.innerText = `${lvlData.currentLevelEXP}/${lvlData.nextLevelReqEXP} EXP`;
        }
    }

    const heroNameEl = document.getElementById("hero-user-name");
    const heroImgEl = document.getElementById("hero-avatar-img");
    const heroEmojiEl = document.getElementById("hero-avatar-emoji");
    const heroLvlBadgeEl = document.getElementById("hero-level-badge");
    const heroExpBar = document.getElementById("hero-exp-progress");
    const heroExpText = document.getElementById("hero-exp-text");
    const heroExpContainer = document.getElementById("hero-exp-container");

    if (heroNameEl) {
        if (isParentUser) {
            heroNameEl.innerText = `${currentUser || 'ผู้ปกครอง'} (โหมดผู้ปกครอง)`;
            if (heroLvlBadgeEl) heroLvlBadgeEl.innerText = `พ่อนะ / แม่พัด`;
            if (heroImgEl) heroImgEl.classList.add("hidden");
            if (heroEmojiEl) {
                heroEmojiEl.classList.remove("hidden");
                heroEmojiEl.innerText = currentUser === 'แม่พัด' ? '👩‍💼' : '👨‍💼';
            }
            if (heroExpContainer) heroExpContainer.classList.add("hidden");
        } else {
            heroNameEl.innerText = `น้อง${currentUser || 'เด็กๆ'}`;
            if (heroLvlBadgeEl) heroLvlBadgeEl.innerText = `Lv.${currentChildLevel}`;
            if (heroExpContainer) heroExpContainer.classList.remove("hidden");
            const pct = Math.min(100, Math.round((lvlData.currentLevelEXP / lvlData.nextLevelReqEXP) * 100));
            if (heroExpBar) heroExpBar.style.width = `${pct}%`;
            if (heroExpText) heroExpText.innerText = `${lvlData.currentLevelEXP}/${lvlData.nextLevelReqEXP}`;

            const childAvatars = levelAvatarsConfig[currentUser] || {};
            const customAvatarUrl = childAvatars[currentChildLevel];

            if (customAvatarUrl) {
                if (heroImgEl) {
                    heroImgEl.src = customAvatarUrl;
                    heroImgEl.classList.remove("hidden");
                }
                if (heroEmojiEl) heroEmojiEl.classList.add("hidden");
            } else {
                const defaultChildImg = currentUser === 'เพลิน' ? 'peach.png' : 'mario.png';
                if (heroImgEl) {
                    heroImgEl.src = defaultChildImg;
                    heroImgEl.classList.remove("hidden");
                    heroImgEl.onerror = () => {
                        heroImgEl.classList.add("hidden");
                        if (heroEmojiEl) {
                            heroEmojiEl.classList.remove("hidden");
                            heroEmojiEl.innerText = currentUser === 'เพลิน' ? '👧' : '👦';
                        }
                    };
                }
                if (heroEmojiEl) heroEmojiEl.classList.add("hidden");
            }
        }
    }
}

function addEXPToUser(amount) {
    if (isParentUser || !currentUser) return;
    const prevLvl = currentChildLevel;
    currentChildEXP += amount;
    if (isFirebaseActive) {
        const { ref, set } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();
        set(ref(db, `user_exp/${currentUser}`), currentChildEXP);
    } else {
        localStorage.setItem(`user_exp_${currentUser || 'guest'}`, currentChildEXP.toString());
    }
    updateUserLevelAndAvatarDisplay();
    if (currentChildLevel > prevLvl && typeof launchConfetti === 'function') {
        if (window.AppSFX) window.AppSFX.playFanfare();
        launchConfetti(2400);
    }
}

function saveUserStars() {
    if (isFirebaseActive && currentUser) {
        const { ref, set } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();
        set(ref(db, `user_stars/${currentUser}`), totalStars);
    } else {
        localStorage.setItem(`total_stars_${currentUser || 'guest'}`, totalStars.toString());
    }
    const scoreEl = document.getElementById("score");
    if (scoreEl) scoreEl.innerText = totalStars;
    const qStarsEl = document.getElementById("quest-user-stars");
    if (qStarsEl) qStarsEl.innerText = `⭐ ${totalStars}`;
}

function saveUserTrophies() {
    if (isFirebaseActive && currentUser) {
        const { ref, set } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();
        set(ref(db, `user_trophies/${currentUser}`), totalTrophies);
    } else {
        localStorage.setItem(`total_trophies_${currentUser || 'guest'}`, totalTrophies.toString());
    }
    const trophyEl = document.getElementById("score-trophy");
    if (trophyEl) trophyEl.innerText = totalTrophies;
    const qTrophiesEl = document.getElementById("quest-user-trophies");
    if (qTrophiesEl) qTrophiesEl.innerText = `🏆 ${totalTrophies}`;
}

function incrementTodayRounds() {
    todayPlayedRounds += 1;
    const todayStr = getTodayDateString();
    if (isFirebaseActive && currentUser) {
        const { ref, set } = window.firebaseModules;
        const db = window.firebaseModules.getDatabase();
        set(ref(db, `user_daily_rounds/${currentUser}/${todayStr}`), todayPlayedRounds);
    } else {
        localStorage.setItem(`daily_rounds_${currentUser}_${todayStr}`, todayPlayedRounds.toString());
    }
    checkDailyLimitStatus();
}

function checkDailyLimitStatus() {
    const limitBanner = document.getElementById("daily-limit-banner");
    const checkBtn = document.getElementById("btn-check-answer");
    const mathCombineBtn = document.querySelector("#game-math-container button[onclick='executeMathCombination()']");
    const tdBtns = document.querySelectorAll('.td-choice-btn');
    const tdUltBtn = document.getElementById('td-ultimate-btn');
    const quotaText = document.getElementById("daily-quota-text");
    const hubQuotaBadge = document.getElementById("hub-daily-quota-badge");
    const limitRoundsText = document.getElementById("limit-rounds-text");

    if (limitRoundsText) limitRoundsText.innerText = dailyLimitRounds;

    if (!isParentUser && isDailyLimitEnabled) {
        const quotaLabel = `โควต้าวันนี้ ${todayPlayedRounds}/${dailyLimitRounds} รอบ`;
        if (quotaText) {
            quotaText.innerText = quotaLabel;
            quotaText.classList.remove("hidden");
        }
        if (hubQuotaBadge) {
            hubQuotaBadge.innerText = todayPlayedRounds >= dailyLimitRounds ? `🛑 ครบโควต้าวันนี้แล้ว (${todayPlayedRounds}/${dailyLimitRounds})` : `🎯 ${quotaLabel}`;
            hubQuotaBadge.className = todayPlayedRounds >= dailyLimitRounds
                ? "text-xs font-black bg-rose-100 text-rose-800 border-2 border-rose-300 px-3 py-1 rounded-full font-kids"
                : "text-xs font-black bg-amber-100 text-amber-900 border-2 border-amber-300 px-3 py-1 rounded-full font-kids";
            hubQuotaBadge.classList.remove("hidden");
        }
        if (todayPlayedRounds >= dailyLimitRounds) {
            if (limitBanner) limitBanner.classList.remove("hidden");
            if (checkBtn) { checkBtn.disabled = true; checkBtn.classList.add("opacity-50", "cursor-not-allowed"); }
            if (mathCombineBtn) { mathCombineBtn.disabled = true; mathCombineBtn.classList.add("opacity-50", "cursor-not-allowed"); }
            if (tdBtns) tdBtns.forEach(btn => { btn.disabled = true; btn.classList.add("opacity-50", "cursor-not-allowed"); });
            if (tdUltBtn) { tdUltBtn.disabled = true; tdUltBtn.classList.add("opacity-50", "cursor-not-allowed"); }
        } else {
            if (limitBanner) limitBanner.classList.add("hidden");
            if (checkBtn) { checkBtn.disabled = false; checkBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
            if (mathCombineBtn) { mathCombineBtn.disabled = false; mathCombineBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
            if (tdBtns) tdBtns.forEach(btn => { btn.disabled = false; btn.classList.remove("opacity-50", "cursor-not-allowed"); });
            if (tdUltBtn) { tdUltBtn.disabled = false; tdUltBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
        }
    } else {
        if (limitBanner) limitBanner.classList.add("hidden");
        if (quotaText) quotaText.classList.add("hidden");
        if (hubQuotaBadge) hubQuotaBadge.classList.add("hidden");
        if (checkBtn) { checkBtn.disabled = false; checkBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
        if (mathCombineBtn) { mathCombineBtn.disabled = false; mathCombineBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
        if (tdBtns) tdBtns.forEach(btn => { btn.disabled = false; btn.classList.remove("opacity-50", "cursor-not-allowed"); });
        if (tdUltBtn) { tdUltBtn.disabled = false; tdUltBtn.classList.remove("opacity-50", "cursor-not-allowed"); }
    }
}

function updateStorageProgressBar() {
    let totalBytes = 0;
    for (let x in localStorage) {
        if (localStorage.hasOwnProperty(x)) { totalBytes += ((localStorage[x].length + x.length) * 2); }
    }
    const maxBytes = 5 * 1024 * 1024;
    const currentMB = (totalBytes / (1024 * 1024)).toFixed(2);
    let percentage = (totalBytes / maxBytes) * 100;
    if (percentage > 100) percentage = 100;

    const storageText = document.getElementById("storage-text");
    const storageProgress = document.getElementById("storage-progress");

    if (storageText) storageText.innerText = `${currentMB} / 5.00 MB`;
    if (storageProgress) {
        storageProgress.style.width = `${percentage}%`;
        if (percentage > 85) storageProgress.className = "bg-rose-500 h-full transition-all duration-500 rounded-full";
        else if (percentage > 60) storageProgress.className = "bg-amber-500 h-full transition-all duration-500 rounded-full";
        else storageProgress.className = "bg-indigo-500 h-full transition-all duration-500 rounded-full";
    }
}

function openKeyModal() {
    if (!isParentUser) { showKidAlert("เข้าใช้งานได้เฉพาะพ่อนะ และ แม่พัด เท่านั้นครับ!", { type: 'warn' }); return; }
    updateStorageProgressBar();
    const kModal = document.getElementById("key-modal");
    if (kModal) kModal.classList.remove("hidden");
}
function closeKeyModal() {
    const kModal = document.getElementById("key-modal");
    if (kModal) kModal.classList.add("hidden");
}

function saveApiKey() {
    if (!isParentUser) return;

    const key = (document.getElementById("input-api-key")?.value || "").trim();
    const newPin = (document.getElementById("input-parent-pin")?.value || "").trim();
    const fbConfig = (document.getElementById("input-firebase-config")?.value || "").trim();

    const limitCheck = document.getElementById("input-enable-daily-limit");
    if (limitCheck) isDailyLimitEnabled = limitCheck.checked;

    const limitRoundsInput = document.getElementById("input-daily-limit-rounds");
    if (limitRoundsInput) dailyLimitRounds = parseInt(limitRoundsInput.value || "3", 10);

    localStorage.setItem("enable_daily_limit", isDailyLimitEnabled ? "true" : "false");
    localStorage.setItem("daily_limit_rounds", dailyLimitRounds.toString());

    if (isFirebaseActive && dbRefDailyConfig) {
        const { set } = window.firebaseModules;
        set(dbRefDailyConfig, { enabled: isDailyLimitEnabled, rounds: dailyLimitRounds });
    }

    if (key) localStorage.setItem("gemini_api_key", key); else localStorage.removeItem("gemini_api_key");
    if (newPin) {
        if (newPin.length === 4 && /^\d+$/.test(newPin)) localStorage.setItem("parent_pin", newPin);
        else { showKidAlert("กรุณากรอกรหัส PIN เป็นตัวเลข 4 หลักเท่านั้นครับ", { type: 'warn' }); return; }
    }
    if (fbConfig) {
        localStorage.setItem("firebase_config", fbConfig);
        showKidAlert("บันทึกการตั้งค่าเรียบร้อยแล้ว! ระบบจะรีเฟรชหน้าเพื่อโหลดข้อมูลใหม่", { type: 'success' }).then(() => {
            window.location.reload();
        });
        return;
    }

    showKidAlert("บันทึกการตั้งค่าเรียบร้อยแล้ว!", { type: 'success' });
    checkDailyLimitStatus();
    closeKeyModal();
}

function openLevelAvatarModal() {
    if (!isParentUser) return;
    closeKeyModal();
    if (typeof renderLevelAvatarList === 'function') renderLevelAvatarList();
    const lvlModal = document.getElementById("level-avatar-modal");
    if (lvlModal) lvlModal.classList.remove("hidden");
}
function closeLevelAvatarModal() {
    const lvlModal = document.getElementById("level-avatar-modal");
    if (lvlModal) lvlModal.classList.add("hidden");
}

function updateMaxLevelSetting() {
    if (!isParentUser) return;
    const inputEl = document.getElementById("input-max-level");
    if (!inputEl) return;
    const val = parseInt(inputEl.value, 10);
    if (!isNaN(val) && val >= 1 && val <= 50) {
        maxLevel = val;
        saveLevelConfigToStorage();
        if (typeof renderLevelAvatarList === 'function') renderLevelAvatarList();
    }
}

function saveLevelConfigToStorage() {
    if (isFirebaseActive && dbRefLevelConfig) {
        const { set } = window.firebaseModules;
        set(dbRefLevelConfig, { maxLevel: maxLevel, levelAvatars: levelAvatarsConfig });
    } else {
        localStorage.setItem("max_level", maxLevel.toString());
        localStorage.setItem("level_avatars_config", JSON.stringify(levelAvatarsConfig));
    }
    updateUserLevelAndAvatarDisplay();
}

function switchLevelConfigChild(child) {
    selectedLvlConfigChild = child;
    const btnPoon = document.getElementById("lvl-btn-poon");
    const btnPloern = document.getElementById("lvl-btn-ploern");

    if (btnPoon && btnPloern) {
        if (child === 'พูน') {
            btnPoon.className = "flex-1 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-xs";
            btnPloern.className = "flex-1 py-1.5 rounded-xl text-xs font-bold text-slate-600";
        } else {
            btnPloern.className = "flex-1 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-xs";
            btnPoon.className = "flex-1 py-1.5 rounded-xl text-xs font-bold text-slate-600";
        }
    }
    if (typeof renderLevelAvatarList === 'function') renderLevelAvatarList();
}

function renderLevelAvatarList() {
    const container = document.getElementById("level-avatar-list");
    if (!container) return;
    const childAvatars = levelAvatarsConfig[selectedLvlConfigChild] || {};
    let html = '';
    for (let i = 1; i <= maxLevel; i++) {
        const currentImg = childAvatars[i] || null;
        html += `
            <div class="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between gap-2 shadow-2xs">
                <div class="flex items-center gap-2">
                    <div class="w-9 h-9 rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
                        ${currentImg ? `<img src="${currentImg}" class="w-full h-full object-cover">` : `<span class="text-[10px] text-slate-400 font-bold">No Img</span>`}
                    </div>
                    <span class="font-bold text-slate-700 text-xs font-kids">Level ${i}</span>
                </div>
                <div class="flex items-center gap-1.5">
                    <label class="bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold px-2 py-1 rounded-xl text-[10px] shadow-2xs cursor-pointer">
                        📷 อัปโหลด
                        <input type="file" accept="image/*" class="hidden" onchange="handleLevelAvatarUpload(event, '${selectedLvlConfigChild}', ${i})">
                    </label>
                    ${currentImg ? `<button onclick="deleteLevelAvatar('${selectedLvlConfigChild}', ${i})" class="bg-rose-50 hover:bg-rose-100 text-rose-700 p-1 rounded-xl text-[10px] border border-rose-200 font-bold">🗑️</button>` : ''}
                </div>
            </div>
        `;
    }
    container.innerHTML = html;
}

function handleLevelAvatarUpload(event, child, lvl) {
    if (!isParentUser) return;
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement("canvas");
            const maxDim = 250;
            let width = img.width, height = img.height;
            if (width > height) {
                if (width > maxDim) { height = Math.round((height * maxDim) / width); width = maxDim; }
            } else {
                if (height > maxDim) { width = Math.round((width * maxDim) / height); height = maxDim; }
            }
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);

            if (!levelAvatarsConfig[child]) levelAvatarsConfig[child] = {};
            levelAvatarsConfig[child][lvl] = canvas.toDataURL("image/jpeg", 0.75);
            saveLevelConfigToStorage();
            renderLevelAvatarList();
            showKidAlert(`อัปโหลดรูปตัวละครของน้อง ${child} สำหรับ Level ${lvl} เรียบร้อยแล้ว!`, { type: 'success' });
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function deleteLevelAvatar(child, lvl) {
    if (!isParentUser) return;
    showKidConfirm(`ลบรูปตัวละคร Level ${lvl} ของน้อง ${child} ใช่ไหม?`, () => {
        if (levelAvatarsConfig[child] && levelAvatarsConfig[child][lvl]) {
            delete levelAvatarsConfig[child][lvl];
            saveLevelConfigToStorage();
            renderLevelAvatarList();
        }
    }, { type: 'warn', emoji: '🗑️' });
}

async function clearAppCacheAndReload() {
    if (!isParentUser) {
        showKidAlert("เฉพาะ พ่อนะ หรือ แม่พัด เท่านั้นที่สามารถล้างแคชระบบได้ครับ!", { type: 'warn' });
        return;
    }

    showKidConfirm("คุณต้องการล้างแคชแอปทั้งหมดและรีเฟรชระบบใหม่ใช่หรือไม่?", async () => {
        try {
            if ('caches' in window) {
                const cacheNames = await caches.keys();
                await Promise.all(cacheNames.map(name => caches.delete(name)));
            }
            if (navigator.serviceWorker) {
                const registrations = await navigator.serviceWorker.getRegistrations();
                for (let registration of registrations) {
                    await registration.unregister();
                }
            }
            showKidAlert("ล้างแคชแอปเรียบร้อยแล้ว ระบบกำลังรีเฟรชหน้าใหม่...", { type: 'success' }).then(() => {
                window.location.reload(true);
            });
        } catch (err) {
            console.error("Clear Cache Error:", err);
            window.location.reload(true);
        }
    }, { type: 'warn', emoji: '🗑️' });
}
