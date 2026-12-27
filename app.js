/* ==========================================================================
   MOTII.NET Premium JavaScript Code (Mobile-Optimized)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const isMobileViewport = () => window.matchMedia('(max-width: 768px)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // DOM Elements
    const header = document.querySelector('.header');
    const navLogo = document.getElementById('nav-logo');
    const navLinks = document.querySelectorAll('.nav-link');
    const drawerLinks = document.querySelectorAll('.drawer-link');
    const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    const mobileDrawerClose = document.getElementById('mobile-drawer-close');

    // Copy IP Buttons
    const btnCopyIpNav = document.getElementById('btn-copy-ip-nav');
    const btnCopyIpHero = document.getElementById('btn-copy-ip-hero');
    const btnCopyIpDrawer = document.getElementById('btn-copy-ip-drawer');
    const toast = document.getElementById('toast');

    // Live Stats Elements (only present on index.html)
    const heroStatusBadge = document.getElementById('hero-status-badge');
    const statusBadgeText = document.getElementById('status-badge-text');
    const heroOnlineCount = document.getElementById('hero-online-count');
    const statusRing = document.getElementById('status-ring');
    const statusTextLarge = document.getElementById('status-text-large');
    const statusVersion = document.getElementById('status-version');
    const statusPlayers = document.getElementById('status-players');
    const statusPing = document.getElementById('status-ping');
    const hasStatusWidget = Boolean(heroStatusBadge || statusRing);

    // Leaderboard Elements (only present on leaderboard.html)
    const leaderboardBody = document.getElementById('leaderboard-body');
    const leaderboardSearchInput = document.getElementById('leaderboard-search-input');
    const thRatingType = document.getElementById('th-rating-type');
    const thMidType = document.getElementById('th-mid-type');
    const thExtraType = document.getElementById('th-extra-type');
    const currentKitTitle = document.getElementById('current-kit-title');
    const kitTabs = document.querySelectorAll('.kit-tab');
    const loadMoreWrap = document.getElementById('leaderboard-load-more-wrap');
    const btnLoadMore = document.getElementById('btn-load-more');
    const isLeaderboardPage = Boolean(leaderboardBody);

    const SERVER_IP = 'motii.net';

    // 1 & 2. Passive, rAF-throttled Sticky Header + Active Section Highlighting
    const trackedSections = isLeaderboardPage
        ? []
        : Array.from(document.querySelectorAll('section[id]'));
    let scrollTicking = false;

    const handleScroll = () => {
        scrollTicking = false;
        const scrollY = window.scrollY;

        if (header) {
            if (scrollY > 50) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        }

        if (trackedSections.length > 0 && navLinks.length > 0) {
            let current = '';
            for (let i = 0; i < trackedSections.length; i++) {
                const section = trackedSections[i];
                if (scrollY >= (section.offsetTop - 150)) {
                    current = section.id;
                }
            }
            let targetHref = current ? `/#${current}` : '';
            if (current === 'victorydances') {
                targetHref = '/#cosmetics';
            }
            navLinks.forEach(link => {
                const href = link.getAttribute('href') || '';
                if (href === targetHref || (current && href === `#${current}`)) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });
        }
    };

    if (navLogo && !isLeaderboardPage) {
        navLogo.addEventListener('click', (event) => {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
            if (location.pathname !== '/' || location.hash) {
                history.replaceState(null, '', '/' + location.search);
            }
        });
    }

    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            scrollTicking = true;
            window.requestAnimationFrame(handleScroll);
        }
    }, { passive: true });

    // 3. Mobile Navigation Drawer
    if (mobileMenuToggle && mobileDrawer) {
        mobileMenuToggle.addEventListener('click', () => {
            mobileDrawer.classList.add('open');
        });
    }

    const closeDrawer = () => {
        if (mobileDrawer) mobileDrawer.classList.remove('open');
    };

    if (mobileDrawerClose) {
        mobileDrawerClose.addEventListener('click', closeDrawer);
    }

    drawerLinks.forEach(link => {
        link.addEventListener('click', closeDrawer);
    });

    // 4. Clipboard copy function with Toast notification
    const copyIPAddress = () => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(SERVER_IP).then(() => {
            if (toast) {
                toast.classList.add('show');
                setTimeout(() => {
                    toast.classList.remove('show');
                }, 3000);
            }
        }).catch(err => {
            console.error('IPアドレスのコピーに失敗しました: ', err);
        });
    };

    if (btnCopyIpNav) btnCopyIpNav.addEventListener('click', copyIPAddress);
    if (btnCopyIpHero) btnCopyIpHero.addEventListener('click', copyIPAddress);
    if (btnCopyIpDrawer) btnCopyIpDrawer.addEventListener('click', copyIPAddress);

    // 5. Fetch Minecraft Server Status (only when status elements exist on page)
    const animateCount = (element, target) => {
        if (!element) return;
        if (target === 0) {
            element.textContent = '0';
            return;
        }
        let current = 0;
        const duration = 1000;
        const stepTime = Math.max(Math.floor(duration / target), 16);

        const timer = setInterval(() => {
            current += Math.ceil(target / 35);
            if (current >= target) {
                element.textContent = target;
                clearInterval(timer);
            } else {
                element.textContent = current;
            }
        }, stepTime);
    };

    const handleOffline = () => {
        if (heroStatusBadge) heroStatusBadge.classList.remove('online');
        if (statusBadgeText) statusBadgeText.textContent = 'オフライン';
        if (statusRing) statusRing.className = 'indicator-ring offline';
        if (statusTextLarge) {
            statusTextLarge.textContent = 'OFFLINE';
            statusTextLarge.style.color = '#ff4b4b';
        }
        if (statusPlayers) statusPlayers.textContent = '0 / 0';
        if (statusPing) statusPing.textContent = '-- ms';
    };

    const updateServerStatus = () => {
        if (!hasStatusWidget) return;
        const startTime = Date.now();
        fetch(`https://api.mcstatus.io/v2/status/java/${SERVER_IP}`)
            .then(res => res.json())
            .then(data => {
                const pingTime = Date.now() - startTime;
                if (data && data.online) {
                    const onlineNum = (data.players && typeof data.players.online === 'number') ? data.players.online : 0;
                    const maxNum = (data.players && typeof data.players.max === 'number') ? data.players.max : 0;

                    if (heroStatusBadge) heroStatusBadge.classList.add('online');
                    if (statusBadgeText) statusBadgeText.textContent = `${onlineNum} 人がオンライン`;
                    if (heroOnlineCount) animateCount(heroOnlineCount, onlineNum);

                    if (statusRing) statusRing.className = 'indicator-ring online';
                    if (statusTextLarge) {
                        statusTextLarge.textContent = 'ONLINE';
                        statusTextLarge.style.color = 'var(--success-color)';
                    }

                    let verName = '1.21.11';
                    if (data.version && data.version.name_clean) {
                        verName = data.version.name_clean;
                    }
                    if (statusVersion) statusVersion.textContent = verName;
                    if (statusPlayers) statusPlayers.textContent = `${onlineNum} / ${maxNum}`;
                    if (statusPing) statusPing.textContent = `${pingTime} ms`;
                } else {
                    handleOffline();
                }
            })
            .catch(err => {
                console.error('ステータスAPIの取得エラー:', err);
                handleOffline();
            });
    };

    if (hasStatusWidget) {
        updateServerStatus();
        setInterval(updateServerStatus, 60000);
    }

    // 6. Lightweight Fixed-Pool Seasonal Effect (Snow / Sakura) + Live Admin Site Config Bridge
    const snowContainer = document.getElementById('snow-container');
    const SNOW_PREF_KEY = 'motii_snow_enabled';
    let userSnowPref = null;
    try {
        const rawPref = localStorage.getItem(SNOW_PREF_KEY);
        if (rawPref === '0') userSnowPref = false;
        else if (rawPref === '1') userSnowPref = true;
    } catch (_) {}

    let snowEnabled = userSnowPref !== null ? userSnowPref : true;
    let currentSiteTheme = 'snow';
    let currentSnowIntensity = 'normal';
    let snowToggleBtn = null;

    const getFlakeCount = (intensity) => {
        const mobile = isMobileViewport();
        if (isLeaderboardPage) {
            if (mobile) return 0;
            return intensity === 'light' ? 12 : (intensity === 'heavy' ? 32 : 22);
        }
        if (mobile) {
            return intensity === 'light' ? 10 : (intensity === 'heavy' ? 24 : 18);
        }
        return intensity === 'light' ? 26 : (intensity === 'heavy' ? 78 : 52);
    };

    const buildSeasonalParticles = (theme, intensity, forceRebuild = false) => {
        if (!snowContainer || prefersReducedMotion) return;
        const total = getFlakeCount(intensity);
        if (total <= 0) {
            snowContainer.innerHTML = '';
            return;
        }
        if (!forceRebuild && snowContainer.childElementCount > 0) return;
        snowContainer.innerHTML = '';

        const isSakura = theme === 'sakura';
        const glyphs = ['❄', '❅', '❆', '✻'];
        const frag = document.createDocumentFragment();
        for (let i = 0; i < total; i++) {
            const flake = document.createElement('span');
            const layerRoll = Math.random();
            const isNear = layerRoll > 0.72;
            const isFar = layerRoll < 0.32;
            const depthCls = isNear ? 'snow-near' : (isFar ? 'snow-far' : 'snow-mid');

            if (isSakura) {
                flake.className = `snow-particle sakura-petal-live ${depthCls}`;
                const size = isNear ? (9 + Math.random() * 5) : (isFar ? (5 + Math.random() * 3) : (7 + Math.random() * 4));
                flake.style.width = `${size.toFixed(1)}px`;
                flake.style.height = `${size.toFixed(1)}px`;
            } else if (i % 3 === 0) {
                flake.className = `snow-particle snow-crystal ${depthCls}`;
                flake.textContent = glyphs[i % glyphs.length];
                const fontSize = isNear ? (13 + Math.random() * 6) : (isFar ? (8 + Math.random() * 3) : (10 + Math.random() * 4));
                flake.style.fontSize = `${fontSize.toFixed(1)}px`;
            } else {
                flake.className = `snow-particle snow-dot ${depthCls}`;
                const size = isNear ? (7 + Math.random() * 4) : (isFar ? (3 + Math.random() * 2.5) : (4.5 + Math.random() * 3));
                flake.style.width = `${size.toFixed(1)}px`;
                flake.style.height = `${size.toFixed(1)}px`;
            }

            const leftPct = Math.random() * 100;
            const duration = isNear ? (7 + Math.random() * 4) : (isFar ? (14 + Math.random() * 7) : (10 + Math.random() * 5));
            const negDelay = -(Math.random() * duration);
            const swayDir = Math.random() < 0.5 ? -1 : 1;
            const swayA = swayDir * (14 + Math.random() * 26);
            const swayB = -swayA * (0.65 + Math.random() * 0.55);
            const driftEnd = swayDir * (10 + Math.random() * 36);
            const spinEnd = (isSakura || i % 3 === 0) ? (swayDir * (180 + Math.random() * 220)) : 0;

            flake.style.left = `${leftPct.toFixed(2)}%`;
            flake.style.animationDuration = `${duration.toFixed(2)}s`;
            flake.style.animationDelay = `${negDelay.toFixed(2)}s`;
            flake.style.setProperty('--sway-a', `${swayA.toFixed(1)}px`);
            flake.style.setProperty('--sway-b', `${swayB.toFixed(1)}px`);
            flake.style.setProperty('--drift-end', `${driftEnd.toFixed(1)}px`);
            flake.style.setProperty('--spin-end', `${spinEnd.toFixed(0)}deg`);
            frag.appendChild(flake);
        }
        snowContainer.appendChild(frag);
    };

    const applySnowState = (enabled) => {
        snowEnabled = enabled;
        if (snowContainer) {
            if (enabled) {
                buildSeasonalParticles(currentSiteTheme, currentSnowIntensity, false);
                snowContainer.classList.remove('snow-paused');
            } else {
                snowContainer.classList.add('snow-paused');
            }
        }
        if (snowToggleBtn) {
            snowToggleBtn.classList.toggle('is-off', !enabled);
            snowToggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
            snowToggleBtn.title = enabled ? 'エフェクトをOFFにする' : 'エフェクトをONにする';
        }
    };

    if (snowContainer && !prefersReducedMotion && getFlakeCount(currentSnowIntensity) > 0) {
        snowToggleBtn = document.createElement('button');
        snowToggleBtn.type = 'button';
        snowToggleBtn.id = 'snow-toggle-btn';
        snowToggleBtn.className = 'snow-toggle-btn';
        snowToggleBtn.setAttribute('aria-label', '季節エフェクト切替');
        snowToggleBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/><polyline points="9 4 12 7 15 4"/><polyline points="9 20 12 17 15 20"/><polyline points="4 9 7 12 4 15"/><polyline points="20 9 17 12 20 15"/></svg>';
        snowToggleBtn.addEventListener('click', () => {
            const next = !snowEnabled;
            userSnowPref = next;
            applySnowState(next);
            try {
                localStorage.setItem(SNOW_PREF_KEY, next ? '1' : '0');
            } catch (_) {}
        });
        document.body.appendChild(snowToggleBtn);
        applySnowState(snowEnabled);
    }

    // Apply live theme / announcement / maintenance settings managed via /motiadmin/
    const applyLiveSiteConfig = (cfg) => {
        if (!cfg || typeof cfg !== 'object') return;
        const theme = ['snow', 'sakura', 'dark-winter'].includes(cfg.theme) ? cfg.theme : 'snow';
        const intensity = ['light', 'normal', 'heavy'].includes(cfg.snow_intensity) ? cfg.snow_intensity : 'normal';
        const themeChanged = theme !== currentSiteTheme;
        const intensityChanged = intensity !== currentSnowIntensity;

        currentSiteTheme = theme;
        currentSnowIntensity = intensity;

        if (theme === 'snow') {
            document.documentElement.removeAttribute('data-theme');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
        }

        const adminSnowOn = cfg.snow_enabled !== false;
        const effectiveSnowOn = userSnowPref !== null ? (adminSnowOn && userSnowPref) : adminSnowOn;
        if (themeChanged || intensityChanged) {
            buildSeasonalParticles(theme, intensity, true);
        }
        applySnowState(effectiveSnowOn);

        // Announcement Banner
        const existingBanner = document.getElementById('site-announcement-bar');
        if (existingBanner) existingBanner.remove();
        if (cfg.announcement_enabled && cfg.announcement_text && String(cfg.announcement_text).trim()) {
            const dismissKey = `motii_ann_dismissed_${String(cfg.announcement_text).slice(0, 48)}`;
            let dismissed = false;
            try { dismissed = sessionStorage.getItem(dismissKey) === '1'; } catch (_) {}
            if (!dismissed) {
                const styleCls = ['winter', 'info', 'event', 'warning'].includes(cfg.announcement_style)
                    ? cfg.announcement_style : 'winter';
                const bar = document.createElement('div');
                bar.id = 'site-announcement-bar';
                bar.className = `site-announcement-bar style-${styleCls}`;
                const msgSpan = document.createElement('span');
                msgSpan.className = 'site-announcement-text';
                msgSpan.textContent = String(cfg.announcement_text);
                const closeBtn = document.createElement('button');
                closeBtn.type = 'button';
                closeBtn.className = 'site-announcement-close';
                closeBtn.setAttribute('aria-label', 'お知らせを閉じる');
                closeBtn.textContent = '×';
                closeBtn.addEventListener('click', () => {
                    bar.remove();
                    try { sessionStorage.setItem(dismissKey, '1'); } catch (_) {}
                });
                bar.appendChild(msgSpan);
                bar.appendChild(closeBtn);
                document.body.appendChild(bar);
            }
        }

        // Maintenance Overlay
        const existingMaint = document.getElementById('site-maintenance-overlay');
        if (existingMaint) existingMaint.remove();
        if (cfg.maintenance_enabled) {
            const ov = document.createElement('div');
            ov.id = 'site-maintenance-overlay';
            ov.className = 'site-maintenance-overlay';
            const card = document.createElement('div');
            card.className = 'site-maintenance-card';
            const titleEl = document.createElement('h2');
            titleEl.textContent = String(cfg.maintenance_title || 'メンテナンス中');
            const msgEl = document.createElement('p');
            msgEl.textContent = String(cfg.maintenance_message || '現在サーバーの調整作業を行っています。再開までしばらくお待ちください。');
            const linkEl = document.createElement('a');
            linkEl.href = 'https://discord.gg/T3nsMNWyzA';
            linkEl.target = '_blank';
            linkEl.rel = 'noopener noreferrer';
            linkEl.className = 'btn btn-discord-nav';
            linkEl.innerHTML = '<i class="fa-brands fa-discord"></i> Discordで最新状況を確認';
            card.appendChild(titleEl);
            card.appendChild(msgEl);
            card.appendChild(linkEl);
            ov.appendChild(card);
            document.body.appendChild(ov);
        }
    };

    fetch('https://admin-api.motii.net/api/public/site-config', { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .then(cfg => { if (cfg) applyLiveSiteConfig(cfg); })
        .catch(() => {});

    // 6b. Privacy-friendly, non-blocking page view telemetry beacon (zero preflight, excludes /motiadmin)
    if (!location.pathname.startsWith('/motiadmin')) {
        try {
            const params = new URLSearchParams(location.search || '');
            const w = window.innerWidth || 1024;
            const screenType = w <= 768 ? 'mobile' : (w <= 1024 ? 'tablet' : 'desktop');
            const payload = JSON.stringify({
                path: location.pathname || '/',
                referrer: document.referrer || '',
                utm_source: params.get('utm_source') || '',
                screen: screenType,
                lang: navigator.language || '',
            });
            fetch('https://admin-api.motii.net/api/public/track', {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                body: payload,
                keepalive: true,
            }).catch(() => {});
        } catch (_) {}
    }

    // 7. Pause offscreen cosmetic videos on index.html to save mobile GPU/battery
    const cosmeticVideos = document.querySelectorAll('.cosmetic-video');
    if (cosmeticVideos.length > 0 && 'IntersectionObserver' in window) {
        const videoObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                const vid = entry.target;
                if (entry.isIntersecting) {
                    const p = vid.play();
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                } else {
                    vid.pause();
                }
            });
        }, { rootMargin: '120px 0px' });

        cosmeticVideos.forEach(vid => videoObserver.observe(vid));
    }

    // 8. Real-time Firebase Leaderboard (Paginated, Lazy-Loaded & Mobile-Optimized)
    let allPlayers = [];
    let currentFilteredPlayers = [];
    let renderedCount = 0;
    let currentKit = 'global';

    const getPageSize = () => (isMobileViewport() ? 25 : 50);

    const escapeHtml = (str) => String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const isLikelyBot = (name) => {
        if (!name) return false;
        const lower = String(name).trim().toLowerCase();
        return lower.startsWith('normalbot')
            || lower.startsWith('hardbot')
            || lower.startsWith('extrabot')
            || lower.startsWith('hacksbot')
            || lower.startsWith('normal_')
            || lower.startsWith('hard_')
            || lower.startsWith('extra_')
            || lower.startsWith('hacks_')
            || lower.startsWith('cit-')
            || lower === 'normal'
            || lower === 'hard'
            || lower === 'extra'
            || lower === 'hacks';
    };

    const debounce = (fn, waitMs) => {
        let timerId = null;
        return (...args) => {
            if (timerId !== null) clearTimeout(timerId);
            timerId = setTimeout(() => {
                timerId = null;
                fn(...args);
            }, waitMs);
        };
    };

    const TIER_META = {
        HT1: { order: 10, points: 50, cls: 'tier-ht1' },
        LT1: { order: 9,  points: 36, cls: 'tier-lt1' },
        HT2: { order: 8,  points: 24, cls: 'tier-ht2' },
        LT2: { order: 7,  points: 16, cls: 'tier-lt2' },
        HT3: { order: 6,  points: 10, cls: 'tier-ht3' },
        LT3: { order: 5,  points: 6,  cls: 'tier-lt3' },
        HT4: { order: 4,  points: 4,  cls: 'tier-ht4' },
        LT4: { order: 3,  points: 3,  cls: 'tier-lt4' },
        HT5: { order: 2,  points: 2,  cls: 'tier-ht5' },
        LT5: { order: 1,  points: 1,  cls: 'tier-lt5' }
    };

    const getTierMeta = (code) => {
        if (!code) return null;
        return TIER_META[String(code).trim().toUpperCase()] || null;
    };

    const renderTierBadge = (code, extraSub = '') => {
        const meta = getTierMeta(code);
        if (!meta) {
            return `<span class="tier-badge tier-unranked">未認定</span>`;
        }
        const safeCode = escapeHtml(String(code).toUpperCase());
        const subHtml = extraSub ? `<div class="tier-sub-meta">${extraSub}</div>` : '';
        return `<span class="tier-badge ${meta.cls}">${safeCode}</span>${subHtml}`;
    };

    const renderEarnedKitChips = (tiersObj) => {
        if (!tiersObj || typeof tiersObj !== 'object') return '';
        const entries = Object.entries(tiersObj)
            .filter(([, v]) => v && v.tier && getTierMeta(v.tier))
            .sort((a, b) => {
                const oa = getTierMeta(a[1].tier).order;
                const ob = getTierMeta(b[1].tier).order;
                if (ob !== oa) return ob - oa;
                return (Number(b[1].rp) || 0) - (Number(a[1].rp) || 0);
            });
        if (entries.length === 0) return '';
        const visible = entries.slice(0, 4).map(([kitName, info]) => {
            const code = String(info.tier).toUpperCase();
            const meta = getTierMeta(code);
            return `<span class="tier-mini-chip ${meta.cls}">${escapeHtml(kitName)} <b>${escapeHtml(code)}</b></span>`;
        }).join('');
        const more = entries.length > 4 ? `<span class="tier-mini-more">+${entries.length - 4}</span>` : '';
        return `<div class="tier-chips-row">${visible}${more}</div>`;
    };

    function buildRowElement(p, rank, useLightMobileAvatar) {
        let rankClass = 'rank-normal';
        let rankDisplay = `<span class="rank-badge">${rank}</span>`;

        if (rank === 1) {
            rankClass = 'rank-1';
            rankDisplay = '<span class="rank-badge">🥇</span>';
        } else if (rank === 2) {
            rankClass = 'rank-2';
            rankDisplay = '<span class="rank-badge">🥈</span>';
        } else if (rank === 3) {
            rankClass = 'rank-3';
            rankDisplay = '<span class="rank-badge">🥉</span>';
        }

        const tr = document.createElement('tr');
        tr.className = rankClass;

        const safeName = escapeHtml(p.username);
        const encName = encodeURIComponent(p.username);
        const cravatarUrl = `https://cravatar.eu/helmavatar/${encName}/48.png`;
        const primaryAvatarUrl = useLightMobileAvatar
            ? cravatarUrl
            : `https://render.crafty.gg/3d/bust/${encName}?width=64&height=64&shadow=false`;
        const imgSize = useLightMobileAvatar ? 34 : 48;
        const avatarClass = useLightMobileAvatar ? 'player-avatar' : 'player-avatar-3d';
        const onErrorAttr = useLightMobileAvatar
            ? `onerror="this.onerror=null;this.src='assets/logo.png';"`
            : `onerror="this.onerror=null;this.src='${cravatarUrl}';this.className='player-avatar';"`;

        if (p.mode === 'global') {
            const titleHtml = p.combatTitle
                ? `<div class="player-combat-title">${escapeHtml(p.combatTitle)}</div>`
                : '';
            const chipsHtml = renderEarnedKitChips(p.tiers);
            const highestKitSub = p.highestTierKit ? escapeHtml(p.highestTierKit) : '';
            tr.innerHTML = `
                <td>${rankDisplay}</td>
                <td>
                    <div class="player-info-cell">
                        <img class="${avatarClass}" src="${primaryAvatarUrl}" alt="${safeName}" width="${imgSize}" height="${imgSize}" loading="lazy" decoding="async" ${onErrorAttr}>
                        <div class="player-name-stack">
                            <span class="player-name">${safeName}</span>
                            ${titleHtml}
                            ${chipsHtml}
                        </div>
                    </div>
                </td>
                <td><span class="player-tier-pts">${Number(p.tierPoints) || 0} <small>Pt</small></span></td>
                <td>${renderTierBadge(p.highestTier, highestKitSub)}</td>
                <td><span class="stat-wl-text">${Number(p.wins) || 0}勝 <small>/ ${Number(p.kills) || 0}キル</small></span></td>
            `;
        } else {
            let subDetail = '';
            if (p.manual) {
                subDetail = '認定ティア';
            } else if (p.inPromo) {
                subDetail = `昇格戦中 (${p.promoWins}勝-${p.promoLosses}敗)`;
            } else {
                subDetail = `${Number(p.rp) || 0} / 100 RP`;
            }
            const totalGames = (Number(p.wins) || 0) + (Number(p.losses) || 0);
            const wr = totalGames > 0 ? Math.round(((Number(p.wins) || 0) / totalGames) * 100) : null;
            const wrHtml = wr !== null ? `<div class="tier-sub-meta">勝率 ${wr}%</div>` : '';

            tr.innerHTML = `
                <td>${rankDisplay}</td>
                <td>
                    <div class="player-info-cell">
                        <img class="${avatarClass}" src="${primaryAvatarUrl}" alt="${safeName}" width="${imgSize}" height="${imgSize}" loading="lazy" decoding="async" ${onErrorAttr}>
                        <span class="player-name">${safeName}</span>
                    </div>
                </td>
                <td>${renderTierBadge(p.tier, subDetail)}</td>
                <td><span class="player-tier-pts">+${Number(p.points) || 0} <small>Pt</small></span></td>
                <td><span class="stat-wl-text">${Number(p.wins) || 0}勝 - ${Number(p.losses) || 0}敗</span>${wrHtml}</td>
            `;
        }
        return tr;
    }

    function updateLoadMoreButton() {
        if (!loadMoreWrap || !btnLoadMore) return;
        const remaining = currentFilteredPlayers.length - renderedCount;
        if (remaining > 0) {
            const nextBatch = Math.min(remaining, getPageSize());
            btnLoadMore.innerHTML = `<i class="fa-solid fa-angles-down"></i> さらに表示 (+${nextBatch}人 / 残り${remaining}人)`;
            loadMoreWrap.style.display = 'block';
        } else {
            loadMoreWrap.style.display = 'none';
        }
    }

    function appendNextLeaderboardPage() {
        if (!leaderboardBody) return;
        const pageSize = getPageSize();
        const start = renderedCount;
        const end = Math.min(currentFilteredPlayers.length, start + pageSize);
        if (start >= end) {
            updateLoadMoreButton();
            return;
        }

        const useLightMobileAvatar = isMobileViewport();
        const fragment = document.createDocumentFragment();
        for (let i = start; i < end; i++) {
            fragment.appendChild(buildRowElement(currentFilteredPlayers[i], i + 1, useLightMobileAvatar));
        }
        leaderboardBody.appendChild(fragment);
        renderedCount = end;
        updateLoadMoreButton();
    }

    function renderLeaderboard(players) {
        if (!leaderboardBody) return;
        leaderboardBody.innerHTML = '';
        currentFilteredPlayers = players;
        renderedCount = 0;

        if (players.length === 0) {
            leaderboardBody.innerHTML = `
                <tr>
                    <td colspan="5" class="leaderboard-empty">プレイヤーデータが見つかりませんでした。</td>
                </tr>
            `;
            updateLoadMoreButton();
            return;
        }

        appendNextLeaderboardPage();
    }

    function showLeaderboardError(message) {
        if (!leaderboardBody) return;
        leaderboardBody.innerHTML = `
            <tr>
                <td colspan="5" class="leaderboard-empty">${message}</td>
            </tr>
        `;
        if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    }

    function updateLeaderboardDisplay() {
        if (!leaderboardBody) return;

        const searchQuery = leaderboardSearchInput ? leaderboardSearchInput.value.trim().toLowerCase() : '';
        let filteredPlayers = [];

        if (currentKit === 'global') {
            if (thRatingType) thRatingType.innerText = '総合 Tier Pt';
            if (thMidType) thMidType.innerText = '最高ティア';
            if (thExtraType) thExtraType.innerText = '勝利 / キル';

            filteredPlayers = allPlayers.map(p => {
                const meta = getTierMeta(p.highestTier);
                return {
                    mode: 'global',
                    username: p.username,
                    shortId: p.shortId,
                    tierPoints: Number(p.tierPoints) || 0,
                    highestTier: p.highestTier || '',
                    highestTierKit: p.highestTierKit || '',
                    highestRankOrder: meta ? meta.order : 0,
                    combatTitle: p.combatTitle || '',
                    tiers: p.tiers || {},
                    wins: Number(p.wins) || 0,
                    kills: Number(p.kills) || 0
                };
            });

            if (searchQuery !== '') {
                filteredPlayers = filteredPlayers.filter(p =>
                    p.username.toLowerCase().includes(searchQuery) ||
                    p.shortId.toLowerCase().includes(searchQuery)
                );
            }

            filteredPlayers.sort((a, b) => {
                if (b.tierPoints !== a.tierPoints) return b.tierPoints - a.tierPoints;
                if (b.highestRankOrder !== a.highestRankOrder) return b.highestRankOrder - a.highestRankOrder;
                if (b.wins !== a.wins) return b.wins - a.wins;
                if (b.kills !== a.kills) return b.kills - a.kills;
                return a.username.localeCompare(b.username);
            });
        } else {
            if (thRatingType) thRatingType.innerText = 'ティア / RP';
            if (thMidType) thMidType.innerText = 'Tier Pt';
            if (thExtraType) thExtraType.innerText = 'ランク戦績';

            const targetKitLower = currentKit.toLowerCase();
            for (let i = 0; i < allPlayers.length; i++) {
                const p = allPlayers[i];
                const tiers = p.tiers;
                if (!tiers || typeof tiers !== 'object') continue;
                let tierData = tiers[currentKit] || null;
                if (!tierData) {
                    const keys = Object.keys(tiers);
                    for (let k = 0; k < keys.length; k++) {
                        if (keys[k].toLowerCase() === targetKitLower) {
                            tierData = tiers[keys[k]];
                            break;
                        }
                    }
                }
                if (tierData && tierData.tier && getTierMeta(tierData.tier)) {
                    const meta = getTierMeta(tierData.tier);
                    filteredPlayers.push({
                        mode: 'kit',
                        username: p.username,
                        shortId: p.shortId,
                        tier: String(tierData.tier).toUpperCase(),
                        rankOrder: Number(tierData.rankOrder) || meta.order,
                        points: Number(tierData.points) || meta.points,
                        rp: Number(tierData.rp) || 0,
                        wins: Number(tierData.wins) || 0,
                        losses: Number(tierData.losses) || 0,
                        manual: Boolean(tierData.manual),
                        inPromo: Boolean(tierData.inPromo),
                        promoWins: Number(tierData.promoWins) || 0,
                        promoLosses: Number(tierData.promoLosses) || 0
                    });
                }
            }

            if (searchQuery !== '') {
                filteredPlayers = filteredPlayers.filter(p =>
                    p.username.toLowerCase().includes(searchQuery) ||
                    p.shortId.toLowerCase().includes(searchQuery)
                );
            }

            filteredPlayers.sort((a, b) => {
                if (b.rankOrder !== a.rankOrder) return b.rankOrder - a.rankOrder;
                if (b.rp !== a.rp) return b.rp - a.rp;
                if (b.wins !== a.wins) return b.wins - a.wins;
                return a.username.localeCompare(b.username);
            });
        }

        renderLeaderboard(filteredPlayers);
    }

    async function initLeaderboard() {
        if (!isLeaderboardPage) return;

        if (btnLoadMore) {
            btnLoadMore.addEventListener('click', appendNextLeaderboardPage);
        }

        try {
            const configRes = await fetch('assets/web_config.json');
            if (!configRes.ok) {
                showLeaderboardError('設定ファイル (web_config.json) が見つかりません。');
                return;
            }
            const configData = await configRes.json();
            let firebaseDbUrl = configData.firebase_url;

            if (!firebaseDbUrl || firebaseDbUrl.trim() === '' || firebaseDbUrl.includes('YOUR-PROJECT-ID')) {
                showLeaderboardError('Firebaseが有効になっていないか、設定されていません。<br><span style="font-size:0.85rem;color:var(--text-muted);">Spigotプラグインの config.yml を設定してサーバーを起動してください。</span>');
                return;
            }

            if (!firebaseDbUrl.endsWith('/')) {
                firebaseDbUrl += '/';
            }
            const playersUrl = `${firebaseDbUrl}players.json`;

            const parsePlayersData = (playersData) => {
                if (!playersData || typeof playersData !== 'object') {
                    return [];
                }
                return Object.keys(playersData).reduce((acc, key) => {
                    const p = playersData[key];
                    if (!p) return acc;
                    const uname = p.username || 'Unknown';
                    if (isLikelyBot(uname)) return acc;
                    const tiers = (p.tiers && typeof p.tiers === 'object') ? p.tiers : {};
                    let computedPts = Number(p.tierPoints) || 0;
                    let bestTier = p.highestTier || '';
                    let bestKit = p.highestTierKit || '';
                    if (computedPts === 0 && Object.keys(tiers).length > 0) {
                        let bestOrder = 0;
                        for (const [kName, tObj] of Object.entries(tiers)) {
                            const m = tObj && getTierMeta(tObj.tier);
                            if (!m) continue;
                            computedPts += Number(tObj.points) || m.points;
                            if (m.order > bestOrder) {
                                bestOrder = m.order;
                                bestTier = String(tObj.tier).toUpperCase();
                                bestKit = kName;
                            }
                        }
                    }
                    acc.push({
                        uuid: key,
                        username: uname,
                        tierPoints: computedPts,
                        highestTier: bestTier,
                        highestTierKit: bestKit,
                        combatTitle: p.combatTitle || '',
                        tiers: tiers,
                        wins: Number(p.wins) || 0,
                        losses: Number(p.losses) || 0,
                        kills: Number(p.kills) || 0,
                        shortId: p.shortId || ''
                    });
                    return acc;
                }, []);
            };

            const fetchAndRefreshLeaderboard = async (isInitial) => {
                try {
                    const playersRes = await fetch(playersUrl, { cache: 'no-store' });
                    if (!playersRes.ok) {
                        if (isInitial) {
                            showLeaderboardError('Firebaseからのデータ取得に失敗しました。');
                        }
                        return;
                    }
                    const playersData = await playersRes.json();
                    allPlayers = parsePlayersData(playersData);
                    if (allPlayers.length === 0) {
                        showLeaderboardError('ランキングデータがありません。サーバーでプレイヤーがプレイすると自動更新されます。');
                    } else {
                        updateLeaderboardDisplay();
                    }
                } catch (err) {
                    if (isInitial) {
                        throw err;
                    }
                }
            };

            await fetchAndRefreshLeaderboard(true);

            if (leaderboardSearchInput) {
                leaderboardSearchInput.addEventListener('input', debounce(updateLeaderboardDisplay, 150));
            }

            kitTabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    kitTabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    currentKit = tab.dataset.kit;

                    if (currentKitTitle) {
                        const span = tab.querySelector('span');
                        if (span) currentKitTitle.innerText = span.innerText;
                    }

                    if (allPlayers.length === 0) {
                        showLeaderboardError('ランキングデータがありません。サーバーでプレイヤーがプレイすると自動更新されます。');
                    } else {
                        updateLeaderboardDisplay();
                    }
                });
            });

            // Periodically re-sync with Firebase (every 15s while visible) so matches & deletions reflect automatically
            setInterval(() => {
                if (document.visibilityState === 'visible') {
                    fetchAndRefreshLeaderboard(false);
                }
            }, 15000);
        } catch (error) {
            console.error('Leaderboard error:', error);
            showLeaderboardError('データの接続エラーが発生しました。');
        }
    }

    initLeaderboard();
});
