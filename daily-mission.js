// =========================================================
// --- PHASE 2: DAILY 3-STEP MISSION, STREAK & WISHLIST ---
// =========================================================

const DAILY_HUB_CHILDREN = ['พูน', 'เพลิน'];
let userDailyHubData = {};
let parentHubPreviewChild = 'พูน';
let unsubDailyHubListeners = [];

function getIsoLocalDate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getIsoDayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return 999;
    const [y1, m1, d1] = fromIso.split('-').map(Number);
    const [y2, m2, d2] = toIso.split('-').map(Number);
    if (!y1 || !y2) return 999;
    const t1 = Date.UTC(y1, m1 - 1, d1);
    const t2 = Date.UTC(y2, m2 - 1, d2);
    return Math.round((t2 - t1) / 86400000);
}

function createDefaultDailyHub(todayIso) {
    return {
        streak: 0,
        lastActiveDate: null,
        lastStreakBonusDate: null,
        freezeTickets: 1, // เริ่มต้นแจกฟรี 1 ใบกันไฟดับ!
        daily: {
            date: todayIso || getIsoLocalDate(0),
            vocabDone: false,
            mathDone: false,
            questDone: false,
            chestClaimed: false
        },
        wishlistRewardId: null
    };
}

function normalizeDailyHub(raw) {
    const today = getIsoLocalDate(0);
    const base = createDefaultDailyHub(today);
    if (!raw || typeof raw !== 'object') return base;

    const merged = {
        streak: typeof raw.streak === 'number' ? raw.streak : 0,
        lastActiveDate: raw.lastActiveDate || null,
        lastStreakBonusDate: raw.lastStreakBonusDate || null,
        freezeTickets: typeof raw.freezeTickets === 'number' ? raw.freezeTickets : 1,
        daily: {
            date: (raw.daily && raw.daily.date) ? raw.daily.date : today,
            vocabDone: !!(raw.daily && raw.daily.vocabDone),
            mathDone: !!(raw.daily && raw.daily.mathDone),
            questDone: !!(raw.daily && raw.daily.questDone),
            chestClaimed: !!(raw.daily && raw.daily.chestClaimed)
        },
        wishlistRewardId: raw.wishlistRewardId || null
    };

    // รีเซ็ตเช็กลิสต์รายวันเมื่อขึ้นวันใหม่
    if (merged.daily.date !== today) {
        merged.daily = {
            date: today,
            vocabDone: false,
            mathDone: false,
            questDone: false,
            chestClaimed: false
        };
    }
    return merged;
}

function getDailyHubForChild(childName) {
    if (!childName) return createDefaultDailyHub();
    if (!userDailyHubData[childName]) {
        const localStr = localStorage.getItem(`kids_daily_hub_${childName}`);
        let parsed = null;
        if (localStr) {
            try { parsed = JSON.parse(localStr); } catch (e) {}
        }
        userDailyHubData[childName] = normalizeDailyHub(parsed);
    } else {
        userDailyHubData[childName] = normalizeDailyHub(userDailyHubData[childName]);
    }
    return userDailyHubData[childName];
}

function saveDailyHubForChild(childName) {
    if (!childName) return;
    const data = getDailyHubForChild(childName);
    localStorage.setItem(`kids_daily_hub_${childName}`, JSON.stringify(data));
    if (typeof isFirebaseActive !== 'undefined' && isFirebaseActive && window.firebaseModules) {
        try {
            const { ref, set } = window.firebaseModules;
            const db = window.firebaseModules.getDatabase();
            set(ref(db, `user_daily_hub/${childName}`), data);
        } catch (e) {
            console.error("saveDailyHubForChild Firebase error:", e);
        }
    }
}

function cleanupDailyHubListeners() {
    unsubDailyHubListeners.forEach(unsub => {
        try { if (typeof unsub === 'function') unsub(); } catch (e) {}
    });
    unsubDailyHubListeners = [];
}

function loadUserDailyHub() {
    cleanupDailyHubListeners();

    // โหลดค่าตั้งต้นจาก localStorage ก่อนเพื่อให้แสดงผลทันที
    DAILY_HUB_CHILDREN.forEach(child => {
        const localStr = localStorage.getItem(`kids_daily_hub_${child}`);
        let parsed = null;
        if (localStr) {
            try { parsed = JSON.parse(localStr); } catch (e) {}
        }
        userDailyHubData[child] = normalizeDailyHub(parsed);
    });

    if (typeof isFirebaseActive !== 'undefined' && isFirebaseActive && window.firebaseModules) {
        try {
            const { ref, onValue } = window.firebaseModules;
            const db = window.firebaseModules.getDatabase();
            DAILY_HUB_CHILDREN.forEach(child => {
                const unsub = onValue(ref(db, `user_daily_hub/${child}`), (snapshot) => {
                    const val = snapshot.val();
                    if (val) {
                        userDailyHubData[child] = normalizeDailyHub(val);
                        localStorage.setItem(`kids_daily_hub_${child}`, JSON.stringify(userDailyHubData[child]));
                    }
                    renderDailyMissionHub();
                    if (typeof renderRewardsList === 'function') renderRewardsList();
                });
                unsubDailyHubListeners.push(unsub);
            });
        } catch (e) {
            console.error("loadUserDailyHub Firebase error:", e);
        }
    }

    renderDailyMissionHub();
}

// คำนวณและอัปเดตสถิติไฟต่อเนื่อง (Daily Streak + Freeze Ticket)
function touchDailyStreakForChild(childName) {
    const hub = getDailyHubForChild(childName);
    const today = getIsoLocalDate(0);
    if (hub.lastActiveDate === today) return null;

    let streakEvent = null;
    const diff = getIsoDayDiff(hub.lastActiveDate, today);

    if (!hub.lastActiveDate) {
        hub.streak = 1;
    } else if (diff === 1) {
        hub.streak = (hub.streak || 0) + 1;
    } else if (diff === 2 && (hub.freezeTickets || 0) > 0) {
        hub.freezeTickets -= 1;
        hub.streak = (hub.streak || 0) + 1;
        streakEvent = { type: 'freeze_used', streak: hub.streak, remainingTickets: hub.freezeTickets };
    } else if (diff > 1) {
        hub.streak = 1;
    }

    hub.lastActiveDate = today;

    // โบนัส Milestone ทุกวันที่ 3 และ 7 (นับเป็นรอบ 7 วัน)
    const cycleDay = ((hub.streak - 1) % 7) + 1;
    if (hub.lastStreakBonusDate !== today && (cycleDay === 3 || cycleDay === 7)) {
        hub.lastStreakBonusDate = today;
        if (cycleDay === 7) {
            totalStars += 3;
            totalTrophies += 1;
            if (typeof saveUserStars === 'function') saveUserStars();
            if (typeof saveUserTrophies === 'function') saveUserTrophies();
            streakEvent = { type: 'milestone_7', streak: hub.streak };
        } else if (cycleDay === 3) {
            totalStars += 1;
            if (typeof saveUserStars === 'function') saveUserStars();
            streakEvent = { type: 'milestone_3', streak: hub.streak };
        }
    }

    return streakEvent;
}

// เรียกอัตโนมัติเมื่อเด็กทำกิจกรรมสำเร็จ ('vocab' | 'math' | 'quest')
function markDailyMissionStep(stepType) {
    if (typeof isParentUser !== 'undefined' && isParentUser) return;
    if (typeof currentUser === 'undefined' || !currentUser || !DAILY_HUB_CHILDREN.includes(currentUser)) return;

    const hub = getDailyHubForChild(currentUser);
    let changed = false;

    if (stepType === 'vocab' && !hub.daily.vocabDone) {
        hub.daily.vocabDone = true;
        changed = true;
    } else if (stepType === 'math' && !hub.daily.mathDone) {
        hub.daily.mathDone = true;
        changed = true;
    } else if (stepType === 'quest' && !hub.daily.questDone) {
        hub.daily.questDone = true;
        changed = true;
    }

    const streakEvent = touchDailyStreakForChild(currentUser);
    if (changed || streakEvent) {
        saveDailyHubForChild(currentUser);
        renderDailyMissionHub();
    }

    if (streakEvent) {
        if (streakEvent.type === 'freeze_used') {
            setTimeout(() => {
                if (typeof showKidAlert === 'function') {
                    showKidAlert(`❄️ ใช้ตั๋วกันไฟดับอัตโนมัติ 1 ใบ! รักษาสถิติต่อเนื่องไว้ที่ ${streakEvent.streak} วันได้สำเร็จ (เหลือตั๋ว ${streakEvent.remainingTickets} ใบ)`, { title: 'รอดไฟดับหวุดหวิด!', emoji: '❄️' });
                }
            }, 600);
        } else if (streakEvent.type === 'milestone_3') {
            setTimeout(() => {
                if (window.AppSFX) window.AppSFX.playFanfare();
                if (typeof launchConfetti === 'function') launchConfetti(55);
                if (typeof showKidAlert === 'function') {
                    showKidAlert(`🔥 เล่นต่อเนื่องครบ ${streakEvent.streak} วัน! รับโบนัสพิเศษ +1 ⭐ ดาวสะสมไปเลย!`, { title: 'โบนัสไฟต่อเนื่อง 3 วัน!', emoji: '🔥' });
                }
            }, 700);
        } else if (streakEvent.type === 'milestone_7') {
            setTimeout(() => {
                if (window.AppSFX) window.AppSFX.playFanfare();
                if (typeof launchConfetti === 'function') launchConfetti(90);
                if (typeof showKidAlert === 'function') {
                    showKidAlert(`🏆 สุดยอดความสม่ำเสมอ! เล่นต่อเนื่องครบ ${streakEvent.streak} วัน รับโบนัสใหญ่ +3 ⭐ ดาว และ +1 🏆 ถ้วยทอง!`, { title: 'โบนัสไฟต่อเนื่อง 7 วัน!', emoji: '👑' });
                }
            }, 700);
        }
    }
}

function claimDailyTreasureChest() {
    if (typeof isParentUser !== 'undefined' && isParentUser) return;
    if (!currentUser || !DAILY_HUB_CHILDREN.includes(currentUser)) return;

    const hub = getDailyHubForChild(currentUser);
    const doneCount = (hub.daily.vocabDone ? 1 : 0) + (hub.daily.mathDone ? 1 : 0) + (hub.daily.questDone ? 1 : 0);

    if (hub.daily.chestClaimed) {
        if (typeof showKidAlert === 'function') showKidAlert('วันนี้หนูเปิดกล่องสมบัติประจำวันไปแล้วครับ พรุ่งนี้กลับมาเปิดใหม่นะ! 🎁', { emoji: '🎁' });
        return;
    }
    if (doneCount < 3) {
        if (typeof showKidAlert === 'function') showKidAlert(`ทำภารกิจประจำวันอีก ${3 - doneCount} อย่าง ก็จะเปิดกล่องสมบัติรับ +2 ⭐ และ +100 EXP ได้แล้วครับ!`, { title: 'อีกนิดเดียว!', emoji: '🗝️' });
        return;
    }

    hub.daily.chestClaimed = true;
    touchDailyStreakForChild(currentUser);
    saveDailyHubForChild(currentUser);

    totalStars += 2;
    if (typeof saveUserStars === 'function') saveUserStars();
    if (typeof addUserEXP === 'function') addUserEXP(100);

    if (window.AppSFX) window.AppSFX.playFanfare();
    if (typeof launchConfetti === 'function') launchConfetti(85);

    renderDailyMissionHub();

    if (typeof showKidAlert === 'function') {
        showKidAlert('เย้! เปิดกล่องสมบัติประจำวันสำเร็จ รับโบนัส +2 ⭐ ดาว และ +100 EXP เรียบร้อยแล้วครับ! 🎉', { title: 'กล่องสมบัติประจำวัน!', emoji: '🎁' });
    }
}

function buyStreakFreezeTicket() {
    if (typeof isParentUser !== 'undefined' && isParentUser) return;
    if (!currentUser || !DAILY_HUB_CHILDREN.includes(currentUser)) return;

    const hub = getDailyHubForChild(currentUser);
    if ((hub.freezeTickets || 0) >= 3) {
        if (typeof showKidAlert === 'function') showKidAlert('หนูมีตั๋วกันไฟดับเต็ม 3 ใบแล้วครับ เก็บไว้ใช้วันไปเที่ยวได้เลย ❄️', { emoji: '❄️' });
        return;
    }
    if (totalTrophies < 2) {
        if (typeof showKidAlert === 'function') showKidAlert(`ต้องใช้ 2 🏆 ถ้วยทองเพื่อซื้อตั๋วกันไฟดับครับ (ตอนนี้มี ${totalTrophies} ถ้วยทอง)`, { type: 'error', emoji: '🏆' });
        return;
    }

    showKidConfirm('ใช้ 2 🏆 ถ้วยทอง ซื้อ "❄️ ตั๋วกันไฟดับ" 1 ใบ เพื่อช่วยรักษาสถิติต่อเนื่องในวันที่ไม่ได้เข้าแอป ใช่ไหมครับ?', () => {
        totalTrophies -= 2;
        if (typeof saveUserTrophies === 'function') saveUserTrophies();
        hub.freezeTickets = (hub.freezeTickets || 0) + 1;
        saveDailyHubForChild(currentUser);
        if (window.AppSFX) window.AppSFX.playStar();
        renderDailyMissionHub();
        showKidAlert(`ได้รับ ❄️ ตั๋วกันไฟดับเพิ่ม 1 ใบแล้วครับ! (ตอนนี้มีทั้งหมด ${hub.freezeTickets} ใบ)`, { title: 'ซื้อตั๋วสำเร็จ!', emoji: '❄️' });
    }, { title: 'ซื้อตั๋วกันไฟดับ ❄️', emoji: '❄️', okText: 'ซื้อเลย (2 🏆)' });
}

function toggleWishlistReward(rewardId) {
    if (typeof isParentUser !== 'undefined' && isParentUser) return;
    if (!currentUser || !DAILY_HUB_CHILDREN.includes(currentUser)) return;

    const hub = getDailyHubForChild(currentUser);
    if (String(hub.wishlistRewardId) === String(rewardId)) {
        hub.wishlistRewardId = null;
    } else {
        hub.wishlistRewardId = String(rewardId);
        if (window.AppSFX) window.AppSFX.playStar();
    }
    saveDailyHubForChild(currentUser);
    renderDailyMissionHub();
    if (typeof renderRewardsList === 'function') renderRewardsList();
}

function getPinnedWishlistIdForCurrentUser() {
    if (typeof isParentUser !== 'undefined' && isParentUser) return null;
    if (!currentUser || !DAILY_HUB_CHILDREN.includes(currentUser)) return null;
    return getDailyHubForChild(currentUser).wishlistRewardId || null;
}

function jumpToDailyStep(stepType) {
    if (stepType === 'vocab') {
        if (typeof switchMainTab === 'function') switchMainTab('game');
        if (typeof switchMiniGame === 'function') switchMiniGame('vocab');
    } else if (stepType === 'math') {
        if (typeof switchMainTab === 'function') switchMainTab('game');
        if (typeof switchMiniGame === 'function') switchMiniGame('math');
    } else if (stepType === 'quest') {
        const listEl = document.getElementById('parent-quests-list');
        if (listEl && listEl.scrollIntoView) {
            listEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }
}

function switchParentHubPreview(childName) {
    parentHubPreviewChild = childName;
    renderDailyMissionHub();
}

function getDisplayStreakCount(hub) {
    const today = getIsoLocalDate(0);
    if (!hub.lastActiveDate || !hub.streak) return 0;
    const diff = getIsoDayDiff(hub.lastActiveDate, today);
    if (diff <= 1) return hub.streak;
    if (diff === 2 && (hub.freezeTickets || 0) > 0) return hub.streak; // ยังมีตั๋วกันไฟดับคุ้มครองอยู่
    return 0;
}

function renderDailyMissionHub() {
    const container = document.getElementById('daily-mission-hub-container');
    if (!container) return;

    if (typeof currentUser === 'undefined' || !currentUser) {
        container.innerHTML = '';
        return;
    }

    const isParent = (typeof isParentUser !== 'undefined' && isParentUser);
    const targetChild = isParent ? parentHubPreviewChild : currentUser;
    if (!DAILY_HUB_CHILDREN.includes(targetChild)) {
        container.innerHTML = '';
        return;
    }

    const hub = getDailyHubForChild(targetChild);
    const today = getIsoLocalDate(0);
    const displayStreak = getDisplayStreakCount(hub);
    const activeToday = (hub.lastActiveDate === today);
    const cycleProgress = displayStreak > 0 ? (((displayStreak - 1) % 7) + 1) : 0;
    const nextDayInCycle = (cycleProgress % 7) + 1;

    // 7-day flame track
    let nextBonusHint = 'เล่นทุกวันเพื่อสะสมไฟต่อเนื่อง 🔥';
    if (nextDayInCycle === 3) nextBonusHint = '🎯 เป้าหมายถัดไป: ครบวันที่ 3 รับโบนัส +1 ⭐!';
    else if (nextDayInCycle === 7) nextBonusHint = '👑 เป้าหมายถัดไป: ครบวันที่ 7 รับโบนัสใหญ่ +3 ⭐ + 1 🏆!';
    else if (activeToday) nextBonusHint = `✨ วันนี้เก็บไฟแล้ว! พรุ่งนี้กลับมาต่อวันที่ ${displayStreak + 1} กันนะ`;
    else nextBonusHint = `🔥 ทำภารกิจด้านล่าง 1 อย่าง เพื่อเก็บไฟวันที่ ${displayStreak + 1} วันนี้!`;

    const daysHtml = [1, 2, 3, 4, 5, 6, 7].map(dayNum => {
        const lit = dayNum <= cycleProgress;
        const isBonus3 = dayNum === 3;
        const isBonus7 = dayNum === 7;
        const badgeIcon = isBonus7 ? '👑' : (isBonus3 ? '⭐' : (lit ? '🔥' : dayNum));
        const cls = lit
            ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-white border-orange-600 shadow-[0_2px_0_0_#c2410c] scale-105'
            : (isBonus7
                ? 'bg-purple-50 text-purple-600 border-purple-300 border-dashed'
                : (isBonus3 ? 'bg-amber-50 text-amber-600 border-amber-300 border-dashed' : 'bg-slate-50 text-slate-400 border-slate-200'));
        return `
            <div class="flex flex-col items-center gap-0.5">
                <div class="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-black transition ${cls}">
                    ${badgeIcon}
                </div>
                <span class="text-[9px] font-bold ${lit ? 'text-orange-600' : 'text-slate-400'}">วันที่ ${dayNum}</span>
            </div>
        `;
    }).join('');

    // 3-Step Daily Checklist
    const steps = [
        {
            key: 'vocab',
            done: !!hub.daily.vocabDone,
            emoji: '🎴',
            title: 'ฝึกคำศัพท์ 1 รอบ',
            sub: 'ท่องศัพท์ 5 คำ / สะกดคำ / จับคู่',
            btnText: 'ไปฝึก ➡️'
        },
        {
            key: 'math',
            done: !!hub.daily.mathDone,
            emoji: '🔢',
            title: 'ฝึกคณิตศาสตร์ 1 รอบ',
            sub: 'คิดเลขผสมคำตอบ / TD / Dungeon',
            btnText: 'ไปเล่น ➡️'
        },
        {
            key: 'quest',
            done: !!hub.daily.questDone,
            emoji: '📋',
            title: 'ทำภารกิจพ่อแม่ 1 อย่าง',
            sub: 'ส่งภารกิจในกระดานด้านล่าง',
            btnText: 'ดูเควส ⬇️'
        }
    ];

    const doneCount = steps.filter(s => s.done).length;
    const pct = Math.round((doneCount / 3) * 100);
    const canClaimChest = (!isParent && doneCount === 3 && !hub.daily.chestClaimed);

    const stepsHtml = steps.map(s => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl border-2 transition ${s.done ? 'bg-emerald-50/90 border-emerald-300' : 'bg-slate-50/80 border-slate-200'}">
            <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 border-2 ${s.done ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white border-slate-200'}">
                    ${s.done ? '✓' : s.emoji}
                </div>
                <div class="min-w-0">
                    <div class="text-xs font-black font-kids ${s.done ? 'text-emerald-900 line-through' : 'text-slate-800'} truncate">${s.title}</div>
                    <div class="text-[10px] font-bold ${s.done ? 'text-emerald-600' : 'text-slate-500'} truncate">${s.done ? 'ทำสำเร็จแล้ววันนี้! 🎉' : s.sub}</div>
                </div>
            </div>
            ${!isParent && !s.done ? `
                <button onclick="jumpToDailyStep('${s.key}')" class="shrink-0 bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] font-black px-2.5 py-1.5 rounded-xl border-2 border-indigo-700 shadow-[0_2px_0_0_#3730a3] active:translate-y-0.5 active:shadow-none transition font-kids">
                    ${s.btnText}
                </button>
            ` : `
                <span class="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full ${s.done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}">
                    ${s.done ? 'สำเร็จ' : 'รอทำ'}
                </span>
            `}
        </div>
    `).join('');

    // Wishlist Goal Card
    const rewardsArr = (typeof rewardsList !== 'undefined' && Array.isArray(rewardsList)) ? rewardsList : [];
    const pinnedReward = hub.wishlistRewardId ? rewardsArr.find(r => String(r.id) === String(hub.wishlistRewardId)) : null;

    let wishlistHtml = '';
    if (pinnedReward) {
        const cType = pinnedReward.currencyType || 'stars';
        const costVal = pinnedReward.cost !== undefined ? pinnedReward.cost : pinnedReward.stars;
        const icon = cType === 'trophies' ? '🏆' : '⭐';
        const unitLabel = cType === 'trophies' ? 'ถ้วยทอง' : 'ดาว';

        // สำหรับเด็กใช้ยอดปัจจุบันตรงๆ ส่วนผู้ปกครองแสดงเป้าหมายโดยไม่ต้องเดายอด
        const curVal = !isParent ? (cType === 'trophies' ? (typeof totalTrophies !== 'undefined' ? totalTrophies : 0) : (typeof totalStars !== 'undefined' ? totalStars : 0)) : null;
        const wishPct = curVal !== null && costVal > 0 ? Math.min(100, Math.round((curVal / costVal) * 100)) : 0;
        const remaining = curVal !== null ? Math.max(0, costVal - curVal) : null;
        const isReady = (remaining === 0);

        wishlistHtml = `
            <div class="bg-gradient-to-r from-pink-50 via-rose-50 to-amber-50 p-3.5 rounded-3xl border-3 ${isReady ? 'border-emerald-400 shadow-[0_4px_0_0_#34d399]' : 'border-pink-200 shadow-[0_4px_0_0_#fbcfe8]'}">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                    <span class="text-[11px] font-black text-pink-700 font-kids flex items-center gap-1">🎯 เป้าหมายรางวัลของ${targetChild}</span>
                    ${!isParent ? `<button onclick="switchMainTab('shop')" class="text-[10px] font-black ${isReady ? 'bg-emerald-500 text-white border-emerald-700 animate-bounce' : 'bg-white text-pink-700 border-pink-200'} px-2.5 py-0.5 rounded-full border-2 shadow-2xs font-kids">${isReady ? 'แลกเลย! 🎁' : 'เปลี่ยนเป้าหมาย'}</button>` : ''}
                </div>
                <div class="font-black text-sm text-slate-800 font-kids mb-1">${pinnedReward.name} <span class="text-xs text-amber-600">(${costVal} ${icon})</span></div>
                ${curVal !== null ? `
                    <div class="w-full bg-white h-3 rounded-full overflow-hidden border border-pink-200 mb-1.5">
                        <div class="h-full rounded-full transition-all duration-500 ${isReady ? 'bg-gradient-to-r from-emerald-400 to-green-500' : 'bg-gradient-to-r from-pink-400 to-amber-400'}" style="width: ${wishPct}%"></div>
                    </div>
                    <div class="flex justify-between items-center text-[10px] font-bold">
                        <span class="${isReady ? 'text-emerald-700 font-black' : 'text-pink-700'}">
                            ${isReady ? '🎉 เก็บครบแล้ว! ไปแลกรางวัลที่ร้านค้าได้เลย!' : `อีกแค่ ${remaining} ${unitLabel} ${icon} ก็จะได้รางวัลนี้แล้ว!`}
                        </span>
                        <span class="text-slate-600 font-kids">${curVal}/${costVal} ${icon}</span>
                    </div>
                ` : `<div class="text-[10px] font-bold text-slate-500">น้องปักหมุดรางวัลนี้เป็นเป้าหมายหลักอยู่ครับ</div>`}
            </div>
        `;
    } else if (!isParent) {
        wishlistHtml = `
            <button onclick="switchMainTab('shop')" class="w-full bg-gradient-to-r from-pink-50 to-amber-50 hover:from-pink-100 hover:to-amber-100 p-3 rounded-3xl border-2 border-dashed border-pink-300 flex items-center justify-between gap-2 transition text-left">
                <div class="flex items-center gap-2.5">
                    <span class="text-2xl">🎯</span>
                    <div>
                        <div class="text-xs font-black text-pink-900 font-kids">ยังไม่ได้ตั้งเป้าหมายรางวัลเลย!</div>
                        <div class="text-[10px] font-bold text-pink-600">แตะเพื่อไปกด "📌 ปักหมุด" รางวัลที่อยากได้ในร้านค้า</div>
                    </div>
                </div>
                <span class="text-xs font-black text-pink-700 bg-white px-2.5 py-1 rounded-xl border border-pink-200 shrink-0 font-kids">ไปร้านค้า ➡️</span>
            </button>
        `;
    }

    const parentSwitcherHtml = isParent ? `
        <div class="flex items-center justify-between bg-indigo-50 px-3 py-2 rounded-2xl border-2 border-indigo-200">
            <span class="text-xs font-black text-indigo-900 font-kids">📊 ความคืบหน้าประจำวันของลูก:</span>
            <div class="flex gap-1.5">
                <button onclick="switchParentHubPreview('พูน')" class="px-2.5 py-1 rounded-xl text-xs font-black transition ${parentHubPreviewChild === 'พูน' ? 'bg-sky-500 text-white shadow-2xs' : 'bg-white text-slate-600 border border-slate-200'}">👦 พูน</button>
                <button onclick="switchParentHubPreview('เพลิน')" class="px-2.5 py-1 rounded-xl text-xs font-black transition ${parentHubPreviewChild === 'เพลิน' ? 'bg-pink-500 text-white shadow-2xs' : 'bg-white text-slate-600 border border-slate-200'}">👧 เพลิน</button>
            </div>
        </div>
    ` : '';

    container.innerHTML = `
        ${parentSwitcherHtml}

        <!-- 1. Daily Streak & Freeze Ticket Card -->
        <div class="toy-card p-3.5 border-orange-200 bg-gradient-to-b from-amber-50/70 to-white">
            <div class="flex items-center justify-between gap-2 mb-2.5">
                <div class="flex items-center gap-2">
                    <span class="text-2xl ${activeToday ? 'bounce-anim' : ''}">🔥</span>
                    <div>
                        <div class="text-sm font-black text-slate-800 font-kids">ไฟต่อเนื่อง ${displayStreak} วัน</div>
                        <div class="text-[10px] font-bold text-orange-600">${nextBonusHint}</div>
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="bg-sky-100 text-sky-800 border border-sky-300 px-2 py-1 rounded-xl text-[10px] font-black font-kids" title="ตั๋วกันไฟดับอัตโนมัติเมื่อพลาด 1 วัน">
                        ❄️ ${hub.freezeTickets || 0}/3
                    </span>
                    ${!isParent && (hub.freezeTickets || 0) < 3 ? `
                        <button onclick="buyStreakFreezeTicket()" class="bg-sky-500 hover:bg-sky-600 text-white text-[10px] font-black px-2 py-1 rounded-xl border-2 border-sky-700 shadow-[0_2px_0_0_#0369a1] active:translate-y-0.5 active:shadow-none transition font-kids">
                            +ซื้อ (2🏆)
                        </button>
                    ` : ''}
                </div>
            </div>
            <div class="grid grid-cols-7 gap-1 pt-1">
                ${daysHtml}
            </div>
        </div>

        <!-- 2. Daily 3-Step Mission & Treasure Chest Card -->
        <div class="toy-card p-3.5 border-indigo-200">
            <div class="flex items-center justify-between mb-2">
                <div class="text-sm font-black text-indigo-950 font-kids flex items-center gap-1.5">
                    🗺️ ภารกิจประจำวัน (3 ขั้น)
                </div>
                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full font-kids ${doneCount === 3 ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-indigo-100 text-indigo-800 border border-indigo-200'}">
                    ${doneCount}/3 ขั้น
                </span>
            </div>

            <div class="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mb-3 border border-slate-200">
                <div class="bg-gradient-to-r from-indigo-400 via-purple-500 to-emerald-400 h-full rounded-full transition-all duration-500" style="width: ${pct}%"></div>
            </div>

            <div class="space-y-2 mb-3">
                ${stepsHtml}
            </div>

            ${hub.daily.chestClaimed ? `
                <div class="w-full bg-emerald-50 border-2 border-emerald-300 text-emerald-800 font-black text-xs py-2.5 px-3 rounded-2xl text-center font-kids">
                    🎉 เปิดกล่องสมบัติประจำวันเรียบร้อยแล้ว (+2 ⭐ +100 EXP)
                </div>
            ` : `
                <button onclick="claimDailyTreasureChest()" class="w-full py-2.5 px-3 rounded-2xl font-black text-xs font-kids transition flex items-center justify-center gap-2 ${canClaimChest ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 text-amber-950 border-3 border-amber-600 shadow-[0_4px_0_0_#b45309] animate-bounce active:translate-y-1 active:shadow-none' : 'bg-slate-100 text-slate-500 border-2 border-slate-200'}">
                    <span class="text-lg">🎁</span>
                    <span>${canClaimChest ? 'เปิดกล่องสมบัติประจำวัน! (+2 ⭐ +100 EXP)' : `ทำครบ 3 ขั้นเพื่อเปิดกล่องสมบัติ (+2 ⭐ +100 EXP)`}</span>
                </button>
            `}
        </div>

        <!-- 3. Wishlist Goal Tracker -->
        ${wishlistHtml}
    `;
}
