/* ==========================================================================
   MOTI JPN GG Premium JavaScript Code (Mobile-Optimized)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const isMobileViewport = () => window.matchMedia('(max-width: 768px)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // DOM Elements
    const header = document.querySelector('.header');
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
    const thExtraType = document.getElementById('th-extra-type');
    const currentKitTitle = document.getElementById('current-kit-title');
    const kitTabs = document.querySelectorAll('.kit-tab');
    const loadMoreWrap = document.getElementById('leaderboard-load-more-wrap');
    const btnLoadMore = document.getElementById('btn-load-more');
    const isLeaderboardPage = Boolean(leaderboardBody);

    const SERVER_IP = 'moti.jpn.gg';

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
            let targetHref = current ? `index.html#${current}` : '';
            if (current === 'victorydances') {
                targetHref = 'index.html#cosmetics';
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

    // 6. Lightweight Fixed-Pool Sakura Effect (zero DOM churn, disabled on mobile leaderboard)
    const sakuraContainer = document.getElementById('sakura-container');
    if (sakuraContainer && !prefersReducedMotion) {
        const mobile = isMobileViewport();
        // Keep leaderboard buttery smooth on phones by skipping background petals on mobile leaderboard
        const petalCount = isLeaderboardPage ? (mobile ? 0 : 8) : (mobile ? 6 : 16);

        if (petalCount > 0) {
            const frag = document.createDocumentFragment();
            for (let i = 0; i < petalCount; i++) {
                const petal = document.createElement('div');
                petal.className = 'sakura-petal';

                const size = Math.random() * 7 + 6;
                const leftPct = Math.random() * 100;
                const duration = Math.random() * 6 + 7; // 7s to 13s
                const negDelay = -(Math.random() * duration); // pre-distributed on load

                petal.style.width = `${size.toFixed(1)}px`;
                petal.style.height = `${size.toFixed(1)}px`;
                petal.style.left = `${leftPct.toFixed(2)}%`;
                petal.style.animationDuration = `${duration.toFixed(2)}s`;
                petal.style.animationDelay = `${negDelay.toFixed(2)}s`;
                frag.appendChild(petal);
            }
            sakuraContainer.appendChild(frag);
        }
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

        tr.innerHTML = `
            <td>${rankDisplay}</td>
            <td>
                <div class="player-info-cell">
                    <img class="${avatarClass}" src="${primaryAvatarUrl}" alt="${safeName}" width="${imgSize}" height="${imgSize}" loading="lazy" decoding="async" ${onErrorAttr}>
                    <span class="player-name">${safeName}</span>
                </div>
            </td>
            <td><span class="player-elo-val">${Number(p.elo) || 0}</span></td>
            <td>${Number(p.wins) || 0}</td>
            <td>${Number(p.extraValue) || 0}</td>
        `;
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
            if (thRatingType) thRatingType.innerText = 'ELO (総合レート)';
            if (thExtraType) thExtraType.innerText = 'キル数';

            filteredPlayers = allPlayers.map(p => ({
                username: p.username,
                shortId: p.shortId,
                elo: p.elo,
                wins: p.wins,
                extraValue: p.kills
            }));
        } else {
            if (thRatingType) thRatingType.innerText = 'ELO (キットレート)';
            if (thExtraType) thExtraType.innerText = '敗北数';

            const targetKitLower = currentKit.toLowerCase();
            for (let i = 0; i < allPlayers.length; i++) {
                const p = allPlayers[i];
                const kits = p.kits;
                if (!kits) continue;
                let kitData = kits[currentKit] || null;
                if (!kitData) {
                    const keys = Object.keys(kits);
                    for (let k = 0; k < keys.length; k++) {
                        if (keys[k].toLowerCase() === targetKitLower) {
                            kitData = kits[keys[k]];
                            break;
                        }
                    }
                }
                if (kitData) {
                    filteredPlayers.push({
                        username: p.username,
                        shortId: p.shortId,
                        elo: kitData.elo || 1000,
                        wins: kitData.wins || 0,
                        extraValue: kitData.losses || 0
                    });
                }
            }
        }

        if (searchQuery !== '') {
            filteredPlayers = filteredPlayers.filter(p =>
                p.username.toLowerCase().includes(searchQuery) ||
                p.shortId.toLowerCase().includes(searchQuery)
            );
        }

        filteredPlayers.sort((a, b) => b.elo - a.elo);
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

            const playersRes = await fetch(playersUrl);
            if (!playersRes.ok) {
                showLeaderboardError('Firebaseからのデータ取得に失敗しました。');
                return;
            }
            const playersData = await playersRes.json();

            if (!playersData) {
                showLeaderboardError('ランキングデータがありません。サーバーでプレイヤーがプレイすると自動更新されます。');
                return;
            }

            allPlayers = Object.keys(playersData).reduce((acc, key) => {
                const p = playersData[key];
                if (!p) return acc;
                const uname = p.username || 'Unknown';
                if (isLikelyBot(uname)) return acc;
                acc.push({
                    uuid: key,
                    username: uname,
                    elo: p.elo || 1000,
                    wins: p.wins || 0,
                    losses: p.losses || 0,
                    kills: p.kills || 0,
                    shortId: p.shortId || '',
                    kits: p.kits || {}
                });
                return acc;
            }, []);

            updateLeaderboardDisplay();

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

                    updateLeaderboardDisplay();
                });
            });
        } catch (error) {
            console.error('Leaderboard error:', error);
            showLeaderboardError('データの接続エラーが発生しました。');
        }
    }

    initLeaderboard();
});
