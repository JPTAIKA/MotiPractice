(() => {
    const API_BASE = 'https://admin-api.motii.net';
    const TOKEN_KEY = 'motii_admin_token';

    const state = {
        token: '',
        username: '',
        totpEnabled: false,
        activeTab: 'overview',
        analyticsRange: '7d',
        osBrowserMode: 'os',
        lastAnalyticsData: null,
        charts: {},
        consoleLines: [],
        cmdHistory: [],
        cmdHistoryIdx: -1,
        players: [],
        pollTimer: null,
    };

    const CHART_PALETTE = [
        '#38bdf8', '#818cf8', '#34d399', '#fbbf24',
        '#f472b6', '#22d3ee', '#a78bfa', '#fb7185',
        '#60a5fa', '#94a3b8',
    ];

    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    let toastTimer = null;
    function showToast(msg, isError = false) {
        const el = $('admin-toast');
        if (!el) return;
        el.textContent = msg;
        el.className = `admin-toast show${isError ? ' err' : ''}`;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
    }

    function getStoredToken() {
        try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
    }
    function setStoredToken(tok) {
        state.token = tok || '';
        try {
            if (tok) sessionStorage.setItem(TOKEN_KEY, tok);
            else sessionStorage.removeItem(TOKEN_KEY);
        } catch {}
    }

    async function api(path, options = {}) {
        const headers = { ...(options.headers || {}) };
        if (state.token) {
            headers['Authorization'] = `Bearer ${state.token}`;
        }
        if (options.body !== undefined && typeof options.body !== 'string') {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }
        const resp = await fetch(`${API_BASE}${path}`, {
            method: options.method || 'GET',
            headers,
            body: options.body,
            cache: 'no-store',
        });
        let data = {};
        try { data = await resp.json(); } catch {}
        if (resp.status === 401 && path !== '/api/auth/login') {
            handleLoggedOut('セッションの有効期限が切れました。再ログインしてください。');
            throw new Error(data.error || '認証切れ');
        }
        if (!resp.ok) {
            const err = new Error(data.error || `HTTP ${resp.status}`);
            err.data = data;
            err.status = resp.status;
            throw err;
        }
        return data;
    }

    async function checkApiHealth() {
        const box = $('login-api-status');
        if (!box) return;
        try {
            const res = await fetch(`${API_BASE}/api/health`, { cache: 'no-store' });
            if (res.ok) {
                box.innerHTML = '<span class="dot dot-ok"></span><span>admin-api.motii.net 接続正常（HTTPS）</span>';
            } else {
                box.innerHTML = `<span class="dot dot-err"></span><span>API 応答異常 (HTTP ${res.status})</span>`;
            }
        } catch {
            box.innerHTML = '<span class="dot dot-err"></span><span>API サーバーに接続できません</span>';
        }
    }

    function formatUptime(sec) {
        const s = Number(sec) || 0;
        const d = Math.floor(s / 86400);
        const h = Math.floor((s % 86400) / 3600);
        const m = Math.floor((s % 3600) / 60);
        return d > 0 ? `${d}日 ${h}時間 ${m}分` : `${h}時間 ${m}分`;
    }

    function showDashboard() {
        $('login-view').classList.add('hidden');
        $('dashboard-view').classList.remove('hidden');
        $('admin-username-label').textContent = state.username || 'admin';
        $('cred-new-user').value = state.username || 'admin';
        updateTotpUi(state.totpEnabled);
        switchTab('overview');
        startPolling();
    }

    function handleLoggedOut(msg = '') {
        stopPolling();
        setStoredToken('');
        $('dashboard-view').classList.add('hidden');
        $('login-view').classList.remove('hidden');
        $('login-password').value = '';
        $('login-totp').value = '';
        $('login-totp-group').classList.add('hidden');
        if (msg) {
            const errEl = $('login-error');
            errEl.textContent = msg;
            errEl.classList.remove('hidden');
        }
        checkApiHealth();
    }

    function updateTotpUi(enabled) {
        state.totpEnabled = Boolean(enabled);
        $('admin-2fa-label').textContent = `2FA: ${state.totpEnabled ? 'ON' : 'OFF'}`;
        const b = $('sec-totp-badge');
        b.textContent = state.totpEnabled ? 'ON (保護中)' : 'OFF';
        b.className = `badge ${state.totpEnabled ? 'ok' : ''}`;
        $('totp-off-area').classList.toggle('hidden', state.totpEnabled);
        $('totp-on-area').classList.toggle('hidden', !state.totpEnabled);
        $('totp-setup-box').classList.add('hidden');
    }

    const TAB_TITLES = {
        overview: '概要・監視',
        analytics: 'アクセス解析',
        console: 'コンソール・電源',
        players: 'プレイヤー・Firebase',
        site: '公式サイト管理',
        security: 'セキュリティ・監査',
    };

    function switchTab(tab) {
        state.activeTab = tab;
        document.querySelectorAll('.nav-item').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.querySelectorAll('.tab-panel').forEach((p) => {
            p.classList.toggle('active', p.id === `tab-${tab}`);
        });
        $('topbar-title').textContent = TAB_TITLES[tab] || tab;
        closeSidebar();

        if (tab === 'overview') { loadOverview(); loadOverviewCharts(); }
        else if (tab === 'analytics') loadAnalytics();
        else if (tab === 'console') loadConsole();
        else if (tab === 'players') { loadPlayers(false); loadModeration(); }
        else if (tab === 'site') loadSiteConfig();
        else if (tab === 'security') loadAudit();
    }

    function startPolling() {
        stopPolling();
        state.pollTimer = setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            if (state.activeTab === 'overview') loadOverview();
            else if (state.activeTab === 'console' && $('console-autorefresh').checked) loadConsole();
        }, 3000);
    }

    function stopPolling() {
        if (state.pollTimer) {
            clearInterval(state.pollTimer);
            state.pollTimer = null;
        }
    }

    // --- Overview ---
    async function loadOverview() {
        try {
            const data = await api('/api/overview');
            const sys = data.system || {};
            const mc = data.minecraft || {};
            const slp = mc.slp || {};
            const counts = data.counts || {};
            const sc = data.site_config || {};

            $('topbar-server-time').textContent = data.server_time || '--';
            const isOnline = Boolean(slp.online);
            $('ov-mc-status').textContent = isOnline ? 'ONLINE' : (mc.service_state === 'active' ? 'STARTING' : 'OFFLINE');
            $('ov-mc-status').style.color = isOnline ? '#34d399' : '#fda4af';
            $('ov-mc-sub').textContent = `オンライン: ${slp.online_players ?? 0} / ${slp.max_players ?? 20} (${slp.version || '1.21.11'})`;

            const pill = $('sidebar-mc-pill');
            pill.textContent = isOnline ? `● ONLINE (${slp.online_players ?? 0}人)` : `● ${String(mc.service_state || 'offline').toUpperCase()}`;
            pill.style.color = isOnline ? '#34d399' : '#fda4af';

            const cpu = Number(sys.cpu_percent) || 0;
            $('ov-cpu').textContent = `${cpu.toFixed(1)}%`;
            $('ov-cpu-bar').style.width = `${Math.min(100, cpu)}%`;
            $('ov-cpu-sub').textContent = `${sys.cpu_cores || 1}コア / Load: ${(sys.load_avg || []).join(', ')}`;

            const memPct = Number(sys.mem_percent) || 0;
            $('ov-mem').textContent = `${memPct.toFixed(1)}%`;
            $('ov-mem-bar').style.width = `${Math.min(100, memPct)}%`;
            $('ov-mem-sub').textContent = `${Math.round(sys.mem_used_mb || 0)} / ${Math.round(sys.mem_total_mb || 0)} MB (Java: ${Math.round(mc.java_rss_mb || 0)} MB)`;

            const diskPct = Number(sys.disk_percent) || 0;
            $('ov-disk').textContent = `${diskPct.toFixed(1)}%`;
            $('ov-disk-bar').style.width = `${Math.min(100, diskPct)}%`;
            $('ov-disk-sub').textContent = `${sys.disk_used_gb ?? 0} / ${sys.disk_total_gb ?? 0} GB`;

            $('ov-systemd').textContent = mc.service_state || '--';
            $('ov-pid-ping').textContent = `PID ${mc.java_pid || '-'} / ${slp.latency_ms != null ? `${slp.latency_ms} ms` : '--'}`;
            $('ov-uptime').textContent = formatUptime(sys.uptime_seconds);
            $('ov-fb-status').textContent = data.firebase && data.firebase.configured ? '接続済み (サーバー認証)' : '未設定';
            $('ov-player-counts').textContent = `${counts.local_players ?? 0}人 / ${counts.firebase_players ?? 0}人`;
            $('ov-mod-counts').textContent = `BAN ${counts.banned_players ?? 0} / OP ${counts.ops ?? 0}`;

            const power = data.power || {};
            const pBadge = $('ov-power-badge');
            if (power.status === 'running') {
                pBadge.textContent = `${power.action} 実行中...`;
                pBadge.className = 'badge warn';
            } else if (power.error) {
                pBadge.textContent = '直前エラー';
                pBadge.className = 'badge err';
            } else {
                pBadge.textContent = '待機中';
                pBadge.className = 'badge ok';
            }

            const sample = slp.sample || [];
            $('ov-online-badge').textContent = `${slp.online_players ?? 0}人`;
            const listEl = $('ov-online-list');
            if (sample.length === 0) {
                listEl.innerHTML = `<div class="empty-note">${isOnline ? '現在オンラインのプレイヤーはいません。' : 'サーバー停止中'}</div>`;
            } else {
                listEl.innerHTML = sample.map((p) => {
                    const n = esc(p.name);
                    return `<span class="online-chip"><img src="https://cravatar.eu/helmavatar/${encodeURIComponent(p.name)}/24.png" alt="" onerror="this.style.display='none'">${n}</span>`;
                }).join('');
            }

            const themeNames = { snow: '雪仕様（ライト）', 'dark-winter': '雪夜（ダーク）', sakura: '桜仕様（通常）' };
            $('ov-site-theme').textContent = themeNames[sc.theme] || sc.theme || '雪仕様';
            $('ov-site-snow').textContent = sc.snow_enabled ? `ON (${sc.snow_intensity || 'normal'})` : 'OFF';
            $('ov-site-ann').textContent = sc.announcement_enabled ? (sc.announcement_text || 'ON') : 'OFF';
            $('ov-site-maint').textContent = sc.maintenance_enabled ? 'ON（メンテ表示中）' : 'OFF';
        } catch (err) {
            showToast(`概要の取得に失敗: ${err.message}`, true);
        }
    }

    // --- Charts & Analytics ---
    function renderOrReplaceChart(key, canvasId, config) {
        if (typeof window.Chart === 'undefined') return;
        const canvas = $(canvasId);
        if (!canvas) return;
        if (state.charts[key]) {
            state.charts[key].destroy();
            delete state.charts[key];
        }
        state.charts[key] = new window.Chart(canvas.getContext('2d'), config);
    }

    function renderBreakdownList(containerId, items, showExtraTag = false) {
        const el = $(containerId);
        if (!el) return;
        if (!items || items.length === 0) {
            el.innerHTML = '<div class="empty-note">データ収集中です（公式サイトへの訪問があると自動集計されます）</div>';
            return;
        }
        el.innerHTML = items.map((it, idx) => {
            const col = CHART_PALETTE[idx % CHART_PALETTE.length];
            const extra = showExtraTag && it.extra ? ` <span class="mini-tag">${esc(it.extra)}</span>` : '';
            return `
                <div class="bk-item">
                    <div class="bk-row">
                        <span class="bk-label"><span class="bk-swatch" style="background:${col}"></span>${esc(it.name)}${extra}</span>
                        <span class="bk-val">${it.count}件 (${it.pct}%)</span>
                    </div>
                    <div class="bk-track"><div class="bk-fill" style="width:${Math.max(2, it.pct)}%;background:${col}"></div></div>
                </div>
            `;
        }).join('');
    }

    function buildDonutConfig(items) {
        const hasData = items && items.length > 0;
        const labels = hasData ? items.map((i) => i.name) : ['データなし'];
        const values = hasData ? items.map((i) => i.count) : [1];
        const colors = hasData ? items.map((_, idx) => CHART_PALETTE[idx % CHART_PALETTE.length]) : ['rgba(148,174,201,0.18)'];
        return {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: colors,
                    borderColor: '#0d1b2f',
                    borderWidth: 2,
                    hoverOffset: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '66%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        enabled: hasData,
                        backgroundColor: 'rgba(7, 17, 31, 0.94)',
                        borderColor: 'rgba(56, 189, 248, 0.35)',
                        borderWidth: 1,
                        titleColor: '#eaf3ff',
                        bodyColor: '#cbd5e1',
                        callbacks: {
                            label: (ctx) => {
                                const it = items[ctx.dataIndex];
                                return it ? ` ${it.name}: ${it.count}件 (${it.pct}%)` : '';
                            },
                        },
                    },
                },
            },
        };
    }

    function buildTrafficLineConfig(timeline, compact = false) {
        const labels = (timeline || []).map((t) => t.label);
        const pvData = (timeline || []).map((t) => t.pv);
        const uuData = (timeline || []).map((t) => t.uu);
        return {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'PV（閲覧数）',
                        data: pvData,
                        borderColor: '#38bdf8',
                        backgroundColor: 'rgba(56, 189, 248, 0.16)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: compact ? 2 : 3,
                        pointHoverRadius: 5,
                        borderWidth: 2.2,
                    },
                    {
                        label: 'UU（ユニーク訪問者）',
                        data: uuData,
                        borderColor: '#818cf8',
                        backgroundColor: 'rgba(129, 140, 248, 0.08)',
                        borderDash: [5, 4],
                        fill: false,
                        tension: 0.35,
                        pointRadius: compact ? 1.5 : 2.5,
                        pointHoverRadius: 5,
                        borderWidth: 2,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        display: !compact,
                        labels: { color: '#94aec9', boxWidth: 12, font: { size: 12 } },
                    },
                    tooltip: {
                        backgroundColor: 'rgba(7, 17, 31, 0.94)',
                        borderColor: 'rgba(56, 189, 248, 0.35)',
                        borderWidth: 1,
                    },
                },
                scales: {
                    x: {
                        ticks: { color: '#7c93ad', maxTicksLimit: compact ? 6 : 12, font: { size: 11 } },
                        grid: { color: 'rgba(56, 189, 248, 0.06)' },
                    },
                    y: {
                        beginAtZero: true,
                        ticks: { color: '#7c93ad', precision: 0, font: { size: 11 } },
                        grid: { color: 'rgba(56, 189, 248, 0.08)' },
                    },
                },
            },
        };
    }

    function buildServerWaveConfig(srvTimeline, compact = false) {
        const list = srvTimeline && srvTimeline.length > 0
            ? srvTimeline
            : [{ label: '現在', cpu: 0, mem_pct: 0, online_players: 0 }];
        return {
            type: 'line',
            data: {
                labels: list.map((s) => s.label),
                datasets: [
                    {
                        label: 'CPU %',
                        data: list.map((s) => s.cpu),
                        borderColor: '#38bdf8',
                        backgroundColor: 'rgba(56, 189, 248, 0.12)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: 1.5,
                        borderWidth: 2,
                        yAxisID: 'yPct',
                    },
                    {
                        label: 'メモリ %',
                        data: list.map((s) => s.mem_pct),
                        borderColor: '#34d399',
                        fill: false,
                        tension: 0.35,
                        pointRadius: 1.5,
                        borderWidth: 2,
                        yAxisID: 'yPct',
                    },
                    {
                        label: 'オンライン人数',
                        data: list.map((s) => s.online_players),
                        borderColor: '#fbbf24',
                        backgroundColor: 'rgba(251, 191, 36, 0.15)',
                        borderDash: [4, 3],
                        fill: false,
                        tension: 0.25,
                        pointRadius: 2,
                        borderWidth: 2,
                        yAxisID: 'yPlayers',
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: '#94aec9', boxWidth: 10, font: { size: 11 } },
                    },
                    tooltip: {
                        backgroundColor: 'rgba(7, 17, 31, 0.94)',
                        borderColor: 'rgba(56, 189, 248, 0.35)',
                        borderWidth: 1,
                    },
                },
                scales: {
                    x: {
                        ticks: { color: '#7c93ad', maxTicksLimit: compact ? 6 : 10, font: { size: 10 } },
                        grid: { color: 'rgba(56, 189, 248, 0.06)' },
                    },
                    yPct: {
                        type: 'linear',
                        position: 'left',
                        min: 0,
                        max: 100,
                        ticks: { color: '#7c93ad', callback: (v) => `${v}%`, font: { size: 10 } },
                        grid: { color: 'rgba(56, 189, 248, 0.08)' },
                    },
                    yPlayers: {
                        type: 'linear',
                        position: 'right',
                        beginAtZero: true,
                        ticks: { color: '#fbbf24', precision: 0, font: { size: 10 } },
                        grid: { drawOnChartArea: false },
                    },
                },
            },
        };
    }

    function renderOsBrowserChart() {
        const data = state.lastAnalyticsData;
        if (!data) return;
        const items = state.osBrowserMode === 'browser' ? (data.browsers || []) : (data.os || []);
        renderOrReplaceChart('anOsBrowser', 'chart-an-osbrowser', buildDonutConfig(items));
        renderBreakdownList('an-osbrowser-list', items, false);
    }

    async function loadOverviewCharts() {
        try {
            const data = await api('/api/analytics?range=24h');
            renderOrReplaceChart('ovTraffic', 'chart-ov-traffic', buildTrafficLineConfig(data.timeline || [], true));
            renderOrReplaceChart('ovServer', 'chart-ov-server', buildServerWaveConfig(data.server_timeline || [], true));
            const ptsEl = $('ov-chart-pts');
            if (ptsEl) ptsEl.textContent = `記録点: ${(data.server_timeline || []).length}`;
        } catch {}
    }

    async function loadAnalytics() {
        try {
            const data = await api(`/api/analytics?range=${encodeURIComponent(state.analyticsRange)}`);
            state.lastAnalyticsData = data;
            const s = data.summary || {};

            $('an-active-5m').textContent = s.active_5m ?? 0;
            $('an-total-pv').textContent = (s.total_pv ?? 0).toLocaleString();
            $('an-today-pv').textContent = `本日: ${s.today_pv ?? 0} PV`;
            $('an-total-uu').textContent = (s.unique_visitors ?? 0).toLocaleString();
            $('an-today-uu').textContent = `本日: ${s.today_uu ?? 0} UU / スマホ率 ${s.mobile_pct ?? 0}%`;
            $('an-top-country').textContent = s.top_country || 'データなし';
            $('an-top-country-sub').textContent = `全体の ${s.top_country_pct ?? 0}%`;
            $('an-top-ref').textContent = s.top_referrer || 'データなし';
            $('an-top-ref-sub').textContent = `全体の ${s.top_referrer_pct ?? 0}%`;

            $('an-country-center-val').textContent = (s.total_pv ?? 0).toLocaleString();
            $('an-ref-center-val').textContent = (s.total_pv ?? 0).toLocaleString();

            renderOrReplaceChart('anTimeline', 'chart-an-timeline', buildTrafficLineConfig(data.timeline || [], false));
            renderOrReplaceChart('anCountries', 'chart-an-countries', buildDonutConfig(data.countries || []));
            renderBreakdownList('an-country-list', data.countries || [], true);

            renderOrReplaceChart('anReferrers', 'chart-an-referrers', buildDonutConfig(data.referrers || []));
            renderBreakdownList('an-ref-list', data.referrers || [], false);

            renderBreakdownList('an-domain-list', data.ref_domains || [], true);

            renderOrReplaceChart('anDevices', 'chart-an-devices', buildDonutConfig(data.devices || []));
            renderBreakdownList('an-device-list', data.devices || [], false);

            renderOsBrowserChart();

            // Pages horizontal bar chart
            const pages = data.pages || [];
            renderOrReplaceChart('anPages', 'chart-an-pages', {
                type: 'bar',
                data: {
                    labels: pages.length ? pages.map((p) => p.name) : ['データなし'],
                    datasets: [{
                        label: 'PV',
                        data: pages.length ? pages.map((p) => p.count) : [0],
                        backgroundColor: pages.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
                        borderRadius: 6,
                        barThickness: 22,
                    }],
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(7, 17, 31, 0.94)',
                            borderColor: 'rgba(56, 189, 248, 0.35)',
                            borderWidth: 1,
                        },
                    },
                    scales: {
                        x: {
                            beginAtZero: true,
                            ticks: { color: '#7c93ad', precision: 0 },
                            grid: { color: 'rgba(56, 189, 248, 0.08)' },
                        },
                        y: {
                            ticks: { color: '#eaf3ff', font: { size: 12, weight: '600' } },
                            grid: { display: false },
                        },
                    },
                },
            });

            renderOrReplaceChart('anServer', 'chart-an-server', buildServerWaveConfig(data.server_timeline || [], false));

            const tbody = $('an-recent-tbody');
            const visits = data.recent_visits || [];
            if (visits.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">まだアクセスデータがありません。公式サイトを開くと即座に反映されます。</td></tr>';
            } else {
                tbody.innerHTML = visits.map((v) => {
                    const loc = v.region ? `${v.country_name} (${v.region})` : v.country_name;
                    const refText = v.ref_domain && v.ref_domain !== '直接 / なし'
                        ? `<span class="mini-tag loc">${esc(v.ref_category)}</span> <small style="color:var(--text-sub)">${esc(v.ref_domain)}</small>`
                        : `<span class="mini-tag">${esc(v.ref_category)}</span>`;
                    return `
                        <tr>
                            <td style="font-family:var(--font-mono);white-space:nowrap;">${esc(v.time)}</td>
                            <td><strong>${esc(loc)}</strong> <small style="color:var(--text-muted)">${esc(v.country_code)}</small></td>
                            <td><code>${esc(v.path)}</code></td>
                            <td>${refText}</td>
                            <td>${esc(v.device)} / ${esc(v.os_name)} / ${esc(v.browser)}</td>
                        </tr>
                    `;
                }).join('');
            }
        } catch (err) {
            showToast(`アクセス解析の取得失敗: ${err.message}`, true);
        }
    }

    // --- Console ---
    function renderConsoleLines() {
        const box = $('console-output');
        const filter = ($('console-filter').value || '').trim().toLowerCase();
        const filtered = filter
            ? state.consoleLines.filter((ln) => ln.toLowerCase().includes(filter))
            : state.consoleLines;
        box.innerHTML = filtered.map((ln) => {
            let cls = 'log-line';
            if (ln.includes('ERROR') || ln.includes('Exception')) cls += ' err';
            else if (ln.includes('WARN')) cls += ' warn';
            return `<div class="${cls}">${esc(ln)}</div>`;
        }).join('') || '<div class="empty-note">該当するログはありません。</div>';
        if ($('console-autoscroll').checked) {
            box.scrollTop = box.scrollHeight;
        }
    }

    async function loadConsole() {
        try {
            const data = await api('/api/console/logs?lines=240');
            state.consoleLines = data.lines || [];
            renderConsoleLines();
        } catch (err) {
            showToast(`ログ取得失敗: ${err.message}`, true);
        }
    }

    async function sendCommand(cmd) {
        const clean = (cmd || '').trim();
        if (!clean) return;
        try {
            await api('/api/console/command', { method: 'POST', body: { command: clean } });
            state.cmdHistory.unshift(clean);
            if (state.cmdHistory.length > 40) state.cmdHistory.pop();
            state.cmdHistoryIdx = -1;
            showToast(`コマンド送信: /${clean}`);
            setTimeout(loadConsole, 700);
        } catch (err) {
            showToast(`送信失敗: ${err.message}`, true);
        }
    }

    // --- Players & Firebase ---
    async function loadPlayers(forceRefresh = false) {
        const tbody = $('players-tbody');
        const q = ($('players-search').value || '').trim();
        try {
            const data = await api(`/api/players?q=${encodeURIComponent(q)}&refresh=${forceRefresh ? '1' : '0'}&limit=200`);
            state.players = data.players || [];
            if (state.players.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">該当するプレイヤーが見つかりません。</td></tr>';
                return;
            }
            tbody.innerHTML = state.players.map((p) => {
                const tags = [
                    p.inLocal ? '<span class="mini-tag loc">VPS</span>' : '',
                    p.inFirebase ? '<span class="mini-tag fb">Firebase</span>' : '',
                    p.isBanned ? '<span class="mini-tag ban">BAN</span>' : '',
                    p.isOp ? '<span class="mini-tag op">OP</span>' : '',
                ].filter(Boolean).join('');
                return `
                    <tr>
                        <td>
                            <div class="p-cell">
                                <img src="https://cravatar.eu/helmavatar/${encodeURIComponent(p.username)}/32.png" alt="" loading="lazy" onerror="this.src='../assets/logo.png'">
                                <div>
                                    <div class="p-name">${esc(p.username)}</div>
                                    <div class="p-uuid">${esc(p.uuid)}</div>
                                </div>
                            </div>
                        </td>
                        <td>${p.shortId ? `<code>#${esc(p.shortId)}</code>` : '-'}</td>
                        <td><strong>${p.tierPoints} Pt</strong> <small style="color:var(--text-sub)">${esc(p.highestTier || '-')}</small></td>
                        <td>${p.wins}勝 / ${p.losses}敗 / ${p.kills}キル</td>
                        <td><div class="tag-row">${tags}</div></td>
                        <td>
                            <div class="row-actions">
                                <button type="button" class="btn btn-ghost btn-xs" data-inspect="${esc(p.uuid)}">詳細</button>
                                ${p.isBanned
                                    ? `<button type="button" class="btn btn-success btn-xs" data-paction="unban" data-target="${esc(p.username)}">BAN解除</button>`
                                    : `<button type="button" class="btn btn-danger btn-xs" data-paction="ban" data-target="${esc(p.username)}">BAN</button>`}
                                ${p.inFirebase
                                    ? `<button type="button" class="btn btn-warning btn-xs" data-paction="delete_firebase" data-target="${esc(p.uuid)}" data-label="${esc(p.username)}">FB削除</button>`
                                    : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">取得失敗: ${esc(err.message)}</td></tr>`;
        }
    }

    async function openPlayerModal(uuid) {
        const p = state.players.find((x) => x.uuid === uuid);
        $('modal-player-title').textContent = p ? `${p.username} (${uuid})` : uuid;
        $('modal-fb-json').textContent = '読み込み中...';
        $('modal-local-yml').textContent = '読み込み中...';
        const bar = $('modal-actions-bar');
        if (p) {
            bar.innerHTML = `
                <button type="button" class="btn btn-ghost btn-sm" data-mact="kick" data-target="${esc(p.username)}">Kick</button>
                <button type="button" class="btn btn-danger btn-sm" data-mact="ban" data-target="${esc(p.username)}">BAN</button>
                <button type="button" class="btn btn-success btn-sm" data-mact="unban" data-target="${esc(p.username)}">BAN解除</button>
                ${p.shortId ? `<button type="button" class="btn btn-warning btn-sm" data-mact="mute" data-target="${esc(p.shortId)}">Mute (#${esc(p.shortId)})</button>` : ''}
                ${p.inFirebase ? `<button type="button" class="btn btn-danger-soft btn-sm" data-mact="delete_firebase" data-target="${esc(p.uuid)}" data-label="${esc(p.username)}">Firebaseデータ削除</button>` : ''}
            `;
        } else {
            bar.innerHTML = '';
        }
        $('player-modal').classList.remove('hidden');

        try {
            const detail = await api(`/api/players/${encodeURIComponent(uuid)}`);
            $('modal-fb-json').textContent = detail.firebase ? JSON.stringify(detail.firebase, null, 2) : '(Firebase にデータなし)';
            $('modal-local-yml').textContent = detail.local_yml || '(ローカル userdata なし)';
        } catch (err) {
            $('modal-fb-json').textContent = `読み込みエラー: ${err.message}`;
        }
    }

    async function runPlayerAction(action, target, label = '') {
        const disp = label || target;
        let reason = 'Admin action';
        let duration = '1h';
        if (action === 'delete_firebase') {
            if (!confirm(`Firebase から ${disp} (${target}) のランキングデータを削除しますか？`)) return;
        } else if (action === 'ban' || action === 'kick') {
            const r = prompt(`${disp} を ${action.toUpperCase()} する理由を入力してください:`, 'ルール違反');
            if (r === null) return;
            reason = r.trim() || 'ルール違反';
        } else if (action === 'mute') {
            const d = prompt(`#${target} のミュート期間（例: 10m / 1h / 1d）:`, '1h');
            if (d === null) return;
            duration = d.trim() || '1h';
            const r = prompt('ミュート理由:', 'チャット違反');
            if (r === null) return;
            reason = r.trim() || 'チャット違反';
        } else if (action === 'unban') {
            if (!confirm(`${disp} の BAN を解除しますか？`)) return;
        }
        try {
            const res = await api('/api/players/action', {
                method: 'POST',
                body: { action, target, reason, duration },
            });
            showToast(res.message || `実行完了: /${res.command || action}`);
            loadPlayers(true);
            loadModeration();
        } catch (err) {
            showToast(`操作失敗: ${err.message}`, true);
        }
    }

    async function loadModeration() {
        try {
            const data = await api('/api/moderation');
            const bans = data.banned_players || [];
            $('mod-banned-list').innerHTML = bans.length
                ? bans.map((b) => `
                    <div class="mini-item">
                        <div><strong>${esc(b.name)}</strong> <small style="color:var(--text-muted)">${esc(b.reason || '')}</small></div>
                        <button type="button" class="btn btn-success btn-xs" data-paction="unban" data-target="${esc(b.name)}">解除</button>
                    </div>`).join('')
                : '<div class="empty-note">BAN 中のプレイヤーはいません。</div>';

            const ops = data.ops || [];
            $('mod-ops-list').innerHTML = ops.length
                ? ops.map((o) => `<div class="mini-item"><strong>${esc(o.name)}</strong><span>Level ${esc(o.level)}</span></div>`).join('')
                : '<div class="empty-note">OP 登録なし</div>';

            const logs = data.recent_match_logs || [];
            $('mod-matchlogs-list').innerHTML = logs.length
                ? logs.map((l) => `<div class="mini-item"><code>${esc(l.name)}</code><span style="color:var(--text-muted)">${esc(l.mtime)}</span></div>`).join('')
                : '<div class="empty-note">マッチログがありません。</div>';
        } catch (err) {
            showToast(`管理一覧取得失敗: ${err.message}`, true);
        }
    }

    // --- Site Config ---
    async function loadSiteConfig() {
        try {
            const data = await api('/api/site-config');
            const sc = data.site_config || {};
            const themeRadio = document.querySelector(`input[name="theme"][value="${sc.theme || 'snow'}"]`);
            if (themeRadio) themeRadio.checked = true;
            $('site-snow-enabled').checked = sc.snow_enabled !== false;
            $('site-snow-intensity').value = sc.snow_intensity || 'normal';
            $('site-ann-enabled').checked = Boolean(sc.announcement_enabled);
            $('site-ann-style').value = sc.announcement_style || 'winter';
            $('site-ann-text').value = sc.announcement_text || '';
            $('site-maint-enabled').checked = Boolean(sc.maintenance_enabled);
            $('site-maint-title').value = sc.maintenance_title || 'メンテナンス中';
            $('site-maint-message').value = sc.maintenance_message || '';
            $('site-updated-meta').textContent = sc.updated_at
                ? `最終更新: ${sc.updated_at} (${sc.updated_by || 'admin'})`
                : '最終更新: 初期設定';
        } catch (err) {
            showToast(`サイト設定の取得失敗: ${err.message}`, true);
        }
    }

    // --- Audit ---
    async function loadAudit() {
        try {
            const data = await api('/api/audit?limit=150');
            const lines = data.lines || [];
            const box = $('audit-output');
            box.innerHTML = lines.length
                ? lines.map((ln) => `<div class="log-line${ln.includes('failed') || ln.includes('error') ? ' err' : ''}">${esc(ln)}</div>`).join('')
                : '<div class="empty-note">監査ログはまだありません。</div>';
            box.scrollTop = box.scrollHeight;
        } catch (err) {
            showToast(`監査ログ取得失敗: ${err.message}`, true);
        }
    }

    // --- Event Bindings ---
    $('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = $('login-error');
        errEl.classList.add('hidden');
        const btn = $('login-submit-btn');
        btn.disabled = true;
        try {
            const res = await api('/api/auth/login', {
                method: 'POST',
                body: {
                    username: $('login-username').value.trim(),
                    password: $('login-password').value,
                    totp: $('login-totp').value.trim(),
                },
            });
            setStoredToken(res.token);
            state.username = res.username;
            state.totpEnabled = Boolean(res.totp_enabled);
            showDashboard();
            showToast('管理者ダッシュボードへログインしました');
        } catch (err) {
            if (err.data && err.data.require_totp) {
                $('login-totp-group').classList.remove('hidden');
                $('login-totp').focus();
            }
            errEl.textContent = err.message || 'ログインに失敗しました';
            errEl.classList.remove('hidden');
        } finally {
            btn.disabled = false;
        }
    });

    $('logout-btn').addEventListener('click', async () => {
        try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
        handleLoggedOut();
        showToast('ログアウトしました');
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
        btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
    });

    function openSidebar() {
        $('sidebar').classList.add('open');
        const bd = $('sidebar-backdrop');
        if (bd) bd.classList.remove('hidden');
    }
    function closeSidebar() {
        $('sidebar').classList.remove('open');
        const bd = $('sidebar-backdrop');
        if (bd) bd.classList.add('hidden');
    }
    $('sidebar-open-btn').addEventListener('click', openSidebar);
    $('sidebar-close-btn').addEventListener('click', closeSidebar);
    const sidebarBackdrop = $('sidebar-backdrop');
    if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeSidebar);

    $('global-refresh-btn').addEventListener('click', () => switchTab(state.activeTab));

    document.querySelectorAll('[data-power]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const action = btn.dataset.power;
            const jp = { start: '起動', restart: '再起動', stop: '停止' }[action] || action;
            if (!confirm(`マインクラフトサーバーを「${jp}」しますか？`)) return;
            try {
                const res = await api('/api/server/power', { method: 'POST', body: { action } });
                showToast(res.message || `${jp}を開始しました`);
                loadOverview();
            } catch (err) {
                showToast(`電源操作失敗: ${err.message}`, true);
            }
        });
    });

    $('console-filter').addEventListener('input', renderConsoleLines);
    $('console-refresh-btn').addEventListener('click', loadConsole);
    $('console-cmd-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = $('console-cmd-input');
        const cmd = input.value;
        input.value = '';
        sendCommand(cmd);
    });
    $('console-cmd-input').addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' && state.cmdHistory.length > 0) {
            e.preventDefault();
            state.cmdHistoryIdx = Math.min(state.cmdHistory.length - 1, state.cmdHistoryIdx + 1);
            e.target.value = state.cmdHistory[state.cmdHistoryIdx];
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            state.cmdHistoryIdx = Math.max(-1, state.cmdHistoryIdx - 1);
            e.target.value = state.cmdHistoryIdx === -1 ? '' : state.cmdHistory[state.cmdHistoryIdx];
        }
    });
    document.querySelectorAll('[data-qcmd]').forEach((btn) => {
        btn.addEventListener('click', () => sendCommand(btn.dataset.qcmd));
    });

    let searchDebounce = null;
    $('players-search').addEventListener('input', () => {
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => loadPlayers(false), 220);
    });
    $('players-refresh-btn').addEventListener('click', () => loadPlayers(true));
    $('mod-refresh-btn').addEventListener('click', loadModeration);

    $('players-tbody').addEventListener('click', (e) => {
        const inspectBtn = e.target.closest('[data-inspect]');
        if (inspectBtn) {
            openPlayerModal(inspectBtn.dataset.inspect);
            return;
        }
        const actBtn = e.target.closest('[data-paction]');
        if (actBtn) {
            runPlayerAction(actBtn.dataset.paction, actBtn.dataset.target, actBtn.dataset.label || '');
        }
    });

    $('mod-banned-list').addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-paction]');
        if (actBtn) runPlayerAction(actBtn.dataset.paction, actBtn.dataset.target);
    });

    $('modal-actions-bar').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mact]');
        if (btn) runPlayerAction(btn.dataset.mact, btn.dataset.target, btn.dataset.label || '');
    });
    const closeModal = () => $('player-modal').classList.add('hidden');
    $('modal-close-btn').addEventListener('click', closeModal);
    $('player-modal-backdrop').addEventListener('click', closeModal);

    $('site-config-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('site-save-btn');
        btn.disabled = true;
        try {
            const themeChecked = document.querySelector('input[name="theme"]:checked');
            const payload = {
                theme: themeChecked ? themeChecked.value : 'snow',
                snow_enabled: $('site-snow-enabled').checked,
                snow_intensity: $('site-snow-intensity').value,
                announcement_enabled: $('site-ann-enabled').checked,
                announcement_style: $('site-ann-style').value,
                announcement_text: $('site-ann-text').value.trim(),
                maintenance_enabled: $('site-maint-enabled').checked,
                maintenance_title: $('site-maint-title').value.trim() || 'メンテナンス中',
                maintenance_message: $('site-maint-message').value.trim(),
            };
            const res = await api('/api/site-config', { method: 'PUT', body: payload });
            const sc = res.site_config || {};
            $('site-updated-meta').textContent = `最終更新: ${sc.updated_at || '--'} (${sc.updated_by || state.username})`;
            showToast('サイト設定を保存し、公式サイトへ反映しました！');
        } catch (err) {
            showToast(`保存失敗: ${err.message}`, true);
        } finally {
            btn.disabled = false;
        }
    });

    $('cred-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const res = await api('/api/auth/credentials', {
                method: 'POST',
                body: {
                    current_password: $('cred-current-pw').value,
                    new_username: $('cred-new-user').value.trim(),
                    new_password: $('cred-new-pw').value,
                },
            });
            setStoredToken(res.token);
            state.username = res.username;
            $('admin-username-label').textContent = res.username;
            $('cred-current-pw').value = '';
            $('cred-new-pw').value = '';
            showToast('管理者 ID / パスワードを更新しました');
            loadAudit();
        } catch (err) {
            showToast(`更新失敗: ${err.message}`, true);
        }
    });

    $('totp-setup-btn').addEventListener('click', async () => {
        try {
            const res = await api('/api/auth/totp/setup', { method: 'POST' });
            $('totp-secret-display').textContent = res.secret;
            $('totp-setup-box').classList.remove('hidden');
            $('totp-verify-code').focus();
        } catch (err) {
            showToast(`セットアップ失敗: ${err.message}`, true);
        }
    });

    $('totp-enable-btn').addEventListener('click', async () => {
        try {
            await api('/api/auth/totp/enable', {
                method: 'POST',
                body: { code: $('totp-verify-code').value.trim() },
            });
            $('totp-verify-code').value = '';
            updateTotpUi(true);
            showToast('2段階認証（TOTP）を有効化しました');
            loadAudit();
        } catch (err) {
            showToast(`有効化失敗: ${err.message}`, true);
        }
    });

    $('totp-disable-btn').addEventListener('click', async () => {
        try {
            await api('/api/auth/totp/disable', {
                method: 'POST',
                body: { password: $('totp-disable-pw').value },
            });
            $('totp-disable-pw').value = '';
            updateTotpUi(false);
            showToast('2段階認証を解除しました');
            loadAudit();
        } catch (err) {
            showToast(`解除失敗: ${err.message}`, true);
        }
    });

    $('audit-refresh-btn').addEventListener('click', loadAudit);

    document.querySelectorAll('#analytics-range-pills .range-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#analytics-range-pills .range-pill').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            state.analyticsRange = btn.dataset.range || '7d';
            loadAnalytics();
        });
    });

    document.querySelectorAll('.mini-switch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.mini-switch-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            state.osBrowserMode = btn.dataset.osmode || 'os';
            renderOsBrowserChart();
        });
    });

    // --- Boot ---
    (async () => {
        checkApiHealth();
        const saved = getStoredToken();
        if (saved) {
            state.token = saved;
            try {
                const me = await api('/api/auth/me');
                state.username = me.username;
                state.totpEnabled = Boolean(me.totp_enabled);
                showDashboard();
                return;
            } catch {
                setStoredToken('');
            }
        }
    })();
})();
