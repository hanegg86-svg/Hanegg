// ==========================================
// --- MINI GAMES HUB & SWITCHER (PHASE 1) ---
// ==========================================

const MINI_GAME_META = {
    vocab:   { title: 'คำศัพท์ EN / TH', emoji: '🎴', badge: 'bg-pink-100 text-pink-800 border-pink-300' },
    math:    { title: 'คิดเลขผสมคำตอบ', emoji: '🔢', badge: 'bg-amber-100 text-amber-900 border-amber-300' },
    td:      { title: 'Math Hero TD', emoji: '⚔️', badge: 'bg-sky-100 text-sky-900 border-sky-300' },
    dungeon: { title: 'Number Dungeon', emoji: '🏰', badge: 'bg-purple-100 text-purple-900 border-purple-300' },
    farm:    { title: 'ทำฟาร์มสุขใจ', emoji: '🌾', badge: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
};

function stopAllActiveMiniGames(exceptGame = null) {
    if (exceptGame !== 'vocab' && typeof stopVocabCamera === 'function') {
        stopVocabCamera();
    }
    if (exceptGame !== 'farm' && typeof stopFarmGame === 'function') {
        stopFarmGame();
    }
    if (exceptGame !== 'td' && typeof tdAnimationRequestId !== 'undefined' && tdAnimationRequestId) {
        cancelAnimationFrame(tdAnimationRequestId);
        tdAnimationRequestId = null;
    }
}

function showGameHub() {
    stopAllActiveMiniGames(null);

    const hubEl = document.getElementById("minigames-hub-lobby");
    const activeHeader = document.getElementById("minigame-active-header");
    const langSwitchBox = document.getElementById("lang-switch-box");

    if (hubEl) hubEl.classList.remove("hidden");
    if (activeHeader) activeHeader.classList.add("hidden");
    if (langSwitchBox) langSwitchBox.classList.add("hidden");

    const containers = [
        "game-vocab-container",
        "game-math-container",
        "game-td-container",
        "game-dungeon-container",
        "game-farm-container"
    ];
    containers.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.add("hidden");
            el.classList.remove("flex");
        }
    });

    if (typeof checkDailyLimitStatus === "function") checkDailyLimitStatus();
}

function switchMiniGame(subGame) {
    if (!MINI_GAME_META[subGame]) {
        showGameHub();
        return;
    }

    stopAllActiveMiniGames(subGame);
    currentMiniGame = subGame;

    const hubEl = document.getElementById("minigames-hub-lobby");
    const activeHeader = document.getElementById("minigame-active-header");
    const activeTitleEl = document.getElementById("minigame-active-title");
    const activeEmojiEl = document.getElementById("minigame-active-emoji");
    const langSwitchBox = document.getElementById("lang-switch-box");

    if (hubEl) hubEl.classList.add("hidden");
    if (activeHeader) activeHeader.classList.remove("hidden");

    const meta = MINI_GAME_META[subGame];
    if (activeTitleEl) activeTitleEl.innerText = meta.title;
    if (activeEmojiEl) activeEmojiEl.innerText = meta.emoji;

    const containerMap = {
        vocab: document.getElementById("game-vocab-container"),
        math: document.getElementById("game-math-container"),
        td: document.getElementById("game-td-container"),
        dungeon: document.getElementById("game-dungeon-container"),
        farm: document.getElementById("game-farm-container")
    };

    Object.values(containerMap).forEach(c => {
        if (c) { c.classList.add("hidden"); c.classList.remove("flex"); }
    });

    if (langSwitchBox) langSwitchBox.classList.add("hidden");

    const targetContainer = containerMap[subGame];
    if (targetContainer) {
        targetContainer.classList.remove("hidden");
        targetContainer.classList.add("flex");
    }

    if (subGame === 'vocab') {
        if (langSwitchBox) langSwitchBox.classList.remove("hidden");
        if (typeof vocabSubMode !== "undefined" && vocabSubMode === 'photo' && typeof startVocabCamera === "function") {
            startVocabCamera();
        } else if (typeof updateCard === "function") {
            updateCard();
        }
    } else if (subGame === 'math') {
        if (typeof generateMathPuzzle === "function") generateMathPuzzle();
    } else if (subGame === 'td') {
        if (typeof initMathTDGame === "function") initMathTDGame();
    } else if (subGame === 'dungeon') {
        if (typeof initNumberDungeon === "function") initNumberDungeon();
    } else if (subGame === 'farm') {
        if (typeof initFarmGame === "function") initFarmGame();
    }

    if (typeof checkDailyLimitStatus === "function") checkDailyLimitStatus();
    if (typeof lucide !== "undefined" && lucide.createIcons) lucide.createIcons();
}

function restartSession() {
    const modal = document.getElementById("completion-modal");
    if (modal) modal.classList.add("hidden");

    if (currentMiniGame === 'math') {
        if (typeof mathQuestionIndex !== "undefined") mathQuestionIndex = 1;
        if (typeof generateMathPuzzle === "function") generateMathPuzzle();
    } else if (currentMiniGame === 'td') {
        if (typeof initMathTDGame === "function") initMathTDGame();
    } else if (currentMiniGame === 'dungeon') {
        if (typeof initNumberDungeon === "function") initNumberDungeon();
    } else if (currentMiniGame === 'farm') {
        if (typeof initFarmGame === "function") initFarmGame();
    } else {
        if (typeof vocabSubMode !== "undefined" && vocabSubMode === 'photo') {
            if (typeof setupBulkPhotoSheet === "function") setupBulkPhotoSheet();
        } else if (typeof vocabSubMode !== "undefined" && vocabSubMode === 'match') {
            if (typeof startMatchingGame === "function") startMatchingGame();
        } else {
            if (typeof setCorrectAnswers !== "undefined") setCorrectAnswers = 0;
            if (typeof updateCard === "function") updateCard();
        }
    }
}
