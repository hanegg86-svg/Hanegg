// ui-effects.js
// ==========================================
// --- PHASE 1: SOUND FX, CONFETTI, THEME & CARTOON DIALOGS ---
// ==========================================

class AppSoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = localStorage.getItem('app_sfx_muted') === 'true';
    }

    init() {
        if (this.muted) return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('app_sfx_muted', this.muted ? 'true' : 'false');
        this.updateButtonUI();
        if (!this.muted) this.playClick();
    }

    updateButtonUI() {
        const iconEl = document.getElementById('sfx-toggle-icon');
        const btnEl = document.getElementById('btn-sfx-toggle');
        if (iconEl) iconEl.innerText = this.muted ? '🔇' : '🔊';
        if (btnEl) {
            btnEl.title = this.muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์';
        }
    }

    playClick() {
        const ctx = this.init();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.055);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
    }

    playCorrect() {
        const ctx = this.init();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + i * 0.07);
            gain.gain.setValueAtTime(0.16, now + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.23);
        });
    }

    playWrong() {
        const ctx = this.init();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(150, now + 0.18);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    playStar() {
        const ctx = this.init();
        if (!ctx) return;
        const now = ctx.currentTime;
        [880, 1174.66, 1318.51].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.06);
            gain.gain.setValueAtTime(0.18, now + i * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.06);
            osc.stop(now + i * 0.06 + 0.3);
        });
    }

    playFanfare() {
        const ctx = this.init();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = [
            { f: 523.25, t: 0, d: 0.14 },
            { f: 659.25, t: 0.1, d: 0.14 },
            { f: 783.99, t: 0.2, d: 0.14 },
            { f: 1046.5, t: 0.32, d: 0.42 }
        ];
        notes.forEach(n => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(n.f, now + n.t);
            gain.gain.setValueAtTime(0.2, now + n.t);
            gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + n.t);
            osc.stop(now + n.t + n.d + 0.02);
        });
    }
}

window.AppSFX = new AppSoundEngine();

// --- CONFETTI CELEBRATION ENGINE (Zero External Dependencies) ---
function launchConfetti(durationMs = 2200) {
    const existing = document.getElementById('kid-confetti-canvas');
    if (existing) existing.remove();

    const canvas = document.createElement('canvas');
    canvas.id = 'kid-confetti-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const colors = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#a855f7', '#fb7185', '#f97316'];
    const pieces = [];
    const count = 75;

    for (let i = 0; i < count; i++) {
        pieces.push({
            x: Math.random() * canvas.width,
            y: -20 - Math.random() * canvas.height * 0.4,
            w: 7 + Math.random() * 7,
            h: 5 + Math.random() * 5,
            vx: (Math.random() - 0.5) * 4.5,
            vy: 2.5 + Math.random() * 4.2,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.22,
            color: colors[Math.floor(Math.random() * colors.length)],
            shape: Math.random() < 0.35 ? 'circle' : 'rect'
        });
    }

    const startTime = performance.now();
    function frame(now) {
        const elapsed = now - startTime;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const alpha = elapsed > durationMs - 500 ? Math.max(0, (durationMs - elapsed) / 500) : 1;
        ctx.globalAlpha = alpha;

        pieces.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.06;
            p.rot += p.vRot;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.shape === 'circle') {
                ctx.beginPath();
                ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            }
            ctx.restore();
        });

        if (elapsed < durationMs) {
            requestAnimationFrame(frame);
        } else {
            canvas.remove();
        }
    }
    requestAnimationFrame(frame);
}

// --- PERSONAL THEME SWITCHER (พูน / เพลิน / ผู้ปกครอง) ---
function applyUserTheme(userName, isParent) {
    const body = document.body;
    const header = document.getElementById('main-header');
    const heroBox = document.getElementById('hero-avatar-box');

    let theme = 'default';
    if (isParent) theme = 'parent';
    else if (userName === 'พูน') theme = 'poon';
    else if (userName === 'เพลิน') theme = 'ploern';

    body.setAttribute('data-theme', theme);

    if (header) {
        header.classList.remove(
            'from-pink-400', 'to-pink-500', 'border-pink-700', 'shadow-[0_4px_0_0_#be185d]',
            'from-sky-400', 'to-blue-500', 'border-blue-700', 'shadow-[0_4px_0_0_#1d4ed8]',
            'from-indigo-500', 'to-purple-600', 'border-indigo-800', 'shadow-[0_4px_0_0_#3730a3]'
        );
        if (theme === 'poon') {
            header.classList.add('from-sky-400', 'to-blue-500', 'border-blue-700', 'shadow-[0_4px_0_0_#1d4ed8]');
        } else if (theme === 'parent') {
            header.classList.add('from-indigo-500', 'to-purple-600', 'border-indigo-800', 'shadow-[0_4px_0_0_#3730a3]');
        } else {
            header.classList.add('from-pink-400', 'to-pink-500', 'border-pink-700', 'shadow-[0_4px_0_0_#be185d]');
        }
    }

    if (heroBox) {
        heroBox.classList.remove(
            'from-sky-50', 'via-indigo-50/50', 'to-pink-50/30', 'border-indigo-200',
            'from-sky-100', 'via-blue-50', 'to-amber-50', 'border-sky-300',
            'from-pink-100', 'via-rose-50', 'to-purple-50', 'border-pink-300',
            'from-indigo-100', 'via-slate-50', 'to-purple-50', 'border-indigo-300'
        );
        if (theme === 'poon') {
            heroBox.classList.add('from-sky-100', 'via-blue-50', 'to-amber-50', 'border-sky-300');
        } else if (theme === 'ploern') {
            heroBox.classList.add('from-pink-100', 'via-rose-50', 'to-purple-50', 'border-pink-300');
        } else {
            heroBox.classList.add('from-indigo-100', 'via-slate-50', 'to-purple-50', 'border-indigo-300');
        }
    }
}

// --- CARTOON CUSTOM ALERT & CONFIRM DIALOGS ---
let kidDialogQueue = [];
let isKidDialogOpen = false;

function detectDialogStyle(message, explicitType) {
    if (explicitType) return explicitType;
    const text = String(message || '');
    if (/[🎉🌟⭐🏆]|สำเร็จ|เก่งมาก|สุดยอด|ยินดีด้วย/.test(text)) return 'success';
    if (/[🛑❌💀💥]|ไม่ถูกต้อง|ไม่พอ|ผิด|พ่ายแพ้|ไม่สามารถ|ข้อผิดพลาด/.test(text)) return 'error';
    if (/[⚠️💡🚪]|กรุณา|เตือน|โควต้า/.test(text)) return 'warn';
    return 'info';
}

function getDialogTheme(type) {
    switch (type) {
        case 'success':
            return {
                emoji: '🎉',
                title: 'เยี่ยมมากเลย!',
                border: 'border-emerald-400',
                headerBg: 'bg-emerald-50',
                titleColor: 'text-emerald-800',
                okBtn: 'bg-emerald-500 hover:bg-emerald-600 border-emerald-700 shadow-[0_4px_0_0_#047857]'
            };
        case 'error':
            return {
                emoji: '😅',
                title: 'อุ๊ปส์! แจ้งเตือน',
                border: 'border-rose-400',
                headerBg: 'bg-rose-50',
                titleColor: 'text-rose-800',
                okBtn: 'bg-rose-500 hover:bg-rose-600 border-rose-700 shadow-[0_4px_0_0_#be123c]'
            };
        case 'warn':
            return {
                emoji: '💡',
                title: 'คำแนะนำ',
                border: 'border-amber-400',
                headerBg: 'bg-amber-50',
                titleColor: 'text-amber-900',
                okBtn: 'bg-amber-500 hover:bg-amber-600 border-amber-700 shadow-[0_4px_0_0_#b45309]'
            };
        default:
            return {
                emoji: '🎈',
                title: 'ข้อความจากระบบ',
                border: 'border-indigo-300',
                headerBg: 'bg-indigo-50',
                titleColor: 'text-indigo-900',
                okBtn: 'bg-indigo-500 hover:bg-indigo-600 border-indigo-700 shadow-[0_4px_0_0_#4338ca]'
            };
    }
}

function showKidAlert(message, options = {}) {
    return new Promise((resolve) => {
        kidDialogQueue.push({ mode: 'alert', message, options, resolve });
        processKidDialogQueue();
    });
}

function showKidConfirm(message, onConfirm, options = {}) {
    return new Promise((resolve) => {
        kidDialogQueue.push({
            mode: 'confirm',
            message,
            options,
            resolve: (confirmed) => {
                if (confirmed && typeof onConfirm === 'function') onConfirm();
                resolve(confirmed);
            }
        });
        processKidDialogQueue();
    });
}

function processKidDialogQueue() {
    if (isKidDialogOpen || kidDialogQueue.length === 0) return;

    const modal = document.getElementById('kid-dialog-modal');
    if (!modal) {
        // Fallback if modal container is missing
        const item = kidDialogQueue.shift();
        if (item.mode === 'confirm') item.resolve(window.confirm(item.message));
        else { window.alert(item.message); item.resolve(true); }
        processKidDialogQueue();
        return;
    }

    isKidDialogOpen = true;
    const item = kidDialogQueue.shift();
    const type = detectDialogStyle(item.message, item.options.type);
    const theme = getDialogTheme(type);

    const card = document.getElementById('kid-dialog-card');
    const header = document.getElementById('kid-dialog-header');
    const emojiEl = document.getElementById('kid-dialog-emoji');
    const titleEl = document.getElementById('kid-dialog-title');
    const msgEl = document.getElementById('kid-dialog-message');
    const okBtn = document.getElementById('kid-dialog-ok');
    const cancelBtn = document.getElementById('kid-dialog-cancel');

    if (card) card.className = `bg-white w-full max-w-xs sm:max-w-sm rounded-3xl overflow-hidden shadow-2xl border-4 ${theme.border} kid-pop-in`;
    if (header) header.className = `${theme.headerBg} px-5 pt-5 pb-3 text-center`;
    if (emojiEl) emojiEl.innerText = item.options.emoji || theme.emoji;
    if (titleEl) {
        titleEl.innerText = item.options.title || (item.mode === 'confirm' ? 'ยืนยันทำรายการ?' : theme.title);
        titleEl.className = `text-base font-black font-kids ${theme.titleColor}`;
    }
    if (msgEl) msgEl.innerText = String(item.message || '');

    if (okBtn) {
        okBtn.innerText = item.options.okText || (item.mode === 'confirm' ? 'ตกลงเลย! ✨' : 'รับทราบ! 👍');
        okBtn.className = `flex-1 py-2.5 px-4 rounded-2xl text-white font-black text-sm border-2 transition-all active:translate-y-1 active:shadow-none font-kids ${theme.okBtn}`;
    }

    if (cancelBtn) {
        if (item.mode === 'confirm') {
            cancelBtn.classList.remove('hidden');
            cancelBtn.innerText = item.options.cancelText || 'ยกเลิก';
        } else {
            cancelBtn.classList.add('hidden');
        }
    }

    // Play sound & optional confetti
    if (item.mode === 'alert') {
        if (type === 'success') {
            window.AppSFX.playCorrect();
            if (item.options.confetti || /🎉|สุดยอด|ยินดีด้วย/.test(String(item.message))) {
                launchConfetti(1600);
            }
        } else if (type === 'error') {
            window.AppSFX.playWrong();
        } else {
            window.AppSFX.playClick();
        }
    } else {
        window.AppSFX.playClick();
    }

    const closeWith = (result) => {
        modal.classList.add('hidden');
        isKidDialogOpen = false;
        item.resolve(result);
        setTimeout(processKidDialogQueue, 60);
    };

    okBtn.onclick = () => {
        window.AppSFX.playClick();
        closeWith(true);
    };
    cancelBtn.onclick = () => {
        window.AppSFX.playClick();
        closeWith(false);
    };

    modal.classList.remove('hidden');
}

// Initialize sound button UI & subtle button click SFX
window.addEventListener('DOMContentLoaded', () => {
    window.AppSFX.updateButtonUI();
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.id === 'btn-sfx-toggle' || btn.id === 'kid-dialog-ok' || btn.id === 'kid-dialog-cancel') return;
        if (btn.classList.contains('farm-tool-btn') || btn.closest('#farm-plots-grid')) return;
        window.AppSFX.playClick();
    }, { passive: true });
});
