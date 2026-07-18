
const API_BASE = '/api';
let currentUser = null;
let currentToken = null;
let currentView = 'home';
let isOnline = navigator.onLine;
let _navHistory = [];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}
function ensureChart()  { return typeof Chart  !== 'undefined' ? Promise.resolve() : loadScript('/static/chart.min.js'); }
function ensureXLSX()   { return typeof XLSX   !== 'undefined' ? Promise.resolve() : loadScript('/static/xlsx.full.min.js'); }
function ensureQRCode() { return typeof QRCode !== 'undefined' ? Promise.resolve() : loadScript('/static/qrcode.min.js'); }

function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (currentToken) headers['Authorization'] = `Bearer ${currentToken}`;
  return fetch(`${API_BASE}${path}`, { ...options, headers: { ...headers, ...options.headers } })
    .then(async res => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
      return data;
    });
}

function showToast(msg, type = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `ehs-toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity 0.3s'; setTimeout(() => toast.remove(), 300); }, duration);
}

function showLoading(show = true) {
  let overlay = document.getElementById('_api-loading');
  if (show) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = '_api-loading';
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(255,255,255,.75);z-index:500;display:flex;align-items:center;justify-content:center;';
      overlay.innerHTML = '<div style="width:36px;height:36px;border:4px solid #e2e8f0;border-top-color:#004B8D;border-radius:50%;animation:_spin .8s linear infinite"></div>';
      document.body.appendChild(overlay);
    }
    overlay.style.display = 'flex';
  } else {
    if (overlay) overlay.style.display = 'none';
  }
}

function formatDate(d) {
  if (!d) return '-';
  const date = new Date(d);
  return date.toLocaleDateString('pt-BR');
}

function formatDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('pt-BR');
}

function timeAgo(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d)) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `${Math.floor(diff/60)}min atrás`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h atrás`;
  return `${Math.floor(diff/86400)}d atrás`;
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function autoCapitalize(el) {
  el.addEventListener('input', function() {
    if (this.value && this.value.length === 1) {
      this.value = this.value.toUpperCase();
    }
  });
}

function formatCPF(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function getStatusBadge(status) {
  const labels = {
    pendente: 'Pendente', em_analise: 'Em Análise', aprovado: 'Aprovado',
    rejeitado: 'Rejeitado', devolvido: 'Devolvido', em_tratativa: 'Em Tratativa',
    concluido: 'Concluído'
  };
  return `<span class="badge-${status} text-xs font-semibold px-2 py-1 rounded-full">${labels[status] || status}</span>`;
}

function getPriorityIcon(p) {
  const icons = { critica: '🔴', alta: '🟠', media: '🟡', baixa: '🟢' };
  return icons[p] || '⚪';
}

function saveLocal(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {} }
function loadLocal(key) { try { return JSON.parse(localStorage.getItem(key)); } catch(e) { return null; } }

function saveSession(token, user) {
  currentToken = token;
  currentUser = user;
  saveLocal('ehs_token', token);
  saveLocal('ehs_user', user);
}

function loadSession() {
  const token = loadLocal('ehs_token');
  const user = loadLocal('ehs_user');
  if (token && user) { currentToken = token; currentUser = user; return true; }
  return false;
}

function logout() {
  currentToken = null;
  currentUser = null;
  localStorage.removeItem('ehs_token');
  localStorage.removeItem('ehs_user');
  renderLogin();
}

function applyDefaultLayout(perfil) {
  const saved = localStorage.getItem('ehs_layout_mode');
  let mode;
  if (saved === 'desktop' || saved === 'mobile') {
    mode = saved;
  } else {
    mode = (perfil === 'colaborador') ? 'mobile' : 'desktop';
  }
  _setLayoutMode(mode);
}

function toggleLayout() {
  const isDesktop = document.body.classList.contains('layout-desktop');
  const next = isDesktop ? 'mobile' : 'desktop';
  _setLayoutMode(next);
  localStorage.setItem('ehs_layout_mode', next);
  _updateLayoutToggleBtns(next);
}

function _setLayoutMode(mode) {
  if (mode === 'desktop') {
    document.body.classList.add('layout-desktop');
    document.body.classList.remove('layout-mobile');
  } else {
    document.body.classList.remove('layout-desktop');
    document.body.classList.add('layout-mobile');
  }
  _updateLayoutToggleBtns(mode);
}

function _updateLayoutToggleBtns(mode) {
  document.querySelectorAll('#layout-toggle-btn').forEach(btn => {
    if (mode === 'desktop') {
      btn.innerHTML = '<i class="fas fa-mobile-alt" style="font-size:13px;"></i><span style="font-size:11px;font-weight:600;letter-spacing:.2px;">Mobile</span>';
      btn.title = 'Mudar para layout mobile';
    } else {
      btn.innerHTML = '<i class="fas fa-desktop" style="font-size:13px;"></i><span style="font-size:11px;font-weight:600;letter-spacing:.2px;">Desktop</span>';
      btn.title = 'Mudar para layout desktop';
    }
  });
}

const _ROOT_VIEWS = new Set(['home', 'login', 'primeiro_acesso', 'registrar']);

function navigate(view, params = {}) {
  if (currentView && currentView !== view && !_ROOT_VIEWS.has(view)) {
    _navHistory.push({ view: currentView, params: window._navParams || {} });
    if (_navHistory.length > 20) _navHistory.shift();
  }
  if (_ROOT_VIEWS.has(view)) _navHistory = [];

  currentView = view;
  const app = document.getElementById('app');
  app.className = 'fade-in';
  window._navParams = params;

  const views = {
    login: renderLogin,
    primeiro_acesso: renderPrimeiroAcesso,
    registrar: renderRegistrar,
    home: renderHome,
    novo_cartao: renderNovoCartao,
    meus_cartoes: renderMeusCartoes,
    cartao_detalhe: () => renderCartaoDetalhe(params.id),
    fila_analise: renderFilaAnalise,
    dashboard: renderDashboard,
    dashboard_gerencial: renderDashboardGerencial,
    planos: renderPlanos,
    plano_detalhe: () => renderPlanoDetalhe(params.id),
    relatorios: renderRelatorios,
    relato: renderRelato,
    admin: renderAdmin,
    perfil: renderPerfil,
  };

  const fn = views[view];
  if (fn) fn();
  else renderHome();

  requestAnimationFrame(() => {
    const mode = document.body.classList.contains('layout-desktop') ? 'desktop' : 'mobile';
    _updateLayoutToggleBtns(mode);
  });

  updateBottomNav(view);
}

function navigateBack() {
  if (_navHistory.length > 0) {
    const prev = _navHistory.pop();
    currentView = prev.view;
    const app = document.getElementById('app');
    app.className = 'fade-in';
    window._navParams = prev.params;
    const views = {
      home: renderHome, meus_cartoes: renderMeusCartoes,
      fila_analise: renderFilaAnalise, dashboard: renderDashboard,
      dashboard_gerencial: renderDashboardGerencial,
      planos: renderPlanos, relatorios: renderRelatorios,
      admin: renderAdmin,
      cartao_detalhe: () => renderCartaoDetalhe(prev.params.id),
      plano_detalhe: () => renderPlanoDetalhe(prev.params.id),
    };
    const fn = views[prev.view];
    if (fn) fn(); else renderHome();
    requestAnimationFrame(() => {
      const mode = document.body.classList.contains('layout-desktop') ? 'desktop' : 'mobile';
      _updateLayoutToggleBtns(mode);
    });
    updateBottomNav(prev.view);
  } else {
    navigate('home');
  }
}

function updateBottomNav(view) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navMap = {
    home: 'nav-home', novo_cartao: 'nav-novo', meus_cartoes: 'nav-cartoes',
    fila_analise: 'nav-fila', dashboard: 'nav-dash', dashboard_gerencial: 'nav-dash',
    admin: 'nav-admin', relatorios: 'nav-rel'
  };
  const navId = navMap[view];
  if (navId) {
    const el = document.getElementById(navId);
    if (el) el.classList.add('active');
  }
}

function _navItem(id, icon, label, view) {
  return `
    <button id="${id}" class="nav-item" onclick="navigate('${view}')" style="-webkit-tap-highlight-color:transparent;">
      <div class="nav-icon"><i class="fas fa-${icon}"></i></div>
      <span style="font-size:10px;font-weight:500;letter-spacing:.1px;">${label}</span>
    </button>`;
}

function _navFAB(id, view) {
  return `
    <button id="${id}" class="nav-item" onclick="navigate('${view}')" style="-webkit-tap-highlight-color:transparent;margin-top:-22px;">
      <div style="
        width:50px;height:50px;border-radius:50%;
        background:linear-gradient(135deg,#004B8D 0%,#0086CE 100%);
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 6px 20px rgba(0,75,141,.45),0 2px 6px rgba(0,0,0,.12);
        border:3px solid #fff;
        transition:transform .15s,box-shadow .15s;">
        <i class="fas fa-plus" style="color:#fff;font-size:18px;font-weight:900;"></i>
      </div>
      <span style="font-size:10px;font-weight:500;letter-spacing:.1px;margin-top:2px;">Novo</span>
    </button>`;
}

function getBottomNav() {
  if (!currentUser) return '';
  const perfil = currentUser.perfil;
  let items = '';

  if (perfil === 'colaborador') {
    items =
      _navItem('nav-home',    'home',       'Início',      'home') +
      _navFAB ('nav-novo',                                 'novo_cartao') +
      _navItem('nav-cartoes', 'list-ul',    'Meus Cartões','meus_cartoes');

  } else if (perfil === 'tecnico_ehs') {
    items =
      _navItem('nav-home', 'home',       'Início',    'home') +
      _navItem('nav-fila', 'inbox',      'Fila',  'fila_analise') +
      _navFAB ('nav-novo',                            'novo_cartao') +
      _navItem('nav-dash', 'chart-bar',  'Dashboard', 'dashboard') +
      _navItem('nav-rel',  'file-excel', 'Relatórios','relatorios');

  } else if (perfil === 'gestor') {
    items =
      _navItem('nav-home',    'home',       'Início',    'home') +
      _navItem('nav-dash',    'chart-pie',  'Dashboard', 'dashboard_gerencial') +
      _navItem('nav-cartoes', 'list-ul',    'Cartões',   'meus_cartoes') +
      _navItem('nav-rel',     'file-excel', 'Relatórios','relatorios');

  } else if (perfil === 'admin') {
    items =
      _navItem('nav-home',  'home',      'Início',    'home') +
      _navItem('nav-fila',  'inbox',     'Fila',      'fila_analise') +
      _navItem('nav-dash',  'chart-bar', 'Dashboard', 'dashboard') +
      _navItem('nav-rel',   'file-excel','Relatórios','relatorios') +
      _navItem('nav-admin', 'cogs',      'Admin',     'admin');
  }

  return `
    <nav class="bottom-nav safe-bottom">
      <div style="display:flex;justify-content:space-around;align-items:flex-end;padding:6px 8px 4px;">
        ${items}
      </div>
    </nav>`;
}

function getHeader(title, showBack = false, showProfile = true) {
  const initial = currentUser ? currentUser.nome.charAt(0).toUpperCase() : '';
  const perfilLabel = currentUser ? ({ colaborador:'Colaborador', tecnico_ehs:'Técnico Previneprevine', gestor:'Gestor', admin:'Admin' }[currentUser.perfil] || '') : '';
  return `
    <header class="app-header text-white safe-top">
      <div style="display:flex;align-items:center;padding:10px 16px;gap:14px;min-height:72px;">

        ${showBack ? `
          <button onclick="navigateBack()" style="
            width:36px;height:36px;border-radius:50%;
            background:rgba(255,255,255,.15);border:none;cursor:pointer;
            display:flex;align-items:center;justify-content:center;
            flex-shrink:0;color:#fff;
            transition:background .15s;
            -webkit-tap-highlight-color:transparent;"
            onmousedown="this.style.background='rgba(255,255,255,.25)'"
            onmouseup="this.style.background='rgba(255,255,255,.15)'">
            <i class="fas fa-arrow-left" style="font-size:15px;"></i>
          </button>` : ''}

        <!-- Logo Previne - compacto, espaço otimizado -->
        <div style="
          background:#fff;
          border-radius:9px;
          padding:4px 8px;
          display:inline-flex;align-items:center;justify-content:center;
          flex-shrink:0;
          box-shadow:0 2px 8px rgba(0,0,0,.20);">
          <svg viewBox="0 0 100 46" xmlns="http://www.w3.org/2000/svg"
               style="height:38px;width:auto;display:block;">
            <defs>
              <linearGradient id="hYG" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stop-color="#F7B519"/>
                <stop offset="100%" stop-color="#009A44"/>
              </linearGradient>
              <linearGradient id="hB" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stop-color="#0086CE"/>
                <stop offset="100%" stop-color="#004B8D"/>
              </linearGradient>
            </defs>
            <!-- Onda amarela→verde (acima do texto) -->
            <path d="M38 2 C52 0, 70 0, 82 7 C90 12, 88 20, 78 22"
                  fill="none" stroke="url(#hYG)" stroke-width="4.5" stroke-linecap="round"/>
            <!-- Onda azul (diagonal) -->
            <path d="M20 14 C32 9, 50 7, 66 10 C80 13, 90 18, 100 10"
                  fill="none" stroke="url(#hB)" stroke-width="3" stroke-linecap="round"/>
            <!-- Texto "Previne" itálico -->
            <text x="0" y="44" font-family="Arial Black, Arial, sans-serif"
                  font-size="32" font-weight="900" font-style="italic"
                  fill="#004B8D" letter-spacing="-1">Previne</text>
          </svg>
        </div>

        <!-- Title block -->
        <div style="flex:1;min-width:0;">
          <div style="font-size:10px;color:rgba(255,255,255,.6);letter-spacing:.4px;text-transform:uppercase;font-weight:500;line-height:1;">PREVINE</div>
          <h1 style="font-size:17px;font-weight:700;color:#fff;line-height:1.3;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</h1>
        </div>

        <!-- Botão layout toggle - sempre visível quando logado -->
        ${currentUser ? `
          <button id="layout-toggle-btn" onclick="toggleLayout()" style="
            padding:6px 11px;border-radius:50px;
            background:rgba(255,255,255,.15);
            border:1.5px solid rgba(255,255,255,.28);
            color:#fff;cursor:pointer;flex-shrink:0;
            transition:background .15s;
            -webkit-tap-highlight-color:transparent;"
            onmouseenter="this.style.background='rgba(255,255,255,.25)'"
            onmouseleave="this.style.background='rgba(255,255,255,.15)'">
            <!-- conteúdo preenchido por _updateLayoutToggleBtns() -->
          </button>` : ''}

        <!-- Profile avatar -->
        ${showProfile && currentUser ? `
          <button onclick="navigate('perfil')" style="
            width:36px;height:36px;border-radius:50%;
            background:rgba(255,255,255,.2);
            border:1.5px solid rgba(255,255,255,.35);
            cursor:pointer;display:flex;align-items:center;justify-content:center;
            flex-shrink:0;color:#fff;
            font-size:14px;font-weight:700;
            box-shadow:0 2px 8px rgba(0,0,0,.2);
            -webkit-tap-highlight-color:transparent;"
            title="${currentUser.nome} \u00b7 ${perfilLabel}">
            ${initial}
          </button>` : ''}

      </div>
    </header>`;
}

function renderLogin() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div style="
      min-height:100vh;
      background:linear-gradient(150deg,#004B8D 0%,#003370 55%,#001a3c 100%);
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      padding:env(safe-area-inset-top,0) 20px env(safe-area-inset-bottom,0);
      position:relative;overflow:hidden;">

      <!-- fundo decorativo - círculos suaves -->
      <div style="position:absolute;top:-120px;right:-80px;width:320px;height:320px;border-radius:50%;background:rgba(255,255,255,.04);pointer-events:none;"></div>
      <div style="position:absolute;bottom:-80px;left:-60px;width:240px;height:240px;border-radius:50%;background:rgba(255,255,255,.03);pointer-events:none;"></div>
      <div style="position:absolute;top:40%;left:-100px;width:200px;height:200px;border-radius:50%;background:rgba(0,144,255,.08);pointer-events:none;"></div>

      <!-- Logo section -->
      <div style="text-align:center;margin-bottom:36px;position:relative;z-index:1;animation:_pop .5s cubic-bezier(.4,0,.2,1) both;">
        <!-- Logo card flutuante - compacto, sem espaço morto -->
        <div style="
          background:#fff;
          border-radius:20px;
          padding:16px 24px 14px;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          margin-bottom:20px;
          box-shadow:0 20px 64px rgba(0,0,0,.28),0 0 0 1px rgba(255,255,255,.12),inset 0 1px 0 rgba(255,255,255,.8);">
          <!-- Logo SVG Previne - viewBox ajustado ao conteúdo real -->
          <svg viewBox="0 0 100 46" xmlns="http://www.w3.org/2000/svg" style="width:auto;height:68px;display:block;">
            <defs>
              <linearGradient id="lgYG" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stop-color="#F7B519"/>
                <stop offset="100%" stop-color="#009A44"/>
              </linearGradient>
              <linearGradient id="lgB" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stop-color="#0086CE"/>
                <stop offset="100%" stop-color="#004B8D"/>
              </linearGradient>
            </defs>
            <!-- Onda amarela→verde -->
            <path d="M38 2 C52 0, 70 0, 82 7 C90 12, 88 20, 78 22"
                  fill="none" stroke="url(#lgYG)" stroke-width="4.5" stroke-linecap="round"/>
            <!-- Onda azul -->
            <path d="M20 14 C32 9, 50 7, 66 10 C80 13, 90 18, 100 10"
                  fill="none" stroke="url(#lgB)" stroke-width="3" stroke-linecap="round"/>
            <!-- Texto "Previne" itálico -->
            <text x="0" y="44" font-family="Arial Black, Arial, sans-serif"
                  font-size="32" font-weight="900" font-style="italic"
                  fill="#004B8D" letter-spacing="-1">Previne</text>
          </svg>
        </div>

        <!-- Título -->
        <div style="color:#fff;font-size:22px;font-weight:800;letter-spacing:-.4px;margin-bottom:6px;text-shadow:0 2px 12px rgba(0,0,0,.2);">
          Previneprevine
        </div>
        <div style="
          display:inline-flex;align-items:center;gap:6px;
          background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);
          border-radius:50px;padding:5px 14px;
          color:rgba(255,255,255,.85);font-size:12px;font-weight:500;">
          <i class="fas fa-shield-alt" style="font-size:10px;color:rgba(255,255,255,.7);"></i>
          Prevenção que transforma
        </div>
      </div>

      <!-- Login card -->
      <div style="
        width:100%;max-width:420px;
        background:#fff;
        border-radius:28px;
        box-shadow:0 24px 80px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.04),inset 0 1px 0 rgba(255,255,255,.9);
        padding:32px 28px 24px;
        position:relative;z-index:1;
        animation:_fadeIn .35s .1s cubic-bezier(.4,0,.2,1) both;">

        <div style="margin-bottom:24px;">
          <div style="font-size:22px;font-weight:800;color:#0f172a;letter-spacing:-.4px;margin-bottom:4px;">Bem-vindo</div>
          <div style="font-size:14px;color:#64748b;">Acesse com seu CPF ou matrícula</div>
        </div>

        <!-- Campo: login -->
        <div style="margin-bottom:14px;">
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;letter-spacing:.5px;text-transform:uppercase;margin-bottom:7px;">
            CPF ou Matrícula
          </label>
          <div style="position:relative;">
            <div style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:15px;pointer-events:none;">
              <i class="fas fa-user"></i>
            </div>
            <input id="login-id" type="text" inputmode="text" placeholder="000.000.000-00" autocomplete="username"
              style="width:100%;padding:14px 14px 14px 42px;border:1.5px solid #e2e8f0;border-radius:14px;font-size:16px;color:#0f172a;outline:none;box-sizing:border-box;background:#f8fafc;transition:border-color .15s,box-shadow .15s,background .15s;"
              onfocus="this.style.borderColor='#004B8D';this.style.boxShadow='0 0 0 3px rgba(0,75,141,.1)';this.style.background='#fff';"
              onblur="this.style.borderColor='#e2e8f0';this.style.boxShadow='none';this.style.background='#f8fafc';">
          </div>
        </div>

        <!-- Campo: senha -->
        <div style="margin-bottom:6px;">
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;letter-spacing:.5px;text-transform:uppercase;margin-bottom:7px;">
            Senha
          </label>
          <div style="position:relative;">
            <div style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#94a3b8;font-size:15px;pointer-events:none;">
              <i class="fas fa-lock"></i>
            </div>
            <input id="login-senha" type="password" placeholder="••••••••" autocomplete="current-password"
              style="width:100%;padding:14px 48px 14px 42px;border:1.5px solid #e2e8f0;border-radius:14px;font-size:16px;color:#0f172a;outline:none;box-sizing:border-box;background:#f8fafc;transition:border-color .15s,box-shadow .15s,background .15s;"
              onfocus="this.style.borderColor='#004B8D';this.style.boxShadow='0 0 0 3px rgba(0,75,141,.1)';this.style.background='#fff';"
              onblur="this.style.borderColor='#e2e8f0';this.style.boxShadow='none';this.style.background='#f8fafc';">
            <button onclick="togglePassword('login-senha')" tabindex="-1"
              style="position:absolute;right:14px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:#94a3b8;font-size:16px;padding:4px;transition:color .15s;"
              onmouseenter="this.style.color='#004B8D'" onmouseleave="this.style.color='#94a3b8'">
              <i id="login-senha-icon" class="fas fa-eye"></i>
            </button>
          </div>
        </div>

        <!-- Erro inline -->
        <div id="login-error" style="display:none;background:#fef2f2;border:1.5px solid #fecaca;color:#991b1b;font-size:13px;border-radius:12px;padding:11px 14px;margin-bottom:14px;margin-top:10px;display:flex;align-items:center;gap:8px;">
          <i class="fas fa-exclamation-circle" style="flex-shrink:0;"></i>
          <span id="login-error-msg"></span>
        </div>

        <!-- Botão principal -->
        <button onclick="doLogin()" id="login-btn"
          style="width:100%;padding:15px 24px;
            background:linear-gradient(135deg,#004B8D 0%,#003a6e 100%);
            color:#fff;border:none;border-radius:14px;
            font-size:15px;font-weight:700;cursor:pointer;
            box-shadow:0 6px 20px rgba(0,75,141,.38),0 1px 3px rgba(0,0,0,.1);
            margin-top:18px;margin-bottom:4px;
            display:flex;align-items:center;justify-content:center;gap:10px;
            transition:transform .12s,box-shadow .12s,opacity .12s;"
          onmousedown="this.style.transform='scale(.97)';this.style.boxShadow='0 2px 8px rgba(0,75,141,.3)'"
          onmouseup="this.style.transform='';this.style.boxShadow='0 6px 20px rgba(0,75,141,.38)'"
          ontouchstart="this.style.transform='scale(.97)'"
          ontouchend="this.style.transform=''">
          <i class="fas fa-arrow-right-to-bracket"></i>
          Entrar no Sistema
        </button>

        <!-- Links secundários -->
        <div style="margin-top:16px;border-top:1px solid #f1f5f9;padding-top:16px;display:flex;flex-direction:column;gap:6px;">
          <button onclick="navigate('primeiro_acesso')"
            style="width:100%;padding:10px;background:none;border:none;color:#004B8D;font-size:13px;font-weight:600;cursor:pointer;border-radius:10px;transition:background .15s;"
            onmouseenter="this.style.background='#f0f7ff'" onmouseleave="this.style.background='none'">
            <i class="fas fa-key" style="margin-right:6px;font-size:12px;"></i>
            Primeiro acesso? Criar senha
          </button>
          <button onclick="navigate('registrar')"
            style="width:100%;padding:10px;background:none;border:none;color:#94a3b8;font-size:12.5px;cursor:pointer;border-radius:10px;transition:background .15s;"
            onmouseenter="this.style.background='#f8fafc'" onmouseleave="this.style.background='none'">
            <i class="fas fa-user-plus" style="margin-right:6px;font-size:11px;"></i>
            Sou novo colaborador - Registrar
          </button>
        </div>
      </div>

      <!-- Rodapé de segurança -->
      <div style="margin-top:24px;display:flex;align-items:center;gap:8px;color:rgba(255,255,255,.4);font-size:11.5px;position:relative;z-index:1;">
        <i class="fas fa-lock" style="font-size:10px;"></i>
        <span>Acesso seguro · Dados protegidos pela LGPD</span>
      </div>
    </div>`;

  const errEl = document.getElementById('login-error');
  if (errEl) errEl.style.display = 'none';

  document.getElementById('login-senha').addEventListener('keypress', e => { if (e.key === 'Enter') doLogin(); });
  document.getElementById('login-id').addEventListener('keypress', e => { if (e.key === 'Enter') document.getElementById('login-senha').focus(); });
}

function togglePassword(inputId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(inputId + '-icon');
  if (input.type === 'password') { input.type = 'text'; icon.className = 'fas fa-eye-slash'; }
  else { input.type = 'password'; icon.className = 'fas fa-eye'; }
}

async function doLogin() {
  const login = document.getElementById('login-id').value.trim();
  const senha = document.getElementById('login-senha').value;
  const errEl  = document.getElementById('login-error');
  const errMsg = document.getElementById('login-error-msg');

  function showErr(msg) {
    if (errMsg) errMsg.textContent = msg;
    else if (errEl) errEl.textContent = msg;
    if (errEl) errEl.style.display = 'flex';
  }
  function hideErr() { if (errEl) errEl.style.display = 'none'; }

  hideErr();
  if (!login || !senha) { showErr('Preencha todos os campos'); return; }

  showLoading(true);
  try {
    const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ login, senha }) });
    saveSession(data.token, data.usuario);
    showLoading(false);
    applyDefaultLayout(data.usuario.perfil);
    if (data.usuario.primeiro_acesso) navigate('primeiro_acesso');
    else navigate('home');
  } catch (e) {
    showLoading(false);
    showErr(e.message);
  }
}

function renderPrimeiroAcesso() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="min-h-screen bg-gradient-to-b from-brand-600 to-brand-900 flex flex-col items-center justify-center px-6">
      <div class="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6">
        <div class="text-center mb-6">
          <div class="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <i class="fas fa-key text-brand-600 text-2xl"></i>
          </div>
          <h2 class="text-xl font-bold text-gray-800">Criar Senha</h2>
          <p class="text-gray-500 text-sm mt-1">Primeiro acesso - defina sua senha</p>
        </div>

        <div class="space-y-4">
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">CPF ou Matrícula</label>
            <input id="pa-login" type="text" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-brand-500 outline-none" placeholder="Seu CPF ou matrícula">
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Nova Senha</label>
            <div class="relative">
              <input id="pa-senha" type="password" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-brand-500 outline-none pr-12" placeholder="Mínimo 6 caracteres">
              <button onclick="togglePassword('pa-senha')" class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <i id="pa-senha-icon" class="fas fa-eye"></i>
              </button>
            </div>
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Confirmar Senha</label>
            <input id="pa-confirm" type="password" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-brand-500 outline-none" placeholder="Repita a senha">
          </div>

          <div id="pa-error" class="hidden bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3"></div>

          <button onclick="doPrimeiroAcesso()" class="w-full py-3 brand-gradient text-white rounded-xl font-bold shadow-lg">
            <i class="fas fa-check mr-2"></i>Definir Senha
          </button>
          <button onclick="navigate('login')" class="w-full py-2 text-gray-500 text-sm text-center">
            Voltar ao login
          </button>
        </div>
      </div>
    </div>`;
}

async function doPrimeiroAcesso() {
  const login = document.getElementById('pa-login').value.trim();
  const senha = document.getElementById('pa-senha').value;
  const confirm = document.getElementById('pa-confirm').value;
  const errEl = document.getElementById('pa-error');

  if (!login || !senha) { errEl.textContent = 'Preencha todos os campos'; errEl.classList.remove('hidden'); return; }
  if (senha !== confirm) { errEl.textContent = 'As senhas não conferem'; errEl.classList.remove('hidden'); return; }
  if (senha.length < 6) { errEl.textContent = 'Senha deve ter no mínimo 6 caracteres'; errEl.classList.remove('hidden'); return; }

  showLoading(true);
  try {
    await api('/auth/primeiro-acesso', { method: 'POST', body: JSON.stringify({ login, senha, confirmar_senha: confirm }) });
    showLoading(false);
    showToast('Senha criada com sucesso!', 'success');
    navigate('login');
  } catch(e) {
    showLoading(false);
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

function renderRegistrar() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="min-h-screen bg-gradient-to-b from-brand-600 to-brand-900 flex flex-col items-center justify-center px-6 py-8">
      <div class="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6">
        <div class="text-center mb-6">
          <i class="fas fa-user-plus text-brand-600 text-3xl mb-3"></i>
          <h2 class="text-xl font-bold text-gray-800">Novo Colaborador</h2>
          <p class="text-gray-500 text-sm">Registre-se para acessar o sistema</p>
        </div>
        <div class="space-y-3">
          <input id="reg-nome" type="text" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="Nome completo">
          <input id="reg-cpf" type="text" inputmode="numeric" maxlength="14" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="CPF (somente números)">
          <input id="reg-matricula" type="text" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="Matrícula (opcional)">
          <div class="relative">
            <input id="reg-senha" type="password" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 pr-12" placeholder="Senha (mín. 6 caracteres)">
            <button onclick="togglePassword('reg-senha')" class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"><i id="reg-senha-icon" class="fas fa-eye"></i></button>
          </div>
          <div id="reg-error" class="hidden bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3"></div>
          <button onclick="doRegistrar()" class="w-full py-3 brand-gradient text-white rounded-xl font-bold shadow-lg">
            <i class="fas fa-user-plus mr-2"></i>Criar Conta
          </button>
          <button onclick="navigate('login')" class="w-full py-2 text-gray-500 text-sm text-center">Voltar ao login</button>
        </div>
      </div>
    </div>`;

  document.getElementById('reg-cpf').addEventListener('input', function() {
    let v = this.value.replace(/\D/g, '').slice(0, 11);
    if (v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    else if (v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3');
    else if (v.length > 3) v = v.replace(/(\d{3})(\d{3})/, '$1.$2');
    this.value = v;
  });
}

async function doRegistrar() {
  const nome = document.getElementById('reg-nome').value.trim();
  const cpf = document.getElementById('reg-cpf').value.replace(/\D/g, '');
  const matricula = document.getElementById('reg-matricula').value.trim();
  const senha = document.getElementById('reg-senha').value;
  const errEl = document.getElementById('reg-error');

  if (!nome || !senha || (!cpf && !matricula)) {
    errEl.textContent = 'Preencha nome, CPF ou matrícula, e senha';
    errEl.classList.remove('hidden'); return;
  }

  showLoading(true);
  try {
    await api('/auth/registrar', { method: 'POST', body: JSON.stringify({ nome, cpf, matricula: matricula || undefined, senha }) });
    showLoading(false);
    showToast('Cadastro realizado! Faça login.', 'success');
    navigate('login');
  } catch(e) {
    showLoading(false);
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

async function renderHome() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Início')}
    <div style="padding:20px 16px 96px;">
      <div id="home-content">
        <div class="page-loading"><div class="page-spinner"></div></div>
      </div>
    </div>
    ${getBottomNav()}`;

  try {
    const stats = await api('/cartoes/dashboard/stats');
    renderHomeContent(stats);
  } catch(e) {
    if (e.message && (e.message.includes('401') || e.message.includes('não autorizado') || e.message.includes('Token'))) {
      logout(); return;
    }
    const hc = document.getElementById('home-content');
    if (hc) hc.innerHTML = `
      <div style="text-align:center;padding:48px 16px;">
        <div style="width:56px;height:56px;background:#fef2f2;border-radius:18px;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
          <i class="fas fa-exclamation-triangle" style="color:#ef4444;font-size:22px;"></i>
        </div>
        <div style="font-size:15px;font-weight:600;color:#374151;margin-bottom:6px;">Erro ao carregar dados</div>
        <div style="font-size:13px;color:#94a3b8;margin-bottom:20px;">${e.message || 'Verifique sua conexão'}</div>
        <button onclick="renderHome()" style="
          padding:11px 24px;background:#004B8D;color:#fff;border:none;border-radius:12px;
          font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(0,75,141,.3);">
          <i class="fas fa-rotate-right" style="margin-right:7px;"></i>Tentar novamente
        </button>
      </div>`;
  }
}

function renderHomeContent(stats) {
  const s = stats.stats || {};
  const perfil = currentUser.perfil;
  const nome = currentUser.nome.split(' ')[0];
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const dataBr = new Date().toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'});

  let heroCta = '';
  if (perfil === 'colaborador') {
    heroCta = `
      <button onclick="navigate('novo_cartao')" style="
        width:100%;padding:18px 20px;
        background:linear-gradient(135deg,#004B8D 0%,#0086CE 50%,#003a6e 100%);
        color:#fff;border:none;border-radius:20px;cursor:pointer;text-align:left;
        box-shadow:0 8px 28px rgba(0,75,141,.38),0 2px 6px rgba(0,0,0,.1);
        display:flex;align-items:center;gap:16px;
        transition:transform .14s,box-shadow .14s;
        -webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:52px;height:52px;background:rgba(255,255,255,.2);border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);">
          <i class="fas fa-plus" style="font-size:22px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:17px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Abrir Cartão de Observação</div>
          <div style="font-size:12.5px;color:rgba(255,255,255,.75);margin-top:4px;">Registrar ocorrência, risco ou elogio</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>
      <button onclick="navigate('relato')" style="
        width:100%;padding:15px 20px;margin-top:10px;
        background:linear-gradient(135deg,#dc2626 0%,#ef4444 50%,#b91c1c 100%);
        color:#fff;border:none;border-radius:18px;cursor:pointer;text-align:left;
        box-shadow:0 6px 20px rgba(220,38,38,.35),0 2px 6px rgba(0,0,0,.1);
        display:flex;align-items:center;gap:14px;
        transition:transform .14s,box-shadow .14s;
        -webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:46px;height:46px;background:rgba(255,255,255,.2);border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);">
          <i class="fas fa-triangle-exclamation" style="font-size:20px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:16px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Relato de Ocorrência</div>
          <div style="font-size:12px;color:rgba(255,255,255,.75);margin-top:3px;">Acidente com lesão ou quase acidente</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>`;
  } else if (['tecnico_ehs','admin'].includes(perfil)) {
    const pendentes = s.pendentes || 0;
    heroCta = `
      <button onclick="navigate('fila_analise')" style="
        width:100%;padding:18px 20px;
        background:linear-gradient(135deg,#c49000 0%,#FDB913 100%);
        color:#fff;border:none;border-radius:20px;cursor:pointer;text-align:left;
        box-shadow:0 8px 28px rgba(196,144,0,.35),0 2px 6px rgba(0,0,0,.1);
        display:flex;align-items:center;gap:16px;
        transition:transform .14s;-webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:52px;height:52px;background:rgba(255,255,255,.2);border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);position:relative;">
          <i class="fas fa-inbox" style="font-size:22px;"></i>
          ${pendentes > 0 ? `<span style="position:absolute;top:-6px;right:-6px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid rgba(196,144,0,.5);">${pendentes > 99 ? '99+' : pendentes}</span>` : ''}
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:17px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Fila de Análise</div>
          <div style="font-size:12.5px;color:rgba(255,255,255,.8);margin-top:4px;">${pendentes} cartão${pendentes !== 1 ? 'ões' : ''} aguardando análise</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>
      <button onclick="navigate('relato')" style="
        width:100%;padding:15px 20px;margin-top:10px;
        background:linear-gradient(135deg,#dc2626 0%,#ef4444 50%,#b91c1c 100%);
        color:#fff;border:none;border-radius:18px;cursor:pointer;text-align:left;
        box-shadow:0 6px 20px rgba(220,38,38,.35),0 2px 6px rgba(0,0,0,.1);
        display:flex;align-items:center;gap:14px;
        transition:transform .14s,box-shadow .14s;
        -webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:46px;height:46px;background:rgba(255,255,255,.2);border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);">
          <i class="fas fa-triangle-exclamation" style="font-size:20px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:16px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Relato de Ocorrência</div>
          <div style="font-size:12px;color:rgba(255,255,255,.75);margin-top:3px;">Acidente com lesão ou quase acidente</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>`;
  } else if (perfil === 'gestor') {
    heroCta = `
      <button onclick="navigate('dashboard_gerencial')" style="
        width:100%;padding:18px 20px;
        background:linear-gradient(135deg,#004B8D 0%,#00B2E3 100%);
        color:#fff;border:none;border-radius:20px;cursor:pointer;text-align:left;
        box-shadow:0 8px 28px rgba(0,75,141,.35);
        display:flex;align-items:center;gap:16px;
        transition:transform .14s;-webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:52px;height:52px;background:rgba(255,255,255,.2);border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);">
          <i class="fas fa-chart-pie" style="font-size:22px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:17px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Dashboard Gerencial</div>
          <div style="font-size:12.5px;color:rgba(255,255,255,.8);margin-top:4px;">Visão consolidada de indicadores de segurança</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>
      <button onclick="navigate('relato')" style="
        width:100%;padding:15px 20px;margin-top:10px;
        background:linear-gradient(135deg,#dc2626 0%,#ef4444 50%,#b91c1c 100%);
        color:#fff;border:none;border-radius:18px;cursor:pointer;text-align:left;
        box-shadow:0 6px 20px rgba(220,38,38,.35),0 2px 6px rgba(0,0,0,.1);
        display:flex;align-items:center;gap:14px;
        transition:transform .14s,box-shadow .14s;
        -webkit-tap-highlight-color:transparent;"
        onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''"
        ontouchstart="this.style.transform='scale(.98)'" ontouchend="this.style.transform=''">
        <div style="width:46px;height:46px;background:rgba(255,255,255,.2);border-radius:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid rgba(255,255,255,.25);">
          <i class="fas fa-triangle-exclamation" style="font-size:20px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:16px;font-weight:800;letter-spacing:-.3px;line-height:1.2;">Relato de Ocorrência</div>
          <div style="font-size:12px;color:rgba(255,255,255,.75);margin-top:3px;">Acidente com lesão ou quase acidente</div>
        </div>
        <i class="fas fa-chevron-right" style="color:rgba(255,255,255,.5);font-size:14px;flex-shrink:0;"></i>
      </button>`;
  }

  function statCard(label, value, sub, color, icon, bg) {
    return `
      <div style="background:#fff;border-radius:18px;padding:16px;box-shadow:var(--shadow-sm);border:1px solid rgba(0,0,0,.05);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:.4px;">${label}</span>
          <div style="width:30px;height:30px;border-radius:10px;background:${bg};display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-${icon}" style="font-size:13px;color:${color};"></i>
          </div>
        </div>
        <div style="font-size:32px;font-weight:900;color:${color};letter-spacing:-1px;line-height:1;">${value}</div>
        <div style="font-size:11.5px;color:#94a3b8;">${sub}</div>
      </div>`;
  }

  function quickLink(icon, label, view, color) {
    return `
      <button onclick="navigate('${view}')" style="
        width:100%;display:flex;align-items:center;gap:14px;
        padding:14px 16px;background:none;border:none;cursor:pointer;
        border-radius:14px;text-align:left;
        transition:background .14s;-webkit-tap-highlight-color:transparent;"
        onmouseenter="this.style.background='#f8fafc'" onmouseleave="this.style.background='none'"
        onmousedown="this.style.background='#f0f4f8'" onmouseup="this.style.background='#f8fafc'"
        ontouchstart="this.style.background='#f0f4f8'" ontouchend="this.style.background='none'">
        <div style="width:36px;height:36px;border-radius:12px;background:${color}18;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <i class="fas fa-${icon}" style="font-size:15px;color:${color};"></i>
        </div>
        <span style="flex:1;font-size:14px;font-weight:500;color:#1e293b;">${label}</span>
        <i class="fas fa-chevron-right" style="font-size:11px;color:#cbd5e1;"></i>
      </button>`;
  }

  const linksColaborador = quickLink('list-ul',              'Meus Cartões',        'meus_cartoes',       '#004B8D') +
                           quickLink('plus-circle',          'Novo Cartão',          'novo_cartao',        '#009A44') +
                           quickLink('triangle-exclamation', 'Relato de Ocorrência', 'relato',             '#ef4444');
  const linksEhs        = quickLink('inbox',                'Fila de Análise',      'fila_analise',       '#FDB913') +
                           quickLink('triangle-exclamation', 'Relato de Ocorrência', 'relato',             '#ef4444') +
                           quickLink('tasks',                'Planos de Ação',       'planos',             '#00B2E3') +
                           quickLink('chart-bar',            'Dashboard',            'dashboard',          '#004B8D') +
                           quickLink('plus-circle',          'Novo Cartão',          'novo_cartao',        '#009A44');
  const linksGestor     = quickLink('chart-pie',            'Dashboard',            'dashboard_gerencial','#004B8D') +
                           quickLink('triangle-exclamation', 'Relato de Ocorrência', 'relato',             '#ef4444') +
                           quickLink('list-ul',              'Todos os Cartões',     'meus_cartoes',       '#004B8D') +
                           quickLink('file-excel',           'Relatórios',           'relatorios',         '#009A44');
  const linksAdmin      = quickLink('inbox',                'Fila de Análise',      'fila_analise',       '#FDB913') +
                           quickLink('triangle-exclamation', 'Relato de Ocorrência', 'relato',             '#ef4444') +
                           quickLink('cogs',                 'Administração',        'admin',              '#6b7280') +
                           quickLink('chart-bar',            'Dashboard',            'dashboard',          '#004B8D') +
                           quickLink('plus-circle',          'Novo Cartão',          'novo_cartao',        '#009A44');
  const quickLinks = { colaborador: linksColaborador, tecnico_ehs: linksEhs, gestor: linksGestor, admin: linksAdmin }[perfil] || linksEhs;

  document.getElementById('home-content').innerHTML = `
    <div class="fade-in">

      <!-- Saudação -->
      <div style="margin-bottom:20px;">
        <div style="font-size:24px;font-weight:900;color:#0f172a;letter-spacing:-.5px;line-height:1.2;">
          ${saudacao}, ${nome}! <span style="font-size:22px;">👋</span>
        </div>
        <div style="font-size:13px;color:#94a3b8;margin-top:4px;font-weight:400;">${dataBr}</div>
      </div>

      <!-- CTA Hero -->
      <div style="margin-bottom:20px;">${heroCta}</div>

      <!-- Stats grid 2×2 -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
        ${statCard('Total',      s.total || 0,      '↑ '+(s.mes||0)+' este mês',        '#0f172a',  'layer-group', '#f1f5f9')}
        ${statCard('Hoje',       s.hoje || 0,       (s.semana||0)+' esta semana',         '#004B8D',  'calendar-day','#e8f1fa')}
        ${statCard('Pendentes',  s.pendentes || 0,  'Em análise: '+(s.em_analise||0),     '#c49000',  'clock',       '#fff8e1')}
        ${statCard('Concluídos', s.concluidos || 0, 'Aprovados: '+(s.aprovados||0),       '#007a3d',  'check-circle','#e6f7ef')}
      </div>

      <!-- Acesso Rápido -->
      <div style="background:#fff;border-radius:20px;box-shadow:var(--shadow-sm);border:1px solid rgba(0,0,0,.05);overflow:hidden;margin-bottom:20px;">
        <div style="padding:14px 16px 10px;border-bottom:1px solid #f1f5f9;">
          <div style="font-size:13px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Acesso Rápido</div>
        </div>
        <div style="padding:6px 0 4px;">
          ${quickLinks}
        </div>
      </div>

    </div>`;
}

let cartaoForm = {};
let cartaoStep = 1;
let cartaoAnexos = [];

async function renderNovoCartao() {
  cartaoForm = {
    uf:            currentUser?.unidade_uf   || null,
    unidade_id:    currentUser?.unidade_id   || null,
    _unidade_nome: currentUser?.unidade_nome || null,
  };
  cartaoStep = 1;
  cartaoAnexos = [];

  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Novo Cartão', true)}
    <div class="pb-24">
      <div id="cartao-form-container"></div>
    </div>
    ${getBottomNav()}`;

  renderCartaoStep();
}

function _cartaoBreadcrumb() {
  const TIPO_MAP = {
    risco:     { label: 'Obs. de Risco',   icon: 'exclamation-circle', cor: '#ef4444' },
    positiva:  { label: 'Obs. Positiva',   icon: 'thumbs-up',          cor: '#009A44' },
    ocorrencia:{ label: 'Ocorrência',      icon: 'file-alt',           cor: '#FDB913' },
  };
  const AREA_MAP = {
    seguranca_saude: { label: 'Saúde e Seg.', icon: 'shield-alt',  cor: '#004B8D' },
    meio_ambiente:   { label: 'Meio Ambiente', icon: 'leaf',        cor: '#009A44' },
  };
  const CAT_MAP = {
    1: { label: 'Comp. Inseguro',   icon: 'user-shield',         cor: '#FDB913' },
    2: { label: 'Cond. Insegura',   icon: 'exclamation-triangle', cor: '#ef4444' },
    3: { label: 'Meio Ambiente',    icon: 'leaf',                cor: '#009A44' },
  };

  const crumbs = [];

  if (cartaoForm.tipo_observacao) {
    const m = TIPO_MAP[cartaoForm.tipo_observacao] || { label: cartaoForm.tipo_observacao, icon: 'tag', cor: '#64748b' };
    crumbs.push({ ...m, step: 1 });
  }

  if (cartaoForm.area_impactada) {
    const m = AREA_MAP[cartaoForm.area_impactada] || { label: cartaoForm.area_impactada, icon: 'layer-group', cor: '#64748b' };
    crumbs.push({ ...m, step: 2 });
  }

  if (cartaoForm.categoria_id && cartaoForm.tipo_observacao !== 'positiva') {
    const m = CAT_MAP[cartaoForm.categoria_id] || { label: 'Categoria', icon: 'tag', cor: '#64748b' };
    crumbs.push({ ...m, step: 3 });
  }

  if (cartaoForm.categoria_id === 5 && cartaoForm.gravidade_acidente) {
    const GRAV_MAP = {
      leve:  { label: 'Ac. Leve',    icon: 'band-aid',         cor: '#009A44' },
      grave: { label: 'Ac. Maior',   icon: 'user-injured',      cor: '#ef4444' },
      fatal: { label: 'Fatalidade',  icon: 'skull-crossbones',  cor: '#1e1e1e' },
    };
    const gm = GRAV_MAP[cartaoForm.gravidade_acidente] || { label: cartaoForm.gravidade_acidente, icon: 'exclamation', cor: '#dc2626' };
    crumbs.push({ ...gm, step: 3 });
  }

  if (cartaoForm.subcategoria_nome) {
    const nomeCurto = cartaoForm.subcategoria_nome.length > 18
      ? cartaoForm.subcategoria_nome.substring(0, 16) + '...'
      : cartaoForm.subcategoria_nome;
    crumbs.push({ label: nomeCurto, icon: 'list-ul', cor: '#00B2E3', step: 4 });
  }

  if (cartaoForm._unidade_nome || cartaoForm._setor_nome) {
    const loc = [cartaoForm._unidade_nome, cartaoForm._setor_nome].filter(Boolean).join(' · ');
    const locCurto = loc.length > 20 ? loc.substring(0, 18) + '...' : loc;
    crumbs.push({ label: locCurto, icon: 'map-marker-alt', cor: '#7c3aed', step: 5 });
  }

  if (cartaoForm.descricao && cartaoForm.descricao.trim().length > 0) {
    const desc = cartaoForm.descricao.trim();
    const descCurta = desc.length > 18 ? desc.substring(0, 16) + '...' : desc;
    crumbs.push({ label: descCurta, icon: 'align-left', cor: '#64748b', step: 7 });
  }

  if (crumbs.length === 0) return '';

  const pills = crumbs.map((c, i) => {
    const isCurrent = (c.step === cartaoStep);
    const isLast = (i === crumbs.length - 1);
    const pillStyle = isCurrent
      ? `background:${c.cor};color:#fff;border-color:${c.cor};`
      : `background:${c.cor}18;color:${c.cor};border-color:${c.cor}40;`;
    const separator = (!isLast)
      ? `<i class="fas fa-chevron-right text-gray-300 mx-1" style="font-size:9px;flex-shrink:0;"></i>`
      : '';
    return `
      <div class="flex items-center" style="flex-shrink:0;">
        <div class="flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-medium whitespace-nowrap"
          style="${pillStyle}">
          <i class="fas fa-${c.icon}" style="font-size:10px;"></i>
          <span>${c.label}</span>
        </div>
        ${separator}
      </div>`;
  }).join('');

  return `
    <div class="bg-white border-b border-gray-100 px-3 py-2">
      <div class="flex items-center overflow-x-auto gap-0 pb-0.5" style="scrollbar-width:none;-ms-overflow-style:none;">
        ${pills}
      </div>
    </div>`;
}

function renderCartaoStep() {
  const container = document.getElementById('cartao-form-container');
  const totalSteps = 8;

  const progress = Math.round((cartaoStep / totalSteps) * 100);
  const stepNames = ['Tipo', 'Área', 'Categoria', 'Subtipo', 'Local', 'Evidências', 'Descrição', 'Ações'];

  const progressHtml = `
    <div class="bg-white px-4 pt-2.5 pb-2 border-b border-gray-100">
      <div class="flex justify-between items-center mb-1.5">
        <p class="text-xs font-semibold text-gray-500">Etapa ${cartaoStep}/${totalSteps} - <span class="text-brand-600">${stepNames[cartaoStep-1]}</span></p>
        <p class="text-xs text-gray-400">${progress}%</p>
      </div>
      <div class="w-full bg-gray-100 rounded-full h-1.5">
        <div class="brand-gradient h-1.5 rounded-full transition-all duration-500" style="width:${progress}%"></div>
      </div>
    </div>`;

  const steps = {
    1: renderStep1, 2: renderStep2, 3: renderStep3, 4: renderStep4,
    5: renderStep5, 6: renderStep6, 7: renderStep7, 8: renderStep8
  };

  const fn = steps[cartaoStep];
  if (fn) container.innerHTML = _cartaoBreadcrumb() + progressHtml + fn();

  if (cartaoStep === 4) loadSubcategorias();
  if (cartaoStep === 5) loadLocais();
}

function renderStep1() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Qual é a situação identificada?</h2>
      <p class="text-gray-500 text-sm mb-6">Selecione uma opção abaixo</p>

      <div class="space-y-3">
        <button onclick="selectTipoObservacao('risco')"
          class="w-full p-5 rounded-2xl border-2 text-left transition card-hover ${cartaoForm.tipo_observacao === 'risco' ? 'border-red-400 bg-red-50' : 'border-gray-200 bg-white'}"
          id="btn-risco">
          <div class="flex items-center">
            <div class="w-14 h-14 rounded-2xl bg-red-100 flex items-center justify-center mr-4 flex-shrink-0">
              <i class="fas fa-exclamation-triangle text-red-500 text-2xl"></i>
            </div>
            <div>
              <p class="font-bold text-gray-800 text-lg">Observação de Risco</p>
              <p class="text-gray-500 text-sm mt-1">Comportamento, condição insegura, dano ou quase acidente</p>
            </div>
          </div>
        </button>

        <button onclick="selectTipoObservacao('positiva')"
          class="w-full p-5 rounded-2xl border-2 text-left transition card-hover"
          style="${cartaoForm.tipo_observacao === 'positiva' ? 'border-color:#009A44;background:#e6f7ef;' : 'border-color:#e2e8f0;background:#fff;'}"
          id="btn-positiva">
          <div class="flex items-center">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center mr-4 flex-shrink-0" style="background:#e6f7ef;">
              <i class="fas fa-thumbs-up text-2xl" style="color:#009A44;"></i>
            </div>
            <div>
              <p class="font-bold text-gray-800 text-lg">Observação Positiva</p>
              <p class="text-gray-500 text-sm mt-1">Boas práticas, comportamento exemplar, elogio</p>
            </div>
          </div>
        </button>

        <button onclick="selectTipoObservacao('ocorrencia')"
          class="w-full p-5 rounded-2xl border-2 text-left transition card-hover"
          style="${cartaoForm.tipo_observacao === 'ocorrencia' ? 'border-color:#FDB913;background:#fff8e1;' : 'border-color:#e2e8f0;background:#fff;'}"
          id="btn-ocorrencia">
          <div class="flex items-center">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center mr-4 flex-shrink-0" style="background:#fff8e1;">
              <i class="fas fa-triangle-exclamation text-2xl" style="color:#FDB913;"></i>
            </div>
            <div>
              <p class="font-bold text-gray-800 text-lg">Relato de Ocorrência</p>
              <p class="text-gray-500 text-sm mt-1">Acidente com lesão ou quase acidente</p>
            </div>
          </div>
        </button>
      </div>

      ${cartaoForm.tipo_observacao
        ? `<p class="text-center text-sm text-brand-600 mt-4 animate-pulse"><i class="fas fa-circle-notch fa-spin mr-1"></i>Avançando...</p>`
        : `<p class="text-center text-sm text-gray-400 mt-4"><i class="fas fa-hand-pointer mr-1"></i>Toque em uma opção para continuar</p>`
      }
    </div>`;
}

function selectTipoObservacao(tipo) {
  cartaoForm.tipo_observacao = tipo;
  const btnRisco     = document.getElementById('btn-risco');
  const btnPositiva  = document.getElementById('btn-positiva');
  const btnOcorrencia = document.getElementById('btn-ocorrencia');
  if (btnRisco)      btnRisco.className      = `w-full p-5 rounded-2xl border-2 text-left transition card-hover ${tipo === 'risco'      ? 'border-red-400 bg-red-50'    : 'border-gray-200 bg-white'}`;
  if (btnPositiva)   { btnPositiva.className = 'w-full p-5 rounded-2xl border-2 text-left transition card-hover'; btnPositiva.style.cssText = tipo === 'positiva' ? 'border-color:#009A44;background:#e6f7ef;' : 'border-color:#e2e8f0;background:#fff;'; }
  if (btnOcorrencia) { btnOcorrencia.className = 'w-full p-5 rounded-2xl border-2 text-left transition card-hover'; btnOcorrencia.style.cssText = tipo === 'ocorrencia' ? 'border-color:#FDB913;background:#fff8e1;' : 'border-color:#e2e8f0;background:#fff;'; }

  if (tipo === 'ocorrencia') {
    setTimeout(() => navigate('relato'), 300);
    return;
  }
  setTimeout(() => nextStep(), 300);
}

function renderStep2() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Qual área foi impactada?</h2>
      <p class="text-gray-500 text-sm mb-6">Selecione a área de impacto</p>

      <div class="space-y-3">
        <button onclick="selectArea('seguranca_saude')"
          class="w-full p-5 rounded-2xl border-2 text-left transition card-hover ${cartaoForm.area_impactada === 'seguranca_saude' ? 'border-brand-400 bg-brand-50' : 'border-gray-200 bg-white'}">
          <div class="flex items-center">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center mr-4 flex-shrink-0" style="background:#e6f4fb;">
              <i class="fas fa-hard-hat text-2xl" style="color:#004B8D;"></i>
            </div>
            <div>
              <p class="font-bold text-gray-800 text-lg">Segurança e Saúde</p>
              <p class="text-gray-500 text-sm">EPI, máquinas, LOTO, ergonomia, condições de trabalho</p>
            </div>
          </div>
        </button>

        <button onclick="selectArea('meio_ambiente')"
          class="w-full p-5 rounded-2xl border-2 text-left transition card-hover"
          style="${cartaoForm.area_impactada === 'meio_ambiente' ? 'border-color:#009A44;background:#e6f7ef;' : 'border-color:#e2e8f0;background:#fff;'}">
          <div class="flex items-center">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center mr-4 flex-shrink-0" style="background:#e6f7ef;">
              <i class="fas fa-leaf text-2xl" style="color:#009A44;"></i>
            </div>
            <div>
              <p class="font-bold text-gray-800 text-lg">Meio Ambiente</p>
              <p class="text-gray-500 text-sm">Resíduos, vazamentos, consumo de recursos naturais</p>
            </div>
          </div>
        </button>
      </div>

      ${cartaoForm.area_impactada
        ? `<p class="text-center text-sm text-brand-600 mt-4 animate-pulse"><i class="fas fa-circle-notch fa-spin mr-1"></i>Avançando...</p>`
        : `<p class="text-center text-sm text-gray-400 mt-4"><i class="fas fa-hand-pointer mr-1"></i>Toque em uma opção para continuar</p>`
      }

      <div class="mt-4">
        <button onclick="prevStep()" class="w-full py-3 border-2 border-gray-200 text-gray-600 rounded-2xl font-medium">
          <i class="fas fa-arrow-left mr-1"></i>Voltar
        </button>
      </div>
    </div>`;
}

function selectArea(area) {
  cartaoForm.area_impactada = area;
  renderCartaoStep();
  setTimeout(() => nextStep(), 300);
}

function renderStep3() {
  if (cartaoForm.tipo_observacao === 'positiva') {
    cartaoForm.categoria_id = null;
    return `
      <div class="px-4 py-6 fade-in">
        <h2 class="text-xl font-bold text-gray-800 mb-2">Observação Positiva</h2>
        <p class="text-gray-500 text-sm mb-6">Para elogios e boas práticas, pule para o próximo passo</p>
        <div style="background:#e6f7ef;border:1px solid #80d4a8;border-radius:16px;padding:20px;margin-bottom:24px;">
          <i class="fas fa-thumbs-up text-3xl mb-3 block" style="color:#009A44;"></i>
          <p style="font-weight:600;color:#005c2e;">Ótimo! Você está registrando uma observação positiva.</p>
          <p style="font-size:14px;color:#007a3d;margin-top:4px;">Descreva o comportamento exemplar ou boa prática identificada.</p>
        </div>
        ${stepNavButtons()}
      </div>`;
  }

  const categorias = [
    { id: 1, nome: 'Comportamento Inseguro',         icone: 'user-shield',         cor: '#FDB913', desc: 'Uso de EPI, higienização, protocolos' },
    { id: 2, nome: 'Condição Insegura / Inadequada', icone: 'exclamation-triangle', cor: '#ef4444', desc: 'Equipamentos, piso, infraestrutura' },
    { id: 3, nome: 'Meio Ambiente',                  icone: 'leaf',                cor: '#009A44', desc: 'Resíduos, efluentes, sustentabilidade' },
  ];

  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Qual o tipo de ocorrência?</h2>
      <p class="text-gray-500 text-sm mb-5">Escolha a categoria que melhor descreve o que foi observado</p>

      <div class="grid grid-cols-2 gap-3 mb-4">
        ${categorias.map(cat => `
          <button onclick="selectCategoria(${cat.id})"
            class="p-4 rounded-2xl border-2 text-center transition active:scale-95 ${cartaoForm.categoria_id === cat.id ? 'border-4 shadow-md' : 'border-gray-200 bg-white'}"
            style="${cartaoForm.categoria_id === cat.id ? `border-color:${cat.cor};background:${cat.cor}15;` : ''}">
            <div class="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-2" style="background:${cat.cor}20">
              <i class="fas fa-${cat.icone} text-2xl" style="color:${cat.cor}"></i>
            </div>
            <p class="font-bold text-gray-800 text-sm leading-tight">${cat.nome}</p>
            <p class="text-gray-400 text-xs mt-1 leading-tight">${cat.desc}</p>
          </button>
        `).join('')}
      </div>

      ${!cartaoForm.categoria_id
        ? `<p class="text-center text-sm text-gray-400 mb-4"><i class="fas fa-hand-pointer mr-1"></i>Toque em uma categoria para continuar</p>`
        : `<p class="text-center text-sm text-brand-600 mb-4 animate-pulse"><i class="fas fa-circle-notch fa-spin mr-1"></i>Avançando...</p>`
      }

      <button onclick="prevStep()" class="w-full py-3 border-2 border-gray-200 text-gray-600 rounded-2xl font-medium mt-3">
        <i class="fas fa-arrow-left mr-1"></i>Voltar
      </button>
    </div>`;
}

function selectCategoria(id) {
  cartaoForm.categoria_id = id;
  cartaoForm.subcategoria_id = null;
  cartaoForm.subcategoria_complemento = null;
  cartaoForm.gravidade_acidente = null;
  cartaoForm._gravidade_label = null;
  renderCartaoStep();
  setTimeout(() => nextStep(), 350);
}

function renderStep4() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">O que foi observado?</h2>
      <p class="text-gray-500 text-sm mb-4">Selecione o item que melhor descreve a situação</p>

      <div id="subcategorias-list" class="space-y-2 mb-4">
        <div class="flex justify-center py-4"><div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>

      <div id="complemento-field" class="hidden mb-4">
        <label class="text-sm font-medium text-gray-700 block mb-2">Descreva o complemento <span class="text-red-500">*</span></label>
        <textarea id="subcategoria-complemento" rows="3"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 resize-none"
          placeholder="Descreva brevemente o que foi observado..."
          oninput="cartaoForm.subcategoria_complemento = this.value"></textarea>
        <p class="text-xs text-red-400 mt-1">Campo obrigatório para esta subcategoria</p>
        <!-- Botão Próximo aparece apenas quando o complemento é obrigatório -->
        <button onclick="nextStep()" class="w-full mt-3 py-3 brand-gradient text-white rounded-2xl font-bold shadow-md">
          Próximo <i class="fas fa-arrow-right ml-1"></i>
        </button>
      </div>

      ${!cartaoForm.subcategoria_id
        ? `<p class="text-center text-sm text-gray-400 mb-4"><i class="fas fa-hand-pointer mr-1"></i>Toque em uma opção para continuar</p>`
        : ''
      }

      <button onclick="prevStep()" class="w-full py-3 border-2 border-gray-200 text-gray-600 rounded-2xl font-medium">
        <i class="fas fa-arrow-left mr-1"></i>Voltar
      </button>
    </div>`;
}

async function loadSubcategorias() {
  if (!cartaoForm.categoria_id && cartaoForm.tipo_observacao !== 'positiva') return;

  try {
    const subs = await api(`/dados/subcategorias${cartaoForm.categoria_id ? `?categoria_id=${cartaoForm.categoria_id}` : ''}`);
    const list = document.getElementById('subcategorias-list');
    if (!list) return;

    if (!subs || subs.length === 0) {
      list.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Nenhuma opção disponível</p>';
      return;
    }

    list.innerHTML = subs.map(sub => {
      const sel = cartaoForm.subcategoria_id === sub.id;
      return `
      <button data-sub-id="${sub.id}" data-exige="${sub.exige_complemento ? '1' : '0'}"
        class="w-full text-left px-4 py-3 rounded-xl border-2 transition active:scale-95 ${sel ? 'border-blue-600 bg-blue-50' : 'border-gray-100 bg-white'}"
        id="sub-${sub.id}" style="cursor:pointer;">
        <div class="flex items-center">
          <div class="w-7 h-7 rounded-lg ${sel ? 'bg-blue-600' : 'bg-gray-100'} flex items-center justify-center mr-3 flex-shrink-0">
            ${sel ? '<i class="fas fa-check text-white text-xs"></i>' : `<span class="text-gray-500 text-xs font-bold">${sub.ordem}</span>`}
          </div>
          <span class="text-sm font-medium text-gray-700">${sub.nome}</span>
        </div>
      </button>`;
    }).join('');

    list.querySelectorAll('button[data-sub-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id   = parseInt(btn.dataset.subId);
        const exige = btn.dataset.exige === '1';
        const nome  = btn.querySelector('span')?.textContent?.trim() || '';
        selectSubcategoria(id, exige, nome);
      });
    });
  } catch(e) {
    console.error(e);
  }
}

function selectSubcategoria(id, exigeComplemento, nome) {
  cartaoForm.subcategoria_id = id;
  cartaoForm.subcategoria_nome = nome || null;

  document.querySelectorAll('#subcategorias-list button[data-sub-id]').forEach(btn => {
    const isThis = parseInt(btn.dataset.subId) === id;
    btn.classList.toggle('border-blue-600', isThis);
    btn.classList.toggle('bg-blue-50',      isThis);
    btn.classList.toggle('border-gray-100', !isThis);
    btn.classList.toggle('bg-white',        !isThis);
    const box = btn.querySelector('div > div');
    if (box) {
      box.classList.toggle('bg-blue-600', isThis);
      box.classList.toggle('bg-gray-100', !isThis);
      box.innerHTML = isThis
        ? '<i class="fas fa-check text-white text-xs"></i>'
        : `<span class="text-gray-500 text-xs font-bold">${btn.querySelector('div > div span')?.textContent || ''}</span>`;
    }
  });

  const complementoField = document.getElementById('complemento-field');
  if (exigeComplemento) {
    if (complementoField) complementoField.classList.remove('hidden');
    cartaoForm.subcategoria_complemento = null;
    setTimeout(() => complementoField?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  } else {
    if (complementoField) complementoField.classList.add('hidden');
    cartaoForm.subcategoria_complemento = null;
    setTimeout(() => nextStep(), 350);
  }
}

let _hierarquia = null;

async function getHierarquia() {
  if (_hierarquia) return _hierarquia;
  try {
    _hierarquia = await api('/cartoes/hierarquia/all');
  } catch(e) {
    _hierarquia = { ufs:[], unidades:[], setores:[], cargos:[], locais:[], unidade_setor_cargo:[], unidade_local:[] };
  }
  return _hierarquia;
}

function renderStep5() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Onde ocorreu?</h2>
      <p class="text-gray-500 text-sm mb-4">Informe o local da observação</p>

      <div class="space-y-3">

        <!-- UF -->
        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Estado (UF) <span class="text-red-500">*</span></label>
          <select id="loc-uf" onchange="onUfChange(this.value)"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue bg-white">
            <option value="">Selecione o estado</option>
          </select>
        </div>

        <!-- Unidade -->
        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Unidade <span class="text-red-500">*</span></label>
          <select id="loc-unidade" onchange="onUnidadeChange(this.value)"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue bg-white">
            <option value="">Selecione a unidade</option>
          </select>
        </div>

        <!-- Setor - sempre habilitado; populado ao escolher unidade -->
        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Setor</label>
          <select id="loc-setor" onchange="onSetorChange(this.value)"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue bg-white">
            <option value="">Selecione o setor</option>
          </select>
        </div>

        <!-- Local físico -->
        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Local físico</label>
          <select id="loc-local" onchange="cartaoForm.local_id = this.value || null; cartaoForm._local_nome = this.options[this.selectedIndex]?.text || null" disabled
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue bg-white disabled:opacity-50">
            <option value="">Selecione o local</option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Turno</label>
            <select id="loc-turno" onchange="cartaoForm.turno = this.value"
              class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue bg-white">
              <option value="A"   ${cartaoForm.turno === 'A'   ? 'selected' : ''}>Turno A</option>
              <option value="B"   ${cartaoForm.turno === 'B'   ? 'selected' : ''}>Turno B</option>
              <option value="C"   ${cartaoForm.turno === 'C'   ? 'selected' : ''}>Turno C</option>
              <option value="ADM" ${cartaoForm.turno === 'ADM' ? 'selected' : ''}>Administrativo</option>
            </select>
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Horário</label>
            <input type="time" id="loc-hora" value="${cartaoForm.hora_ocorrencia || ''}"
              class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-previne-blue"
              oninput="cartaoForm.hora_ocorrencia = this.value">
          </div>
        </div>
      </div>

      ${stepNavButtons()}
    </div>`;
}

async function loadLocais() {
  const h = await getHierarquia();

  if (!cartaoForm.uf) {
    const uid = cartaoForm.unidade_id || currentUser?.unidade_id;
    if (uid) {
      const uniObj = h.unidades.find(u => u.id == uid);
      if (uniObj?.uf) cartaoForm.uf = uniObj.uf;
    }
    if (!cartaoForm.uf && currentUser?.unidade_uf) {
      cartaoForm.uf = currentUser.unidade_uf;
    }
  }

  if (!cartaoForm.unidade_id && currentUser?.unidade_id) {
    cartaoForm.unidade_id = currentUser.unidade_id;
  }

  const selUf = document.getElementById('loc-uf');
  if (!selUf) return;
  selUf.innerHTML = '<option value="">Selecione o estado</option>' +
    h.ufs.map(uf => `<option value="${uf}" ${cartaoForm.uf === uf ? 'selected' : ''}>${uf === 'SP' ? 'SP - São Paulo' : 'RJ - Rio de Janeiro'}</option>`).join('');

  if (cartaoForm.uf) {
    await onUfChange(cartaoForm.uf, true);
  }
}

async function onUfChange(uf, restoring = false) {
  const h = await getHierarquia();
  cartaoForm.uf = uf || null;

  const selUni = document.getElementById('loc-unidade');
  if (!selUni) return;

  const unidades = h.unidades.filter(u => u.uf === uf);
  selUni.innerHTML = '<option value="">Selecione a unidade</option>' +
    unidades.map(u => `<option value="${u.id}" ${cartaoForm.unidade_id == u.id ? 'selected' : ''}>${u.nome}</option>`).join('');
  selUni.disabled = false;

  if (!restoring) {
    cartaoForm.unidade_id = null; cartaoForm.setor_id = null; cartaoForm.cargo_id = null; cartaoForm.local_id = null;
    resetSelect('loc-setor', 'Selecione o setor', false);
    resetSelect('loc-local', 'Selecione o local', true);
  } else if (cartaoForm.unidade_id) {
    await onUnidadeChange(cartaoForm.unidade_id, true);
  }
}

async function onUnidadeChange(unidadeId, restoring = false) {
  const h = await getHierarquia();
  cartaoForm.unidade_id = unidadeId ? parseInt(unidadeId) : null;
  const uniObj = h.unidades.find(u => u.id == unidadeId);
  cartaoForm._unidade_nome = uniObj ? uniObj.nome : null;

  const uscLinks = h.unidade_setor_cargo.filter(l => l.unidade_id == unidadeId);
  const setorIds = [...new Set(uscLinks.map(l => l.setor_id))];
  const setores = h.setores.filter(s => setorIds.includes(s.id));

  const selSetor = document.getElementById('loc-setor');
  if (selSetor) {
    selSetor.innerHTML = '<option value="">Selecione o setor</option>' +
      setores.map(s => `<option value="${s.id}" ${cartaoForm.setor_id == s.id ? 'selected' : ''}>${s.nome}</option>`).join('');
    selSetor.disabled = false;
  }

  const ulLinks = h.unidade_local.filter(l => l.unidade_id == unidadeId);
  const localIds = ulLinks.map(l => l.local_id);
  const locais = h.locais.filter(l => localIds.includes(l.id));

  const selLocal = document.getElementById('loc-local');
  if (selLocal) {
    selLocal.innerHTML = '<option value="">Selecione o local</option>' +
      locais.map(l => `<option value="${l.id}" ${cartaoForm.local_id == l.id ? 'selected' : ''}>${l.nome}</option>`).join('');
    selLocal.disabled = !unidadeId;
  }

  if (!restoring) {
    cartaoForm.setor_id = null; cartaoForm.cargo_id = null; cartaoForm.local_id = null;
  } else if (cartaoForm.setor_id) {
    await onSetorChange(cartaoForm.setor_id, true);
  }
}

async function onSetorChange(setorId, restoring = false) {
  const h = await getHierarquia();
  cartaoForm.setor_id = setorId ? parseInt(setorId) : null;
  const setorObj = h.setores.find(s => s.id == setorId);
  cartaoForm._setor_nome = setorObj ? setorObj.nome : null;

  const unidadeId = cartaoForm.unidade_id;
  const uscLinks = h.unidade_setor_cargo.filter(l => l.unidade_id == unidadeId && l.setor_id == setorId);
  const cargoIds = uscLinks.map(l => l.cargo_id);
  const cargos = h.cargos.filter(c => cargoIds.includes(c.id));

  const selCargo = document.getElementById('loc-cargo');
  if (selCargo) {
    selCargo.innerHTML = '<option value="">Selecione o cargo</option>' +
      cargos.map(c => `<option value="${c.id}" ${cartaoForm.cargo_id == c.id ? 'selected' : ''}>${c.nome}</option>`).join('');
    selCargo.disabled = !setorId;
  }

  if (!restoring) cartaoForm.cargo_id = null;
}

function resetSelect(id, placeholder, disabled = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = `<option value="">${placeholder}</option>`;
  el.disabled = disabled;
}

async function loadAreas() {}
async function loadSetores() {}

function renderStep6() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Evidências</h2>
      <p class="text-gray-500 text-sm mb-4">Tire uma foto ou selecione da galeria (opcional)</p>

      <!-- Camera / Gallery buttons -->
      <div class="grid grid-cols-2 gap-3 mb-4">
        <button onclick="capturePhoto('camera')"
          class="py-5 bg-brand-50 border-2 border-dashed border-brand-300 rounded-2xl flex flex-col items-center text-brand-600 active:scale-95 transition">
          <i class="fas fa-camera text-3xl mb-2"></i>
          <span class="text-sm font-medium">Tirar Foto</span>
        </button>
        <button onclick="capturePhoto('gallery')"
          class="py-5 bg-gray-50 border-2 border-dashed border-gray-300 rounded-2xl flex flex-col items-center text-gray-500 active:scale-95 transition">
          <i class="fas fa-images text-3xl mb-2"></i>
          <span class="text-sm font-medium">Galeria</span>
        </button>
      </div>

      <input type="file" id="photo-input" accept="image/*" capture="environment" multiple class="hidden" onchange="handlePhotos(event)">
      <input type="file" id="gallery-input" accept="image/*" multiple class="hidden" onchange="handlePhotos(event)">

      <!-- Preview -->
      <div id="photos-preview" class="grid grid-cols-3 gap-2 mb-4">
        ${cartaoAnexos.map((a, i) => `
          <div class="photo-preview aspect-square bg-gray-100 rounded-xl overflow-hidden">
            <img src="${a.preview}" class="w-full h-full object-cover">
            <button onclick="removePhoto(${i})" class="remove-btn"><i class="fas fa-times text-xs"></i></button>
          </div>
        `).join('')}
      </div>

      ${cartaoAnexos.length === 0 ? `
        <div class="text-center text-gray-400 py-4">
          <i class="fas fa-image text-4xl mb-2 block opacity-30"></i>
          <p class="text-sm">Nenhuma evidência adicionada</p>
          <p class="text-xs mt-1">A evidência visual acelera a análise</p>
        </div>
      ` : `<p class="text-center text-sm text-gray-500">${cartaoAnexos.length} foto(s) adicionada(s)</p>`}

      ${stepNavButtons()}
    </div>`;
}

function capturePhoto(source) {
  if (source === 'camera') {
    const input = document.getElementById('photo-input');
    input.setAttribute('capture', 'environment');
    input.click();
  } else {
    const input = document.getElementById('gallery-input');
    input.removeAttribute('capture');
    input.click();
  }
}

async function handlePhotos(event) {
  const files = Array.from(event.target.files);
  if (!files.length) return;

  for (const file of files) {
    if (cartaoAnexos.length >= 5) { showToast('Máximo de 5 fotos por cartão', 'warning'); break; }

    const compressed = await compressImage(file, 800, 0.7);
    const base64 = await fileToBase64(compressed);
    cartaoAnexos.push({
      nome: file.name,
      tipo: 'image/jpeg',
      tamanho: compressed.size,
      dados: base64,
      preview: URL.createObjectURL(compressed)
    });
  }

  event.target.value = '';
  renderCartaoStep();
}

function removePhoto(index) {
  cartaoAnexos.splice(index, 1);
  renderCartaoStep();
}

async function compressImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise(resolve => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(maxWidth / img.width, maxWidth / img.height, 1);
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', quality);
    };
    img.src = URL.createObjectURL(file);
  });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderStep7() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Descrição</h2>
      <p class="text-gray-500 text-sm mb-4">Descreva o que foi observado (complementar às seleções)</p>

      <div class="mb-4">
        <div class="flex justify-between items-center mb-2">
          <label class="text-sm font-medium text-gray-700">Descrição da ocorrência</label>
          <button onclick="melhorarTexto('descricao')" class="text-xs text-brand-600 font-medium flex items-center gap-1">
            <i class="fas fa-magic"></i> Melhorar com IA
          </button>
        </div>
        <textarea id="descricao-field" rows="5"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 resize-none"
          placeholder="Descreva o que foi visto, como aconteceu, qual o risco ou problema identificado..."
          oninput="cartaoForm.descricao = this.value; atualizarContadorDescricao()">${cartaoForm.descricao || ''}</textarea>
        <p class="text-xs mt-1 text-right" id="desc-count">
          <span id="desc-count-text" class="${(cartaoForm.descricao || '').length < 25 ? 'text-red-400 font-medium' : 'text-gray-400'}">
            ${(cartaoForm.descricao || '').length < 25
              ? `Mínimo 25 caracteres - faltam ${25 - (cartaoForm.descricao || '').length}`
              : `${(cartaoForm.descricao || '').length}/500`
            }
          </span>
        </p>
      </div>

      <div id="ia-suggestion" class="hidden bg-brand-50 border border-brand-200 rounded-xl p-4 mb-4">
        <div class="flex justify-between items-start mb-2">
          <p class="text-xs font-bold font-bold" style="color:#003a6e"><i class="fas fa-robot mr-1"></i>Sugestão da IA</p>
          <button onclick="document.getElementById('ia-suggestion').classList.add('hidden')" class="text-gray-400 text-xs">✕</button>
        </div>
        <p id="ia-text" class="text-sm text-gray-700"></p>
        <div class="flex gap-2 mt-3">
          <button onclick="aceitarSugestaoIA()" class="flex-1 py-2 bg-brand-600 text-white text-sm rounded-lg font-medium">Aceitar</button>
          <button onclick="document.getElementById('ia-suggestion').classList.add('hidden')" class="flex-1 py-2 bg-gray-200 text-gray-600 text-sm rounded-lg font-medium">Rejeitar</button>
        </div>
      </div>

      ${stepNavButtons()}
    </div>`;

}

async function melhorarTexto(campo) {
  const textarea = document.getElementById(`${campo}-field`) || document.getElementById(`${campo}`);
  const texto = textarea?.value;

  if (!texto || texto.length < 10) {
    showToast('Escreva pelo menos 10 caracteres para melhorar', 'warning');
    return;
  }

  const categoriaMap = { 1: 'Comportamento Inseguro', 2: 'Condição Insegura / Inadequada', 3: 'Meio Ambiente', 4: 'Quase Acidente', 5: 'Acidente' };
  const contexto = [
    cartaoForm.categoria_id ? `Categoria: ${categoriaMap[cartaoForm.categoria_id] || ''}` : '',
    cartaoForm.area_impactada === 'seguranca_saude' ? 'Área: Segurança e Saúde' : cartaoForm.area_impactada === 'meio_ambiente' ? 'Área: Meio Ambiente' : '',
  ].filter(Boolean).join(', ');

  const iaBox = document.getElementById('ia-suggestion');
  const iaText = document.getElementById('ia-text');
  iaText.textContent = 'Analisando e corrigindo texto...';
  iaBox.classList.remove('hidden');

  const btn = document.querySelector('[onclick="melhorarTexto(\'descricao\')"]');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processando...'; }

  try {
    const result = await api('/ai/melhorar', {
      method: 'POST',
      body: JSON.stringify({ texto, contexto })
    });

    if (result.error) {
      showToast(result.error, 'error');
      iaBox.classList.add('hidden');
      return;
    }

    iaText.textContent = result.resultado;
    iaBox.classList.remove('hidden');
  } catch (e) {
    showToast('Erro ao conectar com IA. Tente novamente.', 'error');
    iaBox.classList.add('hidden');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-magic"></i> Melhorar com IA'; }
  }
}

function aceitarSugestaoIA() {
  const sugestao = document.getElementById('ia-text').textContent;
  const textarea = document.getElementById('descricao-field');
  if (textarea) { textarea.value = sugestao; cartaoForm.descricao = sugestao; }
  document.getElementById('ia-suggestion').classList.add('hidden');
  atualizarContadorDescricao();
}

function atualizarContadorDescricao() {
  const MIN = 25;
  const len = (cartaoForm.descricao || '').length;
  const el = document.getElementById('desc-count-text');
  if (!el) return;
  if (len < MIN) {
    const faltam = MIN - len;
    el.textContent = `M\u00ednimo 25 caracteres \u2014 faltam ${faltam}`;
    el.className = 'text-red-400 font-medium';
  } else {
    el.textContent = `${len}/500`;
    el.style.color = '#009A44'; el.style.fontWeight = '500';
  }
}

function atualizarContadorAcoes() {
  const el = document.getElementById('acoes-count-text');
  if (!el) return;
  const chips = (cartaoForm._acoes_selecionadas || []).length > 0;
  const len   = (cartaoForm.acoes_imediatas_texto || '').length;
  if (chips || len >= 10) {
    el.textContent = len > 0 ? `${len}/300` : 'Op\u00e7\u00e3o selecionada \u2714';
    el.style.color = '#009A44'; el.style.fontWeight = '500';
  } else if (len > 0 && len < 10) {
    el.textContent = `M\u00ednimo 10 caracteres \u2014 faltam ${10 - len}`;
    el.className = 'text-red-400 font-medium';
  } else {
    el.textContent = 'Obrigat\u00f3rio \u2014 selecione uma op\u00e7\u00e3o ou descreva';
    el.className = 'text-red-400 font-medium';
  }
}

function renderStep8() {
  return `
    <div class="px-4 py-6 fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-2">Ações Imediatas <span class="text-red-500">*</span></h2>
      <p class="text-gray-500 text-sm mb-4">Selecione uma opção abaixo ou descreva a ação tomada</p>

      <!-- Quick options -->
      <div class="mb-4">
        <p class="text-sm font-medium text-gray-700 mb-2">Selecione se aplicável:</p>
        <div class="flex flex-wrap gap-2">
          ${[
            'Isolei a área', 'Informei o supervisor', 'Parei a máquina',
            'Recolhi o material', 'Usei EPI adequado', 'Limpei o local'
          ].map(acao => `
            <button onclick="toggleAcaoImediata('${acao}')"
              class="chip ${cartaoForm._acoes_selecionadas?.includes(acao) ? 'selected' : ''}"
              id="acao-${acao.replace(/\s/g, '-')}">
              ${acao}
            </button>
          `).join('')}
        </div>
      </div>

      <div>
        <div class="flex justify-between items-center mb-2">
          <label class="text-sm font-medium text-gray-700">Complemento / Detalhe</label>
          <button onclick="melhorarTextoAcoes()" class="text-xs text-brand-600 font-medium">
            <i class="fas fa-magic mr-1"></i>IA
          </button>
        </div>
        <textarea id="acoes-field" rows="3"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 resize-none"
          placeholder="Descreva a ação tomada no momento..."
          oninput="cartaoForm.acoes_imediatas_texto = this.value; atualizarContadorAcoes()">${cartaoForm.acoes_imediatas_texto || ''}</textarea>
        <p class="text-xs mt-1 text-right">
          <span id="acoes-count-text" class="${!(cartaoForm._acoes_selecionadas||[]).length && (cartaoForm.acoes_imediatas_texto||'').length < 10 ? 'text-red-400 font-medium' : 'text-gray-400'}">
            ${!(cartaoForm._acoes_selecionadas||[]).length && !(cartaoForm.acoes_imediatas_texto||'').trim()
              ? 'Obrigatório - selecione uma opção ou descreva'
              : (cartaoForm.acoes_imediatas_texto||'').length + '/300'
            }
          </span>
        </p>
      </div>

      <!-- Summary before submit -->
      <div class="mt-5 bg-gray-50 rounded-2xl p-4 mb-4">
        <p class="font-bold text-gray-700 mb-3">📋 Resumo do Cartão</p>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between">
            <span class="text-gray-500">Tipo:</span>
            <span class="font-medium ${cartaoForm.tipo_observacao === 'risco' ? '' : ''}">
              ${cartaoForm.tipo_observacao === 'risco' ? 'Observação de Risco' : 'Observação Positiva'}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500">Área:</span>
            <span class="font-medium">${cartaoForm.area_impactada === 'seguranca_saude' ? 'Seg. e Saúde' : 'Meio Ambiente'}</span>
          </div>
          ${cartaoForm.categoria_id ? `
            <div class="flex justify-between">
              <span class="text-gray-500">Categoria:</span>
              <span class="font-medium">${{1:'Comportamento Inseguro',2:'Condição Insegura / Inadequada',3:'Meio Ambiente',4:'Quase Acidente',5:'Acidente'}[cartaoForm.categoria_id] || ''}</span>
            </div>
          ` : ''}
          <div class="flex justify-between">
            <span class="text-gray-500">Evidências:</span>
            <span class="font-medium">${cartaoAnexos.length} foto(s)</span>
          </div>
        </div>
      </div>

      <button onclick="submitCartao()"
        class="w-full py-4 brand-gradient text-white rounded-2xl font-bold text-lg shadow-lg active:opacity-90">
        <i class="fas fa-paper-plane mr-2"></i>Enviar Cartão
      </button>
      <button onclick="prevStep()" class="w-full py-3 text-gray-500 text-center mt-2">
        <i class="fas fa-arrow-left mr-1"></i>Voltar
      </button>
    </div>`;
}

function toggleAcaoImediata(acao) {
  if (!cartaoForm._acoes_selecionadas) cartaoForm._acoes_selecionadas = [];
  const idx = cartaoForm._acoes_selecionadas.indexOf(acao);
  if (idx >= 0) cartaoForm._acoes_selecionadas.splice(idx, 1);
  else cartaoForm._acoes_selecionadas.push(acao);

  const btn = document.getElementById(`acao-${acao.replace(/\s/g, '-')}`);
  if (btn) btn.className = `chip ${cartaoForm._acoes_selecionadas.includes(acao) ? 'selected' : ''}`;
  atualizarContadorAcoes();
}

async function melhorarTextoAcoes() {
  const selecionadas = cartaoForm._acoes_selecionadas || [];
  const textoDigitado = document.getElementById('acoes-field')?.value || '';
  const combinado = [...selecionadas, textoDigitado].filter(Boolean).join('. ');

  if (!combinado || combinado.trim().length < 5) {
    showToast('Selecione ou escreva alguma ação primeiro', 'warning');
    return;
  }

  const ta = document.getElementById('acoes-field');
  const btnIA = document.querySelector('[onclick="melhorarTextoAcoes()"]');
  if (btnIA) { btnIA.disabled = true; btnIA.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }

  try {
    const result = await api('/ai/melhorar', {
      method: 'POST',
      body: JSON.stringify({
        texto: combinado,
        contexto: 'Ações imediatas tomadas após observação de segurança'
      })
    });

    if (result.error) { showToast(result.error, 'error'); return; }

    if (ta) { ta.value = result.resultado; cartaoForm.acoes_imediatas_texto = result.resultado; }
    showToast('Texto aprimorado com IA!', 'success');
  } catch (e) {
    showToast('Erro ao conectar com IA', 'error');
  } finally {
    if (btnIA) { btnIA.disabled = false; btnIA.innerHTML = '<i class="fas fa-magic mr-1"></i>IA'; }
  }
}

function stepNavButtons() {
  return `
    <div class="flex gap-3 mt-4">
      ${cartaoStep > 1 ? `
        <button onclick="prevStep()" class="flex-1 py-3 border-2 border-gray-200 text-gray-600 rounded-2xl font-medium active:bg-gray-50">
          <i class="fas fa-arrow-left mr-1"></i>Voltar
        </button>
      ` : ''}
      <button onclick="nextStep()" class="flex-1 py-3 brand-gradient text-white rounded-2xl font-bold shadow-md active:opacity-90">
        Próximo <i class="fas fa-arrow-right ml-1"></i>
      </button>
    </div>`;
}

function highlightError(fieldId) {
  const el = document.getElementById(fieldId);
  if (!el) return;
  el.classList.add('border-red-400', 'bg-red-50');
  el.focus();
  setTimeout(() => el.classList.remove('border-red-400', 'bg-red-50'), 2500);
}

function nextStep() {
  if (cartaoStep === 1 && !cartaoForm.tipo_observacao) {
    showToast('Selecione o tipo de observação', 'warning'); return;
  }

  if (cartaoStep === 2 && !cartaoForm.area_impactada) {
    showToast('Selecione a área impactada', 'warning'); return;
  }

  if (cartaoStep === 3 && cartaoForm.tipo_observacao === 'risco' && !cartaoForm.categoria_id) {
    showToast('Selecione o tipo de ocorrência', 'warning'); return;
  }

  if (cartaoStep === 4 && cartaoForm.tipo_observacao === 'risco') {
    if (!cartaoForm.subcategoria_id) {
      showToast('Selecione o item observado', 'warning'); return;
    }
    const compField = document.getElementById('complemento-field');
    const compVisivel = compField && !compField.classList.contains('hidden');
    if (compVisivel && !(cartaoForm.subcategoria_complemento || '').trim()) {
      showToast('Preencha o campo de complemento obrigatório', 'warning');
      highlightError('subcategoria-complemento');
      return;
    }
  }

  if (cartaoStep === 5) {
    const selUf     = document.getElementById('loc-uf');
    const selUni    = document.getElementById('loc-unidade');
    const selSetor  = document.getElementById('loc-setor');
    const selLocal  = document.getElementById('loc-local');
    const selTurno  = document.getElementById('loc-turno');
    if (selUf)    cartaoForm.uf         = selUf.value    || null;
    if (selUni)   cartaoForm.unidade_id = selUni.value   ? parseInt(selUni.value) : null;
    if (selSetor) cartaoForm.setor_id   = selSetor.value ? parseInt(selSetor.value) : null;
    if (selLocal) cartaoForm.local_id   = selLocal.value ? parseInt(selLocal.value) : null;
    if (selTurno) cartaoForm.turno      = selTurno.value || null;
    if (!cartaoForm.uf) {
      showToast('Selecione o estado (UF)', 'warning');
      highlightError('loc-uf');
      return;
    }
    if (!cartaoForm.unidade_id) {
      showToast('Selecione a unidade', 'warning');
      highlightError('loc-unidade');
      return;
    }
  }

  if (cartaoStep === 7 && cartaoForm.tipo_observacao === 'positiva') {
    const descricao = (cartaoForm.descricao || '').trim();
    if (!descricao) {
      showToast('A descrição é obrigatória', 'warning');
      highlightError('descricao-field');
      return;
    }
    const MIN = 25;
    if (descricao.length < MIN) {
      const faltam = MIN - descricao.length;
      showToast(`Descrição muito curta - escreva mais ${faltam} caractere${faltam !== 1 ? 's' : ''}`, 'warning');
      highlightError('descricao-field');
      return;
    }
    cartaoForm._acoes_selecionadas = [];
    cartaoForm.acoes_imediatas_texto = '';
    submitCartao();
    return;
  }

  if (cartaoStep === 7) {
    const descricao = (cartaoForm.descricao || '').trim();
    if (!descricao) {
      showToast('A descrição é obrigatória', 'warning');
      highlightError('descricao-field');
      return;
    }
    const MIN = 25;
    if (descricao.length < MIN) {
      const faltam = MIN - descricao.length;
      showToast(`Descrição muito curta - escreva mais ${faltam} caractere${faltam !== 1 ? 's' : ''}`, 'warning');
      highlightError('descricao-field');
      return;
    }
  }

  if (cartaoStep === 8) {
    const chips  = (cartaoForm._acoes_selecionadas || []).length > 0;
    const texto  = (cartaoForm.acoes_imediatas_texto || '').trim();
    if (!chips && !texto) {
      showToast('Informe ao menos uma ação imediata ou selecione uma opção', 'warning');
      highlightError('acoes-field');
      return;
    }
    if (!chips && texto.length < 10) {
      showToast('Descreva melhor a ação tomada (mínimo 10 caracteres)', 'warning');
      highlightError('acoes-field');
      return;
    }
  }

  if (cartaoStep === 2 && cartaoForm.tipo_observacao === 'positiva') cartaoStep = 5;
  else if (cartaoStep === 3 && cartaoForm.tipo_observacao === 'positiva') cartaoStep = 5;
  else if (cartaoStep === 8 && cartaoForm.tipo_observacao === 'positiva') { submitCartao(); return; }
  else cartaoStep++;

  if (cartaoStep > 8) { submitCartao(); return; }
  renderCartaoStep();
}

function prevStep() {
  if (cartaoStep <= 1) { navigate('home'); return; }
  if (cartaoStep === 5 && cartaoForm.tipo_observacao === 'positiva') cartaoStep = 2;
  else if (cartaoStep === 8 && cartaoForm.tipo_observacao === 'positiva') cartaoStep = 7;
  else cartaoStep--;
  renderCartaoStep();
}

async function submitCartao() {
  const acoes = [];
  if (cartaoForm._acoes_selecionadas?.length) acoes.push(cartaoForm._acoes_selecionadas.join(', '));
  if (cartaoForm.acoes_imediatas_texto) acoes.push(cartaoForm.acoes_imediatas_texto);
  cartaoForm.acoes_imediatas = acoes.join('. ') || null;

  if (!cartaoForm.tipo_observacao || !cartaoForm.area_impactada) {
    showToast('Preencha os campos obrigatórios', 'error'); return;
  }

  showLoading(true);

  try {
    const payload = {
      ...cartaoForm,
      anexos: cartaoAnexos.map(a => ({ nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, dados: a.dados }))
    };
    delete payload._acoes_selecionadas;
    delete payload.acoes_imediatas_texto;
    delete payload._gravidade_label;

    const result = await api('/cartoes', { method: 'POST', body: JSON.stringify(payload) });
    showLoading(false);

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-brand-600 to-brand-900 flex flex-col items-center justify-center px-6 text-center">
        <div class="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl">
          <div class="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4" style="background:#e6f7ef;">
            <i class="fas fa-check text-4xl" style="color:#009A44;"></i>
          </div>
          <h2 class="text-2xl font-bold text-gray-800 mb-2">Cartão Enviado!</h2>
          <p class="text-gray-500 mb-4">Sua observação foi registrada com sucesso e será analisada pela equipe Previneprevine.</p>
          <div class="bg-brand-50 rounded-xl px-4 py-3 mb-6">
            <p class="text-xs text-gray-500">Número do Cartão</p>
            <p class="font-bold" style="color:#003a6e font-bold text-xl">${result.numero}</p>
          </div>
          <button onclick="navigate('meus_cartoes')" class="w-full py-3 brand-gradient text-white rounded-xl font-bold mb-3">
            Ver Meus Cartões
          </button>
          <button onclick="navigate('novo_cartao')" class="w-full py-3 border-2 border-brand-300 text-brand-600 rounded-xl font-bold">
            Abrir Outro Cartão
          </button>
        </div>
      </div>`;
  } catch(e) {
    showLoading(false);
    showToast('Erro ao enviar: ' + e.message, 'error');
  }
}

async function renderMeusCartoes() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Meus Cartões', false)}
    <div class="pb-24">
      <!-- Filters -->
      <div class="bg-white px-4 py-3 border-b border-gray-100 sticky top-16 z-30">
        <div class="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button onclick="filterCartoes('')" class="filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium bg-brand-500 text-white" data-filter="">Todos</button>
          <button onclick="filterCartoes('pendente')" class="filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="pendente">Pendentes</button>
          <button onclick="filterCartoes('aprovado')" class="filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="aprovado">Aprovados</button>
          <button onclick="filterCartoes('concluido')" class="filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="concluido">Concluídos</button>
          <button onclick="filterCartoes('devolvido')" class="filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="devolvido">Devolvidos</button>
        </div>
      </div>
      <div id="cartoes-list" class="px-4 pt-3">
        <div class="flex justify-center py-8"><div class="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>
    </div>
    ${getBottomNav()}`;

  loadCartoes('');
}

let currentFilter = '';
async function filterCartoes(status) {
  currentFilter = status;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    const isActive = btn.dataset.filter === status;
    btn.className = `filter-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium ${isActive ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-600'}`;
  });
  loadCartoes(status);
}

async function loadCartoes(status) {
  const list = document.getElementById('cartoes-list');
  if (!list) return;
  list.innerHTML = '<div class="flex justify-center py-8"><div class="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>';

  try {
    const params = status ? `?status=${status}` : '';
    const data = await api(`/cartoes${params}`);

    if (!data.cartoes || data.cartoes.length === 0) {
      list.innerHTML = `
        <div class="text-center py-12">
          <i class="fas fa-inbox text-5xl text-gray-200 mb-4 block"></i>
          <p class="text-gray-500 font-medium">Nenhum cartão encontrado</p>
          <p class="text-gray-400 text-sm mb-4">Abra seu primeiro cartão de observação</p>
          <button onclick="navigate('novo_cartao')" class="px-6 py-3 brand-gradient text-white rounded-xl font-medium">
            <i class="fas fa-plus mr-2"></i>Abrir Cartão
          </button>
        </div>`;
      return;
    }

    list.innerHTML = data.cartoes.map(c => renderCartaoCard(c)).join('');
  } catch(e) {
    list.innerHTML = `<p class="text-center text-red-500 py-8">Erro: ${e.message}</p>`;
  }
}

function renderCartaoCard(c) {
  const corCategoria = c.categoria_cor || '#004B8D';
  return `
    <div onclick="navigate('cartao_detalhe', {id: ${c.id}})"
      class="bg-white rounded-2xl shadow-sm border border-gray-100 mb-3 overflow-hidden card-hover cursor-pointer priority-${c.prioridade}">
      <div class="p-4">
        <div class="flex justify-between items-start mb-2">
          <div>
            <p class="text-xs text-gray-400 font-mono">${c.numero}</p>
            <p class="font-bold text-gray-800 mt-0.5">${c.categoria_nome || (c.tipo_observacao === 'positiva' ? 'Observação Positiva' : 'Observação')}</p>
          </div>
          ${getStatusBadge(c.status)}
        </div>

        ${c.subcategoria_nome ? `<p class="text-sm text-gray-600 mb-2">${c.subcategoria_nome}</p>` : ''}

        ${c.descricao ? `<p class="text-sm text-gray-500 line-clamp-2 mb-2">${c.descricao}</p>` : ''}

        <div class="flex items-center justify-between text-xs text-gray-400 mt-3">
          <div class="flex items-center gap-3">
            <span><i class="fas fa-map-marker-alt mr-1"></i>${c.unidade_nome || c.local_nome || 'Local não informado'}</span>
            ${c.total_anexos > 0 ? `<span><i class="fas fa-paperclip mr-1"></i>${c.total_anexos}</span>` : ''}
            ${c.total_planos > 0 ? `<span><i class="fas fa-tasks mr-1"></i>${c.total_planos} ação</span>` : ''}
          </div>
          <span>${timeAgo(c.criado_em)}</span>
        </div>
      </div>
    </div>`;
}

async function renderCartaoDetalhe(id) {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Detalhes do Cartão', true)}
    <div class="pb-24">
      <div id="cartao-detail-content" class="px-4 pt-4">
        <div class="flex justify-center py-8"><div class="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>
    </div>
    ${getBottomNav()}`;

  try {
    const cartao = await api(`/cartoes/${id}`);
    renderCartaoDetailContent(cartao);
  } catch(e) {
    document.getElementById('cartao-detail-content').innerHTML = `<p class="text-red-500 text-center py-8">Erro: ${e.message}</p>`;
  }
}

function renderCartaoDetailContent(c) {
  const isEHS = ['tecnico_ehs', 'admin'].includes(currentUser.perfil);
  const canAnalyze = isEHS && c.status === 'pendente';

  document.getElementById('cartao-detail-content').innerHTML = `
    <!-- Header Card -->
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4 priority-${c.prioridade}">
      <div class="flex justify-between items-start mb-3">
        <div>
          <p class="text-xs text-gray-400 font-mono">${c.numero}</p>
          <h2 class="text-lg font-bold text-gray-800 mt-1">
            ${c.categoria_nome || (c.tipo_observacao === 'positiva' ? 'Observação Positiva' : 'Observação')}
          </h2>
        </div>
        ${getStatusBadge(c.status)}
      </div>

      <div class="grid grid-cols-2 gap-2 text-sm mb-3">
        <div>
          <p class="text-xs text-gray-400">Observador</p>
          <p class="font-medium text-gray-700">${c.observador_nome}</p>
        </div>
        <div>
          <p class="text-xs text-gray-400">Data</p>
          <p class="font-medium text-gray-700">${formatDate(c.data_ocorrencia || c.criado_em)}</p>
        </div>
        <div>
          <p class="text-xs text-gray-400">Área</p>
          <p class="font-medium text-gray-700">${c.area_impactada === 'seguranca_saude' ? 'Seg. Saúde' : 'Meio Ambiente'}</p>
        </div>
        <div>
          <p class="text-xs text-gray-400">Prioridade</p>
          <p class="font-medium text-gray-700">${getPriorityIcon(c.prioridade)} ${capitalize(c.prioridade || 'normal')}</p>
        </div>
      </div>

      ${(c.unidade_nome || c.setor_nome || c.local_nome || c.local_especifico) ? `
        <div class="bg-gray-50 rounded-xl px-3 py-2 text-sm">
          <i class="fas fa-map-marker-alt mr-2" style="color:#004B8D"></i>
          ${[c.uf, c.unidade_nome, c.setor_nome, c.cargo_nome, c.local_nome, c.local_especifico].filter(Boolean).join(' › ')}
        </div>
      ` : ''}
    </div>

    <!-- Subcategoria -->
    ${c.subcategoria_nome ? `
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="text-xs text-gray-400 mb-1">Tipo de Ocorrência</p>
        <p class="font-medium text-gray-800">${c.subcategoria_nome}</p>
        ${c.subcategoria_complemento ? `<p class="text-sm text-gray-500 mt-1">${c.subcategoria_complemento}</p>` : ''}
      </div>
    ` : ''}

    <!-- Descrição -->
    ${c.descricao ? `
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="text-xs text-gray-400 mb-2"><i class="fas fa-file-text mr-1"></i>Descrição</p>
        <p class="text-gray-700 text-sm leading-relaxed">${c.descricao}</p>
      </div>
    ` : ''}

    <!-- Evidências -->
    ${c.anexos && c.anexos.length > 0 ? `
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="text-xs text-gray-400 mb-3"><i class="fas fa-camera mr-1"></i>Evidências (${c.anexos.length})</p>
        <div class="grid grid-cols-3 gap-2">
          ${c.anexos.map(a => `
            <div onclick="showImageModal('${a.dados_base64}')"
              class="aspect-square bg-gray-100 rounded-xl overflow-hidden cursor-pointer active:scale-95 transition">
              <img src="${a.dados_base64}" class="w-full h-full object-cover" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🖼</text></svg>'">
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Ações imediatas -->
    ${c.acoes_imediatas ? `
      <div style="background:#fff8e1;border-radius:16px;border:1px solid #f7d56e;padding:16px;margin-bottom:16px;">
        <p class="text-xs font-bold mb-2" style="color:#c49000;"><i class="fas fa-bolt mr-1"></i>Ações Imediatas</p>
        <p class="text-sm" style="color:#8a6500;">${c.acoes_imediatas}</p>
      </div>
    ` : ''}

    <!-- Análise -->
    ${c.justificativa_analise ? `
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="text-xs text-gray-400 mb-2"><i class="fas fa-user-shield mr-1"></i>Análise - ${c.analisado_por_nome || ''}</p>
        <p class="text-gray-700 text-sm">${c.justificativa_analise}</p>
        ${c.acao_imediata_ehs ? `<p class="text-sm font-bold" style="color:#003a6e mt-2"><strong>Ação EHS:</strong> ${c.acao_imediata_ehs}</p>` : ''}
      </div>
    ` : ''}

    <!-- Planos de Ação -->
    ${c.planos && c.planos.length > 0 ? `
      <div class="mb-4">
        <p class="text-sm font-bold text-gray-700 mb-2"><i class="fas fa-tasks text-brand-500 mr-2"></i>Planos de Ação</p>
        ${c.planos.map(p => `
          <div onclick="navigate('plano_detalhe', {id: ${p.id}})"
            class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-2 card-hover cursor-pointer active:scale-95 transition-transform">
            <div class="flex justify-between items-start mb-2">
              <p class="font-bold text-gray-800 flex-1 pr-2">${p.titulo}</p>
              <div class="flex items-center gap-2 flex-shrink-0">
                <span style="font-size:11px;padding:3px 8px;border-radius:99px;font-weight:600;background:${p.status === 'concluido' ? '#e6f7ef' : p.status === 'vencido' ? '#fef2f2' : '#fff8e1'};color:${p.status === 'concluido' ? '#005c2e' : p.status === 'vencido' ? '#b91c1c' : '#c49000'}">${p.status === 'concluido' ? 'Concluído' : p.status === 'vencido' ? 'Vencido' : p.status === 'em_andamento' ? 'Em Andamento' : 'Aberto'}</span>
                <i class="fas fa-chevron-right text-gray-300 text-xs"></i>
              </div>
            </div>
            ${p.acao_corretiva ? `<p class="text-sm text-gray-500 line-clamp-2 mb-2">${p.acao_corretiva}</p>` : ''}
            <div class="flex items-center justify-between text-xs text-gray-400">
              ${p.prazo ? `<span><i class="fas fa-calendar mr-1"></i>Prazo: ${formatDate(p.prazo)}</span>` : '<span></span>'}
              <span class="text-brand-500 font-medium text-xs">Tratar →</span>
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <!-- Timeline -->
    ${c.historico && c.historico.length > 0 ? `
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="text-sm font-bold text-gray-700 mb-4"><i class="fas fa-history text-brand-500 mr-2"></i>Histórico</p>
        <div>
          ${c.historico.map(h => `
            <div class="timeline-item mb-4">
              <div class="timeline-dot"></div>
              <div class="bg-gray-50 rounded-xl px-3 py-2">
                <p class="text-sm font-medium text-gray-700">${h.descricao}</p>
                <div class="flex justify-between mt-1">
                  <p class="text-xs text-gray-400">${h.usuario_nome || 'Sistema'}</p>
                  <p class="text-xs text-gray-400">${formatDateTime(h.criado_em)}</p>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Comentários -->
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
      <p class="text-sm font-bold text-gray-700 mb-3"><i class="fas fa-comments text-brand-500 mr-2"></i>Comentários</p>
      <div id="comentarios-list">
        ${c.comentarios && c.comentarios.length > 0 ? c.comentarios.map(co => `
          <div class="mb-3 p-3 bg-gray-50 rounded-xl">
            <div class="flex justify-between items-start mb-1">
              <p class="text-xs font-bold text-gray-700">${co.usuario_nome}</p>
              <p class="text-xs text-gray-400">${timeAgo(co.criado_em)}</p>
            </div>
            <p class="text-sm text-gray-600">${co.texto}</p>
          </div>
        `).join('') : '<p class="text-gray-400 text-sm text-center py-2">Nenhum comentário</p>'}
      </div>
      <div class="flex gap-2 mt-3">
        <input id="comment-input" type="text" class="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500" placeholder="Adicionar comentário...">
        <button onclick="addComment(${c.id})" class="px-4 py-2 brand-gradient text-white rounded-xl text-sm font-medium">
          <i class="fas fa-paper-plane"></i>
        </button>
      </div>
    </div>

    <!-- Ações -->
    ${canAnalyze ? `
      <div class="bg-brand-50 rounded-2xl border border-brand-100 p-4 mb-4">
        <p class="font-bold font-bold" style="color:#003a6e mb-3"><i class="fas fa-user-shield mr-2"></i>Análise</p>
        <div class="space-y-3">
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Justificativa</label>
            <textarea id="analise-justificativa" rows="3" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500 resize-none" placeholder="Justificativa da decisão..."></textarea>
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Ação Imediata</label>
            <input id="analise-acao" type="text" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500" placeholder="Ação imediata tomada...">
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Prioridade</label>
            <select id="analise-prioridade" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500 bg-white">
              <option value="baixa">🟢 Baixa</option>
              <option value="media" selected>🟡 Média</option>
              <option value="alta">🟠 Alta</option>
              <option value="critica">🔴 Crítica</option>
            </select>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <button onclick="analisarCartao(${c.id}, 'aprovado')" class="py-3 text-white rounded-xl text-sm font-bold active:opacity-90" style="background:#009A44;">
              <i class="fas fa-check block text-lg mb-1"></i>Aprovar
            </button>
            <button onclick="analisarCartao(${c.id}, 'devolvido')" class="py-3 text-white rounded-xl text-sm font-bold active:opacity-90" style="background:#FDB913;">
              <i class="fas fa-undo block text-lg mb-1"></i>Devolver
            </button>
            <button onclick="analisarCartao(${c.id}, 'rejeitado')" class="py-3 bg-red-500 text-white rounded-xl text-sm font-bold active:opacity-90">
              <i class="fas fa-times block text-lg mb-1"></i>Rejeitar
            </button>
          </div>
        </div>
      </div>

      <!-- Create Action Plan -->
      <button onclick="showPlanoModal(${c.id})"
        class="w-full py-3 border-2 border-brand-300 text-brand-600 rounded-2xl font-bold mb-4 active:bg-brand-50">
        <i class="fas fa-plus mr-2"></i>Criar Plano de Ação
      </button>
    ` : ''}

    ${isEHS && c.status === 'aprovado' ? `
      <button onclick="showPlanoModal(${c.id})"
        class="w-full py-3 brand-gradient text-white rounded-2xl font-bold mb-4">
        <i class="fas fa-plus mr-2"></i>Criar Plano de Ação
      </button>
    ` : ''}
  `;
}

async function analisarCartao(id, status) {
  const justificativa = document.getElementById('analise-justificativa')?.value;
  const acao = document.getElementById('analise-acao')?.value;
  const prioridade = document.getElementById('analise-prioridade')?.value;

  showLoading(true);
  try {
    await api(`/cartoes/${id}/analisar`, {
      method: 'PATCH',
      body: JSON.stringify({ status, justificativa, acao_imediata_ehs: acao, prioridade })
    });
    showLoading(false);
    showToast('Cartão atualizado com sucesso!', 'success');
    renderCartaoDetalhe(id);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

async function addComment(cartaoId) {
  const input = document.getElementById('comment-input');
  const texto = input?.value?.trim();
  if (!texto) return;

  try {
    await api(`/cartoes/${cartaoId}/comentarios`, { method: 'POST', body: JSON.stringify({ texto }) });
    input.value = '';
    showToast('Comentário adicionado', 'success');
    renderCartaoDetalhe(cartaoId);
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
  }
}

function showImageModal(src) {
  if (!src) return;
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black/90 z-200 flex items-center justify-center p-4';
  modal.onclick = () => modal.remove();
  modal.innerHTML = `
    <img src="${src}" class="max-w-full max-h-full rounded-xl object-contain">
    <button onclick="this.parentElement.remove()" class="absolute top-4 right-4 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center text-white">
      <i class="fas fa-times"></i>
    </button>`;
  document.body.appendChild(modal);
}

async function renderFilaAnalise() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Fila de Análise')}
    <div class="pb-24">
      <div class="bg-white px-4 py-3 border-b border-gray-100 sticky top-16 z-30">
        <div class="flex gap-2 overflow-x-auto">
          <button onclick="loadFila('')" class="fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium bg-brand-500 text-white" data-filter="">Todos</button>
          <button onclick="loadFila('pendente')" class="fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="pendente">Pendentes</button>
          <button onclick="loadFila('devolvido')" class="fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="devolvido">Devolvidos</button>
          <button onclick="loadFila('em_tratativa')" class="fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="em_tratativa">Em Tratativa</button>
          <button onclick="loadFila('aprovado')" class="fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium bg-gray-100 text-gray-600" data-filter="aprovado">Aprovados</button>
        </div>
      </div>
      <div id="fila-list" class="px-4 pt-3"></div>
    </div>
    ${getBottomNav()}`;

  loadFila('pendente');
}

async function loadFila(status) {
  document.querySelectorAll('.fila-btn').forEach(btn => {
    btn.className = `fila-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium ${btn.dataset.filter === status ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-600'}`;
  });

  const list = document.getElementById('fila-list');
  list.innerHTML = '<div class="flex justify-center py-8"><div class="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>';

  try {
    const params = status ? `?status=${status}` : '';
    const data = await api(`/cartoes${params}&limit=50`);

    if (!data.cartoes?.length) {
      list.innerHTML = `<div class="text-center py-12">
        <i class="fas fa-inbox text-5xl text-gray-200 mb-4 block"></i>
        <p class="text-gray-500">Nenhum cartão ${status || ''} encontrado</p>
      </div>`;
      return;
    }

    list.innerHTML = data.cartoes.map(c => `
      <div onclick="navigate('cartao_detalhe', {id: ${c.id}})"
        class="bg-white rounded-2xl shadow-sm border border-gray-100 mb-3 overflow-hidden card-hover cursor-pointer priority-${c.prioridade}">
        <div class="p-4">
          <div class="flex items-start gap-3 mb-2">
            ${c.categoria_cor ? `
              <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:${c.categoria_cor}20">
                <i class="fas fa-${c.categoria_icone || 'exclamation'}" style="color:${c.categoria_cor}"></i>
              </div>
            ` : `<div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:#e6f7ef;"><i class="fas fa-thumbs-up" style="color:#009A44;"></i></div>`}
            <div class="flex-1">
              <div class="flex justify-between items-start">
                <p class="font-bold text-gray-800 text-sm">${c.categoria_nome || 'Observação Positiva'}</p>
                ${getStatusBadge(c.status)}
              </div>
              <p class="text-xs text-gray-500 mt-0.5">${c.observador_nome} • ${c.numero}</p>
            </div>
          </div>
          ${c.descricao ? `<p class="text-sm text-gray-600 line-clamp-2 mb-2">${c.descricao}</p>` : ''}
          <div class="flex items-center justify-between text-xs text-gray-400">
            <span><i class="fas fa-map-marker-alt mr-1"></i>${c.unidade_nome || c.local_nome || '-'}</span>
            <div class="flex items-center gap-2">
              ${c.total_anexos > 0 ? `<span><i class="fas fa-camera mr-1"></i>${c.total_anexos}</span>` : ''}
              <span>${timeAgo(c.criado_em)}</span>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  } catch(e) {
    list.innerHTML = `<p class="text-red-500 text-center py-8">Erro: ${e.message}</p>`;
  }
}

function showPlanoModal(cartaoId) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.id = 'plano-modal';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="sticky top-0 bg-white border-b border-gray-100 px-4 py-4 flex justify-between items-center rounded-t-3xl">
        <h3 class="font-bold text-gray-800 text-lg">Criar Plano de Ação</h3>
        <button onclick="document.getElementById('plano-modal').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">
          <i class="fas fa-times"></i>
        </button>
      </div>

      <div class="px-4 py-4 space-y-4">
        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Título da Ação <span class="text-red-500">*</span></label>
          <input id="plano-titulo" type="text" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="Ex: Substituir protetor danificado">
        </div>

        <div>
          <div class="flex justify-between items-center mb-1">
            <label class="text-sm font-medium text-gray-700">Descrição / Ação Corretiva</label>
            <button onclick="gerarPlanoIA()" class="text-xs text-brand-600 font-medium"><i class="fas fa-robot mr-1"></i>Gerar com IA</button>
          </div>
          <textarea id="plano-acao-corretiva" rows="3" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 resize-none" placeholder="Descreva a ação corretiva..."></textarea>
        </div>

        <div>
          <label class="text-sm font-medium text-gray-700 block mb-1">Ação Preventiva</label>
          <textarea id="plano-acao-preventiva" rows="2" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 resize-none" placeholder="O que fazer para evitar recorrência..."></textarea>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Prazo <span class="text-red-500">*</span></label>
            <input id="plano-prazo" type="date" class="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" min="${new Date().toISOString().split('T')[0]}">
          </div>
          <div>
            <label class="text-sm font-medium text-gray-700 block mb-1">Prioridade</label>
            <select id="plano-prioridade" class="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 bg-white">
              <option value="baixa">🟢 Baixa</option>
              <option value="media" selected>🟡 Média</option>
              <option value="alta">🟠 Alta</option>
              <option value="critica">🔴 Crítica</option>
            </select>
          </div>
        </div>

        <!-- Responsável -->
        <div class="border-t border-gray-100 pt-4">
          <p class="text-sm font-bold text-gray-700 mb-3">Responsável pela Ação</p>
          <div class="space-y-3">
            <input id="resp-nome" type="text" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="Nome do responsável">
            <input id="resp-email" type="email" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="E-mail">
            <div class="grid grid-cols-2 gap-2">
              <input id="resp-setor" type="text" class="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500" placeholder="Setor">
              <select id="resp-tipo" class="w-full px-3 py-2.5 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 bg-white">
                <option value="propria">Própria</option>
                <option value="terceira">Terceira</option>
              </select>
            </div>
          </div>
        </div>

        <div id="plano-ia-suggestion" class="hidden bg-brand-50 border border-brand-200 rounded-xl p-4">
          <p class="text-xs font-bold font-bold" style="color:#003a6e mb-2"><i class="fas fa-robot mr-1"></i>Sugestão IA</p>
          <p id="plano-ia-text" class="text-sm text-gray-700"></p>
          <div class="flex gap-2 mt-3">
            <button onclick="aceitarPlanoIA()" class="flex-1 py-2 bg-brand-600 text-white text-sm rounded-lg font-medium">Aceitar</button>
            <button onclick="document.getElementById('plano-ia-suggestion').classList.add('hidden')" class="flex-1 py-2 bg-gray-200 text-gray-600 text-sm rounded-lg font-medium">Rejeitar</button>
          </div>
        </div>

        <button onclick="salvarPlano(${cartaoId})" class="w-full py-4 brand-gradient text-white rounded-2xl font-bold shadow-lg mb-4">
          <i class="fas fa-save mr-2"></i>Salvar Plano de Ação
        </button>
      </div>
    </div>`;

  document.body.appendChild(modal);
}

async function gerarPlanoIA() {
  const titulo = document.getElementById('plano-titulo')?.value?.trim() || '';
  const acaoCorretiva = document.getElementById('plano-acao-corretiva')?.value?.trim() || '';

  const textoCombinado = [titulo, acaoCorretiva].filter(Boolean).join('. ') ||
    'Plano de ação corretiva para não conformidade identificada em observação de segurança EHS';

  const iaBox = document.getElementById('plano-ia-suggestion');
  const iaText = document.getElementById('plano-ia-text');
  iaText.textContent = 'Gerando sugestão com IA...';
  iaBox.classList.remove('hidden');

  const btnIA = document.querySelector('[onclick="gerarPlanoIA()"]');
  if (btnIA) { btnIA.disabled = true; btnIA.innerHTML = '<i class="fas fa-spinner fa-spin mr-1"></i>Gerando...'; }

  try {
    const result = await api('/ai/melhorar', {
      method: 'POST',
      body: JSON.stringify({
        texto: textoCombinado,
        contexto: 'Plano de ação corretiva para não conformidade de segurança EHS. Deve incluir: identificação da causa raiz, ação corretiva, prazo, responsável e verificação de eficácia.'
      })
    });

    if (result.error) { showToast(result.error, 'error'); iaBox.classList.add('hidden'); return; }
    iaText.textContent = result.resultado;
  } catch (e) {
    showToast('Erro ao gerar sugestão com IA', 'error');
    iaBox.classList.add('hidden');
  } finally {
    if (btnIA) { btnIA.disabled = false; btnIA.innerHTML = '<i class="fas fa-robot mr-1"></i>Gerar com IA'; }
  }
}

function aceitarPlanoIA() {
  const sugestao = document.getElementById('plano-ia-text').textContent;
  document.getElementById('plano-acao-corretiva').value = sugestao;
  document.getElementById('plano-ia-suggestion').classList.add('hidden');
}

async function salvarPlano(cartaoId) {
  const titulo = document.getElementById('plano-titulo')?.value?.trim();
  const prazo = document.getElementById('plano-prazo')?.value;

  if (!titulo) { showToast('Título é obrigatório', 'warning'); return; }
  if (!prazo) { showToast('Prazo é obrigatório', 'warning'); return; }

  const payload = {
    cartao_id: cartaoId,
    titulo,
    acao_corretiva: document.getElementById('plano-acao-corretiva')?.value || null,
    acao_preventiva: document.getElementById('plano-acao-preventiva')?.value || null,
    prazo,
    prioridade: document.getElementById('plano-prioridade')?.value || 'media',
    responsaveis: [{
      nome: document.getElementById('resp-nome')?.value || 'A definir',
      email: document.getElementById('resp-email')?.value || null,
      setor: document.getElementById('resp-setor')?.value || null,
      tipo_vinculo: document.getElementById('resp-tipo')?.value || 'propria'
    }].filter(r => r.nome)
  };

  showLoading(true);
  try {
    await api('/planos', { method: 'POST', body: JSON.stringify(payload) });
    showLoading(false);
    document.getElementById('plano-modal')?.remove();
    showToast('Plano de ação criado!', 'success');
    renderCartaoDetalhe(cartaoId);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

let _dashFiltros = { periodo: '12m', uf: '', unidade_id: '', setor_id: '', area: '' };
let _dashAba     = 'estrategico';
let _dashData    = null;
let _dashHier    = null;
let _dashCharts  = [];

async function renderDashboard() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Dashboard EHS')}
    <div class="pb-24">
      <div id="dashboard-root" style="min-height:60vh;"></div>
    </div>
    ${getBottomNav()}`;

  try { _dashHier = await getHierarquia(); } catch(e) { _dashHier = {}; }

  await _dashRenderShell();
  await _dashLoad();
}

async function renderDashboardGerencial() { await renderDashboard(); }

async function _dashRenderShell() {
  const hier = _dashHier || {};
  const ufs  = hier.ufs || [];
  const unidades = hier.unidades || [];

  const root = document.getElementById('dashboard-root');
  if (!root) return;

  root.innerHTML = `
  <!-- ── TABS ──────────────────────────────────────────── -->
  <div style="background:#fff;border-bottom:1px solid #e2e8f0;position:sticky;top:56px;z-index:40;">
    <div style="display:flex;overflow-x:auto;scrollbar-width:none;">
      ${[
        { id:'estrategico', icon:'chart-line',  label:'Estratégico',     color:'#004B8D' },
        { id:'seguranca',   icon:'shield-alt',  label:'Segurança',        color:'#ef4444' },
        { id:'meio_ambiente',icon:'leaf',        label:'Meio Ambiente',   color:'#009A44' },
      ].map(t => `
        <button id="tab-${t.id}" onclick="_dashSetAba('${t.id}')"
          style="flex-shrink:0;display:flex;align-items:center;gap:6px;padding:12px 16px;
                 font-size:12px;font-weight:700;border:none;background:transparent;cursor:pointer;
                 white-space:nowrap;border-bottom:3px solid ${_dashAba===t.id?t.color:'transparent'};
                 color:${_dashAba===t.id?t.color:'#94a3b8'};transition:all .2s;">
          <i class="fas fa-${t.icon}" style="font-size:11px;"></i>${t.label}
        </button>`).join('')}
    </div>
  </div>

  <!-- ── FILTROS ────────────────────────────────────────── -->
  <div style="background:#f8fafc;border-bottom:1px solid #e2e8f0;padding:10px 12px;">
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <!-- Período -->
      <select id="df-periodo" onchange="_dashFiltros.periodo=this.value"
        style="flex:1;min-width:90px;max-width:120px;padding:6px 8px;border:1.5px solid #e2e8f0;border-radius:8px;font-size:11px;background:#fff;color:#374151;">
        <option value="7d"  ${_dashFiltros.periodo==='7d' ?'selected':''}>7 dias</option>
        <option value="30d" ${_dashFiltros.periodo==='30d'?'selected':''}>30 dias</option>
        <option value="90d" ${_dashFiltros.periodo==='90d'?'selected':''}>90 dias</option>
        <option value="6m"  ${_dashFiltros.periodo==='6m' ?'selected':''}>6 meses</option>
        <option value="12m" ${_dashFiltros.periodo==='12m'?'selected':''}>12 meses</option>
        <option value="ano" ${_dashFiltros.periodo==='ano'?'selected':''}>Este ano</option>
      </select>
      <!-- UF -->
      <select id="df-uf" onchange="_dashFiltros.uf=this.value;_dashOnUfChange()"
        style="flex:1;min-width:70px;max-width:90px;padding:6px 8px;border:1.5px solid #e2e8f0;border-radius:8px;font-size:11px;background:#fff;color:#374151;">
        <option value="">Todas UFs</option>
        ${ufs.map(u=>`<option value="${u}" ${_dashFiltros.uf===u?'selected':''}>${u}</option>`).join('')}
      </select>
      <!-- Unidade -->
      <select id="df-unidade" onchange="_dashFiltros.unidade_id=this.value"
        style="flex:1;min-width:100px;max-width:140px;padding:6px 8px;border:1.5px solid #e2e8f0;border-radius:8px;font-size:11px;background:#fff;color:#374151;">
        <option value="">Todas unidades</option>
        ${unidades.filter(u=>!_dashFiltros.uf||u.uf===_dashFiltros.uf)
          .map(u=>`<option value="${u.id}" ${_dashFiltros.unidade_id==u.id?'selected':''}>${u.nome}</option>`).join('')}
      </select>
      <!-- Aplicar -->
      <button onclick="_dashLoad()" id="btn-dash-aplicar"
        style="padding:6px 14px;background:#004B8D;color:#fff;border:none;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;">
        <i class="fas fa-sync-alt" style="margin-right:4px;"></i>Aplicar
      </button>
      <!-- Limpar -->
      <button onclick="_dashLimparFiltros()"
        style="padding:6px 10px;background:#f1f5f9;color:#64748b;border:none;border-radius:8px;font-size:11px;cursor:pointer;flex-shrink:0;">
        Limpar
      </button>
    </div>
  </div>

  <!-- ── CONTEÚDO DA ABA ───────────────────────────────── -->
  <div id="dashboard-content" style="padding:12px;">
    <div style="display:flex;justify-content:center;padding:40px 0;">
      <div style="width:32px;height:32px;border:3px solid #004B8D;border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite;"></div>
    </div>
  </div>`;
}

function _dashOnUfChange() {
  const hier = _dashHier || {};
  const uf   = _dashFiltros.uf;
  const sel  = document.getElementById('df-unidade');
  if (!sel) return;
  const unidades = (hier.unidades||[]).filter(u=>!uf||u.uf===uf);
  sel.innerHTML = `<option value="">Todas unidades</option>` +
    unidades.map(u=>`<option value="${u.id}">${u.nome}</option>`).join('');
  _dashFiltros.unidade_id = '';
}

function _dashLimparFiltros() {
  _dashFiltros = { periodo:'12m', uf:'', unidade_id:'', setor_id:'', area:'' };
  _dashRenderShell().then(()=>_dashLoad());
}

async function _dashSetAba(aba) {
  _dashAba = aba;
  ['estrategico','seguranca','meio_ambiente'].forEach(id => {
    const btn = document.getElementById(`tab-${id}`);
    if (!btn) return;
    const colors = { estrategico:'#004B8D', seguranca:'#ef4444', meio_ambiente:'#009A44' };
    const active = id === aba;
    btn.style.borderBottomColor = active ? colors[id] : 'transparent';
    btn.style.color = active ? colors[id] : '#94a3b8';
  });
  await _dashLoad();
}

async function _dashLoad() {
  const btn = document.getElementById('btn-dash-aplicar');
  if (btn) { btn.disabled=true; btn.innerHTML='<i class="fas fa-spinner fa-spin"></i>'; }

  const content = document.getElementById('dashboard-content');
  if (content) content.innerHTML = `
    <div style="display:flex;justify-content:center;padding:40px 0;">
      <div style="width:32px;height:32px;border:3px solid #004B8D;border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite;"></div>
    </div>`;

  try {
    const periodo    = document.getElementById('df-periodo')?.value  || _dashFiltros.periodo;
    const uf         = document.getElementById('df-uf')?.value       || '';
    const unidade_id = document.getElementById('df-unidade')?.value  || '';
    _dashFiltros = { ..._dashFiltros, periodo, uf, unidade_id };

    const qs = new URLSearchParams();
    qs.set('periodo', periodo);
    if (uf)         qs.set('uf', uf);
    if (unidade_id) qs.set('unidade_id', unidade_id);
    if (_dashAba === 'seguranca')     qs.set('area', 'seguranca_saude');
    if (_dashAba === 'meio_ambiente') qs.set('area', 'meio_ambiente');

    _dashData = await api(`/cartoes/dashboard/v2?${qs.toString()}`);
    _dashRenderAba(_dashData);
  } catch(e) {
    const ct = document.getElementById('dashboard-content');
    if (ct) ct.innerHTML = `<div style="text-align:center;padding:40px;color:#ef4444;font-size:13px;">
      <i class="fas fa-exclamation-circle" style="font-size:24px;margin-bottom:8px;display:block;"></i>
      Erro ao carregar dados: ${e.message}</div>`;
  } finally {
    if (btn) { btn.disabled=false; btn.innerHTML='<i class="fas fa-sync-alt" style="margin-right:4px;"></i>Aplicar'; }
  }
}

function _dashDestroyCharts() {
  _dashCharts.forEach(c => { try { c.destroy(); } catch(e){} });
  _dashCharts = [];
}

function _dashRenderAba(data) {
  _dashDestroyCharts();
  if (_dashAba === 'estrategico')    _dashRenderEstrategico(data);
  else if (_dashAba === 'seguranca') _dashRenderSeguranca(data);
  else                               _dashRenderMeioAmbiente(data);
}

const _dc = (content, extra='') =>
  `<div style="background:#fff;border-radius:14px;padding:14px;box-shadow:0 1px 4px rgba(0,0,0,.07);border:1px solid #f1f5f9;${extra}">${content}</div>`;

const _dct = (icon, color, title, sub='') =>
  `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
     <div style="display:flex;align-items:center;gap:7px;">
       <i class="fas fa-${icon}" style="color:${color};font-size:13px;width:16px;"></i>
       <span style="font-size:12px;font-weight:800;color:#1e293b;">${title}</span>
     </div>
     ${sub?`<span style="font-size:10px;color:#94a3b8;">${sub}</span>`:''}
   </div>`;

const _dkpi = (label, val, color, bg, icon='', sub='') =>
  `<div style="flex:1;background:${bg};border-radius:12px;padding:10px 8px;text-align:center;min-width:0;">
     ${icon?`<i class="fas fa-${icon}" style="color:${color};font-size:11px;margin-bottom:4px;display:block;"></i>`:''}
     <p style="font-size:22px;font-weight:900;color:${color};line-height:1;margin:0;">${val}</p>
     <p style="font-size:8px;color:#64748b;font-weight:600;margin-top:3px;letter-spacing:.3px;line-height:1.2;">${label}</p>
     ${sub?`<p style="font-size:8px;color:${color};font-weight:700;margin-top:2px;">${sub}</p>`:''}
   </div>`;

const _dbar = (label, val, total, color, extra='') => {
  const pct = total>0 ? Math.min(100,Math.round((val/total)*100)) : 0;
  return `<div style="margin-bottom:7px;${extra}">
    <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
      <span style="font-size:10px;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:65%;">${label}</span>
      <span style="font-size:10px;font-weight:700;color:#0f172a;flex-shrink:0;">${val} <span style="color:#94a3b8;font-weight:400;">${pct}%</span></span>
    </div>
    <div style="background:#f1f5f9;border-radius:4px;height:5px;overflow:hidden;">
      <div style="background:${color};height:5px;border-radius:4px;width:${pct}%;"></div>
    </div>
  </div>`;
};

const _dsec = (label) =>
  `<p style="font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.9px;text-transform:uppercase;margin:14px 0 8px;">${label}</p>`;

const _mesLabel = m => { const [y,mo]=m.split('-'); return new Date(y,mo-1).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}); };

const _fmtDias = d => d == null ? '-' : d < 1 ? '<1d' : `${Math.round(d)}d`;

function _chartLegendHTML(items) {
  return `<div style="display:flex;gap:10px;margin-bottom:8px;flex-wrap:wrap;align-items:center;">
    ${items.map(it=>`
      <span style="display:flex;align-items:center;gap:4px;font-size:10px;font-weight:600;color:#374151;">
        <span style="width:18px;height:3px;border-radius:2px;background:${it.color};display:inline-block;
          ${it.dash ? 'border-top:2px dashed '+it.color+';background:transparent;height:0;' : ''}
          ${it.bar  ? 'height:10px;border-radius:3px;opacity:.75;' : ''}">
        </span>${it.label}
      </span>`).join('')}
  </div>`;
}

function _chartTooltipCfg(labelsFn) {
  return {
    enabled: true,
    backgroundColor: 'rgba(15,23,42,.92)',
    titleColor: '#f8fafc',
    bodyColor: '#cbd5e1',
    borderColor: 'rgba(255,255,255,.1)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 10,
    titleFont: { size: 11, weight: '700' },
    bodyFont: { size: 10 },
    displayColors: true,
    boxWidth: 10,
    boxHeight: 10,
    callbacks: {
      title(ctx) {
        return ctx[0]?.label || '';
      },
      label(ctx) {
        const ds  = ctx.dataset.label || '';
        const val = ctx.parsed?.y ?? ctx.parsed ?? 0;
        const extra = typeof labelsFn === 'function' ? labelsFn(ctx) : [];
        const lines = [`  ${ds}: ${val}`];
        extra.forEach(l => lines.push(`  ${l}`));
        return lines;
      },
    }
  };
}

function _dashBirdPyramid(data) {
  const bird = data.bird || {};
  const BIRD_RATIO = {
    fatalidade:          1,
    acidente_grave:      30,
    acidente_leve:       300,
    quase_acidente:      3000,
    condicoes_inseguras: 15000,
    atos_inseguros:      15000,
  };
  const niveis = [
    { key:'fatalidade',         label:'Fatalidade',          sublabel:'Acidente com Morte',             cor:'#7f1d1d', corBg:'#c0392b' },
    { key:'acidente_grave',     label:'Ac. c/ Afastamento',  sublabel:'Lesão grave / com afastamento',  cor:'#4d7c0f', corBg:'#6aab1e' },
    { key:'acidente_leve',      label:'Ac. s/ Afastamento',  sublabel:'Primeiros socorros / leve',      cor:'#6b21a8', corBg:'#8b5cf6' },
    { key:'quase_acidente',     label:'Quase Acidente',      sublabel:'Incidente sem lesão física',     cor:'#0369a1', corBg:'#0ea5e9' },
    { key:'condicoes_inseguras',label:'Condições Inseguras', sublabel:'Falhas estruturais/processuais', cor:'#c2410c', corBg:'#f97316' },
    { key:'atos_inseguros',     label:'Atos Inseguros',      sublabel:'Comportamentos de risco',        cor:'#b45309', corBg:'#f59e0b' },
  ];
  const vals   = niveis.map(n => bird[n.key] || 0);
  const maxVal = Math.max(...vals, 1);
  const minW   = 15, maxW = 55;
  const n      = niveis.length;
  const totalDesvios = (bird.atos_inseguros||0) + (bird.condicoes_inseguras||0);
  const anchorKey   = (bird.acidente_leve||0) > 0 ? 'acidente_leve'
                    : (bird.quase_acidente||0) > 0 ? 'quase_acidente'
                    : (bird.acidente_grave||0) > 0 ? 'acidente_grave'
                    : null;
  const anchorVal   = anchorKey ? (bird[anchorKey] || 0) : totalDesvios;
  const anchorRatio = anchorKey ? BIRD_RATIO[anchorKey] : 30000;
  function calcEsperado(key) { return anchorVal > 0 ? anchorVal * (BIRD_RATIO[key] / anchorRatio) : 0; }
  function calcBirdRatio(key, val) { const e = calcEsperado(key); return e < 0.1 ? null : val / e; }
  const fmt = v => v >= 1000 ? (v/1000).toFixed(1).replace('.0','')+'k' : String(v);
  const rows = niveis.map((nv, i) => {
    const val        = bird[nv.key] || 0;
    const w          = minW + ((maxW - minW) * i / (n - 1));
    const isAnchor   = (nv.key === anchorKey);
    const isBase     = (nv.key === 'atos_inseguros' || nv.key === 'condicoes_inseguras');
    const isReativo  = i < 3;
    const ratio      = isAnchor ? null : calcBirdRatio(nv.key, val);
    let alertCor = '#64748b', alertIcon = '-', alertTxt = 'sem base', alertBg = '#f8fafc';
    if (ratio !== null) {
      if (isReativo) {
        if      (ratio > 3)    { alertCor='#dc2626'; alertIcon='🔴'; alertTxt=`${ratio.toFixed(1)}× acima - crítico`;  alertBg='#fef2f2'; }
        else if (ratio > 1.5)  { alertCor='#f97316'; alertIcon='🟡'; alertTxt=`${ratio.toFixed(1)}× acima - atenção`; alertBg='#fff4ee'; }
        else if (ratio >= 0.5) { alertCor='#009A44'; alertIcon='🟢'; alertTxt=`dentro do esperado`;                   alertBg='#f0fdf4'; }
        else if (ratio > 0)    { alertCor='#009A44'; alertIcon='🟢'; alertTxt=`abaixo do esperado`;                   alertBg='#f0fdf4'; }
        else                   { alertCor='#009A44'; alertIcon='🟢'; alertTxt=`sem ocorrências`;                      alertBg='#f0fdf4'; }
      } else {
        if      (ratio > 1.5)  { alertCor='#009A44'; alertIcon='🟢'; alertTxt=`boa notificação`;                      alertBg='#f0fdf4'; }
        else if (ratio >= 0.5) { alertCor='#009A44'; alertIcon='🟢'; alertTxt=`dentro do esperado`;                   alertBg='#f0fdf4'; }
        else if (ratio >= 0.2) { alertCor='#f97316'; alertIcon='🟡'; alertTxt=`subnotificado (${ratio.toFixed(2)}×)`; alertBg='#fff4ee'; }
        else if (ratio > 0)    { alertCor='#dc2626'; alertIcon='🔴'; alertTxt=`muito subnotificado`;                  alertBg='#fef2f2'; }
        else                   { alertCor='#dc2626'; alertIcon='🔴'; alertTxt=`sem registros`;                        alertBg='#fef2f2'; }
      }
    }
    const esperadoFormatado = (!isAnchor && anchorVal > 0) ? fmt(Math.round(calcEsperado(nv.key))) : '-';
    return `
    <div style="display:flex;align-items:stretch;gap:0;margin-bottom:4px;">
      <div style="flex-shrink:0;width:${Math.round(w)}%;display:flex;">
        <div style="flex:1;background:${nv.corBg};
             ${i===0?'border-radius:8px 8px 0 0;':i===n-1?'border-radius:0 0 0 8px;':''}
             padding:7px 10px;display:flex;align-items:center;justify-content:space-between;
             border-left:${isReativo?'4px':'3px'} solid ${nv.cor};position:relative;overflow:hidden;
             ${isReativo?'box-shadow:inset 0 0 0 1px rgba(255,255,255,.15);':''}">
          ${isReativo?`<div style="position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(0,0,0,.04) 0px,rgba(0,0,0,.04) 2px,transparent 2px,transparent 8px);pointer-events:none;"></div>`:''}
          <span style="font-size:${i===0?'20px':i<3?'17px':'14px'};font-weight:900;color:#fff;z-index:1;min-width:22px;text-shadow:0 1px 3px rgba(0,0,0,.3);">${val}</span>
          <span style="font-size:9px;font-weight:700;color:rgba(255,255,255,.9);text-align:right;line-height:1.2;z-index:1;">${nv.label}</span>
        </div>
      </div>
      <div style="flex:1;background:${alertBg};border-radius:0 ${i===0?'8px 0':'0 0'} ${i===n-1?'8px':'0'};
           padding:5px 8px;display:flex;flex-direction:column;justify-content:center;min-width:0;border:1px solid #f1f5f9;border-left:none;">
        <span style="font-size:10px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${nv.sublabel}</span>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:3px;">
          <span style="font-size:8px;color:#94a3b8;">esp: ${esperadoFormatado}</span>
          ${ratio !== null
            ? `<span style="font-size:8.5px;font-weight:700;color:${alertCor};white-space:nowrap;">${alertIcon} ${alertTxt}</span>`
            : isAnchor
              ? `<span style="font-size:8px;color:#004B8D;font-style:italic;font-weight:700;">âncora</span>`
              : isBase
                ? `<span style="font-size:8px;color:#64748b;font-style:italic;">subnotificado</span>`
                : `<span style="font-size:8px;color:#c0c9d5;">s/dados</span>`}
        </div>
        <div style="background:#e2e8f0;border-radius:3px;height:3px;overflow:hidden;margin-top:3px;">
          <div style="background:${nv.corBg};width:${Math.min(Math.round((Math.log10(val+1)/Math.log10(maxVal+1))*100),100)}%;height:100%;border-radius:3px;opacity:.7;"></div>
        </div>
      </div>
    </div>`;
  });
  const semAcidenteGravidade = bird.acidente_sem_gravidade || 0;
  const aviso = semAcidenteGravidade > 0
    ? `<div style="background:#fff8e1;border:1px solid #FDB913;border-radius:10px;padding:8px 12px;margin-top:8px;display:flex;align-items:center;gap:8px;">
         <i class="fas fa-exclamation-triangle" style="color:#ca8a04;font-size:13px;flex-shrink:0;"></i>
         <p style="font-size:11px;color:#78350f;margin:0;"><b>${semAcidenteGravidade}</b> acidente${semAcidenteGravidade>1?'s':''} sem gravidade definida.</p>
       </div>` : '';
  const zonaSep = `<div style="display:flex;align-items:center;gap:6px;margin:6px 0 4px;">
    <div style="flex:1;height:1px;background:linear-gradient(to right,transparent,#e2e8f0);"></div>
    <div style="display:flex;gap:6px;">
      <span style="font-size:8.5px;font-weight:700;color:#dc2626;background:#fef2f2;padding:2px 8px;border-radius:20px;border:1px solid #fecaca;">▲ ZONA REATIVA</span>
      <span style="font-size:8.5px;font-weight:700;color:#15803d;background:#e6f7ef;padding:2px 8px;border-radius:20px;border:1px solid #bbf7d0;">▼ ZONA PREVENTIVA</span>
    </div>
    <div style="flex:1;height:1px;background:linear-gradient(to left,transparent,#e2e8f0);"></div>
  </div>`;
  const totalAcidentes       = (bird.acidente_leve||0) + (bird.acidente_grave||0) + (bird.fatalidade||0);
  const ratioPrev            = totalAcidentes > 0 ? (totalDesvios / totalAcidentes).toFixed(0) : '∞';
  const desviosEsperadosBird = Math.round(calcEsperado('atos_inseguros') + calcEsperado('condicoes_inseguras'));
  const quaseEsperadosBird   = Math.round(calcEsperado('quase_acidente'));
  const acidentesEsperadosBird = Math.round(calcEsperado('acidente_leve') + calcEsperado('acidente_grave'));
  const statusGeral = totalAcidentes === 0
    ? { cor:'#009A44', txt:'Sem acidentes', icon:'check-circle' }
    : totalAcidentes <= acidentesEsperadosBird
      ? { cor:'#009A44', txt:'Proporção OK', icon:'check-circle' }
      : totalAcidentes <= acidentesEsperadosBird * 2
        ? { cor:'#f97316', txt:'Atenção', icon:'exclamation-triangle' }
        : { cor:'#dc2626', txt:'Acima do esperado', icon:'times-circle' };
  return `
  <div style="background:#fff;border-radius:16px;padding:14px 14px 12px;border:1px solid #f1f5f9;margin-bottom:10px;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#f59e0b 0%,#c0392b 100%);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <i class="fas fa-sort-amount-up-alt" style="color:#fff;font-size:14px;"></i>
        </div>
        <div>
          <p style="font-size:12px;font-weight:800;color:#1e293b;margin:0;">Pirâmide de Bird</p>
          <p style="font-size:10px;color:#94a3b8;margin:0;">Proporção ref. 1:30:300:3.000:30.000</p>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="display:flex;align-items:center;gap:4px;justify-content:flex-end;margin-bottom:2px;">
          <i class="fas fa-${statusGeral.icon}" style="color:${statusGeral.cor};font-size:11px;"></i>
          <span style="font-size:10px;font-weight:700;color:${statusGeral.cor};">${statusGeral.txt}</span>
        </div>
        <p style="font-size:9px;color:#94a3b8;margin:0;">desvios:acid. = <b style="color:#1e293b;">${ratioPrev}:1</b></p>
      </div>
    </div>
    ${rows.slice(0,3).join('')}
    ${zonaSep}
    ${rows.slice(3).join('')}
    ${aviso}
    <div style="margin-top:10px;padding-top:8px;border-top:1px solid #f1f5f9;">
      <p style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;margin:0 0 6px;">Comparativo Real × Esperado Bird</p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
        ${[
          { label:'Desvios',     val: totalDesvios,           esp: desviosEsperadosBird,   cor:'#f59e0b', preventivo: true  },
          { label:'Quase Acid.', val: bird.quase_acidente||0, esp: quaseEsperadosBird,     cor:'#0ea5e9', preventivo: true  },
          { label:'Acidentes',   val: totalAcidentes,         esp: acidentesEsperadosBird, cor:'#dc2626', preventivo: false },
        ].map(item => {
          const ratio = item.esp > 0 ? item.val / item.esp : null;
          let bg='#f8fafc', border='#f1f5f9', statusCor, statusIcon, statusTxt;
          if (ratio === null || item.esp === 0) { statusCor='#94a3b8'; statusIcon='-'; statusTxt='sem base'; }
          else if (item.preventivo) {
            if      (ratio > 1.5)  { bg='#f0fdf4'; border='#bbf7d0'; statusCor='#009A44'; statusIcon='🟢'; statusTxt='boa notificação'; }
            else if (ratio >= 0.5) { bg='#f0fdf4'; border='#bbf7d0'; statusCor='#009A44'; statusIcon='🟢'; statusTxt='dentro do esp.'; }
            else if (ratio >= 0.2) { bg='#fff4ee'; border='#fed7aa'; statusCor='#f97316'; statusIcon='🟡'; statusTxt='subnotificado'; }
            else                   { bg='#fef2f2'; border='#fecaca'; statusCor='#dc2626'; statusIcon='🔴'; statusTxt='muito subnotif.'; }
          } else {
            if      (ratio === 0)  { bg='#f0fdf4'; border='#bbf7d0'; statusCor='#009A44'; statusIcon='🟢'; statusTxt='sem ocorrências'; }
            else if (ratio <= 1.0) { bg='#f0fdf4'; border='#bbf7d0'; statusCor='#009A44'; statusIcon='🟢'; statusTxt='dentro do esp.'; }
            else if (ratio <= 2.0) { bg='#fff4ee'; border='#fed7aa'; statusCor='#f97316'; statusIcon='🟡'; statusTxt='atenção'; }
            else                   { bg='#fef2f2'; border='#fecaca'; statusCor='#dc2626'; statusIcon='🔴'; statusTxt='crítico'; }
          }
          return `<div style="background:${bg};border-radius:10px;padding:8px 10px;text-align:center;border:1px solid ${border};">
            <p style="font-size:16px;font-weight:900;color:${item.cor};margin:0;line-height:1;">${item.val}</p>
            <p style="font-size:8px;color:#94a3b8;margin:2px 0 0;">${item.label}</p>
            <p style="font-size:8.5px;color:${statusCor};margin:4px 0 0;font-weight:700;">${statusIcon} ${statusTxt}</p>
            ${item.esp > 0 ? `<div style="margin-top:5px;padding-top:5px;border-top:1px dashed ${border};">
              <p style="font-size:9px;color:#64748b;margin:0;">esperado</p>
              <p style="font-size:14px;font-weight:800;color:#475569;margin:0;line-height:1.1;">${item.esp}</p>
            </div>` : ''}
          </div>`;
        }).join('')}
      </div>
      <p style="font-size:8.5px;color:#94a3b8;text-align:center;margin:6px 0 0;">
        <i class="fas fa-info-circle" style="color:#cbd5e1;"></i>
        Esperado calculado pela proporção de Bird - âncora: ${anchorKey ? anchorKey.replace(/_/g,' ') : 'sem dados'} (${anchorVal})
      </p>
    </div>
  </div>`;
}

function _dashRenderEstrategico(data) {
  const kpis      = data.kpis   || {};
  const planos    = data.planos || {};
  const metas     = data.metas_vigentes || [];
  const evolucao  = [...(data.evolucao_mensal||[])].reverse();
  const posit     = [...(data.positividade_mensal||[])].reverse();
  const porUf     = data.por_uf || [];
  const splitMes  = data.split_area_mes || [];
  const porUnid   = data.por_unidade || [];
  const porSetor  = data.por_setor   || [];

  const totalFech = (kpis.concluidos||0)+(kpis.aprovados||0);
  const txResolucao = kpis.total>0 ? Math.round((totalFech/kpis.total)*100) : 0;
  const txRisco     = kpis.total>0 ? Math.round(((kpis.riscos||0)/kpis.total)*100) : 0;
  const txPositiv   = kpis.total>0 ? Math.round(((kpis.positivas||0)/kpis.total)*100) : 0;
  const txCriticos  = kpis.riscos>0 ? Math.round(((kpis.criticos||0)/kpis.riscos)*100) : 0;
  const planosSLA   = (planos.concluidos||0)+(planos.vencidos||0) > 0
    ? Math.round(((planos.concluidos||0)/((planos.concluidos||0)+(planos.vencidos||0)))*100) : null;

  const metaCorp   = metas.find(m=>m.tipo==='corporativa');
  const metaPct    = metaCorp && metaCorp.quantidade_meta>0
    ? Math.round((metaCorp.realizado/metaCorp.quantidade_meta)*100) : null;

  const content = document.getElementById('dashboard-content');
  if (!content) return;

  content.innerHTML = `

  ${_dsec('Visão Geral')}

  <!-- Banner gradient -->
  <div style="background:linear-gradient(130deg,#004B8D 0%,#0069a8 60%,#003370 100%);border-radius:16px;padding:16px;margin-bottom:10px;color:#fff;">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px;">
      <div>
        <p style="font-size:10px;opacity:.65;letter-spacing:.6px;font-weight:600;text-transform:uppercase;">Registros no Período</p>
        <p style="font-size:48px;font-weight:900;line-height:1;margin:2px 0;">${kpis.total||0}</p>
        <div style="display:flex;gap:12px;margin-top:4px;">
          <span style="font-size:11px;opacity:.75;"><b style="color:#FDB913;">${kpis.hoje||0}</b> hoje</span>
          <span style="font-size:11px;opacity:.75;"><b style="color:#80d8a0;">${kpis.semana||0}</b> semana</span>
        </div>
      </div>
      <div style="text-align:right;">
        <p style="font-size:10px;opacity:.65;">RESOLUÇÃO</p>
        <p style="font-size:36px;font-weight:900;color:#80d8a0;line-height:1;">${txResolucao}%</p>
        <p style="font-size:10px;opacity:.6;">dos casos</p>
      </div>
    </div>
    <!-- Barra Riscos vs Positivas -->
    <div style="background:rgba(255,255,255,.15);border-radius:6px;height:8px;overflow:hidden;display:flex;">
      <div style="background:#ef4444;width:${txRisco}%;border-radius:6px 0 0 6px;"></div>
      <div style="background:rgba(255,255,255,.2);flex:1;"></div>
      <div style="background:#009A44;width:${txPositiv}%;border-radius:0 6px 6px 0;"></div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:5px;">
      <span style="font-size:9px;opacity:.7;"><span style="color:#ef4444;">■</span> ${txRisco}% riscos (${kpis.riscos||0})</span>
      <span style="font-size:9px;opacity:.7;"><span style="color:#009A44;">■</span> ${txPositiv}% positivas (${kpis.positivas||0})</span>
    </div>
  </div>

  <!-- KPIs linha 1 -->
  <div style="display:flex;gap:6px;margin-bottom:8px;">
    ${_dkpi('CRÍTICOS', kpis.criticos||0, '#ef4444','#fef2f2','skull')}
    ${_dkpi('ALTA PRIOR.', kpis.alta_prioridade||0, '#f97316','#fff4ee','exclamation')}
    ${_dkpi('PENDENTES', kpis.pendentes||0, '#FDB913','#fff8e1','clock')}
    ${_dkpi('EM ANÁLISE', kpis.em_analise||0, '#00B2E3','#e6f4fb','search')}
  </div>

  <!-- KPIs linha 2: Split área + efetividade -->
  <div style="display:flex;gap:6px;margin-bottom:10px;">
    ${_dkpi('SEG. & SAÚDE', kpis.seg_saude||0, '#004B8D','#e8f0fa','shield-alt', `${kpis.total>0?Math.round(((kpis.seg_saude||0)/kpis.total)*100):0}%`)}
    ${_dkpi('MEIO AMB.', kpis.meio_ambiente||0, '#009A44','#e6f7ef','leaf', `${kpis.total>0?Math.round(((kpis.meio_ambiente||0)/kpis.total)*100):0}%`)}
    ${_dkpi('% CRITICIDADE', txCriticos+'%', txCriticos>=40?'#ef4444':txCriticos>=20?'#f97316':'#009A44', txCriticos>=40?'#fef2f2':txCriticos>=20?'#fff4ee':'#e6f7ef','fire')}
    ${_dkpi('POSITIVIDADE', txPositiv+'%', txPositiv>=30?'#009A44':txPositiv>=15?'#FDB913':'#ef4444', txPositiv>=30?'#e6f7ef':txPositiv>=15?'#fff8e1':'#fef2f2','heart')}
  </div>

  ${_dsec('Metas & Aderência')}

  <!-- ── Bloco de Metas: Corporativa + UF (compacto) + ranking de unidades ── -->
  ${(()=>{
    const fmtP = (ini,fim) => {
      const f = d => { const [y,mo] = d.split('-'); return new Date(y,mo-1).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}); };
      return f(ini) + ' – ' + f(fim);
    };
    const pctColor  = p => p>=100?'#009A44':p>=70?'#FDB913':'#ef4444';
    const pctBg     = p => p>=100?'#dcfce7':p>=70?'#fef9c3':'#fee2e2';
    const pctLabel  = (p,meta,real) => p>=100
      ? `<span style="font-size:10px;color:#009A44;font-weight:700;"><i class="fas fa-check"></i> Atingida!</span>`
      : `<span style="font-size:10px;color:${pctColor(p)};font-weight:700;">Faltam ${meta-real}</span>`;

    const corp = metas.find(m => m.tipo==='corporativa');
    let h = '';

    if (corp) {
      const pct = corp.quantidade_meta>0 ? Math.min(100, Math.round((corp.realizado/corp.quantidade_meta)*100)) : 0;
      const bc  = pctColor(pct);
      h += `
      <div style="background:#fff;border-radius:14px;padding:16px;border:1px solid #e2e8f0;border-left:5px solid #004B8D;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-bottom:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:7px;">
            <div style="width:32px;height:32px;background:#e8f0fa;border-radius:8px;display:flex;align-items:center;justify-content:center;">
              <i class="fas fa-building" style="color:#004B8D;font-size:14px;"></i>
            </div>
            <div>
              <p style="font-size:9px;font-weight:800;color:#004B8D;text-transform:uppercase;letter-spacing:.5px;margin:0;">Corporativa</p>
              <p style="font-size:11px;font-weight:700;color:#1e293b;margin:0;">${corp.referencia_nome||'Corporativa'}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <span style="background:${pctBg(pct)};color:${bc};border-radius:20px;padding:3px 12px;font-size:13px;font-weight:900;">${pct}%</span>
            <p style="font-size:9px;color:#94a3b8;margin:3px 0 0;">${fmtP(corp.periodo_inicio,corp.periodo_fim)}</p>
          </div>
        </div>
        <div style="display:flex;align-items:baseline;gap:5px;margin-bottom:8px;">
          <span style="font-size:40px;font-weight:900;color:${bc};line-height:1;">${corp.realizado}</span>
          <span style="font-size:13px;color:#94a3b8;font-weight:500;">/ ${corp.quantidade_meta} cartões</span>
        </div>
        <div style="background:#f1f5f9;border-radius:8px;height:10px;overflow:hidden;margin-bottom:6px;">
          <div style="background:${bc};height:10px;border-radius:8px;width:${pct}%;transition:width .5s;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:9px;color:#94a3b8;">Meta do período</span>
          ${pctLabel(pct,corp.quantidade_meta,corp.realizado)}
        </div>
      </div>`;
    } else {
      h += `<div style="background:#fff;border-radius:14px;padding:16px;text-align:center;border:1px dashed #e2e8f0;margin-bottom:10px;">
        <i class="fas fa-bullseye" style="color:#94a3b8;font-size:18px;margin-bottom:6px;display:block;"></i>
        <p style="font-size:12px;color:#94a3b8;margin:0;">Nenhuma meta corporativa no período.</p>
        <p style="font-size:11px;color:#94a3b8;margin:4px 0 0;">Configure em <b>Admin → Metas</b></p>
      </div>`;
    }

    const metasUf = metas.filter(m => m.tipo==='uf');
    if (metasUf.length) {
      h += `<div style="display:grid;grid-template-columns:repeat(${Math.min(metasUf.length,2)},1fr);gap:8px;margin-bottom:10px;">`;
      metasUf.forEach(m => {
        const pct = m.quantidade_meta>0 ? Math.min(100, Math.round((m.realizado/m.quantidade_meta)*100)) : 0;
        const bc  = pctColor(pct);
        h += `<div style="background:#fff;border-radius:12px;padding:13px;border:1px solid #e2e8f0;box-shadow:0 1px 3px rgba(0,0,0,.05);">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;">
            <div style="display:flex;align-items:center;gap:5px;">
              <i class="fas fa-map-marker-alt" style="color:#009A44;font-size:12px;"></i>
              <span style="font-size:10px;font-weight:800;color:#009A44;text-transform:uppercase;">UF ${m.uf_ref||m.referencia_nome}</span>
            </div>
            <span style="background:${pctBg(pct)};color:${bc};border-radius:20px;padding:1px 8px;font-size:11px;font-weight:800;">${pct}%</span>
          </div>
          <div style="display:flex;align-items:baseline;gap:3px;margin-bottom:6px;">
            <span style="font-size:26px;font-weight:900;color:${bc};line-height:1;">${m.realizado}</span>
            <span style="font-size:10px;color:#94a3b8;">/ ${m.quantidade_meta}</span>
          </div>
          <div style="background:#f1f5f9;border-radius:5px;height:6px;overflow:hidden;margin-bottom:4px;">
            <div style="background:${bc};height:6px;border-radius:5px;width:${pct}%;"></div>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="font-size:8px;color:#94a3b8;">${fmtP(m.periodo_inicio,m.periodo_fim)}</span>
            ${pctLabel(pct,m.quantidade_meta,m.realizado)}
          </div>
        </div>`;
      });
      h += `</div>`;
    }

    if (porUnid.length >= 3) {
      const total_geral = porUnid.reduce((s,u)=>s+(u.total||0), 0);
      const top5   = porUnid.slice(0, 5);
      const bot5   = [...porUnid].sort((a,b)=>a.total-b.total).slice(0, 5).reverse();
      const maxVol = top5[0]?.total || 1;

      const rowUnid = (u, rank) => {
        const pctBar = Math.round((u.total/maxVol)*100);
        const txRes  = u.total>0 ? Math.round(((u.concluidos||0)/u.total)*100) : 0;
        const hasCrit = (u.criticos||0) > 0;
        return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #f8fafc;">
          <span style="font-size:10px;font-weight:800;color:#94a3b8;width:16px;text-align:center;">${rank}</span>
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:2px;">
              <span style="font-size:10px;font-weight:600;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;">${u.nome}</span>
              <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                ${hasCrit?`<span style="background:#fef2f2;color:#ef4444;border-radius:4px;padding:1px 5px;font-size:8px;font-weight:700;"><i class="fas fa-skull" style="font-size:7px;"></i> ${u.criticos}</span>`:''}
                <span style="font-size:11px;font-weight:800;color:#1e293b;">${u.total}</span>
              </div>
            </div>
            <div style="background:#f1f5f9;border-radius:3px;height:4px;overflow:hidden;">
              <div style="background:#004B8D;height:4px;border-radius:3px;width:${pctBar}%;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:2px;">
              <span style="font-size:8px;color:#64748b;">${u.uf||''}</span>
              <span style="font-size:8px;color:${txRes>=70?'#009A44':txRes>=40?'#FDB913':'#ef4444'};font-weight:600;">${txRes}% resolvido</span>
            </div>
          </div>
        </div>`;
      };

      h += `<div style="background:#fff;border-radius:14px;padding:14px;border:1px solid #e2e8f0;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">
          <div style="width:28px;height:28px;background:#fef9c3;border-radius:8px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-trophy" style="color:#FDB913;font-size:12px;"></i>
          </div>
          <div>
            <p style="font-size:10px;font-weight:800;color:#92400e;text-transform:uppercase;letter-spacing:.4px;margin:0;">Mais Ativas no Período</p>
            <p style="font-size:9px;color:#94a3b8;margin:0;">unidades com maior volume de registros</p>
          </div>
        </div>`;
      top5.forEach((u,i) => { h += rowUnid(u, i+1); });
      h += `</div>`;

      h += `<div style="background:#fff;border-radius:14px;padding:14px;border:1px solid #e2e8f0;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">
          <div style="width:28px;height:28px;background:#fee2e2;border-radius:8px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-arrow-down" style="color:#ef4444;font-size:12px;"></i>
          </div>
          <div>
            <p style="font-size:10px;font-weight:800;color:#991b1b;text-transform:uppercase;letter-spacing:.4px;margin:0;">Menor Engajamento</p>
            <p style="font-size:9px;color:#94a3b8;margin:0;">unidades com menos registros - atenção ao programa</p>
          </div>
        </div>`;
      bot5.forEach((u,i) => { h += rowUnid(u, i+1); });
      h += `</div>`;
    }

    const setoresAlerta = porSetor
      .filter(s => (s.criticos||0)+(s.pendentes||0) > 0)
      .sort((a,b) => ((b.criticos||0)*3+(b.pendentes||0)) - ((a.criticos||0)*3+(a.pendentes||0)))
      .slice(0, 6);

    if (setoresAlerta.length) {
      h += `<div style="background:#fff;border-radius:14px;padding:14px;border:1px solid #e2e8f0;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">
          <div style="width:28px;height:28px;background:#fff4ee;border-radius:8px;display:flex;align-items:center;justify-content:center;">
            <i class="fas fa-exclamation-triangle" style="color:#f97316;font-size:12px;"></i>
          </div>
          <div>
            <p style="font-size:10px;font-weight:800;color:#c2410c;text-transform:uppercase;letter-spacing:.4px;margin:0;">Setores em Alerta</p>
            <p style="font-size:9px;color:#94a3b8;margin:0;">maior concentração de críticos e pendentes</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">`;
      setoresAlerta.forEach(s => {
        const score = (s.criticos||0)*3 + (s.pendentes||0);
        const cor   = (s.criticos||0)>=3 ? '#ef4444' : (s.criticos||0)>=1 ? '#f97316' : '#FDB913';
        const txRes = s.total>0 ? Math.round(((s.concluidos||0)/s.total)*100) : 0;
        h += `<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:#f8fafc;border-radius:9px;border-left:3px solid ${cor};">
          <div style="min-width:0;flex:1;">
            <p style="font-size:10px;font-weight:700;color:#1e293b;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.nome}</p>
            <p style="font-size:8px;color:#94a3b8;margin:0;">${s.total} registros · ${txRes}% resolvido</p>
          </div>
          <div style="display:flex;gap:5px;flex-shrink:0;margin-left:8px;">
            ${(s.criticos||0)>0?`<span style="background:#fee2e2;color:#ef4444;border-radius:5px;padding:2px 7px;font-size:9px;font-weight:800;"><i class="fas fa-skull" style="font-size:8px;"></i> ${s.criticos}</span>`:''}
            ${(s.pendentes||0)>0?`<span style="background:#fef9c3;color:#92400e;border-radius:5px;padding:2px 7px;font-size:9px;font-weight:800;"><i class="fas fa-clock" style="font-size:8px;"></i> ${s.pendentes}</span>`:''}
          </div>
        </div>`;
      });
      h += `</div></div>`;
    }

    return h || `<div style="background:#fff;border-radius:14px;padding:20px;text-align:center;border:1px dashed #e2e8f0;margin-bottom:10px;">
      <p style="font-size:12px;color:#94a3b8;">Sem dados de metas para o período.</p></div>`;
  })()}

  ${_dsec('Pirâmide de Bird - Desvios & Ocorrências')}

  ${_dashBirdPyramid(data)}

  ${_dsec('Evolução Mensal')}

  <!-- Gráfico evolução 12 meses -->
  ${_dc(`
    ${_dct('chart-line','#004B8D','Tendência de Registros','12 meses')}
    <canvas id="chart-ev-mensal" height="140"></canvas>
  `,'margin-bottom:10px;')}

  <!-- Positividade da cultura -->
  ${_dc(`
    ${_dct('heart','#009A44','Positividade da Cultura','% observações positivas / total')}
    <canvas id="chart-positividade" height="90"></canvas>
    <p style="font-size:9px;color:#64748b;text-align:center;margin-top:4px;">Meta sugerida: ≥ 30% de observações positivas</p>
  `,'margin-bottom:10px;')}

  ${_dsec('Desempenho de Planos de Ação')}

  <!-- Planos -->
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
    ${_dc(`
      ${_dct('tasks','#FDB913','Status dos Planos',`${planos.total||0} total`)}
      ${[
        {l:'Abertos',    v:planos.abertos||0,      c:'#FDB913',bg:'#fff8e1'},
        {l:'Andamento',  v:planos.em_andamento||0, c:'#00B2E3',bg:'#e6f4fb'},
        {l:'Concluídos', v:planos.concluidos||0,   c:'#009A44',bg:'#e6f7ef'},
        {l:'Vencidos',   v:planos.vencidos||0,     c:'#ef4444',bg:'#fef2f2'},
      ].map(p=>`
        <div style="display:flex;justify-content:space-between;background:${p.bg};border-radius:8px;padding:6px 10px;margin-bottom:5px;">
          <span style="font-size:10px;color:#374151;font-weight:600;">${p.l}</span>
          <span style="font-size:18px;font-weight:900;color:${p.c};">${p.v}</span>
        </div>`).join('')}
    `)}
    ${_dc(`
      ${_dct('tachometer-alt','#004B8D','Eficiência','SLA e velocidade')}
      <div style="text-align:center;padding:8px 0;">
        <p style="font-size:10px;color:#94a3b8;margin-bottom:4px;">Planos concluídos no prazo</p>
        <p style="font-size:36px;font-weight:900;color:${planosSLA>=80?'#009A44':planosSLA>=60?'#FDB913':'#ef4444'};line-height:1;">
          ${planosSLA!=null?planosSLA+'%':'-'}</p>
        <div style="margin:10px 0 4px;">
          <p style="font-size:10px;color:#94a3b8;">Tempo médio de conclusão</p>
          <p style="font-size:22px;font-weight:900;color:#004B8D;">${_fmtDias(planos.media_dias_conclusao)}</p>
        </div>
        ${(planos.criticos_vencidos||0)>0?`
        <div style="background:#fef2f2;border-radius:8px;padding:6px;margin-top:8px;">
          <p style="font-size:11px;color:#ef4444;font-weight:700;">
            <i class="fas fa-exclamation-triangle mr-1"></i>${planos.criticos_vencidos} críticos vencidos
          </p>
        </div>`:''}
      </div>
    `)}
  </div>

  ${_dsec('Desempenho por UF')}

  <!-- Ranking UFs -->
  ${porUf.length ? _dc(`
    ${_dct('map','#004B8D','Ranking por Estado','volume · riscos · positividade')}
    ${(()=>{
      const maxV=Math.max(...porUf.map(u=>u.total),1);
      return porUf.slice(0,8).map((u,i)=>{
        const pctR=u.total>0?Math.round(((u.riscos||0)/u.total)*100):0;
        const meta=data.metas_vigentes?.find(m=>m.tipo==='uf'&&m.uf_ref===u.estado);
        return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;${i<porUf.length-1?'border-bottom:1px solid #f8fafc;':''}">
          <span style="width:28px;font-size:13px;font-weight:900;color:#004B8D;text-align:center;">${u.estado||'N/I'}</span>
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
              <span style="font-size:10px;font-weight:700;color:#1e293b;">${u.total} registros</span>
              <span style="font-size:9px;color:${pctR>=30?'#ef4444':'#94a3b8'};">${pctR}% risco</span>
            </div>
            <div style="background:#f1f5f9;border-radius:4px;height:6px;overflow:hidden;display:flex;">
              <div style="background:#004B8D;width:${Math.round((u.total/maxV)*100)}%;border-radius:4px 0 0 4px;"></div>
              <div style="background:#ef444444;width:${Math.round(((u.riscos||0)/maxV)*100)}%;"></div>
            </div>
            ${meta?`<div style="margin-top:3px;background:#f1f5f9;border-radius:4px;height:3px;overflow:hidden;">
              <div style="background:${meta.realizado>=meta.quantidade_meta?'#009A44':'#FDB913'};width:${Math.min(100,Math.round(meta.realizado/meta.quantidade_meta*100))}%;height:3px;"></div>
            </div><span style="font-size:8px;color:#94a3b8;">Meta: ${meta.realizado}/${meta.quantidade_meta}</span>`:''}
          </div>
        </div>`;
      }).join('');
    })()}
  `,'margin-bottom:10px;') : ''}

  `;

  ensureChart().then(()=>{
    Chart.defaults.font.family='Inter,system-ui,sans-serif';
    Chart.defaults.font.size=10;

    const ctxEv=document.getElementById('chart-ev-mensal');
    if(ctxEv&&evolucao.length){
      ctxEv.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#004B8D', label:'Total (cartões)',  bar:true},
        {color:'#ef4444', label:'Obs. de Risco',    dash:true},
        {color:'#009A44', label:'Obs. Positiva'},
        {color:'#f97316', label:'Quase Acidente',   dash:true},
        {color:'#dc2626', label:'Acidente'},
      ]));
      _dashCharts.push(new Chart(ctxEv,{
        data:{
          labels:evolucao.map(m=>_mesLabel(m.mes)),
          datasets:[
            {type:'bar',  label:'Total (cartões)', data:evolucao.map(m=>m.total||0),            backgroundColor:'#004B8D22',borderColor:'#004B8D',borderWidth:1,borderRadius:4,order:2},
            {type:'line', label:'Obs. de Risco',   data:evolucao.map(m=>m.riscos||0),           borderColor:'#ef4444',borderWidth:2,borderDash:[4,2],tension:.4,pointRadius:3,fill:false,order:1},
            {type:'line', label:'Obs. Positiva',   data:evolucao.map(m=>m.positivas||0),        borderColor:'#009A44',borderWidth:1.5,tension:.4,pointRadius:3,fill:false,order:1},
            {type:'line', label:'Quase Acidente',  data:evolucao.map(m=>m.quase_acidentes_oc||0),borderColor:'#f97316',borderWidth:1.5,borderDash:[3,2],tension:.4,pointRadius:3,fill:false,order:1},
            {type:'line', label:'Acidente',        data:evolucao.map(m=>m.acidentes_oc||0),     borderColor:'#dc2626',borderWidth:2,tension:.4,pointRadius:4,pointBackgroundColor:'#dc2626',fill:false,order:1},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              if (ctx.datasetIndex !== 0) return [];
              const m = evolucao[ctx.dataIndex] || {};
              const tot = m.total || 0;
              const r   = m.riscos || 0;
              const p   = m.positivas || 0;
              if (!tot) return [];
              return [
                `  ↳ Risco: ${r} (${tot?Math.round(r/tot*100):0}%)`,
                `  ↳ Positivas: ${p} (${tot?Math.round(p/tot*100):0}%)`,
              ];
            })
          },
          scales:{
            y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:5},title:{display:true,text:'Cartões',font:{size:9},color:'#94a3b8'}},
            x:{grid:{display:false},ticks:{font:{size:9}}}
          }
        }
      }));
    }

    const ctxPos=document.getElementById('chart-positividade');
    if(ctxPos&&posit.length){
      ctxPos.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#004B8D', label:'Total de cartões', bar:true},
        {color:'#009A44', label:'% Obs. Positivas'},
        {color:'#FDB913', label:'Meta ≥ 30%', dash:true},
      ]));
      _dashCharts.push(new Chart(ctxPos,{
        data:{
          labels:posit.map(m=>_mesLabel(m.mes)),
          datasets:[
            {type:'bar',  label:'Total de Cartões', data:posit.map(m=>m.total||0),         backgroundColor:'#004B8D18',borderRadius:4,yAxisID:'y',order:2},
            {type:'line', label:'% Obs. Positivas', data:posit.map(m=>m.pct_positivas||0), borderColor:'#009A44',backgroundColor:'#009A4418',borderWidth:2,tension:.4,pointRadius:3,fill:true,yAxisID:'y2',order:1},
            {type:'line', label:'Meta ≥ 30%',       data:posit.map(()=>30),                borderColor:'#FDB913',borderWidth:1.5,borderDash:[5,4],pointRadius:0,yAxisID:'y2',order:1},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              const m = posit[ctx.dataIndex] || {};
              if (ctx.datasetIndex === 0) {
                return [`  ↳ Positivas: ${m.positivas||0}`, `  ↳ Riscos: ${(m.total||0)-(m.positivas||0)}`];
              }
              if (ctx.datasetIndex === 1) {
                const pct = m.pct_positivas || 0;
                return [pct >= 30 ? 'Meta atingida' : `Abaixo da meta (faltam ${(30-pct).toFixed(1)}%)`];
              }
              return [];
            })
          },
          scales:{
            y: {beginAtZero:true,position:'left', grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:4},title:{display:true,text:'Cartões',font:{size:9},color:'#94a3b8'}},
            y2:{beginAtZero:true,max:100,position:'right',grid:{drawOnChartArea:false},ticks:{font:{size:9},callback:v=>v+'%',maxTicksLimit:5},title:{display:true,text:'% Positivas',font:{size:9},color:'#009A44'}},
            x: {grid:{display:false},ticks:{font:{size:9}}}
          }
        }
      }));
    }
  }).catch(()=>{});
}

function _dashRenderSeguranca(data) {
  const kpis       = data.kpis || {};
  const porLocal   = (data.por_local||[]).slice(0,12);
  const porSetor   = data.por_setor || [];
  const heatmap    = data.heatmap_turno_cat || [];
  const porSubcat  = data.por_subcategoria || [];
  const porCargo   = data.por_cargo || [];
  const filaC      = data.fila_critica || [];
  const tempS      = data.tempo_por_setor || [];
  const ocKpis     = data.ocorrencias_kpis || {};
  const ocMes      = [...(data.ocorrencias_por_mes||[])].reverse();
  const planos     = data.planos || {};
  const planosSla  = (planos.concluidos||0)+(planos.vencidos||0)>0
    ? Math.round(((planos.concluidos||0)/((planos.concluidos||0)+(planos.vencidos||0)))*100) : null;

  const segKpis    = { ...kpis };

  const content = document.getElementById('dashboard-content');
  if (!content) return;

  const TURNO_ORDER = ['Manhã','Tarde','Noite','Outros'];
  const turnosSet   = new Set(heatmap.map(h=>h.turno_norm));
  const turnos      = TURNO_ORDER.filter(t => turnosSet.has(t))
                        .concat([...turnosSet].filter(t => !TURNO_ORDER.includes(t)));
  const categorias= [...new Set(heatmap.map(h=>h.categoria))].filter(Boolean);
  const heatIdx   = {};
  heatmap.forEach(h=>{ heatIdx[`${h.turno_norm}|${h.categoria}`]=h; });
  const maxHeat   = Math.max(...heatmap.map(h=>h.riscos||0),1);

  content.innerHTML = `

  ${_dsec('Alerta Operacional')}

  <!-- KPIs críticos -->
  <div style="display:flex;gap:6px;margin-bottom:8px;">
    ${_dkpi('CRÍTICOS\nABERTOS', kpis.criticos||0, '#ef4444','#fef2f2','skull-crossbones')}
    ${_dkpi('CRÍTICOS\nATRASADOS', kpis.criticos_atrasados||0, '#dc2626','#fef2f2','clock')}
    ${_dkpi('ALTA\nPRIORIDADE', kpis.alta_prioridade||0, '#f97316','#fff4ee','exclamation-triangle')}
    ${_dkpi('PLANOS\nVENCIDOS', planos.vencidos||0, '#b91c1c','#fef2f2','ban')}
  </div>

  <!-- Fila de urgência -->
  ${filaC.length ? _dc(`
    ${_dct('fire','#ef4444','Fila de Urgência','críticos & alta prioridade em aberto')}
    ${filaC.map((c,i)=>{
      const priorCfg={critica:{c:'#ef4444',bg:'#fef2f2',label:'CRÍTICO'},alta:{c:'#f97316',bg:'#fff4ee',label:'ALTA'}}[c.prioridade]||{c:'#94a3b8',bg:'#f8fafc',label:'MÉDIA'};
      return `<div style="display:flex;align-items:flex-start;gap:8px;padding:8px 0;${i<filaC.length-1?'border-bottom:1px solid #f8fafc;':''}">
        <span style="background:${priorCfg.bg};color:${priorCfg.c};border-radius:6px;padding:3px 7px;font-size:8px;font-weight:800;flex-shrink:0;white-space:nowrap;">${priorCfg.label}</span>
        <div style="flex:1;min-width:0;">
          <p style="font-size:11px;font-weight:600;color:#1e293b;margin:0 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.descricao||c.numero}</p>
          <p style="font-size:9px;color:#94a3b8;margin:0;">${c.setor||'-'} · ${c.local_nome||c.unidade||'-'} · ${c.categoria||'-'}</p>
        </div>
        <span style="font-size:10px;font-weight:800;color:${(c.dias_aberto||0)>7?'#ef4444':'#f97316'};flex-shrink:0;">${c.dias_aberto||0}d</span>
      </div>`;
    }).join('')}
  `,'margin-bottom:10px;') : `
  <div style="background:#fff;border-radius:14px;padding:16px;text-align:center;border:1px solid #f1f5f9;margin-bottom:10px;">
    <i class="fas fa-check-circle" style="color:#009A44;font-size:20px;margin-bottom:6px;display:block;"></i>
    <p style="font-size:12px;color:#009A44;font-weight:700;">Nenhum risco crítico atrasado</p>
  </div>`}

  ${_dsec('Ocorrências - Acidente & Quase-Acidente')}

  <!-- KPIs ocorrências -->
  <div style="display:flex;gap:6px;margin-bottom:8px;">
    ${_dkpi('ACIDENTES', ocKpis.acidentes||0, '#ef4444','#fef2f2','person-falling')}
    ${_dkpi('QUASE\nACIDENTES', ocKpis.quase_acidentes||0, '#f97316','#fff4ee','triangle-exclamation')}
    ${_dkpi('COM\nAFAST.', ocKpis.com_afastamento||0, '#dc2626','#fef2f2','bed')}
    ${_dkpi('DIAS\nPERDIDOS', ocKpis.total_dias_afastamento||0, '#7f1d1d','#fef2f2','calendar-times')}
  </div>

  <!-- Evolução ocorrências ou zero-state -->
  ${ocMes.length ? _dc(`
    ${_dct('chart-bar','#ef4444','Evolução de Ocorrências','mês a mês')}
    <canvas id="chart-oc-mensal" height="100"></canvas>
  `,'margin-bottom:10px;') : _dc(`
    ${_dct('info-circle','#94a3b8','Ocorrências','sem registros no período')}
    <div style="text-align:center;padding:20px 0;">
      <i class="fas fa-shield-check" style="font-size:28px;color:#009A44;margin-bottom:8px;display:block;"></i>
      <p style="font-size:12px;font-weight:700;color:#009A44;">Nenhuma ocorrência registrada</p>
      <p style="font-size:10px;color:#94a3b8;margin-top:4px;">Registre acidentes e quase-acidentes pelo menu <b>Relato</b></p>
    </div>
  `,'margin-bottom:10px;')}

  ${_dsec('Pirâmide de Bird - Seg. & Saúde')}

  ${_dashBirdPyramid(data)}

  ${_dsec('Análise de Riscos por Local')}

  <!-- Pareto por local -->
  ${porLocal.length ? (()=>{
    const sorted=[...porLocal].sort((a,b)=>(b.riscos||b.total||0)-(a.riscos||a.total||0));
    const grandR=sorted.reduce((a,l)=>a+(l.riscos||0),0);
    let acum=0;
    const acumPct=sorted.map(l=>{ acum+=(l.riscos||0); return grandR>0?+((acum/grandR)*100).toFixed(1):0; });
    const idx80=acumPct.findIndex(p=>p>=80);
    return _dc(`
      ${_dct('map-pin','#ef4444','Pareto por Local Físico','riscos acumulados')}
      <canvas id="chart-pareto-local" height="140"></canvas>
      <div style="margin-top:10px;overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead><tr style="background:#f8fafc;">
            <th style="text-align:left;padding:4px 6px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">#</th>
            <th style="text-align:left;padding:4px 6px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">Local</th>
            <th style="text-align:right;padding:4px 6px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">Total</th>
            <th style="text-align:right;padding:4px 6px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">Riscos</th>
            <th style="text-align:right;padding:4px 6px;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">Acum%</th>
          </tr></thead>
          <tbody>
            ${sorted.slice(0,8).map((l,i)=>{
              const vital=acumPct[i]<=80||i===0;
              return `<tr style="background:${vital?(i%2===0?'#eff6ff':'#dbeafe'):(i%2===0?'#fff':'#f8fafc')}">
                <td style="padding:4px 6px;color:#94a3b8;font-weight:600;">${i+1}</td>
                <td style="padding:4px 6px;font-weight:${vital?700:400};color:${vital?'#1e293b':'#374151'};max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${i===0?'<span style="background:#fef9c3;border-radius:3px;padding:1px 4px;font-size:8px;color:#92400e;margin-right:3px;">⚡</span>':''}${l.nome||'-'}
                </td>
                <td style="padding:4px 6px;text-align:right;font-weight:700;">${l.total||0}</td>
                <td style="padding:4px 6px;text-align:right;font-weight:700;color:#ef4444;">${l.riscos||0}</td>
                <td style="padding:4px 6px;text-align:right;font-weight:700;color:${acumPct[i]>=80?'#009A44':'#FDB913'};">${acumPct[i]}%</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        ${idx80>=0?`<p style="font-size:9px;color:#64748b;text-align:center;margin-top:6px;">
          <span style="background:#dbeafe;color:#1d4ed8;border-radius:4px;padding:2px 7px;font-weight:700;">
            🎯 ${idx80+1} local${idx80>0?'is':''} concentra${idx80===0?'':'m'} 80% dos riscos
          </span></p>`:''}
    `,'margin-bottom:10px;');
  })() : ''}

  ${_dsec('Análise por Setor')}

  <!-- Pareto setores seg. saúde -->
  ${porSetor.length ? (()=>{
    const sorted=[...porSetor].sort((a,b)=>(b.total||0)-(a.total||0));
    const grand=sorted.reduce((a,s)=>a+(s.total||0),0);
    let acum=0;
    const acumPct=sorted.map(s=>{ acum+=(s.total||0); return grand>0?+((acum/grand)*100).toFixed(1):0; });
    return _dc(`
      ${_dct('sitemap','#004B8D','Pareto por Setor','volume acumulado')}
      <canvas id="chart-pareto-setor-ss" height="130"></canvas>
      ${_dct('','','','')  }
      ${sorted.slice(0,6).map((s,i)=>{
        const pctR=s.total>0?Math.round(((s.riscos||0)/s.total)*100):0;
        return _dbar(s.nome||'-',s.total,grand,acumPct[i]<=80?'#004B8D':'#94a3b8');
      }).join('')}
    `,'margin-bottom:10px;');
  })() : ''}

  ${_dsec('Mapa de Calor - Turno × Categoria')}

  <!-- Heatmap -->
  ${heatmap.length ? _dc(`
    ${_dct('fire','#FDB913','Riscos por Turno e Categoria','intensidade de ocorrências')}
    <div style="overflow-x:auto;">
      <table style="width:100%;border-collapse:collapse;font-size:10px;min-width:260px;">
        <thead><tr>
          <th style="padding:5px 6px;text-align:left;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;">Categoria</th>
          ${turnos.map(t=>`<th style="padding:5px 6px;text-align:center;color:#64748b;font-weight:700;border-bottom:1px solid #e2e8f0;white-space:nowrap;">${t}</th>`).join('')}
        </tr></thead>
        <tbody>
          ${categorias.map((cat,ci)=>{
            const row=turnos.map(t=>{
              const h=heatIdx[`${t}|${cat}`];
              const v=h?.riscos||0;
              const pct=v/maxHeat;
              const alpha=pct>0.7?'ee':pct>0.4?'99':pct>0.1?'44':'11';
              return `<td style="padding:5px 6px;text-align:center;background:#ef4444${alpha};border-radius:4px;font-weight:${v>0?700:400};color:${pct>0.5?'#fff':'#374151'};">${v||'·'}</td>`;
            });
            return `<tr style="${ci%2===0?'background:#fff':'background:#f8fafc'}">
              <td style="padding:5px 6px;font-size:9px;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100px;">${cat}</td>
              ${row.join('')}
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <p style="font-size:9px;color:#94a3b8;margin-top:6px;text-align:center;">Valores = nº de registros de risco por turno e categoria</p>
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Subcategorias Mais Frequentes')}

  <!-- Subcategorias top -->
  ${porSubcat.length ? _dc(`
    ${_dct('list-ul','#f97316','Top Subcategorias de Risco','causas mais frequentes')}
    ${porSubcat.slice(0,8).map((s,i)=>{
      const cor=s.categoria_cor||'#ef4444';
      return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;${i<Math.min(porSubcat.length,8)-1?'border-bottom:1px solid #f8fafc;':''}">
        <span style="width:20px;height:20px;border-radius:6px;background:${cor}22;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:9px;font-weight:800;color:${cor};">${i+1}</span>
        <div style="flex:1;min-width:0;">
          <p style="font-size:10px;font-weight:600;color:#1e293b;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.nome||'-'}</p>
          <p style="font-size:8px;color:#94a3b8;margin:0;">${s.categoria_nome||'-'}</p>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <p style="font-size:12px;font-weight:900;color:${cor};margin:0;">${s.riscos||0}</p>
          <p style="font-size:8px;color:#94a3b8;margin:0;">riscos</p>
        </div>
      </div>`;
    }).join('')}
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Tempo de Resolução por Setor')}

  <!-- Tempo por setor -->
  ${tempS.length ? _dc(`
    ${_dct('stopwatch','#009A44','Tempo Médio de Resolução','dias até conclusão por setor')}
    ${tempS.map((s,i)=>{
      const cor=(s.media_dias||0)>14?'#ef4444':(s.media_dias||0)>7?'#f97316':'#009A44';
      return _dbar(`${s.nome||'-'} (${s.total} casos)`,Math.round(s.media_dias||0),Math.max(...tempS.map(t=>t.media_dias||0),1),cor);
    }).join('')}
    <p style="font-size:9px;color:#94a3b8;text-align:center;margin-top:4px;">Meta: resolução em ≤ 7 dias para riscos de alta/crítica prioridade</p>
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Por Cargo')}

  ${porCargo.length ? _dc(`
    ${_dct('id-badge','#00B2E3','Registros por Cargo','top 10 cargos')}
    ${porCargo.map((c,i)=>{
      const pctR=c.total>0?Math.round(((c.riscos||0)/c.total)*100):0;
      return _dbar(`${c.nome||'-'}`,c.total,porCargo[0]?.total||1,pctR>=30?'#ef4444':'#00B2E3');
    }).join('')}
  `,'margin-bottom:10px;') : ''}

  `;

  ensureChart().then(()=>{
    const ctxOc=document.getElementById('chart-oc-mensal');
    if(ctxOc&&ocMes.length){
      ctxOc.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#ef4444', label:'Acidentes', bar:true},
        {color:'#f97316', label:'Quase Acidentes', bar:true},
        {color:'#dc2626', label:'Com Afastamento'},
      ]));
      _dashCharts.push(new Chart(ctxOc,{
        data:{
          labels:ocMes.map(m=>_mesLabel(m.mes)),
          datasets:[
            {type:'bar',  label:'Acidentes',       data:ocMes.map(m=>m.acidentes||0),       backgroundColor:'#ef444488',borderColor:'#ef4444',borderWidth:1,borderRadius:4},
            {type:'bar',  label:'Quase Acidentes', data:ocMes.map(m=>m.quase_acidentes||0), backgroundColor:'#f9731688',borderColor:'#f97316',borderWidth:1,borderRadius:4},
            {type:'line', label:'Com Afastamento', data:ocMes.map(m=>m.com_afastamento||0), borderColor:'#dc2626',borderWidth:2,tension:.3,pointRadius:4,pointBackgroundColor:'#dc2626',fill:false},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              const m = ocMes[ctx.dataIndex] || {};
              const tot = (m.acidentes||0) + (m.quase_acidentes||0);
              if (ctx.datasetIndex === 0 && tot > 0)
                return [`  ↳ ${Math.round((m.acidentes||0)/tot*100)}% do total de ocorrências`];
              if (ctx.datasetIndex === 1 && tot > 0)
                return [`  ↳ ${Math.round((m.quase_acidentes||0)/tot*100)}% do total de ocorrências`];
              if (ctx.datasetIndex === 2)
                return tot > 0 ? [`  ↳ Taxa de afastamento: ${Math.round((m.com_afastamento||0)/tot*100)}%`] : [];
              return [];
            })
          },
          scales:{
            y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:4},title:{display:true,text:'Ocorrências',font:{size:9},color:'#94a3b8'}},
            x:{grid:{display:false},ticks:{font:{size:9}}}
          }
        }
      }));
    }

    const ctxPL=document.getElementById('chart-pareto-local');
    if(ctxPL&&porLocal.length){
      const sorted=[...porLocal].sort((a,b)=>(b.riscos||0)-(a.riscos||0)).slice(0,10);
      const grandR=sorted.reduce((a,l)=>a+(l.riscos||0),0);
      let acum=0;
      const acumPct=sorted.map(l=>{ acum+=(l.riscos||0); return grandR>0?+((acum/grandR)*100).toFixed(1):0; });
      const fullNames=sorted.map(l=>l.nome||'-');
      ctxPL.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#ef4444', label:'Locais críticos (≤80%)', bar:true},
        {color:'#94a3b8', label:'Demais locais', bar:true},
        {color:'#FDB913', label:'% Acumulado', dash:true},
        {color:'#009A44', label:'Linha 80%', dash:true},
      ]));
      _dashCharts.push(new Chart(ctxPL,{
        data:{
          labels:sorted.map(l=>l.nome&&l.nome.length>12?l.nome.slice(0,11)+'...':l.nome||'-'),
          datasets:[
            {type:'bar',  label:'Obs. de Risco',  data:sorted.map(l=>l.riscos||0),  backgroundColor:sorted.map((_,i)=>acumPct[i]<=80?'#ef4444bb':'#94a3b855'),borderRadius:4,order:2},
            {type:'line', label:'% Acumulado',    data:acumPct,                      borderColor:'#FDB913',borderWidth:2,borderDash:[4,3],pointRadius:3,pointBackgroundColor:'#FDB913',tension:.3,yAxisID:'y2',order:1},
            {type:'line', label:'Linha 80%',      data:sorted.map(()=>80),           borderColor:'#009A44',borderWidth:1.5,borderDash:[5,4],pointRadius:0,yAxisID:'y2',order:1},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              const i = ctx.dataIndex;
              const l = sorted[i] || {};
              if (ctx.datasetIndex === 0)
                return [
                  `  Local: ${fullNames[i]}`,
                  `  Total cartões: ${l.total||0}`,
                  `  Acumulado: ${acumPct[i]}%`,
                  acumPct[i]<=80 ? 'Localidade crítica (Pareto 80%)' : '',
                ].filter(Boolean);
              if (ctx.datasetIndex === 1)
                return [`  Representa ${acumPct[i]}% do total de riscos`];
              return [];
            })
          },
          scales:{
            y: {beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:4},title:{display:true,text:'Obs. de Risco',font:{size:9},color:'#94a3b8'}},
            y2:{beginAtZero:true,max:100,position:'right',grid:{drawOnChartArea:false},ticks:{font:{size:9},callback:v=>v+'%',maxTicksLimit:5},title:{display:true,text:'Acum. %',font:{size:9},color:'#FDB913'}},
            x: {grid:{display:false},ticks:{font:{size:8},maxRotation:35}}
          }
        }
      }));
    }

    const ctxPS=document.getElementById('chart-pareto-setor-ss');
    if(ctxPS&&porSetor.length){
      const sorted=[...porSetor].sort((a,b)=>(b.total||0)-(a.total||0)).slice(0,10);
      const grand=sorted.reduce((a,s)=>a+(s.total||0),0);
      let acum=0;
      const acumPct=sorted.map(s=>{ acum+=(s.total||0); return grand>0?+((acum/grand)*100).toFixed(1):0; });
      const fullNames=sorted.map(s=>s.nome||'-');
      ctxPS.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#004B8D', label:'Total de cartões (críticos ≤80%)', bar:true},
        {color:'#ef4444', label:'Obs. de Risco', bar:true},
        {color:'#FDB913', label:'% Acumulado', dash:true},
        {color:'#009A44', label:'Linha 80%', dash:true},
      ]));
      _dashCharts.push(new Chart(ctxPS,{
        data:{
          labels:sorted.map(s=>s.nome&&s.nome.length>13?s.nome.slice(0,12)+'...':s.nome||'-'),
          datasets:[
            {type:'bar',  label:'Total de Cartões', data:sorted.map(s=>s.total||0),  backgroundColor:sorted.map((_,i)=>acumPct[i]<=80?'#004B8Dbb':'#94a3b855'),borderRadius:4,order:2},
            {type:'bar',  label:'Obs. de Risco',    data:sorted.map(s=>s.riscos||0), backgroundColor:'#ef444444',borderColor:'#ef444488',borderWidth:1,borderRadius:4,order:2},
            {type:'line', label:'% Acumulado',      data:acumPct,                    borderColor:'#FDB913',borderWidth:2,borderDash:[4,3],pointRadius:3,pointBackgroundColor:'#FDB913',tension:.3,yAxisID:'y2',order:1},
            {type:'line', label:'Linha 80%',        data:sorted.map(()=>80),         borderColor:'#009A44',borderWidth:1.5,borderDash:[5,4],pointRadius:0,yAxisID:'y2',order:1},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              const i = ctx.dataIndex;
              const s = sorted[i] || {};
              const tot = s.total || 0;
              const r   = s.riscos || 0;
              const p   = s.positivas || 0;
              if (ctx.datasetIndex === 0)
                return [
                  `  Setor: ${fullNames[i]}`,
                  `  Riscos: ${r} (${tot?Math.round(r/tot*100):0}%)`,
                  `  Positivas: ${p}`,
                  `  Acumulado: ${acumPct[i]}%`,
                  acumPct[i]<=80 ? 'Setor crítico (Pareto 80%)' : '',
                ].filter(Boolean);
              if (ctx.datasetIndex === 1 && tot > 0)
                return [`  ${Math.round(r/tot*100)}% dos cartões deste setor são riscos`];
              if (ctx.datasetIndex === 2)
                return [`  Representa ${acumPct[i]}% do volume total`];
              return [];
            })
          },
          scales:{
            y: {beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:4},title:{display:true,text:'Cartões',font:{size:9},color:'#94a3b8'}},
            y2:{beginAtZero:true,max:100,position:'right',grid:{drawOnChartArea:false},ticks:{font:{size:9},callback:v=>v+'%',maxTicksLimit:5},title:{display:true,text:'Acum. %',font:{size:9},color:'#FDB913'}},
            x: {grid:{display:false},ticks:{font:{size:8},maxRotation:35}}
          }
        }
      }));
    }
  }).catch(()=>{});
}

function _dashRenderMeioAmbiente(data) {
  const kpis      = data.kpis || {};
  const splitMes  = data.split_area_mes || [];
  const porSubcat = (data.por_subcategoria||[]);
  const porLocal  = (data.por_local||[]);
  const porSetor  = (data.por_setor||[]);
  const ocKpis    = data.ocorrencias_kpis || {};
  const ocMes     = [...(data.ocorrencias_por_mes||[])].reverse();
  const evolucao  = [...(data.evolucao_mensal||[])].reverse();

  const maMes = splitMes.filter(r=>r.area==='meio_ambiente');
  const ssMes = splitMes.filter(r=>r.area==='seguranca_saude');

  const allMeses=[...new Set(splitMes.map(r=>r.mes))].sort();
  const mergedMes=allMeses.map(mes=>({
    mes,
    ma:(maMes.find(r=>r.mes===mes)||{}).total||0,
    ma_riscos:(maMes.find(r=>r.mes===mes)||{}).riscos||0,
    ss:(ssMes.find(r=>r.mes===mes)||{}).total||0,
    ss_riscos:(ssMes.find(r=>r.mes===mes)||{}).riscos||0,
  }));

  const maTotal    = kpis.meio_ambiente || 0;
  const maRiscos   = porSubcat.filter(s=>true).reduce((a,s)=>a,0);
  const txPosMA    = maTotal>0&&kpis.positivas>0 ? '-' : '-';
  const ocAmb      = ocKpis.natureza_ambiental || 0;

  const content = document.getElementById('dashboard-content');
  if (!content) return;

  content.innerHTML = `

  ${_dsec('Visão Geral - Meio Ambiente')}

  <!-- KPIs MA -->
  <div style="display:flex;gap:6px;margin-bottom:8px;">
    ${_dkpi('REGISTROS\nMA', maTotal, '#009A44','#e6f7ef','leaf')}
    ${_dkpi('RISCOS\nAMBIENTAIS', kpis.riscos&&kpis.meio_ambiente?Math.round((kpis.meio_ambiente/kpis.total)*(kpis.riscos||0)):0, '#f97316','#fff4ee','exclamation-triangle')}
    ${_dkpi('OCORR.\nAMBIENTAIS', ocAmb, ocAmb>0?'#ef4444':'#009A44', ocAmb>0?'#fef2f2':'#e6f7ef','industry')}
    ${_dkpi('% DO TOTAL', kpis.total>0?Math.round((maTotal/kpis.total)*100)+'%':'-', '#009A44','#e6f7ef','percent')}
  </div>

  <!-- Resumo MA - sem menção a Seg & Saúde -->
  ${_dc(`
    ${_dct('leaf','#009A44','Resumo Meio Ambiente','visão geral do período')}
    <div style="display:flex;gap:8px;margin-bottom:10px;">
      <div style="flex:1;background:#e6f7ef;border-radius:12px;padding:12px;text-align:center;">
        <i class="fas fa-leaf" style="color:#009A44;font-size:16px;margin-bottom:4px;display:block;"></i>
        <p style="font-size:26px;font-weight:900;color:#009A44;line-height:1;margin:0;">${maTotal}</p>
        <p style="font-size:9px;color:#047857;font-weight:600;margin-top:3px;">Total Registros</p>
      </div>
      <div style="flex:1;background:#fef2f2;border-radius:12px;padding:12px;text-align:center;">
        <i class="fas fa-exclamation-triangle" style="color:#ef4444;font-size:16px;margin-bottom:4px;display:block;"></i>
        <p style="font-size:26px;font-weight:900;color:#ef4444;line-height:1;margin:0;">${ocAmb}</p>
        <p style="font-size:9px;color:#dc2626;font-weight:600;margin-top:3px;">Ocorrências Ambientais</p>
      </div>
      <div style="flex:1;background:#fff4ee;border-radius:12px;padding:12px;text-align:center;">
        <i class="fas fa-eye" style="color:#f97316;font-size:16px;margin-bottom:4px;display:block;"></i>
        <p style="font-size:26px;font-weight:900;color:#f97316;line-height:1;margin:0;">${maTotal - ocAmb > 0 ? maTotal - ocAmb : 0}</p>
        <p style="font-size:9px;color:#c2410c;font-weight:600;margin-top:3px;">Observações</p>
      </div>
    </div>
  `,'margin-bottom:10px;')}

  ${_dsec('Evolução Mensal - Meio Ambiente')}

  ${maMes.length ? _dc(`
    ${_dct('chart-area','#009A44','Tendência Meio Ambiente','registros mês a mês')}
    <div style="display:flex;gap:10px;margin-bottom:8px;flex-wrap:wrap;">
      <span style="font-size:9px;font-weight:600;color:#009A44;display:flex;align-items:center;gap:3px;"><span style="width:10px;height:3px;background:#009A44;display:inline-block;border-radius:2px;"></span>MA Total</span>
      <span style="font-size:9px;font-weight:600;color:#f97316;display:flex;align-items:center;gap:3px;"><span style="width:10px;height:2px;background:#f97316;display:inline-block;border-style:dashed;"></span>MA Riscos</span>
    </div>
    <canvas id="chart-ma-mensal" height="120"></canvas>
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Ocorrências com Impacto Ambiental')}

  ${ocAmb > 0 ? _dc(`
    ${_dct('industry','#ef4444','Ocorrências Ambientais','natureza meio ambiente')}
    <div style="display:flex;gap:6px;margin-bottom:10px;">
      ${_dkpi('TOTAL\nAMBIENTAIS', ocAmb, '#ef4444','#fef2f2')}
      ${_dkpi('ACIDENTES\nC/IMPACTO', ocKpis.acidentes||0, '#dc2626','#fef2f2')}
      ${_dkpi('QUASE\nACIDENTES', ocKpis.quase_acidentes||0, '#f97316','#fff4ee')}
    </div>
  `,'margin-bottom:10px;') : _dc(`
    ${_dct('info-circle','#94a3b8','Ocorrências Ambientais','sem registros no período')}
    <div style="text-align:center;padding:16px 0;">
      <i class="fas fa-leaf" style="font-size:24px;color:#009A44;margin-bottom:6px;display:block;"></i>
      <p style="font-size:12px;font-weight:700;color:#009A44;">Nenhuma ocorrência ambiental registrada</p>
      <p style="font-size:10px;color:#94a3b8;margin-top:4px;">Registre eventos ambientais pelo menu <b>Relato de Ocorrência</b></p>
    </div>
  `,'margin-bottom:10px;')}

  ${_dsec('Desvios Ambientais por Subcategoria')}

  <!-- Subcategorias MA: Resíduos, Vazamento, Desperdício -->
  ${porSubcat.length ? _dc(`
    ${_dct('recycle','#009A44','Tipos de Desvio Ambiental','subcategorias mais registradas')}
    ${porSubcat.slice(0,10).map((s,i)=>{
      return `<div style="display:flex;align-items:center;gap:8px;padding:6px 0;${i<Math.min(porSubcat.length,10)-1?'border-bottom:1px solid #f8fafc;':''}">
        <span style="width:20px;height:20px;border-radius:6px;background:#e6f7ef;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:9px;font-weight:800;color:#009A44;">${i+1}</span>
        <div style="flex:1;min-width:0;">
          <p style="font-size:10px;font-weight:600;color:#1e293b;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.nome||'-'}</p>
          <p style="font-size:8px;color:#94a3b8;margin:0;">${s.categoria_nome||'-'}</p>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <p style="font-size:13px;font-weight:900;color:#009A44;margin:0;">${s.total||0}</p>
          <p style="font-size:8px;color:${(s.riscos||0)>0?'#f97316':'#94a3b8'};margin:0;">${s.riscos||0} riscos</p>
        </div>
      </div>`;
    }).join('')}
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Locais com Mais Desvios Ambientais')}

  ${porLocal.length ? _dc(`
    ${_dct('map-pin','#009A44','Por Local Físico','onde ocorrem mais eventos ambientais')}
    ${porLocal.slice(0,8).map((l,i)=>{
      const maxL=porLocal[0]?.total||1;
      return _dbar(l.nome||'-',l.total,maxL,'#009A44');
    }).join('')}
  `,'margin-bottom:10px;') : ''}

  ${_dsec('Por Setor - Impacto Ambiental')}

  ${porSetor.length ? _dc(`
    ${_dct('sitemap','#009A44','Registros por Setor','áreas com maior impacto ambiental')}
    ${porSetor.slice(0,8).map((s,i)=>{
      const maxS=porSetor[0]?.total||1;
      return _dbar(s.nome||'-',s.total,maxS,'#009A44');
    }).join('')}
  `,'margin-bottom:10px;') : ''}

  `;

  ensureChart().then(()=>{
    const ctxMA=document.getElementById('chart-ma-mensal');
    const maMesRev = [...maMes].reverse();
    if(ctxMA&&maMesRev.length){
      ctxMA.insertAdjacentHTML('beforebegin', _chartLegendHTML([
        {color:'#009A44', label:'Total Meio Ambiente', bar:true},
        {color:'#f97316', label:'Obs. de Risco (MA)', dash:true},
      ]));
      _dashCharts.push(new Chart(ctxMA,{
        data:{
          labels:maMesRev.map(m=>_mesLabel(m.mes)),
          datasets:[
            {type:'bar',  label:'Total Meio Ambiente', data:maMesRev.map(m=>m.total||0),  backgroundColor:'#009A4433',borderColor:'#009A44',borderWidth:1,borderRadius:4,order:2},
            {type:'line', label:'Obs. de Risco (MA)',  data:maMesRev.map(m=>m.riscos||0), borderColor:'#f97316',borderWidth:2,borderDash:[4,2],tension:.4,pointRadius:3,pointBackgroundColor:'#f97316',fill:false,order:1},
          ]
        },
        options:{
          responsive:true, maintainAspectRatio:true,
          interaction:{mode:'index', intersect:false},
          plugins:{
            legend:{display:false},
            tooltip: _chartTooltipCfg(ctx => {
              const m = maMesRev[ctx.dataIndex] || {};
              const tot = m.total || 0;
              const r   = m.riscos || 0;
              if (ctx.datasetIndex === 0 && tot > 0)
                return [
                  `  ↳ Riscos: ${r} (${Math.round(r/tot*100)}%)`,
                  `  ↳ Positivas: ${tot-r} (${Math.round((tot-r)/tot*100)}%)`,
                ];
              if (ctx.datasetIndex === 1 && tot > 0)
                return [`  ↳ ${Math.round(r/tot*100)}% dos registros MA são riscos`];
              return [];
            })
          },
          scales:{
            y:{beginAtZero:true,grid:{color:'#f1f5f9'},ticks:{font:{size:9},maxTicksLimit:5},title:{display:true,text:'Cartões MA',font:{size:9},color:'#94a3b8'}},
            x:{grid:{display:false},ticks:{font:{size:9}}}
          }
        }
      }));
    }
  }).catch(()=>{});
}

async function renderPlanos() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Planos de Ação')}
    <div class="pb-24">
      <div class="bg-white px-4 py-3 border-b border-gray-100 sticky top-16 z-30">
        <div class="flex gap-2 overflow-x-auto">
          ${['', 'aberto', 'em_andamento', 'concluido', 'vencido'].map((s, i) => `
            <button onclick="loadPlanosList('${s}')" class="plano-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium ${i === 0 ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-600'}" data-filter="${s}">
              ${['Todos', 'Abertos', 'Em Andamento', 'Concluídos', 'Vencidos'][i]}
            </button>
          `).join('')}
        </div>
      </div>
      <div id="planos-list" class="px-4 pt-3"></div>
    </div>
    ${getBottomNav()}`;

  loadPlanosList('');
}

async function loadPlanosList(status) {
  document.querySelectorAll('.plano-btn').forEach(btn => {
    btn.className = `plano-btn flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium ${btn.dataset.filter === status ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-600'}`;
  });

  const list = document.getElementById('planos-list');
  list.innerHTML = '<div class="flex justify-center py-8"><div class="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>';

  try {
    const params = status ? `?status=${status}` : '';
    const data = await api(`/planos${params}`);

    if (!data.planos?.length) {
      list.innerHTML = '<div class="text-center py-12"><i class="fas fa-tasks text-5xl text-gray-200 mb-4 block"></i><p class="text-gray-500">Nenhum plano encontrado</p></div>';
      return;
    }

    list.innerHTML = data.planos.map(p => `
      <div onclick="navigate('plano_detalhe', {id: ${p.id}})"
        class="bg-white rounded-2xl shadow-sm border border-gray-100 mb-3 p-4 card-hover cursor-pointer priority-${p.prioridade}">
        <div class="flex justify-between items-start mb-2">
          <p class="font-bold text-gray-800 flex-1 pr-2">${p.titulo}</p>
          <span style="font-size:11px;padding:3px 8px;border-radius:99px;font-weight:600;flex-shrink:0;background:${p.status === 'concluido' ? '#e6f7ef' : p.vencido ? '#fef2f2' : '#fff8e1'};color:${p.status === 'concluido' ? '#005c2e' : p.vencido ? '#b91c1c' : '#c49000'}">
            ${p.vencido && p.status !== 'concluido' ? 'Vencido' : p.status}
          </span>
        </div>
        ${p.acao_corretiva ? `<p class="text-sm text-gray-600 mb-2 line-clamp-2">${p.acao_corretiva}</p>` : ''}
        <div class="flex items-center justify-between text-xs text-gray-400">
          <span><i class="fas fa-clipboard mr-1"></i>${p.cartao_numero}</span>
          <div class="flex items-center gap-3">
            ${p.prazo ? `<span class="${p.vencido && p.status !== 'concluido' ? 'text-red-500 font-medium' : ''}"><i class="fas fa-calendar mr-1"></i>${formatDate(p.prazo)}</span>` : ''}
            <span>${getPriorityIcon(p.prioridade)}</span>
          </div>
        </div>
      </div>
    `).join('');
  } catch(e) {
    list.innerHTML = `<p class="text-red-500 text-center py-8">Erro: ${e.message}</p>`;
  }
}

async function renderPlanoDetalhe(id) {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Plano de Ação')}
    <div class="pb-28 px-4 pt-4">
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4 animate-pulse">
        <div class="h-5 bg-gray-200 rounded w-3/4 mb-3"></div>
        <div class="h-4 bg-gray-100 rounded w-1/2 mb-2"></div>
        <div class="h-4 bg-gray-100 rounded w-1/3"></div>
      </div>
    </div>`;

  try {
    const data = await api(`/planos/${id}`);
    _renderPlanoDetalheUI(data, id);
  } catch(e) {
    app.innerHTML = `
      ${getHeader('Plano de Ação')}
      <div class="px-4 pt-6 text-center">
        <i class="fas fa-exclamation-circle text-4xl text-red-400 mb-3 block"></i>
        <p class="text-red-500 font-medium">${e.message}</p>
        <button onclick="navigateBack()" class="mt-4 px-6 py-2 bg-gray-100 rounded-xl text-gray-600 text-sm">Voltar</button>
      </div>`;
  }
}

function _renderPlanoDetalheUI(data, id) {
  const { plano, responsaveis = [], atualizacoes = [], evidencias = [] } = data;
  const app = document.getElementById('app');
  const isEHS = currentUser && ['tecnico_ehs','admin'].includes(currentUser.perfil);
  const isConcluido = plano.status === 'concluido';
  const isVencido   = plano.vencido && !isConcluido;

  const statusColors = {
    aberto:       { bg:'#fff8e1', color:'#c49000', label:'Aberto' },
    em_andamento: { bg:'#e3f2fd', color:'#1565C0', label:'Em Andamento' },
    concluido:    { bg:'#e6f7ef', color:'#005c2e', label:'Concluído' },
    vencido:      { bg:'#fef2f2', color:'#b91c1c', label:'Vencido'  },
    cancelado:    { bg:'#f3f4f6', color:'#6b7280', label:'Cancelado'},
  };
  const sc = statusColors[isVencido ? 'vencido' : plano.status] || statusColors.aberto;
  const statusBadge = `<span style="font-size:11px;padding:3px 10px;border-radius:99px;font-weight:700;background:${sc.bg};color:${sc.color}">${isVencido ? 'Vencido' : sc.label}</span>`;

  const priorColors = { critica:'#dc2626', alta:'#f97316', media:'#eab308', baixa:'#22c55e' };
  const priorLabel  = { critica:'Crítica', alta:'Alta', media:'Média', baixa:'Baixa' };
  const pColor = priorColors[plano.prioridade] || '#6b7280';
  const pLabel = priorLabel[plano.prioridade]  || 'Normal';

  const pct = plano.pct_conclusao || 0;
  const pctColor = pct >= 100 ? '#22c55e' : pct >= 60 ? '#3b82f6' : pct >= 30 ? '#f97316' : '#ef4444';

  const tipoIcone = {
    atualizacao: { ic:'circle-dot',  cor:'#3b82f6', label:'Atualização'  },
    bloqueio:    { ic:'ban',          cor:'#ef4444', label:'Bloqueio'     },
    retomada:    { ic:'play-circle',  cor:'#f97316', label:'Retomada'     },
    conclusao:   { ic:'check-circle', cor:'#22c55e', label:'Conclusão'    },
    reabertura:  { ic:'rotate-left',  cor:'#8b5cf6', label:'Reabertura'   },
    comentario:  { ic:'comment',      cor:'#94a3b8', label:'Comentário'   },
  };

  function _evHTML(ev) {
    const isImg = (ev.tipo_arquivo || '').startsWith('image/');
    const icon  = isImg ? 'image' : ev.tipo_arquivo?.includes('pdf') ? 'file-pdf' : 'paperclip';
    return `
      <div class="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
        <button onclick="_openEvidencia(${plano.id}, ${ev.id}, '${ev.tipo_arquivo || ''}', '${(ev.descricao || 'Evidência').replace(/'/g,"\'")}')"
          class="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center"
          style="background:${isImg ? '#e3f2fd' : '#f0fdf4'}">
          <i class="fas fa-${icon}" style="color:${isImg ? '#1565C0' : '#16a34a'}"></i>
        </button>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-gray-700 truncate">${ev.descricao || 'Evidência #' + ev.id}</p>
          <p class="text-xs text-gray-400">${ev.autor_nome || ''} · ${formatDate(ev.criado_em)} · ${ev.tamanho_kb || 0} KB</p>
        </div>
        <button onclick="_openEvidencia(${plano.id}, ${ev.id}, '${ev.tipo_arquivo || ''}', '${(ev.descricao || 'Evidência').replace(/'/g,"\'")}')"
          class="text-brand-500 text-xs font-medium px-2 py-1 rounded-lg bg-brand-50">Ver</button>
      </div>`;
  }

  function _timelineItem(at) {
    const ti = tipoIcone[at.tipo] || tipoIcone.atualizacao;
    const pctLine = at.pct_conclusao != null ? `<span class="ml-2 text-xs font-bold" style="color:${pctColor}">${at.pct_conclusao}%</span>` : '';
    return `
      <div class="flex gap-3 pb-4">
        <div class="flex flex-col items-center">
          <div class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style="background:${ti.cor}18">
            <i class="fas fa-${ti.ic} text-xs" style="color:${ti.cor}"></i>
          </div>
          <div class="w-px flex-1 mt-1" style="background:#e5e7eb;min-height:16px"></div>
        </div>
        <div class="flex-1 pb-1">
          <div class="flex items-center gap-1 mb-0.5">
            <span class="text-xs font-semibold" style="color:${ti.cor}">${ti.label}</span>
            ${pctLine}
            <span class="text-xs text-gray-400 ml-auto">${timeAgo(at.criado_em)}</span>
          </div>
          <p class="text-sm text-gray-700 leading-snug">${at.texto}</p>
          <p class="text-xs text-gray-400 mt-0.5">${at.autor_nome || ''}</p>
        </div>
      </div>`;
  }

  const prazoStr = plano.prazo ? formatDate(plano.prazo) : '-';
  const prazoClass = isVencido ? 'text-red-500 font-semibold' : 'text-gray-600';

  app.innerHTML = `
    ${getHeader('Plano de Ação')}
    <div class="pb-32">

      <!-- CABEÇALHO DO PLANO -->
      <div style="background:linear-gradient(135deg,#002147,#004B8D)" class="px-4 pt-4 pb-6">
        <div class="flex items-start justify-between gap-2 mb-3">
          <h2 class="text-white font-bold text-base leading-snug flex-1">${plano.titulo}</h2>
          ${statusBadge}
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-blue-200 mb-4">
          <span><i class="fas fa-clipboard mr-1"></i>Cartão ${plano.cartao_numero || plano.cartao_id}</span>
          <span><i class="fas fa-tag mr-1"></i>${plano.categoria_nome || '-'}</span>
          <span class="${prazoClass}"><i class="fas fa-calendar mr-1"></i>Prazo: ${prazoStr}</span>
          <span><i class="fas fa-flag mr-1" style="color:${pColor}"></i>${pLabel}</span>
        </div>
        <!-- Progress bar -->
        <div class="mb-1 flex items-center justify-between">
          <span class="text-xs text-blue-200 font-medium">Progresso</span>
          <span class="text-xs font-bold text-white">${pct}%</span>
        </div>
        <div class="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
          <div style="width:${pct}%;background:${pctColor};height:100%;border-radius:99px;transition:width .4s"></div>
        </div>
      </div>

      <!-- DETALHES DO PLANO -->
      <div class="px-4 -mt-3">
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Detalhes</p>

          ${plano.problema_identificado ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5">Problema identificado</p>
            <p class="text-sm text-gray-700">${plano.problema_identificado}</p>
          </div>` : ''}

          ${plano.causa_provavel ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5">Causa provável</p>
            <p class="text-sm text-gray-700">${plano.causa_provavel}</p>
          </div>` : ''}

          ${plano.acao_corretiva ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5"><i class="fas fa-tools mr-1 text-orange-400"></i>Ação corretiva</p>
            <p class="text-sm text-gray-700">${plano.acao_corretiva}</p>
          </div>` : ''}

          ${plano.acao_preventiva ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5"><i class="fas fa-shield-alt mr-1 text-blue-400"></i>Ação preventiva</p>
            <p class="text-sm text-gray-700">${plano.acao_preventiva}</p>
          </div>` : ''}

          ${plano.evidencia_esperada ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5"><i class="fas fa-paperclip mr-1 text-purple-400"></i>Evidência esperada</p>
            <p class="text-sm text-gray-700">${plano.evidencia_esperada}</p>
          </div>` : ''}

          ${plano.criterio_conclusao ? `
          <div class="mb-3">
            <p class="text-xs text-gray-400 mb-0.5"><i class="fas fa-check-square mr-1 text-green-500"></i>Critério de conclusão</p>
            <p class="text-sm text-gray-700">${plano.criterio_conclusao}</p>
          </div>` : ''}

          ${plano.responsavel_nome ? `
          <div class="flex items-center gap-2 pt-2 border-t border-gray-50">
            <div class="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center">
              <i class="fas fa-user text-brand-500 text-xs"></i>
            </div>
            <div>
              <p class="text-xs text-gray-400">Responsável</p>
              <p class="text-sm font-medium text-gray-700">${plano.responsavel_nome}</p>
              ${plano.responsavel_email ? `<p class="text-xs text-gray-400">${plano.responsavel_email}</p>` : ''}
            </div>
          </div>` : ''}

          ${responsaveis.length > 0 ? `
          <div class="mt-3 pt-3 border-t border-gray-50">
            <p class="text-xs text-gray-400 mb-2">Responsáveis adicionais</p>
            ${responsaveis.map(r => `
              <div class="flex items-center gap-2 mb-1">
                <i class="fas fa-user-tag text-xs text-gray-400"></i>
                <span class="text-sm text-gray-700">${r.nome}${r.setor ? ' · ' + r.setor : ''}</span>
              </div>`).join('')}
          </div>` : ''}

          ${isConcluido && plano.data_conclusao ? `
          <div class="mt-3 pt-3 border-t border-green-50 bg-green-50 rounded-xl p-3">
            <p class="text-xs text-green-700 font-semibold"><i class="fas fa-check-circle mr-1"></i>Concluído em ${formatDateTime(plano.data_conclusao)}</p>
            ${plano.observacao_conclusao ? `<p class="text-xs text-green-600 mt-1">${plano.observacao_conclusao}</p>` : ''}
          </div>` : ''}
        </div>

        <!-- EVIDÊNCIAS -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4" id="evidencias-section">
          <div class="flex items-center justify-between mb-3">
            <p class="text-xs font-bold text-gray-400 uppercase tracking-wide">
              <i class="fas fa-paperclip mr-1"></i>Evidências
              <span class="ml-1 bg-gray-100 text-gray-500 rounded-full px-2 py-0.5 text-xs font-bold">${evidencias.length}</span>
            </p>
            ${!isConcluido ? `
            <button onclick="_showEvidenciaForm(${plano.id})"
              class="text-xs font-semibold text-brand-600 bg-brand-50 px-3 py-1.5 rounded-lg flex items-center gap-1">
              <i class="fas fa-plus"></i> Adicionar
            </button>` : ''}
          </div>
          ${evidencias.length === 0 ? `
            <div class="text-center py-4">
              <i class="fas fa-image text-3xl text-gray-200 mb-2 block"></i>
              <p class="text-xs text-gray-400">Nenhuma evidência anexada</p>
              ${!isConcluido ? `<p class="text-xs text-orange-500 mt-1 font-medium">⚠ Ao menos 1 evidência é necessária para dar baixa</p>` : ''}
            </div>` :
            evidencias.map(_evHTML).join('')}
        </div>

        <!-- TIMELINE DE ATUALIZAÇÕES -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
            <i class="fas fa-clock mr-1"></i>Histórico de Atualizações
          </p>
          ${atualizacoes.length === 0 ? `
            <p class="text-center text-xs text-gray-400 py-3">Nenhuma atualização registrada</p>` :
            '<div>' + atualizacoes.map(_timelineItem).join('') + '</div>'}
        </div>

        <!-- FORMULÁRIO: ADICIONAR ATUALIZAÇÃO -->
        ${!isConcluido ? `
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4" id="atualizacao-form-block">
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">
            <i class="fas fa-pen mr-1"></i>Registrar Atualização
          </p>
          <textarea id="atualiz-texto" rows="3" placeholder="Descreva o andamento, bloqueios ou observações..."
            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500 resize-none mb-3"></textarea>

          <div class="mb-3">
            <label class="text-xs text-gray-500 block mb-1">Tipo</label>
            <div class="flex flex-wrap gap-2">
              ${[
                ['atualizacao','Atualização','circle-dot','#3b82f6'],
                ['bloqueio','Bloqueio','ban','#ef4444'],
                ['retomada','Retomada','play-circle','#f97316'],
                ['comentario','Comentário','comment','#94a3b8'],
              ].map(([v,l,ic,cor],i) => `
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="atualiz-tipo" value="${v}" ${i===0?'checked':''} class="accent-brand-500">
                  <i class="fas fa-${ic} text-xs" style="color:${cor}"></i>
                  <span class="text-xs text-gray-600">${l}</span>
                </label>`).join('')}
            </div>
          </div>

          <div class="mb-3">
            <label class="text-xs text-gray-500 flex items-center justify-between mb-1">
              <span>Progresso (%)</span>
              <span id="pct-val" class="font-bold text-brand-600">${pct}%</span>
            </label>
            <input type="range" id="atualiz-pct" min="0" max="99" value="${pct}"
              class="w-full accent-brand-500"
              oninput="document.getElementById('pct-val').textContent=this.value+'%'">
          </div>

          <button onclick="_submitAtualizacao(${plano.id})"
            class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
            <i class="fas fa-paper-plane"></i> Enviar Atualização
          </button>
        </div>` : ''}

        <!-- AÇÕES PRINCIPAIS -->
        <div class="space-y-3">
          ${!isConcluido ? `
          <button onclick="_showDarBaixa(${plano.id}, ${evidencias.length})"
            class="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-sm"
            style="background:linear-gradient(135deg,#005c2e,#009A44);color:#fff">
            <i class="fas fa-check-circle text-lg"></i>
            Dar Baixa no Plano
          </button>` : ''}

          ${isConcluido && isEHS ? `
          <button onclick="_reabrir(${plano.id})"
            class="w-full py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 border-2 border-purple-300 text-purple-600 bg-purple-50">
            <i class="fas fa-rotate-left"></i> Reabrir Plano
          </button>` : ''}

          <button onclick="navigate('cartao_detalhe', {id: ${plano.cartao_id}})"
            class="w-full py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 bg-gray-100 text-gray-600">
            <i class="fas fa-clipboard-list"></i> Ver Cartão Origem
          </button>
        </div>
      </div>
    </div>`;

  window._currentPlanoId = plano.id;
  window._currentPlanoEv  = evidencias.length;
}

async function _openEvidencia(planoId, evId, tipoArquivo, descricao) {
  showLoading(true);
  try {
    const ev = await api(`/planos/${planoId}/evidencia/${evId}`);
    showLoading(false);
    const isImg = (ev.tipo_arquivo || '').startsWith('image/');
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black/90 z-[200] flex flex-col items-center justify-center p-4';
    modal.innerHTML = `
      <div class="w-full max-w-sm bg-white rounded-2xl overflow-hidden">
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <p class="font-bold text-gray-700 text-sm truncate flex-1">${ev.descricao || descricao}</p>
          <button onclick="this.closest('.fixed').remove()" class="ml-2 w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
            <i class="fas fa-times text-gray-500 text-sm"></i>
          </button>
        </div>
        ${isImg ? `
          <img src="${ev.dados}" class="w-full max-h-80 object-contain bg-gray-50">
        ` : `
          <div class="py-8 text-center">
            <i class="fas fa-file-alt text-5xl text-gray-300 mb-3 block"></i>
            <p class="text-sm text-gray-600 mb-4">${ev.descricao || 'Arquivo'}</p>
            <a href="${ev.dados}" download="evidencia_${evId}" target="_blank"
              class="px-5 py-2.5 brand-gradient text-white rounded-xl text-sm font-bold inline-flex items-center gap-2">
              <i class="fas fa-download"></i> Baixar arquivo
            </a>
          </div>`}
        <div class="px-4 py-3 bg-gray-50 border-t border-gray-100">
          <p class="text-xs text-gray-400">${ev.autor_nome || ''} · ${formatDate(ev.criado_em)} · ${ev.tamanho_kb || 0} KB</p>
        </div>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  } catch(e) {
    showLoading(false);
    showToast('Erro ao carregar evidência: ' + e.message, 'error');
  }
}

function _showEvidenciaForm(planoId) {
  const existing = document.getElementById('evidencia-upload-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'evidencia-upload-modal';
  modal.className = 'fixed inset-0 bg-black/60 z-[100] flex items-end justify-center';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-t-2xl p-5 shadow-2xl" style="max-height:90vh;overflow-y:auto">
      <div class="flex items-center justify-between mb-4">
        <p class="font-bold text-gray-800"><i class="fas fa-paperclip text-brand-500 mr-2"></i>Adicionar Evidência</p>
        <button onclick="document.getElementById('evidencia-upload-modal').remove()"
          class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
          <i class="fas fa-times text-gray-500 text-sm"></i>
        </button>
      </div>

      <div id="ev-preview" class="mb-3 hidden">
        <img id="ev-img-preview" class="w-full rounded-xl max-h-48 object-contain bg-gray-50 border border-gray-200">
      </div>

      <!-- Upload area -->
      <label for="ev-file-input"
        class="block border-2 border-dashed border-gray-200 rounded-xl p-6 text-center cursor-pointer mb-3 hover:border-brand-400 transition-colors"
        id="ev-upload-label">
        <i class="fas fa-cloud-upload-alt text-3xl text-gray-300 mb-2 block"></i>
        <p class="text-sm text-gray-500">Toque para selecionar foto ou arquivo</p>
        <p class="text-xs text-gray-400 mt-1">Imagem ou PDF · máx. 2 MB</p>
      </label>
      <input type="file" id="ev-file-input" accept="image/*,application/pdf" class="hidden"
        onchange="_onEvidenciaFileChange(this)">

      <div class="mb-3">
        <label class="text-xs text-gray-500 block mb-1">Descrição (opcional)</label>
        <input type="text" id="ev-descricao" placeholder="Ex: Foto após correção, laudo técnico..."
          class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500">
      </div>

      <p class="text-xs text-orange-500 mb-3" id="ev-size-warn" style="display:none">
        <i class="fas fa-exclamation-triangle mr-1"></i>Arquivo muito grande. Máximo 2 MB.
      </p>

      <button onclick="_submitEvidencia(${planoId})"
        class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
        <i class="fas fa-upload"></i> Enviar Evidência
      </button>
    </div>`;

  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

window._evidenciaBase64 = null;
window._evidenciaTipo   = null;

function _onEvidenciaFileChange(input) {
  const file = input.files[0];
  if (!file) return;
  const sizeWarn = document.getElementById('ev-size-warn');
  if (file.size > 2 * 1024 * 1024) {
    if (sizeWarn) sizeWarn.style.display = 'block';
    window._evidenciaBase64 = null;
    return;
  }
  if (sizeWarn) sizeWarn.style.display = 'none';
  window._evidenciaTipo = file.type;
  const reader = new FileReader();
  reader.onload = e => {
    window._evidenciaBase64 = e.target.result;
    const preview = document.getElementById('ev-preview');
    const img = document.getElementById('ev-img-preview');
    const label = document.getElementById('ev-upload-label');
    if (file.type.startsWith('image/') && preview && img) {
      img.src = e.target.result;
      preview.classList.remove('hidden');
    }
    if (label) {
      label.innerHTML = `
        <i class="fas fa-check-circle text-2xl text-green-500 mb-1 block"></i>
        <p class="text-sm text-green-600 font-medium">${file.name}</p>
        <p class="text-xs text-gray-400 mt-0.5">${(file.size/1024).toFixed(0)} KB · Toque para trocar</p>`;
    }
  };
  reader.readAsDataURL(file);
}

async function _submitEvidencia(planoId) {
  if (!window._evidenciaBase64) {
    showToast('Selecione um arquivo antes de enviar', 'error'); return;
  }
  const descricao = document.getElementById('ev-descricao')?.value?.trim() || '';
  showLoading(true);
  try {
    await api(`/planos/${planoId}/evidencia`, {
      method: 'POST',
      body: JSON.stringify({
        dados:        window._evidenciaBase64,
        descricao:    descricao || null,
        tipo_arquivo: window._evidenciaTipo || 'image/jpeg',
      })
    });
    window._evidenciaBase64 = null;
    window._evidenciaTipo   = null;
    showLoading(false);
    document.getElementById('evidencia-upload-modal')?.remove();
    showToast('Evidência enviada com sucesso!', 'success');
    renderPlanoDetalhe(planoId);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

async function _submitAtualizacao(planoId) {
  const texto = document.getElementById('atualiz-texto')?.value?.trim();
  if (!texto) { showToast('Descreva a atualização antes de enviar', 'error'); return; }
  const tipo = document.querySelector('input[name="atualiz-tipo"]:checked')?.value || 'atualizacao';
  const pct  = parseInt(document.getElementById('atualiz-pct')?.value || '0');
  showLoading(true);
  try {
    await api(`/planos/${planoId}/atualizacao`, {
      method: 'POST',
      body: JSON.stringify({ texto, tipo, pct_conclusao: pct })
    });
    showLoading(false);
    showToast('Atualização registrada!', 'success');
    renderPlanoDetalhe(planoId);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

function _showDarBaixa(planoId, evCount) {
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black/60 z-[100] flex items-end justify-center';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-t-2xl p-5 shadow-2xl">
      <div class="text-center mb-4">
        <div class="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
          <i class="fas fa-check-circle text-2xl text-green-600"></i>
        </div>
        <p class="font-bold text-gray-800 text-base">Dar Baixa no Plano</p>
        <p class="text-sm text-gray-500 mt-1">Esta ação marca o plano como <strong>Concluído</strong>.</p>
      </div>

      ${evCount === 0 ? `
      <div class="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-center">
        <i class="fas fa-exclamation-triangle text-red-500 mb-1 block"></i>
        <p class="text-sm text-red-600 font-semibold">Evidência obrigatória</p>
        <p class="text-xs text-red-500 mt-1">Adicione ao menos uma evidência antes de concluir.</p>
        <button onclick="this.closest('.fixed').remove();_showEvidenciaForm(${planoId})"
          class="mt-2 px-4 py-2 bg-red-500 text-white rounded-xl text-sm font-bold">
          <i class="fas fa-plus mr-1"></i> Adicionar Evidência
        </button>
      </div>
      <button onclick="this.closest('.fixed').remove()" class="w-full py-3 bg-gray-100 rounded-xl text-gray-600 font-semibold text-sm">Cancelar</button>
      ` : `
      <div class="mb-4">
        <label class="text-xs text-gray-500 block mb-1">Observação de conclusão (opcional)</label>
        <textarea id="baixa-obs" rows="3" placeholder="Descreva como a ação foi implementada..."
          class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-green-500 resize-none"></textarea>
      </div>
      <div class="bg-green-50 border border-green-200 rounded-xl p-3 mb-4">
        <p class="text-xs text-green-700"><i class="fas fa-paperclip mr-1"></i>${evCount} evidência(s) registrada(s) ✓</p>
      </div>
      <div class="flex gap-3">
        <button onclick="this.closest('.fixed').remove()" class="flex-1 py-3 bg-gray-100 rounded-xl text-gray-600 font-semibold text-sm">Cancelar</button>
        <button onclick="_confirmarBaixa(${planoId})"
          class="flex-1 py-3 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2"
          style="background:linear-gradient(135deg,#005c2e,#009A44)">
          <i class="fas fa-check"></i> Confirmar
        </button>
      </div>`}
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function _confirmarBaixa(planoId) {
  const obs = document.getElementById('baixa-obs')?.value?.trim() || '';
  document.querySelector('.fixed.z-\\[100\\]')?.remove();
  showLoading(true);
  try {
    await api(`/planos/${planoId}/concluir`, {
      method: 'PATCH',
      body: JSON.stringify({ observacao: obs })
    });
    showLoading(false);
    showToast('Plano concluído com sucesso! ✅', 'success', 4000);
    renderPlanoDetalhe(planoId);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

function _reabrir(planoId) {
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black/60 z-[100] flex items-end justify-center';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-t-2xl p-5 shadow-2xl">
      <div class="text-center mb-4">
        <div class="w-14 h-14 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-3">
          <i class="fas fa-rotate-left text-2xl text-purple-600"></i>
        </div>
        <p class="font-bold text-gray-800 text-base">Reabrir Plano</p>
        <p class="text-sm text-gray-500 mt-1">O plano voltará ao status <strong>Em Andamento</strong>.</p>
      </div>
      <div class="mb-4">
        <label class="text-xs text-gray-500 block mb-1">Motivo da reabertura *</label>
        <textarea id="reabrir-motivo" rows="3" placeholder="Explique o motivo da reabertura..."
          class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-purple-500 resize-none"></textarea>
      </div>
      <div class="flex gap-3">
        <button onclick="this.closest('.fixed').remove()" class="flex-1 py-3 bg-gray-100 rounded-xl text-gray-600 font-semibold text-sm">Cancelar</button>
        <button onclick="_confirmarReabrir(${planoId})"
          class="flex-1 py-3 bg-purple-500 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
          <i class="fas fa-rotate-left"></i> Reabrir
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

async function _confirmarReabrir(planoId) {
  const motivo = document.getElementById('reabrir-motivo')?.value?.trim();
  if (!motivo) { showToast('Informe o motivo da reabertura', 'error'); return; }
  document.querySelector('.fixed.z-\\[100\\]')?.remove();
  showLoading(true);
  try {
    await api(`/planos/${planoId}/reabrir`, {
      method: 'PATCH',
      body: JSON.stringify({ motivo })
    });
    showLoading(false);
    showToast('Plano reaberto!', 'success');
    renderPlanoDetalhe(planoId);
  } catch(e) {
    showLoading(false);
    showToast('Erro: ' + e.message, 'error');
  }
}

function renderRelatorios() {
  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Relatórios')}
    <div class="pb-24 px-4 pt-4">
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-4">
        <p class="font-bold text-gray-700 mb-3"><i class="fas fa-filter text-brand-500 mr-2"></i>Filtros</p>
        <div class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-gray-500 block mb-1">Data Início</label>
              <input type="date" id="rel-inicio" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500">
            </div>
            <div>
              <label class="text-xs text-gray-500 block mb-1">Data Fim</label>
              <input type="date" id="rel-fim" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500">
            </div>
          </div>
          <div>
            <label class="text-xs text-gray-500 block mb-1">Status</label>
            <select id="rel-status" class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm outline-none focus:border-brand-500 bg-white">
              <option value="">Todos</option>
              <option value="pendente">Pendente</option>
              <option value="aprovado">Aprovado</option>
              <option value="rejeitado">Rejeitado</option>
              <option value="concluido">Concluído</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Export options -->
      <div class="space-y-3 mb-4">
        <button onclick="exportarExcel()"
          class="w-full py-4 text-white rounded-2xl font-bold shadow-md flex items-center justify-center gap-3 active:opacity-90" style="background:#009A44;">
          <i class="fas fa-file-excel text-2xl"></i>
          <div class="text-left">
            <p class="font-bold">Exportar Excel Completo</p>
            <p class="text-xs" style="color:rgba(255,255,255,.8);">Cartões, planos, responsáveis e histórico</p>
          </div>
        </button>

        <div class="grid grid-cols-2 gap-3">
          <button onclick="exportarExcel('cartoes')" class="py-3 bg-white rounded-2xl font-medium text-sm" style="border:2px solid #80d4a8;color:#009A44;">
            <i class="fas fa-clipboard-list block text-xl mb-1"></i>Só Cartões
          </button>
          <button onclick="exportarExcel('planos')" class="py-3 bg-white rounded-2xl font-medium text-sm" style="border:2px solid #b3dcf0;color:#00B2E3;">
            <i class="fas fa-tasks block text-xl mb-1"></i>Só Planos
          </button>
        </div>
      </div>

      <!-- QR Code generator -->
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <p class="font-bold text-gray-700 mb-3"><i class="fas fa-qrcode text-brand-500 mr-2"></i>QR Code de Acesso</p>
        <p class="text-sm text-gray-500 mb-3">Gere o QR Code para afixar nos pontos da empresa</p>
        <div id="qr-container" class="flex justify-center mb-3">
          <canvas id="qr-canvas"></canvas>
        </div>
        <button onclick="gerarQRCode()" class="w-full py-3 brand-gradient text-white rounded-xl font-medium">
          <i class="fas fa-qrcode mr-2"></i>Gerar QR Code
        </button>
      </div>
    </div>
    ${getBottomNav()}`;
}

async function exportarExcel(tipo = 'completo') {
  const inicio = document.getElementById('rel-inicio')?.value;
  const fim = document.getElementById('rel-fim')?.value;
  const status = document.getElementById('rel-status')?.value;

  let params = new URLSearchParams();
  if (inicio) params.set('periodo_inicio', inicio);
  if (fim) params.set('periodo_fim', fim);
  if (status) params.set('status', status);

  showLoading(true);
  try {
    const data = await api(`/dados/exportar?${params.toString()}`);
    showLoading(false);

    await ensureXLSX();
    const wb = XLSX.utils.book_new();

    if (tipo === 'completo' || tipo === 'cartoes') {
      const cartoesData = data.cartoes.map(c => ({
        'Número': c.numero,
        'Data': formatDate(c.criado_em),
        'Observador': c.observador_nome,
        'Matrícula': c.observador_matricula || '',
        'Tipo': c.tipo_observacao === 'risco' ? 'Observação de Risco' : 'Observação Positiva',
        'Área Impactada': c.area_impactada === 'seguranca_saude' ? 'Segurança e Saúde' : 'Meio Ambiente',
        'Categoria': c.categoria || '',
        'Subcategoria': c.subcategoria || '',
        'Unidade': c.unidade || '',
        'Área': c.area || '',
        'Setor': c.setor || '',
        'Local Específico': c.local_especifico || '',
        'Turno': c.turno || '',
        'Hora': c.hora_ocorrencia || '',
        'Descrição': c.descricao || '',
        'Ações Imediatas': c.acoes_imediatas || '',
        'Status': c.status,
        'Prioridade': c.prioridade || '',
        'Analisado Por': c.analisado_por || '',
        'Data Análise': formatDate(c.data_analise),
        'Justificativa': c.justificativa_analise || '',
        'Ação Imediata': c.acao_imediata_ehs || '',
        'Data Conclusão': formatDate(c.data_conclusao),
      }));
      const ws = XLSX.utils.json_to_sheet(cartoesData);
      XLSX.utils.book_append_sheet(wb, ws, 'Cartões de Observação');
    }

    if (tipo === 'completo' || tipo === 'planos') {
      const planosData = data.planos.map(p => ({
        'Cartão': p.cartao_numero,
        'Título': p.titulo,
        'Descrição': p.descricao || '',
        'Ação Corretiva': p.acao_corretiva || '',
        'Ação Preventiva': p.acao_preventiva || '',
        'Prazo': formatDate(p.prazo),
        'Prioridade': p.prioridade,
        'Status': p.status,
        'Vencido': p.vencido,
        'Criado Por': p.criado_por_nome,
        'Data Criação': formatDate(p.criado_em),
        'Data Conclusão': formatDate(p.data_conclusao),
      }));
      const ws = XLSX.utils.json_to_sheet(planosData);
      XLSX.utils.book_append_sheet(wb, ws, 'Planos de Ação');
    }

    if (tipo === 'completo') {
      const respData = data.responsaveis.map(r => ({
        'Cartão': r.cartao_numero,
        'Plano': r.plano_titulo,
        'Responsável': r.nome,
        'E-mail': r.email || '',
        'Setor': r.setor || '',
        'Empresa': r.empresa_nome || '',
        'Tipo Vínculo': r.tipo_vinculo,
      }));
      const ws = XLSX.utils.json_to_sheet(respData);
      XLSX.utils.book_append_sheet(wb, ws, 'Responsáveis');
    }

    const dataStr = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
    XLSX.writeFile(wb, `Previneprevine_${dataStr}.xlsx`);
    showToast('Excel gerado com sucesso!', 'success');
  } catch(e) {
    showLoading(false);
    showToast('Erro ao exportar: ' + e.message, 'error');
  }
}

function gerarQRCode() {
  const url = window.location.origin;
  const canvas = document.getElementById('qr-canvas');
  ensureQRCode().then(() => {
    QRCode.toCanvas(canvas, url, { width: 200, color: { dark: '#004B8D', light: '#FFFFFF' } });
    showToast('QR Code gerado! Pressione e segure a imagem para salvar.', 'success');
  }).catch(() => showToast('QR Code não disponível', 'error'));
}

async function renderAdmin() {
  if (!['admin'].includes(currentUser.perfil)) {
    navigate('home'); return;
  }

  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Administração')}
    <div class="pb-24 px-4 pt-4">
      <!-- Admin Menu -->
      <div class="space-y-3">
        <button onclick="showAdminUsers()" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 bg-brand-100 rounded-xl flex items-center justify-center mr-4">
            <i class="fas fa-users text-brand-600 text-xl"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Usuários</p>
            <p class="text-sm text-gray-500">Gerenciar colaboradores e perfis</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>

        <button onclick="showAdminCategorias()" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center mr-4" style="background:#fff8e1;">
            <i class="fas fa-tags text-xl" style="color:#c49000;"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Categorias e Subtipos</p>
            <p class="text-sm text-gray-500">Gerenciar listas padronizadas</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>

        <button onclick="showAdminMetas()" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center mr-4" style="background:#e6f7ef;">
            <i class="fas fa-bullseye text-xl" style="color:#009A44;"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Metas</p>
            <p class="text-sm text-gray-500">Configurar metas corporativas</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>

        <button onclick="navigate('relatorios')" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center mr-4" style="background:#e6f4fb;">
            <i class="fas fa-file-excel text-xl" style="color:#00B2E3;"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Relatórios / Exportação</p>
            <p class="text-sm text-gray-500">Exportar dados em Excel</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>

        <button onclick="showAdminEstrutura()" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center mr-4" style="background:#e8f0fb;">
            <i class="fas fa-sitemap text-xl" style="color:#004B8D;"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Estrutura Organizacional</p>
            <p class="text-sm text-gray-500">UF, Unidades, Setores, Locais e Cargos</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>

        <button onclick="showAuditoria()" class="w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-4 text-left flex items-center card-hover">
          <div class="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center mr-4">
            <i class="fas fa-shield-alt text-gray-600 text-xl"></i>
          </div>
          <div class="flex-1">
            <p class="font-bold text-gray-800">Trilha de Auditoria</p>
            <p class="text-sm text-gray-500">Logs do sistema</p>
          </div>
          <i class="fas fa-chevron-right text-gray-300"></i>
        </button>
      </div>

      <div id="admin-content" class="mt-4"></div>
    </div>
    ${getBottomNav()}`;
}

async function showAdminUsers() {
  const content = document.getElementById('admin-content');
  content.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
      <div class="flex justify-between items-center mb-4">
        <p class="font-bold text-gray-700">Usuários do Sistema</p>
        <button onclick="showNovoUsuario()" class="px-3 py-1.5 brand-gradient text-white rounded-lg text-sm font-medium">
          <i class="fas fa-plus mr-1"></i>Novo
        </button>
      </div>
      <div id="users-list">
        <div class="flex justify-center py-4"><div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>
    </div>`;

  try {
    const users = await api('/dados/usuarios');
    const list = document.getElementById('users-list');
    if (!users.length) {
      list.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Nenhum usuário cadastrado</p>';
      return;
    }
    window._adminUsersMap = {};
    users.forEach(u => { window._adminUsersMap[u.id] = u; });

    list.innerHTML = users.map(u => `
      <div class="py-3 border-b border-gray-50 last:border-0">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1 min-w-0">
            <p class="font-medium text-gray-800 text-sm truncate">${u.nome}</p>
            <p class="text-xs text-gray-400">${u.perfil || '-'} • ${u.matricula || u.cpf || '-'}</p>
            <div class="flex flex-wrap gap-1 mt-1">
              ${u.unidade_nome ? `<span class="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md">${u.uf ? u.uf+' · ' : ''}${u.unidade_nome}</span>` : ''}
              ${u.setor_nome   ? `<span class="text-xs bg-yellow-50 text-yellow-700 px-1.5 py-0.5 rounded-md">${u.setor_nome}</span>` : ''}
              ${u.cargo_nome   ? `<span class="text-xs bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded-md">${u.cargo_nome}</span>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-1 flex-shrink-0">
            <span class="text-xs ${u.ativo ? 'text-green-500' : 'text-gray-400'}">${u.ativo ? '●' : '○'}</span>
            <button onclick="showEditarUsuario(window._adminUsersMap[${u.id}])"
              class="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-100 transition">
              <i class="fas fa-pen text-xs"></i>
            </button>
            <button onclick="toggleUserStatus(${u.id}, ${u.ativo ? 1 : 0})"
              class="w-7 h-7 rounded-lg flex items-center justify-center transition text-xs font-bold
              ${u.ativo ? 'bg-red-50 text-red-400 hover:bg-red-100' : 'bg-green-50 text-green-500 hover:bg-green-100'}">
              <i class="fas fa-${u.ativo ? 'ban' : 'check'} text-xs"></i>
            </button>
          </div>
        </div>
      </div>
    `).join('');
  } catch(e) {
    document.getElementById('users-list').innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

async function toggleUserStatus(id, ativo) {
  try {
    await api(`/dados/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify({ ativo: !ativo }) });
    showAdminUsers();
    showToast('Status atualizado', 'success');
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
  }
}

let _catAbaAtiva = null;

async function showAdminCategorias() {
  const content = document.getElementById('admin-content');
  content.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <!-- Cabeçalho -->
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <div>
          <p class="font-bold text-gray-800">Categorias e Subcategorias</p>
          <p class="text-xs text-gray-400">Organização das ocorrências por tipo hospitalar</p>
        </div>
      </div>
      <!-- Lista -->
      <div id="cats-list" class="divide-y divide-gray-50">
        <div class="flex justify-center py-6">
          <div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div>
        </div>
      </div>
    </div>`;

  await _loadCatsList();
}

async function _loadCatsList() {
  const list = document.getElementById('cats-list');
  if (!list) return;
  try {
    const [cats, subs] = await Promise.all([api('/dados/categorias'), api('/dados/subcategorias?incluir_inativos=1')]);
    list.innerHTML = cats.map(cat => {
      const catSubs = subs.filter(s => s.categoria_id === cat.id);
      const ativas  = catSubs.filter(s => s.ativo).length;
      const isOpen  = _catAbaAtiva === cat.id;
      return `
      <div class="cat-block" id="cat-block-${cat.id}">
        <!-- Cabeçalho da categoria -->
        <button onclick="_toggleCat(${cat.id})"
          class="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50 transition text-left">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
               style="background:${cat.cor}18">
            <i class="fas fa-${cat.icone}" style="color:${cat.cor}"></i>
          </div>
          <div class="flex-1 min-w-0">
            <p class="font-bold text-gray-800 text-sm">${cat.nome}</p>
            <p class="text-xs text-gray-400">${ativas} subcategoria${ativas !== 1 ? 's' : ''} ativa${ativas !== 1 ? 's' : ''}</p>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="text-xs px-2 py-0.5 rounded-full font-semibold"
              style="background:${cat.cor}15;color:${cat.cor}">${catSubs.length}</span>
            <i class="fas fa-chevron-${isOpen ? 'up' : 'down'} text-gray-400 text-xs transition-transform"></i>
          </div>
        </button>

        <!-- Subcategorias (colapsável) -->
        <div id="cat-subs-${cat.id}" style="display:${isOpen ? 'block' : 'none'}">
          <div class="bg-gray-50 border-t border-gray-100">
            ${catSubs.length === 0
              ? `<p class="text-center text-xs text-gray-400 py-4">Nenhuma subcategoria cadastrada</p>`
              : catSubs.map((s, idx) => `
              <div class="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 last:border-0 ${s.ativo ? '' : 'opacity-50'}">
                <span class="w-6 h-6 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-xs font-bold text-gray-500 flex-shrink-0">${s.ordem}</span>
                <p class="flex-1 text-sm text-gray-700 leading-tight">${s.nome}</p>
                <div class="flex items-center gap-1 flex-shrink-0">
                  ${s.exige_complemento ? `<span class="text-xs bg-yellow-50 text-yellow-600 px-1.5 py-0.5 rounded-full border border-yellow-200" title="Exige complemento">+texto</span>` : ''}
                  <span class="text-xs px-2 py-0.5 rounded-full ${s.ativo ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}">${s.ativo ? 'Ativo' : 'Inativo'}</span>
                  <button onclick="_editSubcat(${s.id},'${s.nome.replace(/'/g,"\\'")}',${s.exige_complemento},${s.ativo})"
                    class="w-7 h-7 bg-white border border-gray-200 rounded-lg flex items-center justify-center hover:border-brand-300 transition" title="Editar">
                    <i class="fas fa-pencil-alt text-gray-400 text-xs"></i>
                  </button>
                  <button onclick="_toggleSubcat(${s.id}, ${s.ativo ? 0 : 1})"
                    class="w-7 h-7 bg-white border border-gray-200 rounded-lg flex items-center justify-center hover:border-red-200 transition"
                    title="${s.ativo ? 'Desativar' : 'Ativar'}">
                    <i class="fas fa-${s.ativo ? 'eye-slash' : 'eye'} text-gray-400 text-xs"></i>
                  </button>
                </div>
              </div>`).join('')}

            <!-- Botão adicionar subcategoria -->
            <button onclick="showNovoSubtipo(${cat.id},'${cat.nome.replace(/'/g,"\\'")}','${cat.cor}')"
              class="w-full flex items-center justify-center gap-2 py-2.5 text-xs text-gray-400 hover:text-brand-500 transition border-t border-dashed border-gray-200">
              <i class="fas fa-plus-circle"></i> Adicionar subcategoria
            </button>
          </div>
        </div>
      </div>`;
    }).join('');
  } catch(e) {
    list.innerHTML = `<p class="text-red-500 text-sm p-4">${e.message}</p>`;
  }
}

function _toggleCat(id) {
  _catAbaAtiva = (_catAbaAtiva === id) ? null : id;
  _loadCatsList();
}

async function _toggleSubcat(id, novoAtivo) {
  try {
    await api(`/dados/subcategorias/${id}`, { method: 'PATCH', body: JSON.stringify({ ativo: novoAtivo }) });
    showToast(novoAtivo ? 'Subcategoria ativada' : 'Subcategoria desativada', 'success');
    _loadCatsList();
  } catch(e) { showToast('Erro: ' + e.message, 'error'); }
}

function _editSubcat(id, nome, exige, ativo) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Editar Subcategoria</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Nome da subcategoria *</label>
          <input id="esub-nome" type="text" value="${nome}"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        </div>
        <label class="flex items-center gap-3 p-3 bg-yellow-50 rounded-xl border border-yellow-200 cursor-pointer">
          <input type="checkbox" id="esub-complemento" ${exige ? 'checked' : ''} class="w-4 h-4 accent-brand-500">
          <div>
            <p class="text-sm font-medium text-gray-700">Exige campo de complemento</p>
            <p class="text-xs text-gray-400">Ex: "Outros (descreva)" - abre campo de texto obrigatório</p>
          </div>
        </label>
        <button onclick="_salvarEdicaoSubcat(${id}, this)"
          class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm">
          <i class="fas fa-save mr-2"></i>Salvar Alterações
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function _salvarEdicaoSubcat(id, btn) {
  const nome  = document.getElementById('esub-nome').value.trim();
  const exige = document.getElementById('esub-complemento').checked;
  if (!nome) { showToast('Nome obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api(`/dados/subcategorias/${id}`, { method: 'PATCH', body: JSON.stringify({ nome, exige_complemento: exige ? 1 : 0 }) });
    btn.closest('.modal-overlay').remove();
    showToast('Subcategoria atualizada!', 'success');
    _loadCatsList();
  } catch(e) { showToast('Erro: ' + e.message, 'error'); btn.disabled = false; btn.textContent = 'Salvar Alterações'; }
}

async function showAdminMetas() {
  const content = document.getElementById('admin-content');
  const tipoCfg = {
    corporativa: { label:'Corporativa', color:'#004B8D', bg:'#e8f0fa', icon:'building' },
    uf:          { label:'UF',          color:'#009A44', bg:'#e6f7ef', icon:'map-marker-alt' },
    unidade:     { label:'Unidade',     color:'#00B2E3', bg:'#e6f4fb', icon:'hospital' },
    setor:       { label:'Setor',       color:'#FDB913', bg:'#fff8e1', icon:'sitemap' },
    colaborador: { label:'Colaborador', color:'#8b5cf6', bg:'#ede9fe', icon:'user' },
  };
  content.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
      <div class="flex justify-between items-center mb-4">
        <div>
          <p class="font-bold text-gray-700">Metas de Abertura de Cartão</p>
          <p class="text-xs text-gray-400">Configure metas por nível hierárquico</p>
        </div>
        <button onclick="showNovaMeta()" class="px-3 py-1.5 brand-gradient text-white rounded-lg text-sm">
          <i class="fas fa-plus mr-1"></i>Nova Meta
        </button>
      </div>
      <div id="metas-list">
        <div class="flex justify-center py-4"><div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>
    </div>`;

  try {
    const metas = await api('/dados/metas');
    const list = document.getElementById('metas-list');
    if (!metas.length) {
      list.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Nenhuma meta configurada. Clique em "Nova Meta" para começar.</p>';
      return;
    }
    list.innerHTML = metas.map(m => {
      const cfg = tipoCfg[m.tipo] || tipoCfg.corporativa;
      const refNome = m.tipo === 'uf' ? (m.uf_ref || '-') : (m.referencia_nome || (m.tipo === 'corporativa' ? 'Toda a empresa' : '-'));
      const ini = formatDate(m.periodo_inicio), fim = formatDate(m.periodo_fim);
      return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid #f8fafc;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span style="background:${cfg.bg};color:${cfg.color};border-radius:8px;padding:6px 8px;flex-shrink:0;">
            <i class="fas fa-${cfg.icon}" style="font-size:13px;"></i>
          </span>
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
              <span style="background:${cfg.bg};color:${cfg.color};border-radius:4px;padding:1px 7px;font-size:9px;font-weight:800;text-transform:uppercase;">${cfg.label}</span>
              <span style="font-size:12px;font-weight:600;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px;">${refNome}</span>
            </div>
            <p style="font-size:10px;color:#94a3b8;margin:0;">${ini} – ${fim}${m.descricao ? ' · ' + m.descricao : ''}</p>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;margin-left:10px;">
          <p style="font-size:16px;font-weight:900;color:#004B8D;line-height:1;">${m.quantidade_meta}</p>
          <p style="font-size:9px;color:#94a3b8;">cartões/meta</p>
        </div>
      </div>`;
    }).join('');
  } catch(e) {
    document.getElementById('metas-list').innerHTML = `<p class="text-red-500 text-sm">${e.message}</p>`;
  }
}

async function showNovaMeta() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';

  let hier = null;
  try { hier = await getHierarquia(); } catch(e) {}
  const ufs = hier ? [...new Set((hier.unidades||[]).map(u=>u.uf).filter(Boolean))].sort() : [];

  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Nova Meta de Abertura</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">

        <!-- Tipo -->
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Tipo de Meta</label>
          <select id="meta-tipo" onchange="_metaTipoChange()" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
            <option value="corporativa">🏢 Corporativa - toda a empresa</option>
            <option value="uf">📍 Por UF - estado</option>
            <option value="unidade">🏥 Por Unidade - clínica/centro</option>
            <option value="setor">🗂 Por Setor - departamento</option>
          </select>
        </div>

        <!-- Referência dinâmica -->
        <div id="meta-ref-block" style="display:none;"></div>

        <!-- Período -->
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-gray-500 block mb-1">Período Início</label>
            <input type="date" id="meta-inicio" class="w-full px-3 py-2 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500">
          </div>
          <div>
            <label class="text-xs text-gray-500 block mb-1">Período Fim</label>
            <input type="date" id="meta-fim" class="w-full px-3 py-2 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500">
          </div>
        </div>

        <!-- Quantidade -->
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Quantidade de Cartões (meta)</label>
          <input type="number" id="meta-qtd" min="1" placeholder="Ex: 100" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500">
        </div>

        <!-- Descrição -->
        <input type="text" id="meta-desc" placeholder="Descrição (opcional)" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500">

        <button onclick="salvarMeta(this)" class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm">
          <i class="fas fa-save mr-2"></i>Salvar Meta
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  window._metaHier = hier;
  window._metaUfs  = ufs;
  _metaTipoChange();
}

function _metaTipoChange() {
  const tipo = document.getElementById('meta-tipo')?.value;
  const block = document.getElementById('meta-ref-block');
  if (!block) return;
  const hier = window._metaHier;
  const ufs  = window._metaUfs || [];

  if (tipo === 'corporativa') {
    block.style.display = 'none';
    block.innerHTML = '';
    return;
  }
  block.style.display = 'block';

  if (tipo === 'uf') {
    block.innerHTML = `
      <div>
        <label class="text-xs font-semibold text-gray-600 block mb-1">UF</label>
        <select id="meta-uf-sel" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
          <option value="">Selecione a UF</option>
          ${ufs.map(u=>`<option value="${u}">${u}</option>`).join('')}
        </select>
      </div>`;
  } else if (tipo === 'unidade') {
    const unidades = hier ? (hier.unidades||[]) : [];
    const byUf = {};
    unidades.forEach(u => { (byUf[u.uf||'Outro']??=[]).push(u); });
    const opts = Object.keys(byUf).sort().map(uf =>
      `<optgroup label="${uf}">${byUf[uf].map(u=>`<option value="${u.id}">${u.nome}</option>`).join('')}</optgroup>`
    ).join('');
    block.innerHTML = `
      <div>
        <label class="text-xs font-semibold text-gray-600 block mb-1">Unidade</label>
        <select id="meta-unidade-sel" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
          <option value="">Selecione a unidade</option>
          ${opts}
        </select>
      </div>`;
  } else if (tipo === 'setor') {
    block.innerHTML = `
      <div class="space-y-2">
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">UF <span class="text-gray-400">(para filtrar)</span></label>
          <select id="meta-uf-filtro" onchange="_metaUfFiltroChange()" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
            <option value="">Todas as UFs</option>
            ${ufs.map(u=>`<option value="${u}">${u}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Unidade <span class="text-gray-400">(para filtrar)</span></label>
          <select id="meta-unid-filtro" onchange="_metaUnidFiltroChange()" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
            <option value="">Todas as unidades</option>
          </select>
        </div>
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Setor</label>
          <select id="meta-setor-sel" class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none bg-white focus:border-brand-500">
            <option value="">Selecione o setor</option>
          </select>
        </div>
      </div>`;
    _metaUfFiltroChange();
  }
}

function _metaUfFiltroChange() {
  const hier = window._metaHier;
  if (!hier) return;
  const uf = document.getElementById('meta-uf-filtro')?.value;
  const unidades = (hier.unidades||[]).filter(u => !uf || u.uf === uf);
  const unidSel = document.getElementById('meta-unid-filtro');
  if (unidSel) {
    unidSel.innerHTML = `<option value="">Todas as unidades</option>` +
      unidades.map(u=>`<option value="${u.id}">${u.nome}</option>`).join('');
  }
  _metaUnidFiltroChange();
}

function _metaUnidFiltroChange() {
  const hier = window._metaHier;
  if (!hier) return;
  const unidId = parseInt(document.getElementById('meta-unid-filtro')?.value) || null;
  const usc = hier.unidade_setor_cargo || [];
  let setorIds;
  if (unidId) {
    setorIds = [...new Set(usc.filter(r=>r.unidade_id===unidId).map(r=>r.setor_id))];
  } else {
    const uf = document.getElementById('meta-uf-filtro')?.value;
    if (uf) {
      const unidIds = (hier.unidades||[]).filter(u=>u.uf===uf).map(u=>u.id);
      setorIds = [...new Set(usc.filter(r=>unidIds.includes(r.unidade_id)).map(r=>r.setor_id))];
    } else {
      setorIds = [...new Set(usc.map(r=>r.setor_id))];
    }
  }
  const setores = (hier.setores||[]).filter(s=>setorIds.includes(s.id));
  const setorSel = document.getElementById('meta-setor-sel');
  if (setorSel) {
    setorSel.innerHTML = `<option value="">Selecione o setor</option>` +
      setores.map(s=>`<option value="${s.id}">${s.nome}</option>`).join('');
  }
}

async function salvarMeta(btn) {
  const tipo = document.getElementById('meta-tipo').value;
  const payload = {
    tipo,
    periodo_inicio: document.getElementById('meta-inicio').value,
    periodo_fim: document.getElementById('meta-fim').value,
    quantidade_meta: parseInt(document.getElementById('meta-qtd').value),
    descricao: document.getElementById('meta-desc').value || null,
    referencia_id: null,
    uf_ref: null,
  };

  if (tipo === 'uf') {
    payload.uf_ref = document.getElementById('meta-uf-sel')?.value || null;
    if (!payload.uf_ref) { showToast('Selecione a UF', 'warning'); return; }
  } else if (tipo === 'unidade') {
    payload.referencia_id = parseInt(document.getElementById('meta-unidade-sel')?.value) || null;
    if (!payload.referencia_id) { showToast('Selecione a unidade', 'warning'); return; }
  } else if (tipo === 'setor') {
    payload.referencia_id = parseInt(document.getElementById('meta-setor-sel')?.value) || null;
    if (!payload.referencia_id) { showToast('Selecione o setor', 'warning'); return; }
  }

  if (!payload.periodo_inicio || !payload.periodo_fim || !payload.quantidade_meta) {
    showToast('Preencha todos os campos obrigatórios', 'warning'); return;
  }

  const orig = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Salvando...';
  try {
    await api('/dados/metas', { method: 'POST', body: JSON.stringify(payload) });
    btn.closest('.modal-overlay').remove();
    showToast('Meta salva com sucesso!', 'success');
    showAdminMetas();
  } catch(e) {
    btn.disabled = false; btn.innerHTML = orig;
    showToast('Erro: ' + e.message, 'error');
  }
}

async function showAuditoria() {
  const content = document.getElementById('admin-content');
  content.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
      <p class="font-bold text-gray-700 mb-3">Trilha de Auditoria</p>
      <div id="audit-list">
        <div class="flex justify-center py-4"><div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div></div>
      </div>
    </div>`;

  try {
    const logs = await api('/dados/auditoria');
    const list = document.getElementById('audit-list');
    if (!logs.length) { list.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Nenhum log encontrado</p>'; return; }
    list.innerHTML = logs.slice(0, 50).map(l => `
      <div class="py-2 border-b border-gray-50 last:border-0">
        <div class="flex justify-between items-start">
          <span class="text-sm font-medium text-gray-700">${l.acao}</span>
          <span class="text-xs text-gray-400">${formatDateTime(l.criado_em)}</span>
        </div>
        <p class="text-xs text-gray-400">${l.usuario_nome || 'Sistema'}</p>
      </div>
    `).join('');
  } catch(e) {
    document.getElementById('audit-list').innerHTML = `<p class="text-red-500 text-sm">${e.message}</p>`;
  }
}

async function showAdminEstrutura(tab) {
  tab = tab || 'unidades';
  const content = document.getElementById('admin-content');
  const tabs = [
    { id: 'ufs',      label: 'UFs',      icon: 'fas fa-map-marker-alt', color: '#004B8D' },
    { id: 'unidades', label: 'Unidades', icon: 'fas fa-hospital',        color: '#009A44' },
    { id: 'setores',  label: 'Setores',  icon: 'fas fa-layer-group',     color: '#FDB913' },
    { id: 'locais',   label: 'Locais',   icon: 'fas fa-map-pin',         color: '#00B2E3' },
    { id: 'cargos',   label: 'Cargos',   icon: 'fas fa-id-badge',        color: '#7c3aed' },
  ];

  content.innerHTML = `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100">
      <!-- Header -->
      <div class="px-4 pt-4 pb-2 border-b border-gray-100">
        <div class="flex items-center gap-2 mb-3">
          <div class="w-8 h-8 rounded-xl flex items-center justify-center" style="background:#e8f0fb;">
            <i class="fas fa-sitemap" style="color:#004B8D;font-size:14px;"></i>
          </div>
          <p class="font-bold text-gray-800">Estrutura Organizacional</p>
        </div>
        <!-- Tabs -->
        <div class="flex gap-1 overflow-x-auto pb-1" style="scrollbar-width:none;">
          ${tabs.map(t => `
            <button onclick="showAdminEstrutura('${t.id}')"
              class="flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
              style="${tab === t.id
                ? `background:${t.color};color:#fff;`
                : 'background:#f3f4f6;color:#6b7280;'}">
              <i class="${t.icon} mr-1"></i>${t.label}
            </button>
          `).join('')}
        </div>
      </div>
      <!-- Content area -->
      <div id="estrutura-content" class="p-4">
        <div class="flex justify-center py-6">
          <div class="w-6 h-6 border-4 border-brand-500 border-t-transparent rounded-full spinner"></div>
        </div>
      </div>
    </div>`;

  content.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (tab === 'ufs')      await _loadEstruturaUFs();
  else if (tab === 'unidades') await _loadEstruturaUnidades();
  else if (tab === 'setores')  await _loadEstruturaSetores();
  else if (tab === 'locais')   await _loadEstruturaLocais();
  else if (tab === 'cargos')   await _loadEstruturaCargos();
}

async function _loadEstruturaUFs() {
  const box = document.getElementById('estrutura-content');
  try {
    const ufs = await api('/dados/ufs');
    box.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <p class="text-sm font-semibold text-gray-600">
          <i class="fas fa-map-marker-alt mr-1" style="color:#004B8D;"></i>
          ${ufs.length} Estado(s) cadastrado(s)
        </p>
        <button onclick="showModalNovaUF()" class="px-3 py-1.5 text-white rounded-xl text-xs font-bold" style="background:#004B8D;">
          <i class="fas fa-plus mr-1"></i>Novo Estado
        </button>
      </div>
      <div class="space-y-2">
        ${ufs.length === 0
          ? '<p class="text-center text-gray-400 text-sm py-4">Nenhum estado cadastrado</p>'
          : ufs.map(u => `
            <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm" style="background:#004B8D;">
                  ${u.uf}
                </div>
                <div>
                  <p class="font-semibold text-gray-800 text-sm">${u.uf}</p>
                  <p class="text-xs text-gray-400">${u.total_unidades} unidade(s)</p>
                </div>
              </div>
            </div>
          `).join('')}
      </div>
      <p class="text-xs text-gray-400 mt-3 text-center">Estados são gerenciados via Unidades. Adicione uma unidade com a UF desejada.</p>`;
  } catch(e) {
    box.innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

function showModalNovaUF() {
  showAdminEstrutura('unidades');
  setTimeout(() => showModalNovaUnidade(), 300);
}

async function _loadEstruturaUnidades(filtroUF) {
  const box = document.getElementById('estrutura-content');
  try {
    const url = filtroUF ? `/dados/unidades?uf=${filtroUF}` : '/dados/unidades';
    const unidades = await api(url);
    const ufs = [...new Set(unidades.map(u => u.uf))].sort();

    box.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <div class="flex items-center gap-2">
          <p class="text-sm font-semibold text-gray-600">
            <i class="fas fa-hospital mr-1" style="color:#009A44;"></i>
            ${unidades.length} unidade(s)
          </p>
          <select onchange="_loadEstruturaUnidades(this.value || undefined)"
            class="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white outline-none">
            <option value="">Todas UFs</option>
            ${ufs.map(f => `<option value="${f}" ${f===filtroUF?'selected':''}>${f}</option>`).join('')}
          </select>
        </div>
        <button onclick="showModalNovaUnidade()" class="px-3 py-1.5 text-white rounded-xl text-xs font-bold" style="background:#009A44;">
          <i class="fas fa-plus mr-1"></i>Nova
        </button>
      </div>
      <div class="space-y-2 max-h-96 overflow-y-auto pr-1" id="unidades-list">
        ${unidades.length === 0
          ? '<p class="text-center text-gray-400 text-sm py-4">Nenhuma unidade encontrada</p>'
          : unidades.map(u => `
            <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold px-2 py-0.5 rounded-lg text-white" style="background:#004B8D;">${u.uf}</span>
                <p class="font-medium text-gray-800 text-sm">${u.nome}</p>
              </div>
              <div class="flex items-center gap-1">
                <button onclick="showModalEditarUnidade(${u.id},'${u.uf}',${JSON.stringify(u.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-100 transition">
                  <i class="fas fa-pen text-xs"></i>
                </button>
                <button onclick="confirmarDeleteUnidade(${u.id},${JSON.stringify(u.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-red-50 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-100 transition">
                  <i class="fas fa-trash text-xs"></i>
                </button>
              </div>
            </div>
          `).join('')}
      </div>`;
  } catch(e) {
    box.innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

function showModalNovaUnidade() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-xl flex items-center justify-center" style="background:#e6f7ef;">
            <i class="fas fa-hospital text-xs" style="color:#009A44;"></i>
          </div>
          <p class="font-bold text-gray-800">Nova Unidade</p>
        </div>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <div>
          <label class="text-xs text-gray-500 font-medium block mb-1">UF *</label>
          <input id="nu-uf" type="text" maxlength="2" placeholder="Ex: SP"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 uppercase text-sm"
            oninput="this.value=this.value.toUpperCase()">
        </div>
        <div>
          <label class="text-xs text-gray-500 font-medium block mb-1">Nome da Unidade *</label>
          <input id="nu-unid-nome" type="text" placeholder="Ex: Hospital Previne São Paulo"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        </div>
        <button onclick="salvarNovaUnidade(this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#009A44;">
          <i class="fas fa-save mr-2"></i>Salvar Unidade
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#nu-uf').focus();
}

async function salvarNovaUnidade(btn) {
  const nome = document.getElementById('nu-unid-nome').value.trim();
  const uf = document.getElementById('nu-uf').value.trim().toUpperCase();
  if (!nome || !uf) { showToast('UF e Nome são obrigatórios', 'warning'); return; }
  if (uf.length !== 2) { showToast('UF deve ter exatamente 2 letras', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api('/dados/unidades', { method: 'POST', body: JSON.stringify({ nome, uf }) });
    btn.closest('.modal-overlay').remove();
    showToast('Unidade criada!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaUnidades();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Salvar Unidade';
  }
}

function showModalEditarUnidade(id, uf, nome) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Editar Unidade</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <div>
          <label class="text-xs text-gray-500 font-medium block mb-1">UF *</label>
          <input id="eu-uf" type="text" maxlength="2" value="${uf}"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 uppercase text-sm"
            oninput="this.value=this.value.toUpperCase()">
        </div>
        <div>
          <label class="text-xs text-gray-500 font-medium block mb-1">Nome da Unidade *</label>
          <input id="eu-nome" type="text" value="${nome.replace(/"/g,'&quot;')}"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        </div>
        <button onclick="salvarEdicaoUnidade(${id}, this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#004B8D;">
          <i class="fas fa-save mr-2"></i>Atualizar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function salvarEdicaoUnidade(id, btn) {
  const nome = document.getElementById('eu-nome').value.trim();
  const uf = document.getElementById('eu-uf').value.trim().toUpperCase();
  if (!nome || !uf) { showToast('UF e Nome são obrigatórios', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Atualizando...';
  try {
    await api(`/dados/unidades/${id}`, { method: 'PATCH', body: JSON.stringify({ nome, uf }) });
    btn.closest('.modal-overlay').remove();
    showToast('Unidade atualizada!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaUnidades();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Atualizar';
  }
}

function confirmarDeleteUnidade(id, nome) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-6 text-center">
        <div class="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <i class="fas fa-trash text-red-500 text-xl"></i>
        </div>
        <p class="font-bold text-gray-800 mb-1">Remover Unidade?</p>
        <p class="text-sm text-gray-500 mb-4">"${nome}"<br>Essa ação não pode ser desfeita.</p>
        <div class="flex gap-2">
          <button onclick="this.closest('.modal-overlay').remove()" class="flex-1 py-2.5 bg-gray-100 rounded-xl font-medium text-sm text-gray-700">Cancelar</button>
          <button onclick="deletarUnidade(${id}, this)" class="flex-1 py-2.5 bg-red-500 text-white rounded-xl font-bold text-sm">Remover</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function deletarUnidade(id, btn) {
  btn.disabled = true; btn.textContent = 'Removendo...';
  try {
    await api(`/dados/unidades/${id}`, { method: 'DELETE' });
    btn.closest('.modal-overlay').remove();
    showToast('Unidade removida!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaUnidades();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Remover';
  }
}

async function _loadEstruturaSetores() {
  const box = document.getElementById('estrutura-content');
  try {
    const setores = await api('/dados/setores');
    box.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <p class="text-sm font-semibold text-gray-600">
          <i class="fas fa-layer-group mr-1" style="color:#c49000;"></i>
          ${setores.length} setor(es)
        </p>
        <button onclick="showModalNovoSetor()" class="px-3 py-1.5 text-white rounded-xl text-xs font-bold" style="background:#c49000;">
          <i class="fas fa-plus mr-1"></i>Novo
        </button>
      </div>
      <div class="space-y-1.5 max-h-96 overflow-y-auto pr-1">
        ${setores.length === 0
          ? '<p class="text-center text-gray-400 text-sm py-4">Nenhum setor cadastrado</p>'
          : setores.map(s => `
            <div class="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
              <p class="font-medium text-gray-800 text-sm">${s.nome}</p>
              <div class="flex items-center gap-1">
                <button onclick="showModalEditarSetor(${s.id},${JSON.stringify(s.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-100 transition">
                  <i class="fas fa-pen text-xs"></i>
                </button>
                <button onclick="confirmarDeleteSetor(${s.id},${JSON.stringify(s.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-red-50 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-100 transition">
                  <i class="fas fa-trash text-xs"></i>
                </button>
              </div>
            </div>
          `).join('')}
      </div>`;
  } catch(e) {
    box.innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

function _modalSimples(titulo, placeholder, corBtn, onSalvar, valorInicial) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">${titulo}</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="modal-simples-input" type="text" placeholder="${placeholder}" value="${valorInicial||''}"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button id="modal-simples-btn" onclick="${onSalvar}(this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:${corBtn};">
          <i class="fas fa-save mr-2"></i>Salvar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#modal-simples-input').focus();
  return modal;
}

function showModalNovoSetor() {
  _modalSimples('Novo Setor', 'Nome do setor *', '#c49000', 'salvarNovoSetor');
}
async function salvarNovoSetor(btn) {
  const nome = document.getElementById('modal-simples-input').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api('/dados/setores', { method: 'POST', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Setor criado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaSetores();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Salvar';
  }
}

function showModalEditarSetor(id, nome) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Editar Setor</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="es-nome" type="text" value="${nome.replace(/"/g,'&quot;')}"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button onclick="salvarEdicaoSetor(${id}, this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#004B8D;">
          <i class="fas fa-save mr-2"></i>Atualizar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#es-nome').focus();
}
async function salvarEdicaoSetor(id, btn) {
  const nome = document.getElementById('es-nome').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Atualizando...';
  try {
    await api(`/dados/setores/${id}`, { method: 'PATCH', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Setor atualizado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaSetores();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Atualizar';
  }
}
function confirmarDeleteSetor(id, nome) {
  _confirmarDelete(nome, () => _executarDelete(`/dados/setores/${id}`, _loadEstruturaSetores, 'Setor removido!'));
}

async function _loadEstruturaLocais() {
  const box = document.getElementById('estrutura-content');
  try {
    const locais = await api('/dados/locais');
    box.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <p class="text-sm font-semibold text-gray-600">
          <i class="fas fa-map-pin mr-1" style="color:#00B2E3;"></i>
          ${locais.length} local(is)
        </p>
        <button onclick="showModalNovoLocal()" class="px-3 py-1.5 text-white rounded-xl text-xs font-bold" style="background:#00B2E3;">
          <i class="fas fa-plus mr-1"></i>Novo
        </button>
      </div>
      <div class="space-y-1.5 max-h-96 overflow-y-auto pr-1">
        ${locais.length === 0
          ? '<p class="text-center text-gray-400 text-sm py-4">Nenhum local cadastrado</p>'
          : locais.map(l => `
            <div class="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
              <p class="font-medium text-gray-800 text-sm">${l.nome}</p>
              <div class="flex items-center gap-1">
                <button onclick="showModalEditarLocal(${l.id},${JSON.stringify(l.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-100 transition">
                  <i class="fas fa-pen text-xs"></i>
                </button>
                <button onclick="confirmarDeleteLocal(${l.id},${JSON.stringify(l.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-red-50 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-100 transition">
                  <i class="fas fa-trash text-xs"></i>
                </button>
              </div>
            </div>
          `).join('')}
      </div>`;
  } catch(e) {
    box.innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

function showModalNovoLocal() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Novo Local Físico</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="nl-nome" type="text" placeholder="Nome do local *"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button onclick="salvarNovoLocal(this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#00B2E3;">
          <i class="fas fa-save mr-2"></i>Salvar Local
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#nl-nome').focus();
}
async function salvarNovoLocal(btn) {
  const nome = document.getElementById('nl-nome').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api('/dados/locais', { method: 'POST', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Local criado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaLocais();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Salvar Local';
  }
}

function showModalEditarLocal(id, nome) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Editar Local Físico</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="el-nome" type="text" value="${nome.replace(/"/g,'&quot;')}"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button onclick="salvarEdicaoLocal(${id}, this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#004B8D;">
          <i class="fas fa-save mr-2"></i>Atualizar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#el-nome').focus();
}
async function salvarEdicaoLocal(id, btn) {
  const nome = document.getElementById('el-nome').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Atualizando...';
  try {
    await api(`/dados/locais/${id}`, { method: 'PATCH', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Local atualizado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaLocais();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Atualizar';
  }
}
function confirmarDeleteLocal(id, nome) {
  _confirmarDelete(nome, () => _executarDelete(`/dados/locais/${id}`, _loadEstruturaLocais, 'Local removido!'));
}

async function _loadEstruturaCargos() {
  const box = document.getElementById('estrutura-content');
  try {
    const cargos = await api('/dados/cargos');
    box.innerHTML = `
      <div class="flex justify-between items-center mb-3">
        <p class="text-sm font-semibold text-gray-600">
          <i class="fas fa-id-badge mr-1" style="color:#7c3aed;"></i>
          ${cargos.length} cargo(s)
        </p>
        <button onclick="showModalNovoCargo()" class="px-3 py-1.5 text-white rounded-xl text-xs font-bold" style="background:#7c3aed;">
          <i class="fas fa-plus mr-1"></i>Novo
        </button>
      </div>
      <div class="space-y-1.5 max-h-96 overflow-y-auto pr-1">
        ${cargos.length === 0
          ? '<p class="text-center text-gray-400 text-sm py-4">Nenhum cargo cadastrado</p>'
          : cargos.map(c => `
            <div class="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
              <p class="font-medium text-gray-800 text-sm">${c.nome}</p>
              <div class="flex items-center gap-1">
                <button onclick="showModalEditarCargo(${c.id},${JSON.stringify(c.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500 hover:bg-blue-100 transition">
                  <i class="fas fa-pen text-xs"></i>
                </button>
                <button onclick="confirmarDeleteCargo(${c.id},${JSON.stringify(c.nome).replace(/"/g,'&quot;')})"
                  class="w-7 h-7 bg-red-50 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-100 transition">
                  <i class="fas fa-trash text-xs"></i>
                </button>
              </div>
            </div>
          `).join('')}
      </div>`;
  } catch(e) {
    box.innerHTML = `<p class="text-red-500 text-sm text-center py-4">Erro: ${e.message}</p>`;
  }
}

function showModalNovoCargo() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Novo Cargo</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="nc-nome" type="text" placeholder="Nome do cargo *"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button onclick="salvarNovoCargo(this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#7c3aed;">
          <i class="fas fa-save mr-2"></i>Salvar Cargo
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#nc-nome').focus();
}
async function salvarNovoCargo(btn) {
  const nome = document.getElementById('nc-nome').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api('/dados/cargos', { method: 'POST', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Cargo criado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaCargos();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Salvar Cargo';
  }
}

function showModalEditarCargo(id, nome) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <p class="font-bold text-gray-800">Editar Cargo</p>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <input id="ec-nome" type="text" value="${nome.replace(/"/g,'&quot;')}"
          class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        <button onclick="salvarEdicaoCargo(${id}, this)" class="w-full py-3 text-white rounded-xl font-bold text-sm" style="background:#004B8D;">
          <i class="fas fa-save mr-2"></i>Atualizar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#ec-nome').focus();
}
async function salvarEdicaoCargo(id, btn) {
  const nome = document.getElementById('ec-nome').value.trim();
  if (!nome) { showToast('Nome é obrigatório', 'warning'); return; }
  btn.disabled = true; btn.textContent = 'Atualizando...';
  try {
    await api(`/dados/cargos/${id}`, { method: 'PATCH', body: JSON.stringify({ nome }) });
    btn.closest('.modal-overlay').remove();
    showToast('Cargo atualizado!', 'success');
    if (window._hierarquia) window._hierarquia = null;
    _loadEstruturaCargos();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.textContent = 'Atualizar';
  }
}
function confirmarDeleteCargo(id, nome) {
  _confirmarDelete(nome, () => _executarDelete(`/dados/cargos/${id}`, _loadEstruturaCargos, 'Cargo removido!'));
}

function _confirmarDelete(nome, onConfirm) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-6 text-center">
        <div class="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <i class="fas fa-trash text-red-500 text-xl"></i>
        </div>
        <p class="font-bold text-gray-800 mb-1">Confirmar Remoção?</p>
        <p class="text-sm text-gray-500 mb-4">"${nome}"<br><span class="text-xs text-red-400">Essa ação não pode ser desfeita.</span></p>
        <div class="flex gap-2">
          <button onclick="this.closest('.modal-overlay').remove()" class="flex-1 py-2.5 bg-gray-100 rounded-xl font-medium text-sm text-gray-700">Cancelar</button>
          <button id="btn-confirmar-delete" class="flex-1 py-2.5 bg-red-500 text-white rounded-xl font-bold text-sm">Remover</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelector('#btn-confirmar-delete').onclick = async () => {
    modal.remove();
    await onConfirm();
  };
}

async function _executarDelete(endpoint, reloadFn, successMsg) {
  try {
    await api(endpoint, { method: 'DELETE' });
    showToast(successMsg, 'success');
    if (window._hierarquia) window._hierarquia = null;
    await reloadFn();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
  }
}

function _inputCls() {
  return 'w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 bg-white text-sm';
}
function _labelCls() { return 'text-xs text-gray-500 font-medium block mb-1'; }

async function _buildModalUsuario(titulo, dadosIniciais, onSalvar) {
  const hier = await getHierarquia();
  const ufs = [...new Set(hier.unidades.map(u => u.uf))].sort();

  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-xl flex items-center justify-center bg-brand-100">
            <i class="fas fa-user-plus text-brand-600 text-xs"></i>
          </div>
          <p class="font-bold text-gray-800">${titulo}</p>
        </div>
        <button onclick="this.closest('.modal-overlay').remove()" class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3 overflow-y-auto" style="max-height:80vh;">

        <!-- Dados pessoais -->
        <p class="text-xs font-bold text-gray-400 uppercase tracking-wider">Dados Pessoais</p>
        <div>
          <label class="${_labelCls()}">Nome completo *</label>
          <input id="mu-nome" type="text" value="${dadosIniciais.nome||''}" placeholder="Nome completo" class="${_inputCls()}">
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="${_labelCls()}">CPF</label>
            <input id="mu-cpf" type="text" value="${dadosIniciais.cpf||''}" placeholder="000.000.000-00" class="${_inputCls()}">
          </div>
          <div>
            <label class="${_labelCls()}">Matrícula</label>
            <input id="mu-matricula" type="text" value="${dadosIniciais.matricula||''}" placeholder="Ex: 12345" class="${_inputCls()}">
          </div>
        </div>
        <div>
          <label class="${_labelCls()}">E-mail</label>
          <input id="mu-email" type="email" value="${dadosIniciais.email||''}" placeholder="colaborador@previne.com.br" class="${_inputCls()}">
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="${_labelCls()}">Perfil</label>
            <select id="mu-perfil" class="${_inputCls()}">
              <option value="1" ${dadosIniciais.perfil_id==1?'selected':''}>Colaborador</option>
              <option value="2" ${dadosIniciais.perfil_id==2?'selected':''}>Técnico Previneprevine</option>
              <option value="3" ${dadosIniciais.perfil_id==3?'selected':''}>Gestor</option>
              <option value="4" ${dadosIniciais.perfil_id==4?'selected':''}>Administrador</option>
            </select>
          </div>
          <div>
            <label class="${_labelCls()}">Turno</label>
            <select id="mu-turno" class="${_inputCls()}">
              <option value="A" ${(dadosIniciais.turno||'A')==='A'?'selected':''}>Turno A</option>
              <option value="B" ${dadosIniciais.turno==='B'?'selected':''}>Turno B</option>
              <option value="C" ${dadosIniciais.turno==='C'?'selected':''}>Turno C</option>
              <option value="ADM" ${dadosIniciais.turno==='ADM'?'selected':''}>Administrativo</option>
            </select>
          </div>
        </div>

        <!-- Vínculo organizacional -->
        <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mt-1">Vínculo Organizacional</p>
        <div>
          <label class="${_labelCls()}">Estado (UF)</label>
          <select id="mu-uf" onchange="_muOnUfChange()" class="${_inputCls()}">
            <option value="">- Selecione a UF -</option>
            ${ufs.map(f => `<option value="${f}" ${dadosIniciais._uf===f?'selected':''}>${f}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="${_labelCls()}">Unidade</label>
          <select id="mu-unidade" onchange="_muOnUnidadeChange()" class="${_inputCls()}" disabled>
            <option value="">- Selecione a UF primeiro -</option>
          </select>
        </div>
        <div>
          <label class="${_labelCls()}">Setor</label>
          <select id="mu-setor" onchange="_muOnSetorChange()" class="${_inputCls()}" disabled>
            <option value="">- Selecione a unidade primeiro -</option>
          </select>
        </div>
        <div>
          <label class="${_labelCls()}">Cargo</label>
          <select id="mu-cargo" class="${_inputCls()}" disabled>
            <option value="">- Selecione o setor primeiro -</option>
          </select>
        </div>

        <p class="text-xs text-gray-400">O usuário criará sua senha no primeiro acesso via CPF/matrícula.</p>
        <button id="mu-btn-salvar" onclick="${onSalvar}(this)" class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm">
          <i class="fas fa-save mr-2"></i>Salvar
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  if (dadosIniciais._uf) {
    window._muDadosIniciais = dadosIniciais;
    await _muOnUfChange(dadosIniciais._uf);
    if (dadosIniciais.unidade_id) {
      await _muOnUnidadeChange(dadosIniciais.unidade_id);
      if (dadosIniciais.setor_id) {
        await _muOnSetorChange(dadosIniciais.setor_id, dadosIniciais.cargo_id);
      }
    }
  }
  modal.querySelector('#mu-nome').focus();
}

async function _muOnUfChange(ufForce) {
  const uf = ufForce || document.getElementById('mu-uf').value;
  if (!uf) return;
  if (!ufForce) document.getElementById('mu-uf').value = uf;
  const hier = await getHierarquia();
  const unidades = hier.unidades.filter(u => u.uf === uf);
  const selUn = document.getElementById('mu-unidade');
  selUn.innerHTML = '<option value="">- Selecione a unidade -</option>' +
    unidades.map(u => `<option value="${u.id}">${u.nome}</option>`).join('');
  selUn.disabled = false;
  document.getElementById('mu-setor').innerHTML = '<option value="">- Selecione a unidade primeiro -</option>';
  document.getElementById('mu-setor').disabled = true;
  document.getElementById('mu-cargo').innerHTML = '<option value="">- Selecione o setor primeiro -</option>';
  document.getElementById('mu-cargo').disabled = true;
}

async function _muOnUnidadeChange(unidadeIdForce) {
  const unidadeId = unidadeIdForce || document.getElementById('mu-unidade').value;
  if (!unidadeId) return;
  if (!unidadeIdForce) document.getElementById('mu-unidade').value = unidadeId;
  else document.getElementById('mu-unidade').value = unidadeIdForce;
  const hier = await getHierarquia();
  const usc = hier.unidade_setor_cargo || [];
  const setorIds = [...new Set(usc.filter(x => x.unidade_id == unidadeId).map(x => x.setor_id))];
  const setores = setorIds.length > 0
    ? hier.setores.filter(s => setorIds.includes(s.id))
    : (hier.setores || []);
  const selSt = document.getElementById('mu-setor');
  selSt.innerHTML = '<option value="">- Selecione o setor -</option>' +
    setores.map(s => `<option value="${s.id}">${s.nome}</option>`).join('');
  selSt.disabled = false;
  document.getElementById('mu-cargo').innerHTML = '<option value="">- Selecione o setor primeiro -</option>';
  document.getElementById('mu-cargo').disabled = true;
}

async function _muOnSetorChange(setorIdForce, cargoIdSelect) {
  const setorId = setorIdForce || document.getElementById('mu-setor').value;
  if (!setorId) return;
  if (!setorIdForce) document.getElementById('mu-setor').value = setorId;
  else document.getElementById('mu-setor').value = setorIdForce;
  const hier = await getHierarquia();
  const sc = hier.setor_cargo || [];
  const cargoIds = [...new Set(sc.filter(x => x.setor_id == setorId).map(x => x.cargo_id))];
  const cargos = cargoIds.length > 0
    ? hier.cargos.filter(c => cargoIds.includes(c.id))
    : (hier.cargos || []);
  const selCg = document.getElementById('mu-cargo');
  selCg.innerHTML = '<option value="">- Sem cargo específico -</option>' +
    cargos.map(c => `<option value="${c.id}" ${c.id==cargoIdSelect?'selected':''}>${c.nome}</option>`).join('');
  selCg.disabled = false;
}

function showNovoUsuario() {
  _buildModalUsuario('Novo Usuário', {}, 'salvarNovoUsuario');
}

async function salvarNovoUsuario(btn) {
  const payload = {
    nome:       document.getElementById('mu-nome').value.trim(),
    cpf:        document.getElementById('mu-cpf').value.trim() || null,
    matricula:  document.getElementById('mu-matricula').value.trim() || null,
    email:      document.getElementById('mu-email').value.trim() || null,
    perfil_id:  parseInt(document.getElementById('mu-perfil').value),
    turno:      document.getElementById('mu-turno').value,
    unidade_id: parseInt(document.getElementById('mu-unidade').value) || null,
    setor_id:   parseInt(document.getElementById('mu-setor').value) || null,
    cargo_id:   parseInt(document.getElementById('mu-cargo').value) || null,
  };

  if (!payload.nome || (!payload.cpf && !payload.matricula)) {
    showToast('Nome e CPF ou matrícula são obrigatórios', 'warning'); return;
  }

  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api('/dados/usuarios', { method: 'POST', body: JSON.stringify(payload) });
    btn.closest('.modal-overlay').remove();
    showToast('Usuário criado! Ele criará sua senha no primeiro acesso.', 'success');
    showAdminUsers();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = '<i class="fas fa-save mr-2"></i>Salvar';
  }
}

async function showEditarUsuario(u) {
  const perfilMap = { colaborador: 1, tecnico_ehs: 2, gestor: 3, admin: 4 };
  const inicial = {
    ...u,
    _uf: u.uf || null,
    perfil_id: perfilMap[u.perfil] || 1
  };
  const fnName = `_salvarEdicaoUsuario_${u.id}`;
  window[fnName] = (btn) => salvarEdicaoUsuario(u.id, btn);
  await _buildModalUsuario('Editar Usuário', inicial, fnName);
}

async function salvarEdicaoUsuario(id, btn) {
  const payload = {
    nome:       document.getElementById('mu-nome').value.trim(),
    email:      document.getElementById('mu-email').value.trim() || null,
    perfil_id:  parseInt(document.getElementById('mu-perfil').value),
    turno:      document.getElementById('mu-turno').value,
    unidade_id: parseInt(document.getElementById('mu-unidade').value) || null,
    setor_id:   parseInt(document.getElementById('mu-setor').value) || null,
    cargo_id:   parseInt(document.getElementById('mu-cargo').value) || null,
  };

  if (!payload.nome) { showToast('Nome é obrigatório', 'warning'); return; }

  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await api(`/dados/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    btn.closest('.modal-overlay').remove();
    showToast('Usuário atualizado!', 'success');
    showAdminUsers();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = '<i class="fas fa-save mr-2"></i>Salvar';
  }
}

function showNovoSubtipo(categoriaId, catNome, catCor) {
  const cor = catCor || '#004B8D';
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-desktop';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="px-4 py-4 border-b border-gray-100 flex justify-between items-center">
        <div>
          <p class="font-bold text-gray-800">Nova Subcategoria</p>
          <p class="text-xs mt-0.5" style="color:${cor}">${catNome || 'Categoria'}</p>
        </div>
        <button onclick="this.closest('.modal-overlay').remove()"
          class="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-500">✕</button>
      </div>
      <div class="px-4 py-4 space-y-3">
        <div>
          <label class="text-xs font-semibold text-gray-600 block mb-1">Nome da subcategoria *</label>
          <input id="sub-nome" type="text" placeholder="Ex: Não higienizou as mãos antes do procedimento"
            class="w-full px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-brand-500 text-sm">
        </div>
        <label class="flex items-center gap-3 p-3 bg-yellow-50 rounded-xl border border-yellow-200 cursor-pointer">
          <input type="checkbox" id="sub-complemento" class="w-4 h-4 accent-brand-500">
          <div>
            <p class="text-sm font-medium text-gray-700">Exige campo de complemento</p>
            <p class="text-xs text-gray-400">Ex: "Outros (descreva)" - abre campo de texto obrigatório</p>
          </div>
        </label>
        <button onclick="salvarSubtipo(${categoriaId}, this)"
          class="w-full py-3 brand-gradient text-white rounded-xl font-bold text-sm">
          <i class="fas fa-plus mr-2"></i>Adicionar Subcategoria
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  setTimeout(() => document.getElementById('sub-nome')?.focus(), 100);
}

async function salvarSubtipo(categoriaId, btn) {
  const nome  = (document.getElementById('sub-nome').value || '').trim();
  const exige = document.getElementById('sub-complemento').checked;
  if (!nome) { showToast('Nome é obrigatório', 'warning'); document.getElementById('sub-nome').focus(); return; }
  btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Salvando...';
  try {
    await api('/dados/subcategorias', { method: 'POST', body: JSON.stringify({ categoria_id: categoriaId, nome, exige_complemento: exige ? 1 : 0 }) });
    btn.closest('.modal-overlay').remove();
    showToast('Subcategoria adicionada!', 'success');
    _catAbaAtiva = categoriaId;
    _loadCatsList();
  } catch(e) {
    showToast('Erro: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = '<i class="fas fa-plus mr-2"></i>Adicionar Subcategoria';
  }
}

function renderPerfil() {
  const app = document.getElementById('app');
  const user = currentUser;

  app.innerHTML = `
    ${getHeader('Meu Perfil', true, false)}
    <div class="pb-24 px-4 pt-4">
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-4 text-center">
        <div class="w-20 h-20 brand-gradient rounded-full flex items-center justify-center mx-auto mb-3">
          <span class="text-white text-3xl font-bold">${user.nome.charAt(0)}</span>
        </div>
        <h2 class="text-xl font-bold text-gray-800">${user.nome}</h2>
        <p class="text-brand-600 text-sm font-medium capitalize mt-1">${user.perfil?.replace('_', ' ')}</p>
        ${user.email ? `<p class="text-gray-400 text-sm mt-1">${user.email}</p>` : ''}
      </div>

      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-4">
        <div class="px-4 py-3 border-b border-gray-50 flex justify-between">
          <span class="text-sm text-gray-500">Unidade</span>
          <span class="text-sm font-medium text-gray-700">${user.unidade_nome || '-'}</span>
        </div>
        <div class="px-4 py-3 border-b border-gray-50 flex justify-between">
          <span class="text-sm text-gray-500">Área</span>
          <span class="text-sm font-medium text-gray-700">${user.area_nome || '-'}</span>
        </div>
        <div class="px-4 py-3 flex justify-between">
          <span class="text-sm text-gray-500">Perfil</span>
          <span class="text-sm font-medium text-brand-600 capitalize">${user.perfil?.replace('_', ' ')}</span>
        </div>
      </div>

      <button onclick="logout()" class="w-full py-4 bg-red-50 border-2 border-red-100 text-red-600 rounded-2xl font-bold text-base active:bg-red-100">
        <i class="fas fa-sign-out-alt mr-2"></i>Sair do Sistema
      </button>

      <p class="text-center text-gray-400 text-xs mt-6">
        Previneprevine v1.0<br>
        Todos os dados protegidos pela LGPD
      </p>
    </div>
    ${getBottomNav()}`;
}

let ocorrenciaForm   = {};
let ocorrenciaAnexos = [];

async function renderRelato() {
  ocorrenciaForm = {
    data_ocorrencia:    new Date().toISOString().split('T')[0],
    hora_ocorrencia:    new Date().toTimeString().slice(0,5),
    envolvido_nome:     currentUser?.nome     || '',
    envolvido_matricula:currentUser?.matricula || '',
    unidade_id:         currentUser?.unidade_id || null,
    _unidade_nome:      currentUser?.unidade_nome || '',
  };
  ocorrenciaAnexos = [];

  const app = document.getElementById('app');
  app.innerHTML = `
    ${getHeader('Relato de Ocorrência', true)}
    <div class="pb-28">
      <div id="relato-form-container"></div>
    </div>
    ${getBottomNav()}`;
  renderRelatoForm();
}

function renderRelatoForm() {
  const container = document.getElementById('relato-form-container');
  if (!container) return;
  container.innerHTML = buildRelatoFormHtml();
  if (!ocorrenciaForm._unidade_nome) loadOcLocais();
}

function buildRelatoFormHtml() {
  const temPessoal = (ocorrenciaForm._naturezas || []).includes('pessoal');
  const tipo = ocorrenciaForm.tipo || '';

  const tipos = [
    { val: 'acidente',       icon: 'person-falling',        cor: '#ef4444', bg: '#fef2f2', borda: '#fecaca', label: 'Acidente',       sub: 'Resultou em lesão ou dano' },
    { val: 'quase_acidente', icon: 'triangle-exclamation',  cor: '#FDB913', bg: '#fff8e1', borda: '#f7d56e', label: 'Quase Acidente', sub: 'Não causou lesão, mas poderia ter causado' },
  ];
  const naturezas = [
    { val: 'pessoal',       icon: 'user-injured',  cor: '#ef4444', bg: '#fef2f2', label: 'Pessoal',       sub: 'Envolve pessoa com lesão ou risco' },
    { val: 'material',      icon: 'box-open',      cor: '#00B2E3', bg: '#e6f4fb', label: 'Material',      sub: 'Dano a equipamento ou estrutura' },
    { val: 'meio_ambiente', icon: 'leaf',           cor: '#009A44', bg: '#e6f7ef', label: 'Meio Ambiente', sub: 'Impacto ou risco ambiental' },
  ];

  const _lbl = (txt, req=false) =>
    `<label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">
       ${txt}${req ? ' <span style="color:#ef4444;">*</span>' : ''}
     </label>`;
  const _inp = (id, val, placeholder, extra='') =>
    `<input type="text" id="${id}" value="${val || ''}"
       style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
       placeholder="${placeholder}" ${extra}>`;

  return `
  <div style="padding:16px 16px 24px;" class="fade-in">

    <!-- Aviso: comunicação inicial -->
    <div style="background:#fff8e1;border:1.5px solid #f7d56e;border-radius:14px;padding:12px 14px;margin-bottom:20px;display:flex;gap:10px;align-items:flex-start;">
      <i class="fas fa-info-circle" style="color:#c49000;margin-top:2px;flex-shrink:0;"></i>
      <div>
        <p style="font-size:13px;font-weight:700;color:#78350f;margin-bottom:2px;">Comunicação Inicial</p>
        <p style="font-size:12px;color:#92400e;line-height:1.4;">Preencha apenas o que você sabe agora. O time EHS dará continuidade à investigação.</p>
      </div>
    </div>

    <!-- ① Tipo de ocorrência -->
    <div style="margin-bottom:20px;">
      ${_lbl('Tipo de Ocorrência', true)}
      <div style="display:flex;gap:10px;">
        ${tipos.map(t => {
          const sel = tipo === t.val;
          return `
          <button onclick="ocorrenciaForm.tipo='${t.val}'; renderRelatoForm();"
            style="flex:1;padding:14px 10px;border-radius:16px;border:2px solid ${sel ? t.cor : '#e2e8f0'};
                   background:${sel ? t.bg : '#fff'};cursor:pointer;text-align:center;
                   box-shadow:${sel ? '0 0 0 3px '+t.cor+'25' : 'none'};transition:all .18s;">
            <i class="fas fa-${t.icon}" style="font-size:22px;color:${sel ? t.cor : '#94a3b8'};display:block;margin-bottom:6px;"></i>
            <div style="font-size:13px;font-weight:700;color:${sel ? t.cor : '#374151'};">${t.label}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:3px;line-height:1.3;">${t.sub}</div>
          </button>`;
        }).join('')}
      </div>
    </div>

    <!-- ② Natureza (múltipla) -->
    <div style="margin-bottom:20px;">
      ${_lbl('Natureza do Evento', true)}
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${naturezas.map(n => {
          const sel = (ocorrenciaForm._naturezas || []).includes(n.val);
          return `
          <button onclick="toggleOcNatureza('${n.val}')"
            style="width:100%;padding:12px 14px;border-radius:14px;border:2px solid ${sel ? n.cor : '#e2e8f0'};
                   background:${sel ? n.bg : '#fff'};text-align:left;cursor:pointer;
                   display:flex;align-items:center;gap:12px;
                   box-shadow:${sel ? '0 0 0 3px '+n.cor+'20' : 'none'};transition:all .18s;">
            <i class="fas fa-${n.icon}" style="font-size:18px;color:${sel ? n.cor : '#94a3b8'};width:22px;text-align:center;"></i>
            <div style="flex:1;">
              <div style="font-size:14px;font-weight:700;color:${sel ? '#0f172a' : '#374151'};">${n.label}</div>
              <div style="font-size:11px;color:#94a3b8;">${n.sub}</div>
            </div>
            <div style="width:20px;height:20px;border-radius:6px;border:2px solid ${sel ? n.cor : '#e2e8f0'};
                        background:${sel ? n.cor : 'transparent'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${sel ? '<i class="fas fa-check" style="font-size:10px;color:#fff;"></i>' : ''}
            </div>
          </button>`;
        }).join('')}
      </div>
    </div>

    <!-- ③ Data e Hora -->
    <div style="margin-bottom:20px;">
      ${_lbl('Quando ocorreu?', true)}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Data <span style="color:#ef4444;">*</span></label>
          <input type="date" id="oc-data" value="${ocorrenciaForm.data_ocorrencia || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            oninput="ocorrenciaForm.data_ocorrencia = this.value">
        </div>
        <div>
          <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Hora</label>
          <input type="time" id="oc-hora" value="${ocorrenciaForm.hora_ocorrencia || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            oninput="ocorrenciaForm.hora_ocorrencia = this.value">
        </div>
      </div>
    </div>

    <!-- ④ Local -->
    <div style="margin-bottom:20px;">
      ${_lbl('Onde ocorreu?')}
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div>
          <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Unidade</label>
          ${ocorrenciaForm._unidade_nome
            ? `<!-- unidade do cadastro: read-only -->
               <div style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;background:#f8fafc;color:#374151;display:flex;align-items:center;gap:8px;">
                 <i class="fas fa-building" style="color:#004B8D;font-size:13px;"></i>
                 <span style="font-weight:600;">${ocorrenciaForm._unidade_nome}</span>
                 <span style="font-size:11px;color:#94a3b8;margin-left:auto;">do seu cadastro</span>
               </div>`
            : `<select id="oc-unidade" onchange="ocorrenciaForm.unidade_id=this.value"
                 style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
                 <option value="">Selecione a unidade</option>
               </select>`
          }
        </div>
        <div>
          <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Local específico</label>
          ${_inp('oc-local', ocorrenciaForm.local_especifico, 'Ex: Linha 2, saída do vestiário, corredor B...', 'oninput="ocorrenciaForm.local_especifico=this.value"')}
        </div>
      </div>
    </div>

    <!-- ⑤ Dados do envolvido (pré-preenchidos) -->
    <div style="margin-bottom:20px;">
      ${_lbl('Dados do Comunicante / Envolvido')}
      <div style="background:#f8fafc;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;">
        <div style="background:#e6f4fb;border:1px solid #b3dcf0;border-radius:10px;padding:10px 12px;margin-bottom:2px;">
          <p style="font-size:11.5px;color:#004B8D;"><i class="fas fa-user-check" style="margin-right:5px;"></i>Dados preenchidos automaticamente com sua conta. Edite se necessário.</p>
        </div>
        <div>
          <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Nome <span style="color:#ef4444;">*</span></label>
          ${_inp('env-nome', ocorrenciaForm.envolvido_nome, 'Nome do envolvido', 'oninput="ocorrenciaForm.envolvido_nome=this.value"')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Matrícula</label>
            ${_inp('env-matricula', ocorrenciaForm.envolvido_matricula, 'Matrícula', 'oninput="ocorrenciaForm.envolvido_matricula=this.value"')}
          </div>
          <div>
            <label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">Vínculo</label>
            <select id="env-vinculo" onchange="ocorrenciaForm.envolvido_vinculo=this.value"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:14px;outline:none;background:#fff;-webkit-appearance:none;">
              <option value="propria"      ${ocorrenciaForm.envolvido_vinculo==='propria'      ?'selected':''}>Previne (própria)</option>
              <option value="terceirizada" ${ocorrenciaForm.envolvido_vinculo==='terceirizada'  ?'selected':''}>Terceirizado</option>
              <option value="estagiario"   ${ocorrenciaForm.envolvido_vinculo==='estagiario'   ?'selected':''}>Estagiário</option>
              <option value="visitante"    ${ocorrenciaForm.envolvido_vinculo==='visitante'    ?'selected':''}>Visitante</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <!-- ⑥ Parte do corpo - só se natureza pessoal -->
    ${temPessoal ? `
    <div style="margin-bottom:20px;">
      ${_lbl('Parte do Corpo Atingida')}
      <select id="env-parte" onchange="ocorrenciaForm.parte_corpo_afetada=this.value"
        style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
        <option value="">Selecione (se aplicável)</option>
        ${['Cabeça','Pescoço','Ombro','Braço','Cotovelo','Antebraço','Punho','Mão','Dedo','Tronco','Abdômen','Lombar','Quadril','Coxa','Joelho','Perna','Tornozelo','Pé','Múltiplas partes','Não aplicável'].map(p =>
          `<option value="${p}" ${ocorrenciaForm.parte_corpo_afetada===p?'selected':''}>${p}</option>`).join('')}
      </select>
    </div>` : ''}

    <!-- ⑦ Descrição do ocorrido -->
    <div style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        ${_lbl('O que aconteceu?', true)}
        <button onclick="melhorarOcTexto('descricao')" style="font-size:11.5px;color:#004B8D;background:none;border:none;cursor:pointer;font-weight:600;margin-bottom:6px;">
          <i class="fas fa-magic" style="margin-right:3px;"></i>IA
        </button>
      </div>
      <textarea id="oc-descricao" rows="5"
        style="width:100%;padding:13px 14px;border:1.5px solid #e2e8f0;border-radius:13px;font-size:15px;outline:none;resize:none;background:#fff;line-height:1.5;"
        placeholder="Descreva o que aconteceu: o evento, o local exato, o que estava sendo feito, as condições no momento..."
        oninput="ocorrenciaForm.descricao=this.value; atualizarContOcDesc()">${ocorrenciaForm.descricao || ''}</textarea>
      <p style="font-size:11px;text-align:right;margin-top:4px;">
        <span id="oc-desc-count" style="color:${(ocorrenciaForm.descricao||'').length<30?'#ef4444':'#009A44'};font-weight:600;">
          ${(ocorrenciaForm.descricao||'').length<30
            ? `Mínimo 30 caracteres - faltam ${30-(ocorrenciaForm.descricao||'').length}`
            : `${(ocorrenciaForm.descricao||'').length}/1000`}
        </span>
      </p>
      <!-- Sugestão IA -->
      <div id="oc-ia-suggestion" style="display:none;background:#e6f4fb;border:1.5px solid #b3dcf0;border-radius:14px;padding:14px;margin-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <p style="font-size:12px;font-weight:700;color:#004B8D;"><i class="fas fa-robot" style="margin-right:5px;"></i>Sugestão IA</p>
          <button onclick="document.getElementById('oc-ia-suggestion').style.display='none'" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;">✕</button>
        </div>
        <p id="oc-ia-text" style="font-size:13px;color:#1e293b;line-height:1.5;"></p>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button onclick="aceitarSugestaoOcIA()" style="flex:1;padding:10px;background:#004B8D;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;">Aceitar</button>
          <button onclick="document.getElementById('oc-ia-suggestion').style.display='none'" style="flex:1;padding:10px;background:#e2e8f0;color:#64748b;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;">Rejeitar</button>
        </div>
      </div>
    </div>

    <!-- ⑧ Ação imediata tomada -->
    <div style="margin-bottom:20px;">
      ${_lbl('Ação Imediata Tomada', true)}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
        ${[
          { field:'area_isolada',                 icon:'tape',        label:'Área isolada' },
          { field:'comunicado_superior',           icon:'user-tie',   label:'Supervisor avisado' },
          { field:'acionado_primeiros_socorros',  icon:'kit-medical', label:'Primeiros socorros' },
          { field:'equipamento_interditado',      icon:'ban',         label:'Equip. interditado' },
        ].map(cb => {
          const sel = !!ocorrenciaForm[cb.field];
          return `
          <button onclick="toggleOcBool('${cb.field}')"
            style="padding:12px 10px;border-radius:13px;border:2px solid ${sel?'#004B8D':'#e2e8f0'};
                   background:${sel?'#e8f1fa':'#fff'};cursor:pointer;
                   display:flex;flex-direction:column;align-items:center;gap:5px;
                   transition:all .18s;-webkit-tap-highlight-color:transparent;">
            <i class="fas fa-${cb.icon}" style="font-size:18px;color:${sel?'#004B8D':'#94a3b8'};"></i>
            <span style="font-size:11.5px;font-weight:600;color:${sel?'#004B8D':'#64748b'};text-align:center;line-height:1.3;">${cb.label}</span>
          </button>`;
        }).join('')}
      </div>
      <textarea id="oc-acoes" rows="3"
        style="width:100%;padding:13px 14px;border:1.5px solid #e2e8f0;border-radius:13px;font-size:15px;outline:none;resize:none;background:#fff;line-height:1.5;"
        placeholder="Descreva o que foi feito imediatamente após o evento..."
        oninput="ocorrenciaForm.acoes_imediatas_texto=this.value">${ocorrenciaForm.acoes_imediatas_texto||''}</textarea>
    </div>

    <!-- ⑨ Fotos (evidências) -->
    <div style="margin-bottom:20px;">
      ${_lbl('Fotos / Evidências')}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <button onclick="captureOcPhoto('camera')"
          style="padding:18px 14px;background:#e6f4fb;border:2px dashed #b3dcf0;border-radius:14px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;color:#004B8D;">
          <i class="fas fa-camera" style="font-size:22px;"></i>
          <span style="font-size:12px;font-weight:600;">Tirar Foto</span>
        </button>
        <button onclick="captureOcPhoto('gallery')"
          style="padding:18px 14px;background:#f8fafc;border:2px dashed #cbd5e1;border-radius:14px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer;color:#64748b;">
          <i class="fas fa-images" style="font-size:22px;"></i>
          <span style="font-size:12px;font-weight:600;">Galeria</span>
        </button>
      </div>
      <input type="file" id="oc-photo-input"   accept="image/*" capture="environment" multiple class="hidden" onchange="handleOcPhotos(event)">
      <input type="file" id="oc-gallery-input" accept="image/*" multiple class="hidden" onchange="handleOcPhotos(event)">
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
        ${ocorrenciaAnexos.map((a,i) => `
          <div style="position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#f1f5f9;">
            <img src="${a.preview}" style="width:100%;height:100%;object-fit:cover;">
            <button onclick="removeOcPhoto(${i})" style="position:absolute;top:4px;right:4px;background:#ef4444;color:#fff;border:none;border-radius:50%;width:22px;height:22px;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
          </div>
        `).join('')}
      </div>
      ${ocorrenciaAnexos.length===0
        ? `<p style="text-align:center;color:#94a3b8;font-size:12px;padding:10px 0;"><i class="fas fa-image" style="margin-right:5px;opacity:.4;"></i>Nenhuma evidência adicionada</p>`
        : `<p style="text-align:center;font-size:12px;color:#64748b;margin-top:6px;">${ocorrenciaAnexos.length} foto(s)</p>`}
    </div>

    <!-- ⑩ Aviso sobre investigação -->
    <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:14px;padding:12px 14px;margin-bottom:24px;">
      <p style="font-size:12px;color:#15803d;font-weight:600;margin-bottom:2px;"><i class="fas fa-shield-alt" style="margin-right:5px;"></i>O restante fica com o time EHS</p>
      <p style="font-size:11.5px;color:#166534;line-height:1.4;">Análise de causas, 5 Porquês, danos materiais, testemunhas e planos de ação serão preenchidos durante a investigação.</p>
    </div>

    <!-- Botão enviar -->
    <button onclick="submitOcorrencia()"
      style="width:100%;padding:18px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;border:none;border-radius:18px;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 6px 20px rgba(239,68,68,.35);">
      <i class="fas fa-paper-plane" style="margin-right:8px;"></i>Enviar Relato
    </button>
    <button onclick="navigate('home')" style="width:100%;padding:13px;margin-top:10px;background:none;border:none;color:#94a3b8;font-size:13px;cursor:pointer;">
      <i class="fas fa-arrow-left" style="margin-right:5px;"></i>Cancelar
    </button>

  </div>`;
}

function renderOcStep1() {
  const tipos = [
    {
      val: 'acidente', icon: 'person-falling', cor: '#ef4444', bg: '#fef2f2', borda: '#fecaca',
      label: 'Acidente',
      sub: 'Evento não planejado que resultou em lesão, doença ou dano'
    },
    {
      val: 'quase_acidente', icon: 'triangle-exclamation', cor: '#FDB913', bg: '#fff8e1', borda: '#f7d56e',
      label: 'Quase Acidente',
      sub: 'Evento que poderia ter causado lesão ou dano, mas não causou'
    }
  ];

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Qual é o tipo de ocorrência?</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Selecione a opção que melhor descreve o evento</p>

      <div style="display:flex;flex-direction:column;gap:12px;">
        ${tipos.map(t => `
          <button onclick="selectOcTipo('${t.val}')"
            style="width:100%;padding:18px 16px;border-radius:18px;border:2px solid ${ocorrenciaForm.tipo === t.val ? t.cor : t.borda};
                   background:${ocorrenciaForm.tipo === t.val ? t.bg : '#fff'};
                   text-align:left;cursor:pointer;display:flex;align-items:center;gap:14px;
                   box-shadow:${ocorrenciaForm.tipo === t.val ? '0 0 0 3px ' + t.cor + '25' : 'none'};
                   transition:all .18s;-webkit-tap-highlight-color:transparent;"
            onmousedown="this.style.transform='scale(.98)'" onmouseup="this.style.transform=''">
            <div style="width:52px;height:52px;border-radius:16px;background:${t.bg};border:1.5px solid ${t.borda};
                        display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              <i class="fas fa-${t.icon}" style="font-size:22px;color:${t.cor};"></i>
            </div>
            <div style="flex:1;">
              <div style="font-size:16px;font-weight:800;color:#0f172a;line-height:1.2;">${t.label}</div>
              <div style="font-size:12px;color:#64748b;margin-top:3px;line-height:1.4;">${t.sub}</div>
            </div>
            ${ocorrenciaForm.tipo === t.val
              ? `<div style="width:22px;height:22px;border-radius:50%;background:${t.cor};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                   <i class="fas fa-check" style="font-size:11px;color:#fff;"></i>
                 </div>`
              : `<div style="width:22px;height:22px;border-radius:50%;border:2px solid #e2e8f0;flex-shrink:0;"></div>`
            }
          </button>
        `).join('')}
      </div>

      ${ocorrenciaForm.tipo
        ? `<p style="text-align:center;font-size:12.5px;color:#004B8D;margin-top:16px;animation:_pulse 1s infinite;">
             <i class="fas fa-circle-notch fa-spin" style="margin-right:5px;"></i>Avançando...
           </p>`
        : `<p style="text-align:center;font-size:12.5px;color:#94a3b8;margin-top:16px;">
             <i class="fas fa-hand-pointer" style="margin-right:4px;"></i>Toque em uma opção para continuar
           </p>`
      }
    </div>`;
}

function selectOcTipo(tipo) {
  ocorrenciaForm.tipo = tipo;
  renderRelatoStep();
  setTimeout(() => nextOcStep(), 300);
}

function renderOcStep2() {
  if (!ocorrenciaForm._naturezas) ocorrenciaForm._naturezas = [];

  const naturezas = [
    { val: 'pessoal',      icon: 'user-injured',  cor: '#ef4444', bg: '#fef2f2', label: 'Pessoal',       sub: 'Lesão, doença ou mal-estar em pessoas' },
    { val: 'material',     icon: 'box-open',       cor: '#00B2E3', bg: '#e6f4fb', label: 'Material',      sub: 'Dano a equipamentos, estrutura ou produto' },
    { val: 'meio_ambiente',icon: 'leaf',            cor: '#009A44', bg: '#e6f7ef', label: 'Meio Ambiente', sub: 'Contaminação, vazamento ou impacto ambiental' }
  ];

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Qual a natureza da ocorrência?</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:4px;">Selecione um ou mais tipos de impacto</p>
      <p style="font-size:11.5px;color:#94a3b8;margin-bottom:20px;font-style:italic;">Você pode selecionar mais de uma opção</p>

      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:20px;">
        ${naturezas.map(n => {
          const sel = (ocorrenciaForm._naturezas || []).includes(n.val);
          return `
          <button onclick="toggleOcNatureza('${n.val}')"
            style="width:100%;padding:16px;border-radius:16px;border:2px solid ${sel ? n.cor : '#e2e8f0'};
                   background:${sel ? n.bg : '#fff'};text-align:left;cursor:pointer;
                   display:flex;align-items:center;gap:12px;
                   box-shadow:${sel ? '0 0 0 3px ' + n.cor + '22' : 'none'};
                   transition:all .18s;-webkit-tap-highlight-color:transparent;"
            id="oc-nat-${n.val}">
            <div style="width:46px;height:46px;border-radius:14px;background:${n.bg};border:1.5px solid ${sel ? n.cor : '#e2e8f0'};
                        display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              <i class="fas fa-${n.icon}" style="font-size:20px;color:${n.cor};"></i>
            </div>
            <div style="flex:1;">
              <div style="font-size:15px;font-weight:700;color:#0f172a;">${n.label}</div>
              <div style="font-size:12px;color:#64748b;margin-top:2px;">${n.sub}</div>
            </div>
            <div style="width:22px;height:22px;border-radius:6px;border:2px solid ${sel ? n.cor : '#e2e8f0'};
                        background:${sel ? n.cor : 'transparent'};
                        display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${sel ? '<i class="fas fa-check" style="font-size:11px;color:#fff;"></i>' : ''}
            </div>
          </button>`;
        }).join('')}
      </div>

      ${(ocorrenciaForm._naturezas || []).length > 0 ? `
        <div style="background:#e6f4fb;border:1.5px solid #b3dcf0;border-radius:14px;padding:12px 14px;margin-bottom:16px;">
          <p style="font-size:12px;color:#003a6e;font-weight:600;">
            <i class="fas fa-check-circle" style="margin-right:5px;"></i>
            Selecionado: ${(ocorrenciaForm._naturezas || []).map(n => ({pessoal:'Pessoal',material:'Material',meio_ambiente:'Meio Ambiente'}[n])).join(' + ')}
          </p>
        </div>
      ` : ''}

      <div style="display:flex;gap:10px;margin-top:8px;">
        <button onclick="prevOcStep()" style="flex:1;padding:14px;border-radius:14px;border:2px solid #e2e8f0;background:#fff;color:#64748b;font-size:14px;font-weight:600;cursor:pointer;">
          <i class="fas fa-arrow-left" style="margin-right:6px;"></i>Voltar
        </button>
        <button onclick="nextOcStep()" style="flex:2;padding:14px;border-radius:14px;border:none;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(239,68,68,.3);">
          Próximo <i class="fas fa-arrow-right" style="margin-left:6px;"></i>
        </button>
      </div>
    </div>`;
}

function toggleOcNatureza(val) {
  if (!ocorrenciaForm._naturezas) ocorrenciaForm._naturezas = [];
  const idx = ocorrenciaForm._naturezas.indexOf(val);
  if (idx >= 0) ocorrenciaForm._naturezas.splice(idx, 1);
  else ocorrenciaForm._naturezas.push(val);
  renderRelatoForm();
}

function renderOcStep3() {
  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Onde e quando ocorreu?</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Informe local, data e horário da ocorrência</p>

      <div style="display:flex;flex-direction:column;gap:14px;">

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">
              Data <span style="color:#ef4444;">*</span>
            </label>
            <input type="date" id="oc-data" value="${ocorrenciaForm.data_ocorrencia || ''}"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
              oninput="ocorrenciaForm.data_ocorrencia = this.value">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Horário</label>
            <input type="time" id="oc-hora" value="${ocorrenciaForm.hora_ocorrencia || ''}"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
              oninput="ocorrenciaForm.hora_ocorrencia = this.value">
          </div>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Turno</label>
          <select id="oc-turno" onchange="ocorrenciaForm.turno = this.value"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
            <option value="">Selecione o turno</option>
            <option value="A"   ${ocorrenciaForm.turno === 'A'   ? 'selected' : ''}>Turno A (manhã)</option>
            <option value="B"   ${ocorrenciaForm.turno === 'B'   ? 'selected' : ''}>Turno B (tarde)</option>
            <option value="C"   ${ocorrenciaForm.turno === 'C'   ? 'selected' : ''}>Turno C (noite)</option>
            <option value="ADM" ${ocorrenciaForm.turno === 'ADM' ? 'selected' : ''}>Administrativo</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">
            Unidade <span style="color:#ef4444;">*</span>
          </label>
          <select id="oc-unidade" onchange="loadOcAreas()"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
            <option value="">Selecione a unidade</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Área</label>
          <select id="oc-area" onchange="loadOcSetores()"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
            <option value="">Selecione a área</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Setor / Linha</label>
          <select id="oc-setor" onchange="ocorrenciaForm.setor_id = this.value"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
            <option value="">Selecione o setor</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Local Específico</label>
          <input type="text" id="oc-local" value="${ocorrenciaForm.local_especifico || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Ex: Linha 2, próximo à prensa, saída do vestiário..."
            oninput="ocorrenciaForm.local_especifico = this.value">
        </div>

      </div>

      ${ocStepNavButtons()}
    </div>`;
}

async function loadOcLocais() {
  try {
    const unidades = await api('/dados/unidades');
    const sel = document.getElementById('oc-unidade');
    if (!sel) return;
    sel.innerHTML = '<option value="">Selecione a unidade</option>' +
      unidades.map(u => `<option value="${u.id}" ${ocorrenciaForm.unidade_id == u.id ? 'selected' : ''}>${u.nome}</option>`).join('');
    if (ocorrenciaForm.unidade_id) loadOcAreas();
  } catch(e) {}
}

async function loadOcAreas() {
  const unidadeId = document.getElementById('oc-unidade')?.value;
  if (!unidadeId) return;
  ocorrenciaForm.unidade_id = unidadeId;
  try {
    const areas = await api(`/dados/areas?unidade_id=${unidadeId}`);
    const sel = document.getElementById('oc-area');
    if (!sel) return;
    sel.innerHTML = '<option value="">Selecione a área</option>' +
      areas.map(a => `<option value="${a.id}" ${ocorrenciaForm.area_id == a.id ? 'selected' : ''}>${a.nome}</option>`).join('');
    sel.onchange = () => { ocorrenciaForm.area_id = sel.value; loadOcSetores(); };
    if (ocorrenciaForm.area_id) loadOcSetores();
  } catch(e) {}
}

async function loadOcSetores() {
  const areaId = document.getElementById('oc-area')?.value;
  if (!areaId) return;
  ocorrenciaForm.area_id = areaId;
  try {
    const setores = await api(`/dados/setores?area_id=${areaId}`);
    const sel = document.getElementById('oc-setor');
    if (!sel) return;
    sel.innerHTML = '<option value="">Selecione o setor</option>' +
      setores.map(s => `<option value="${s.id}" ${ocorrenciaForm.setor_id == s.id ? 'selected' : ''}>${s.nome}</option>`).join('');
    sel.onchange = () => { ocorrenciaForm.setor_id = sel.value; };
  } catch(e) {}
}

function renderOcStep4() {
  const temPessoal = (ocorrenciaForm._naturezas || []).includes('pessoal');

  if (!temPessoal) {
    return `
      <div style="padding:20px 16px 24px;" class="fade-in">
        <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Pessoas Envolvidas</h2>
        <div style="background:#e6f7ef;border:1.5px solid #80d4a8;border-radius:16px;padding:20px;margin-bottom:20px;text-align:center;">
          <i class="fas fa-check-circle" style="font-size:32px;color:#009A44;margin-bottom:10px;display:block;"></i>
          <p style="font-size:14px;font-weight:600;color:#005c2e;">Sem vítimas pessoais reportadas</p>
          <p style="font-size:12px;color:#6b7280;margin-top:4px;">A ocorrência não envolveu pessoas diretamente. Avançando para a próxima etapa.</p>
        </div>
        ${ocStepNavButtons()}
      </div>`;
  }

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Dados do Envolvido</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Informe os dados da(s) pessoa(s) envolvida(s) na ocorrência</p>

      <div style="background:#fef2f2;border:1.5px solid #fecaca;border-radius:14px;padding:12px 14px;margin-bottom:18px;">
        <p style="font-size:12px;color:#991b1b;font-weight:600;"><i class="fas fa-exclamation-circle" style="margin-right:5px;"></i>Preencha os dados do principal envolvido. Outros podem ser adicionados como testemunhas.</p>
      </div>

      <div style="display:flex;flex-direction:column;gap:13px;">

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Nome Completo <span style="color:#ef4444;">*</span></label>
          <input type="text" id="env-nome" value="${ocorrenciaForm.envolvido_nome || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Nome do colaborador envolvido"
            oninput="ocorrenciaForm.envolvido_nome = this.value">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Matrícula</label>
            <input type="text" id="env-matricula" value="${ocorrenciaForm.envolvido_matricula || ''}"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
              placeholder="Ex: ABC123"
              oninput="ocorrenciaForm.envolvido_matricula = this.value">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Tempo no Cargo</label>
            <input type="text" id="env-tempo" value="${ocorrenciaForm.envolvido_tempo_cargo || ''}"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
              placeholder="Ex: 2 anos"
              oninput="ocorrenciaForm.envolvido_tempo_cargo = this.value">
          </div>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Cargo / Função</label>
          <input type="text" id="env-cargo" value="${ocorrenciaForm.envolvido_cargo || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Ex: Operador de produção"
            oninput="ocorrenciaForm.envolvido_cargo = this.value">
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Vínculo</label>
          <select id="env-vinculo" onchange="ocorrenciaForm.envolvido_vinculo = this.value"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
            <option value="propria"      ${ocorrenciaForm.envolvido_vinculo === 'propria'      ? 'selected' : ''}>Previne (própria)</option>
            <option value="terceirizada" ${ocorrenciaForm.envolvido_vinculo === 'terceirizada'  ? 'selected' : ''}>Empresa Terceirizada</option>
            <option value="estagiario"   ${ocorrenciaForm.envolvido_vinculo === 'estagiario'   ? 'selected' : ''}>Estagiário</option>
            <option value="visitante"    ${ocorrenciaForm.envolvido_vinculo === 'visitante'    ? 'selected' : ''}>Visitante</option>
          </select>
        </div>

        <!-- Parte do corpo / tipo de lesão -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Parte do Corpo Afetada</label>
            <select id="env-parte" onchange="ocorrenciaForm.parte_corpo_afetada = this.value"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
              <option value="">Selecione</option>
              ${['Cabeça','Pescoço','Ombro','Braço','Cotovelo','Antebraço','Punho','Mão','Dedo','Tronco','Abdômen','Lombar','Quadril','Coxa','Joelho','Perna','Tornozelo','Pé','Múltiplas partes'].map(p =>
                `<option value="${p}" ${ocorrenciaForm.parte_corpo_afetada === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Tipo de Lesão</label>
            <select id="env-lesao" onchange="ocorrenciaForm.tipo_lesao = this.value"
              style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;-webkit-appearance:none;">
              <option value="">Selecione</option>
              ${['Corte/Laceração','Contusão/Hematoma','Queimadura','Fratura','Entorse/Torção','Esmagamento','Irritação ocular','Inalação','Choque elétrico','Sem lesão visível'].map(l =>
                `<option value="${l}" ${ocorrenciaForm.tipo_lesao === l ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
        </div>

        <!-- EPI -->
        <div style="background:#f8fafc;border-radius:14px;padding:14px;">
          <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:10px;">EPI no momento da ocorrência</p>
          <div style="display:flex;gap:10px;">
            <button onclick="toggleOcBool('envolvido_usava_epi')"
              style="flex:1;padding:12px;border-radius:12px;border:2px solid ${ocorrenciaForm.envolvido_usava_epi ? '#009A44' : '#e2e8f0'};
                     background:${ocorrenciaForm.envolvido_usava_epi ? '#e6f7ef' : '#fff'};
                     font-size:13px;font-weight:600;color:${ocorrenciaForm.envolvido_usava_epi ? '#005c2e' : '#64748b'};cursor:pointer;">
              <i class="fas fa-${ocorrenciaForm.envolvido_usava_epi ? 'check-circle' : 'circle'}" style="margin-right:5px;color:${ocorrenciaForm.envolvido_usava_epi ? '#009A44' : '#94a3b8'};"></i>
              Usava EPI
            </button>
            <button onclick="toggleOcBool('envolvido_epi_adequado')"
              style="flex:1;padding:12px;border-radius:12px;border:2px solid ${ocorrenciaForm.envolvido_epi_adequado ? '#009A44' : '#e2e8f0'};
                     background:${ocorrenciaForm.envolvido_epi_adequado ? '#e6f7ef' : '#fff'};
                     font-size:13px;font-weight:600;color:${ocorrenciaForm.envolvido_epi_adequado ? '#005c2e' : '#64748b'};cursor:pointer;">
              <i class="fas fa-${ocorrenciaForm.envolvido_epi_adequado ? 'check-circle' : 'circle'}" style="margin-right:5px;color:${ocorrenciaForm.envolvido_epi_adequado ? '#009A44' : '#94a3b8'};"></i>
              EPI Adequado
            </button>
          </div>
        </div>

        <!-- Afastamento -->
        <div style="background:#f8fafc;border-radius:14px;padding:14px;">
          <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:10px;">Afastamento e atendimento</p>
          <div style="display:flex;gap:10px;margin-bottom:10px;">
            <button onclick="toggleOcBool('afastamento')"
              style="flex:1;padding:12px;border-radius:12px;border:2px solid ${ocorrenciaForm.afastamento ? '#ef4444' : '#e2e8f0'};
                     background:${ocorrenciaForm.afastamento ? '#fef2f2' : '#fff'};
                     font-size:13px;font-weight:600;color:${ocorrenciaForm.afastamento ? '#991b1b' : '#64748b'};cursor:pointer;">
              <i class="fas fa-bed" style="margin-right:5px;"></i>Com Afastamento
            </button>
            <button onclick="toggleOcBool('atendimento_medico')"
              style="flex:1;padding:12px;border-radius:12px;border:2px solid ${ocorrenciaForm.atendimento_medico ? '#00B2E3' : '#e2e8f0'};
                     background:${ocorrenciaForm.atendimento_medico ? '#e6f4fb' : '#fff'};
                     font-size:13px;font-weight:600;color:${ocorrenciaForm.atendimento_medico ? '#004B8D' : '#64748b'};cursor:pointer;">
              <i class="fas fa-stethoscope" style="margin-right:5px;"></i>Atend. Médico
            </button>
          </div>
          ${ocorrenciaForm.afastamento ? `
            <div>
              <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:6px;">Dias de Afastamento</label>
              <input type="number" min="1" id="env-dias" value="${ocorrenciaForm.dias_afastamento || ''}"
                style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
                placeholder="Número de dias"
                oninput="ocorrenciaForm.dias_afastamento = parseInt(this.value) || 0">
            </div>
          ` : ''}
        </div>

      </div>

      ${ocStepNavButtons()}
    </div>`;
}

function toggleOcBool(field) {
  ocorrenciaForm[field] = !ocorrenciaForm[field];
  renderRelatoForm();
}

function renderOcStep5() {
  const tipoLabel = { acidente: 'Acidente', quase_acidente: 'Quase Acidente' }[ocorrenciaForm.tipo] || '';
  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Descrição da Ocorrência</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Descreva detalhadamente o que aconteceu</p>

      <div style="background:#fff8e1;border:1.5px solid #f7d56e;border-radius:12px;padding:11px 13px;margin-bottom:16px;">
        <p style="font-size:12px;color:#8a6500;font-weight:600;"><i class="fas fa-info-circle" style="margin-right:5px;"></i>Tipo: ${tipoLabel} - seja objetivo e factual. Não inclua juízo de valor.</p>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">
              O que aconteceu? <span style="color:#ef4444;">*</span>
            </label>
            <button onclick="melhorarOcTexto('descricao')" style="font-size:11.5px;color:#004B8D;background:none;border:none;cursor:pointer;font-weight:600;">
              <i class="fas fa-magic" style="margin-right:3px;"></i>IA
            </button>
          </div>
          <textarea id="oc-descricao" rows="5"
            style="width:100%;padding:13px 14px;border:1.5px solid #e2e8f0;border-radius:13px;font-size:15px;outline:none;resize:none;background:#fff;line-height:1.5;"
            placeholder="Descreva o que aconteceu: o evento, o local exato, o que estava sendo feito, as condições no momento..."
            oninput="ocorrenciaForm.descricao = this.value; atualizarContOcDesc()">${ocorrenciaForm.descricao || ''}</textarea>
          <p style="font-size:11px;text-align:right;margin-top:4px;">
            <span id="oc-desc-count" style="color:${(ocorrenciaForm.descricao||'').length < 30 ? '#ef4444' : '#009A44'};font-weight:600;">
              ${(ocorrenciaForm.descricao||'').length < 30
                ? `Mínimo 30 caracteres - faltam ${30 - (ocorrenciaForm.descricao||'').length}`
                : `${(ocorrenciaForm.descricao||'').length}/1000`}
            </span>
          </p>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Sequência de Eventos</label>
          <textarea id="oc-sequencia" rows="3"
            style="width:100%;padding:13px 14px;border:1.5px solid #e2e8f0;border-radius:13px;font-size:15px;outline:none;resize:none;background:#fff;line-height:1.5;"
            placeholder="Passo a passo: 1) Colaborador estava... 2) Em seguida... 3) Então..."
            oninput="ocorrenciaForm.sequencia_eventos = this.value">${ocorrenciaForm.sequencia_eventos || ''}</textarea>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Condições do Ambiente no Momento</label>
          <input type="text" id="oc-condicoes" value="${ocorrenciaForm.condicoes_ambiente || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Ex: piso molhado, iluminação baixa, área movimentada..."
            oninput="ocorrenciaForm.condicoes_ambiente = this.value">
        </div>

      </div>

      <!-- Sugestão IA -->
      <div id="oc-ia-suggestion" style="display:none;background:#e6f4fb;border:1.5px solid #b3dcf0;border-radius:14px;padding:14px;margin-top:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <p style="font-size:12px;font-weight:700;color:#004B8D;"><i class="fas fa-robot" style="margin-right:5px;"></i>Sugestão IA</p>
          <button onclick="document.getElementById('oc-ia-suggestion').style.display='none'" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;">✕</button>
        </div>
        <p id="oc-ia-text" style="font-size:13px;color:#1e293b;line-height:1.5;"></p>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button onclick="aceitarSugestaoOcIA()" style="flex:1;padding:10px;background:#004B8D;color:#fff;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;">Aceitar</button>
          <button onclick="document.getElementById('oc-ia-suggestion').style.display='none'" style="flex:1;padding:10px;background:#e2e8f0;color:#64748b;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;">Rejeitar</button>
        </div>
      </div>

      ${ocStepNavButtons()}
    </div>`;
}

function atualizarContOcDesc() {
  const len = (ocorrenciaForm.descricao || '').length;
  const el  = document.getElementById('oc-desc-count');
  if (!el) return;
  if (len < 30) {
    el.textContent = `Mínimo 30 caracteres - faltam ${30 - len}`;
    el.style.color = '#ef4444';
  } else {
    el.textContent = `${len}/1000`;
    el.style.color = '#009A44';
  }
}

async function melhorarOcTexto(campo) {
  const ta = document.getElementById(`oc-${campo}`);
  const texto = ta?.value;
  if (!texto || texto.length < 10) { showToast('Escreva pelo menos 10 caracteres', 'warning'); return; }
  const iaBox  = document.getElementById('oc-ia-suggestion');
  const iaText = document.getElementById('oc-ia-text');
  iaText.textContent = 'Analisando...';
  iaBox.style.display = 'block';
  try {
    const result = await api('/ai/melhorar', {
      method: 'POST',
      body: JSON.stringify({ texto, contexto: `Relato de ocorrência EHS - tipo: ${ocorrenciaForm.tipo}` })
    });
    iaText.textContent = result.resultado || texto;
  } catch(e) {
    showToast('Erro ao conectar com IA', 'error');
    iaBox.style.display = 'none';
  }
}

function aceitarSugestaoOcIA() {
  const sug = document.getElementById('oc-ia-text')?.textContent;
  const ta  = document.getElementById('oc-descricao');
  if (ta && sug) { ta.value = sug; ocorrenciaForm.descricao = sug; atualizarContOcDesc(); }
  document.getElementById('oc-ia-suggestion').style.display = 'none';
}

function renderOcStep6() {
  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Análise de Causas</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:6px;">Identifique as causas da ocorrência</p>
      <p style="font-size:11.5px;color:#94a3b8;margin-bottom:20px;font-style:italic;">Preencha o que souber. A análise completa pode ser complementada depois.</p>

      <div style="display:flex;flex-direction:column;gap:14px;">

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#ef4444;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">
            Causa Imediata <span style="font-size:10px;color:#94a3b8;font-weight:400;text-transform:none;">(o que causou diretamente)</span>
          </label>
          <input type="text" id="oc-causa-imediata" value="${ocorrenciaForm.causa_imediata || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #fecaca;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Ex: Piso molhado sem sinalização, ferramenta sem proteção..."
            oninput="ocorrenciaForm.causa_imediata = this.value">
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#c49000;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">
            Causa Básica / Raiz <span style="font-size:10px;color:#94a3b8;font-weight:400;text-transform:none;">(por que existia essa condição)</span>
          </label>
          <input type="text" id="oc-causa-basica" value="${ocorrenciaForm.causa_basica || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #f7d56e;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Ex: Falta de procedimento, treinamento inadequado..."
            oninput="ocorrenciaForm.causa_basica = this.value">
        </div>

        <!-- 5 Porquês -->
        <div style="background:#f8fafc;border-radius:16px;padding:14px;">
          <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:12px;"><i class="fas fa-search" style="color:#004B8D;margin-right:6px;"></i>Análise 5 Porquês <span style="font-size:11px;font-weight:400;color:#94a3b8;">(opcional)</span></p>
          ${[1,2,3,4,5].map(n => `
            <div style="margin-bottom:10px;">
              <label style="display:block;font-size:11.5px;font-weight:700;color:#64748b;margin-bottom:5px;">Por quê ${n}?</label>
              <input type="text" id="oc-pq-${n}" value="${ocorrenciaForm[`porque_${n}`] || ''}"
                style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                placeholder="Por quê ${n}..."
                oninput="ocorrenciaForm.porque_${n} = this.value">
            </div>
          `).join('')}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Fator Pessoal</label>
            <select id="oc-fator-pessoal" onchange="ocorrenciaForm.fator_pessoal = this.value"
              style="width:100%;padding:12px 13px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:14px;outline:none;background:#fff;-webkit-appearance:none;">
              <option value="">Selecione</option>
              ${['Falta de atenção','Não seguiu procedimento','Falta de treinamento','Fadiga','Pressa','Excesso de confiança','Outro'].map(f =>
                `<option value="${f}" ${ocorrenciaForm.fator_pessoal === f ? 'selected' : ''}>${f}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">Fator do Trabalho</label>
            <select id="oc-fator-trabalho" onchange="ocorrenciaForm.fator_trabalho = this.value"
              style="width:100%;padding:12px 13px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:14px;outline:none;background:#fff;-webkit-appearance:none;">
              <option value="">Selecione</option>
              ${['Equipamento defeituoso','Procedimento inadequado','Falta de EPI','Área não sinalizada','Manutenção precária','Sobrecarga de trabalho','Outro'].map(f =>
                `<option value="${f}" ${ocorrenciaForm.fator_trabalho === f ? 'selected' : ''}>${f}</option>`).join('')}
            </select>
          </div>
        </div>

      </div>

      ${ocStepNavButtons()}
    </div>`;
}

function renderOcStep7() {
  const temMaterial = (ocorrenciaForm._naturezas || []).includes('material');
  const temAmbiental = (ocorrenciaForm._naturezas || []).includes('meio_ambiente');

  if (!temMaterial && !temAmbiental) {
    return `
      <div style="padding:20px 16px 24px;" class="fade-in">
        <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Danos</h2>
        <div style="background:#e6f7ef;border:1.5px solid #80d4a8;border-radius:16px;padding:20px;margin-bottom:20px;text-align:center;">
          <i class="fas fa-check-circle" style="font-size:32px;color:#009A44;margin-bottom:10px;display:block;"></i>
          <p style="font-size:14px;font-weight:600;color:#005c2e;">Nenhum dano material ou ambiental reportado</p>
          <p style="font-size:12px;color:#6b7280;margin-top:4px;">Avançando para ações imediatas.</p>
        </div>
        ${ocStepNavButtons()}
      </div>`;
  }

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Danos</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Detalhe os danos materiais e/ou ambientais ocorridos</p>

      <div style="display:flex;flex-direction:column;gap:16px;">

        ${temMaterial ? `
          <div style="background:#e6f4fb;border:1.5px solid #b3dcf0;border-radius:16px;padding:16px;">
            <p style="font-size:13px;font-weight:700;color:#0069a8;margin-bottom:12px;"><i class="fas fa-box-open" style="margin-right:6px;"></i>Danos Materiais</p>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div>
                <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Descrição do Dano</label>
                <textarea id="oc-dano-desc" rows="3"
                  style="width:100%;padding:12px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;resize:none;background:#fff;"
                  placeholder="Descreva o que foi danificado e como..."
                  oninput="ocorrenciaForm.dano_descricao = this.value">${ocorrenciaForm.dano_descricao || ''}</textarea>
              </div>
              <div>
                <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Equipamento / Estrutura Danificada</label>
                <input type="text" id="oc-equipamento" value="${ocorrenciaForm.equipamento_danificado || ''}"
                  style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                  placeholder="Ex: Empilhadeira, rack de armazenamento..."
                  oninput="ocorrenciaForm.equipamento_danificado = this.value">
              </div>
              <div>
                <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Valor Estimado do Dano (R$)</label>
                <input type="number" id="oc-valor" min="0" value="${ocorrenciaForm.dano_valor_estimado || ''}"
                  style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                  placeholder="0,00"
                  oninput="ocorrenciaForm.dano_valor_estimado = parseFloat(this.value) || null">
              </div>
            </div>
          </div>
        ` : ''}

        ${temAmbiental ? `
          <div style="background:#e6f7ef;border:1.5px solid #80d4a8;border-radius:16px;padding:16px;">
            <p style="font-size:13px;font-weight:700;color:#005c2e;margin-bottom:12px;"><i class="fas fa-leaf" style="margin-right:6px;"></i>Danos Ambientais</p>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div>
                <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Agente Poluente</label>
                <input type="text" id="oc-agente" value="${ocorrenciaForm.agente_poluente || ''}"
                  style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                  placeholder="Ex: Óleo hidráulico, efluente, produto químico..."
                  oninput="ocorrenciaForm.agente_poluente = this.value">
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Quantidade Liberada</label>
                  <input type="text" id="oc-quantidade" value="${ocorrenciaForm.quantidade_liberada || ''}"
                    style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                    placeholder="Ex: 5 litros"
                    oninput="ocorrenciaForm.quantidade_liberada = this.value">
                </div>
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Área Afetada</label>
                  <input type="text" id="oc-area-afetada" value="${ocorrenciaForm.area_afetada || ''}"
                    style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                    placeholder="Ex: 10 m²"
                    oninput="ocorrenciaForm.area_afetada = this.value">
                </div>
              </div>
              <div>
                <label style="display:block;font-size:11px;font-weight:700;color:#64748b;margin-bottom:5px;">Ação de Contenção Realizada</label>
                <input type="text" id="oc-contencao" value="${ocorrenciaForm.acao_contencao || ''}"
                  style="width:100%;padding:11px 13px;border:1.5px solid #e2e8f0;border-radius:11px;font-size:14px;outline:none;background:#fff;"
                  placeholder="Ex: Isolei com absorvente, acionei brigada..."
                  oninput="ocorrenciaForm.acao_contencao = this.value">
              </div>
            </div>
          </div>
        ` : ''}

      </div>

      ${ocStepNavButtons()}
    </div>`;
}

function renderOcStep8() {
  const checkboxes = [
    { field: 'area_isolada',                  icon: 'tape',          label: 'Área isolada/sinalizada' },
    { field: 'equipamento_interditado',       icon: 'ban',           label: 'Equipamento interditado' },
    { field: 'comunicado_superior',           icon: 'user-tie',      label: 'Supervisor comunicado' },
    { field: 'acionado_primeiros_socorros',   icon: 'kit-medical',   label: 'Primeiros socorros acionados' },
  ];

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Ações Imediatas <span style="color:#ef4444;">*</span></h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">O que foi feito imediatamente após a ocorrência?</p>

      <!-- Checkboxes -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
        ${checkboxes.map(cb => {
          const sel = !!ocorrenciaForm[cb.field];
          return `
          <button onclick="toggleOcBool('${cb.field}')"
            style="padding:14px 12px;border-radius:14px;border:2px solid ${sel ? '#004B8D' : '#e2e8f0'};
                   background:${sel ? '#e8f1fa' : '#fff'};text-align:center;cursor:pointer;
                   display:flex;flex-direction:column;align-items:center;gap:6px;
                   transition:all .18s;-webkit-tap-highlight-color:transparent;">
            <div style="width:38px;height:38px;border-radius:12px;background:${sel ? '#004B8D' : '#f1f5f9'};display:flex;align-items:center;justify-content:center;">
              <i class="fas fa-${cb.icon}" style="font-size:16px;color:${sel ? '#fff' : '#94a3b8'};"></i>
            </div>
            <span style="font-size:12px;font-weight:600;color:${sel ? '#004B8D' : '#64748b'};line-height:1.3;text-align:center;">${cb.label}</span>
          </button>`;
        }).join('')}
      </div>

      <!-- Campo de texto livre -->
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Descreva as ações <span style="color:#ef4444;">*</span></label>
          <button onclick="melhorarOcAcoes()" style="font-size:11.5px;color:#004B8D;background:none;border:none;cursor:pointer;font-weight:600;">
            <i class="fas fa-magic" style="margin-right:3px;"></i>IA
          </button>
        </div>
        <textarea id="oc-acoes" rows="4"
          style="width:100%;padding:13px 14px;border:1.5px solid #e2e8f0;border-radius:13px;font-size:15px;outline:none;resize:none;background:#fff;line-height:1.5;"
          placeholder="Descreva em detalhes as ações tomadas imediatamente após a ocorrência..."
          oninput="ocorrenciaForm.acoes_imediatas_texto = this.value">${ocorrenciaForm.acoes_imediatas_texto || ''}</textarea>
      </div>

      <!-- Gravidade -->
      <div style="margin-top:14px;">
        <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin-bottom:8px;">Gravidade da Ocorrência</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          ${[
            { val: 'leve',     label: 'Leve',     cor: '#009A44', bg: '#e6f7ef', desc: 'Sem afastamento' },
            { val: 'moderada', label: 'Moderada', cor: '#FDB913', bg: '#fff8e1', desc: 'Tratamento simples' },
            { val: 'grave',    label: 'Grave',    cor: '#ef4444', bg: '#fef2f2', desc: 'Afastamento provável' },
            { val: 'critica',  label: 'Crítica',  cor: '#004B8D', bg: '#e6f4fb', desc: 'Risco à vida' }
          ].map(g => {
            const sel = ocorrenciaForm.gravidade === g.val;
            return `
            <button onclick="ocorrenciaForm.gravidade = '${g.val}'; renderRelatoStep();"
              style="padding:12px;border-radius:12px;border:2px solid ${sel ? g.cor : '#e2e8f0'};
                     background:${sel ? g.bg : '#fff'};cursor:pointer;text-align:center;
                     box-shadow:${sel ? '0 0 0 2px ' + g.cor + '30' : 'none'};transition:all .18s;">
              <div style="font-size:13px;font-weight:700;color:${sel ? g.cor : '#374151'};">${g.label}</div>
              <div style="font-size:10.5px;color:#94a3b8;margin-top:2px;">${g.desc}</div>
            </button>`;
          }).join('')}
        </div>
      </div>

      ${ocStepNavButtons()}
    </div>`;
}

async function melhorarOcAcoes() {
  const ta = document.getElementById('oc-acoes');
  const texto = ta?.value || '';
  const checksSelecionados = [
    ocorrenciaForm.area_isolada              ? 'Área isolada'          : '',
    ocorrenciaForm.equipamento_interditado   ? 'Equipamento interditado' : '',
    ocorrenciaForm.comunicado_superior       ? 'Supervisor comunicado' : '',
    ocorrenciaForm.acionado_primeiros_socorros ? 'Primeiros socorros'  : '',
  ].filter(Boolean);
  const combinado = [...checksSelecionados, texto].filter(Boolean).join('. ');
  if (!combinado || combinado.length < 5) { showToast('Selecione ou descreva ações primeiro', 'warning'); return; }
  try {
    const result = await api('/ai/melhorar', {
      method: 'POST',
      body: JSON.stringify({ texto: combinado, contexto: 'Ações imediatas após ocorrência de segurança EHS' })
    });
    if (ta) { ta.value = result.resultado; ocorrenciaForm.acoes_imediatas_texto = result.resultado; }
    showToast('Texto aprimorado com IA!', 'success');
  } catch(e) {
    showToast('Erro ao conectar com IA', 'error');
  }
}

function renderOcStep9() {
  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Testemunhas</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Informe as pessoas que presenciaram a ocorrência (opcional)</p>

      <!-- Testemunha 1 -->
      <div style="background:#f8fafc;border-radius:16px;padding:16px;margin-bottom:14px;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:12px;"><i class="fas fa-user" style="color:#004B8D;margin-right:6px;"></i>Testemunha 1</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <input type="text" value="${ocorrenciaForm.testemunha_1_nome || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Nome completo"
            oninput="ocorrenciaForm.testemunha_1_nome = this.value">
          <input type="text" value="${ocorrenciaForm.testemunha_1_matricula || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Matrícula (opcional)"
            oninput="ocorrenciaForm.testemunha_1_matricula = this.value">
        </div>
      </div>

      <!-- Testemunha 2 -->
      <div style="background:#f8fafc;border-radius:16px;padding:16px;margin-bottom:20px;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:12px;"><i class="fas fa-user" style="color:#004B8D;margin-right:6px;"></i>Testemunha 2</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <input type="text" value="${ocorrenciaForm.testemunha_2_nome || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Nome completo"
            oninput="ocorrenciaForm.testemunha_2_nome = this.value">
          <input type="text" value="${ocorrenciaForm.testemunha_2_matricula || ''}"
            style="width:100%;padding:12px 14px;border:1.5px solid #e2e8f0;border-radius:12px;font-size:15px;outline:none;background:#fff;"
            placeholder="Matrícula (opcional)"
            oninput="ocorrenciaForm.testemunha_2_matricula = this.value">
        </div>
      </div>

      ${ocStepNavButtons()}
    </div>`;
}

function renderOcStep10() {
  const tipoLabel     = { acidente: 'Acidente', quase_acidente: 'Quase Acidente' }[ocorrenciaForm.tipo] || '-';
  const naturezaLabel = (ocorrenciaForm._naturezas || []).map(n => ({ pessoal:'Pessoal', material:'Material', meio_ambiente:'Meio Ambiente' }[n])).join(' + ') || '-';
  const gravidadeLabel = { leve:'Leve', moderada:'Moderada', grave:'Grave', critica:'Crítica' }[ocorrenciaForm.gravidade] || 'Moderada';

  return `
    <div style="padding:20px 16px 24px;" class="fade-in">
      <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin-bottom:6px;">Evidências e Revisão</h2>
      <p style="font-size:13px;color:#64748b;margin-bottom:20px;">Adicione fotos e confirme os dados antes de enviar</p>

      <!-- Fotos -->
      <div style="margin-bottom:20px;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:10px;">📷 Fotos / Evidências <span style="font-size:11px;font-weight:400;color:#94a3b8;">(opcional, máx. 5)</span></p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
          <button onclick="captureOcPhoto('camera')"
            style="padding:20px 14px;background:#e6f4fb;border:2px dashed #b3dcf0;border-radius:16px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#004B8D;">
            <i class="fas fa-camera" style="font-size:26px;"></i>
            <span style="font-size:12px;font-weight:600;">Tirar Foto</span>
          </button>
          <button onclick="captureOcPhoto('gallery')"
            style="padding:20px 14px;background:#f8fafc;border:2px dashed #cbd5e1;border-radius:16px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#64748b;">
            <i class="fas fa-images" style="font-size:26px;"></i>
            <span style="font-size:12px;font-weight:600;">Galeria</span>
          </button>
        </div>
        <input type="file" id="oc-photo-input"  accept="image/*" capture="environment" multiple class="hidden" onchange="handleOcPhotos(event)">
        <input type="file" id="oc-gallery-input" accept="image/*" multiple class="hidden" onchange="handleOcPhotos(event)">

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
          ${ocorrenciaAnexos.map((a,i) => `
            <div style="position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:#f1f5f9;">
              <img src="${a.preview}" style="width:100%;height:100%;object-fit:cover;">
              <button onclick="removeOcPhoto(${i})" style="position:absolute;top:4px;right:4px;background:#ef4444;color:#fff;border:none;border-radius:50%;width:22px;height:22px;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
            </div>
          `).join('')}
        </div>
        ${ocorrenciaAnexos.length === 0
          ? `<p style="text-align:center;color:#94a3b8;font-size:12px;padding:12px 0;"><i class="fas fa-image" style="margin-right:5px;opacity:.4;"></i>Nenhuma evidência adicionada</p>`
          : `<p style="text-align:center;font-size:12px;color:#64748b;margin-top:6px;">${ocorrenciaAnexos.length} foto(s) adicionada(s)</p>`
        }
      </div>

      <!-- Resumo -->
      <div style="background:#f8fafc;border-radius:18px;padding:16px;margin-bottom:20px;border:1px solid #e2e8f0;">
        <p style="font-size:13px;font-weight:700;color:#374151;margin-bottom:12px;">📋 Resumo do Relato</p>
        <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Tipo:</span>
            <span style="font-weight:600;">${tipoLabel}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Natureza:</span>
            <span style="font-weight:600;">${naturezaLabel}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Data:</span>
            <span style="font-weight:600;">${ocorrenciaForm.data_ocorrencia || '-'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Gravidade:</span>
            <span style="font-weight:600;">${gravidadeLabel}</span>
          </div>
          ${ocorrenciaForm.envolvido_nome ? `
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Envolvido:</span>
            <span style="font-weight:600;">${ocorrenciaForm.envolvido_nome}</span>
          </div>` : ''}
          <div style="display:flex;justify-content:space-between;">
            <span style="color:#94a3b8;">Evidências:</span>
            <span style="font-weight:600;">${ocorrenciaAnexos.length} foto(s)</span>
          </div>
        </div>
      </div>

      <!-- Botão Enviar -->
      <button onclick="submitOcorrencia()"
        style="width:100%;padding:18px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;border:none;border-radius:18px;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 6px 20px rgba(239,68,68,.35);letter-spacing:-.2px;">
        <i class="fas fa-paper-plane" style="margin-right:8px;"></i>Enviar Relato de Ocorrência
      </button>
      <button onclick="prevOcStep()" style="width:100%;padding:13px;margin-top:10px;background:none;border:none;color:#94a3b8;font-size:13px;cursor:pointer;">
        <i class="fas fa-arrow-left" style="margin-right:5px;"></i>Voltar
      </button>
    </div>`;
}

function captureOcPhoto(source) {
  if (source === 'camera') {
    const inp = document.getElementById('oc-photo-input');
    inp.setAttribute('capture', 'environment');
    inp.click();
  } else {
    const inp = document.getElementById('oc-gallery-input');
    inp.removeAttribute('capture');
    inp.click();
  }
}

async function handleOcPhotos(event) {
  const files = Array.from(event.target.files);
  if (!files.length) return;
  for (const file of files) {
    if (ocorrenciaAnexos.length >= 5) { showToast('Máximo de 5 fotos', 'warning'); break; }
    const compressed = await compressImage(file, 800, 0.7);
    const base64 = await fileToBase64(compressed);
    ocorrenciaAnexos.push({ nome: file.name, tipo: 'image/jpeg', tamanho: compressed.size, dados: base64, preview: URL.createObjectURL(compressed) });
  }
  event.target.value = '';
  renderRelatoForm();
}

function removeOcPhoto(index) {
  ocorrenciaAnexos.splice(index, 1);
  renderRelatoForm();
}

function nextOcStep() {
  if (ocorrenciaStep === 1 && !ocorrenciaForm.tipo) {
    showToast('Selecione o tipo de ocorrência', 'warning'); return;
  }
  if (ocorrenciaStep === 2 && !(ocorrenciaForm._naturezas || []).length) {
    showToast('Selecione ao menos uma natureza', 'warning'); return;
  }
  if (ocorrenciaStep === 3) {
    const unid = document.getElementById('oc-unidade');
    if (unid) ocorrenciaForm.unidade_id = unid.value || null;
    if (!ocorrenciaForm.data_ocorrencia) {
      showToast('Informe a data da ocorrência', 'warning');
      highlightOcError('oc-data'); return;
    }
    if (!ocorrenciaForm.unidade_id) {
      showToast('Selecione a unidade', 'warning');
      highlightOcError('oc-unidade'); return;
    }
  }
  if (ocorrenciaStep === 4 && (ocorrenciaForm._naturezas || []).includes('pessoal')) {
    const nome = document.getElementById('env-nome')?.value?.trim();
    if (!nome) {
      showToast('Informe o nome do envolvido', 'warning');
      highlightOcError('env-nome'); return;
    }
    ocorrenciaForm.envolvido_nome = nome;
  }
  if (ocorrenciaStep === 5) {
    const desc = (ocorrenciaForm.descricao || '').trim();
    if (!desc || desc.length < 30) {
      const faltam = 30 - desc.length;
      showToast(`Descrição muito curta - escreva mais ${faltam} caractere${faltam !== 1 ? 's' : ''}`, 'warning');
      highlightOcError('oc-descricao'); return;
    }
  }
  if (ocorrenciaStep === 8) {
    const temCheck = ocorrenciaForm.area_isolada || ocorrenciaForm.equipamento_interditado ||
                     ocorrenciaForm.comunicado_superior || ocorrenciaForm.acionado_primeiros_socorros;
    const texto = (ocorrenciaForm.acoes_imediatas_texto || '').trim();
    if (!temCheck && !texto) {
      showToast('Descreva ou selecione ao menos uma ação imediata', 'warning');
      highlightOcError('oc-acoes'); return;
    }
  }

  if (ocorrenciaStep >= OC_TOTAL_STEPS) { submitOcorrencia(); return; }
  ocorrenciaStep++;
  renderRelatoStep();
  window.scrollTo(0, 0);
}

function prevOcStep() {
  if (ocorrenciaStep <= 1) { navigate('home'); return; }
  ocorrenciaStep--;
  renderRelatoStep();
  window.scrollTo(0, 0);
}

function highlightOcError(fieldId) {
  const el = document.getElementById(fieldId);
  if (!el) return;
  el.style.borderColor = '#ef4444';
  el.style.boxShadow   = '0 0 0 3px rgba(239,68,68,.15)';
  el.focus?.();
  setTimeout(() => { el.style.borderColor = '#e2e8f0'; el.style.boxShadow = 'none'; }, 2500);
}

function ocStepNavButtons() {
  return `
    <div style="display:flex;gap:10px;margin-top:20px;">
      ${ocorrenciaStep > 1 ? `
        <button onclick="prevOcStep()" style="flex:1;padding:14px;border-radius:14px;border:2px solid #e2e8f0;background:#fff;color:#64748b;font-size:14px;font-weight:600;cursor:pointer;">
          <i class="fas fa-arrow-left" style="margin-right:6px;"></i>Voltar
        </button>
      ` : ''}
      <button onclick="nextOcStep()" style="flex:2;padding:14px;border-radius:14px;border:none;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(239,68,68,.3);">
        ${ocorrenciaStep === OC_TOTAL_STEPS ? 'Enviar Relato' : 'Próximo'} <i class="fas fa-arrow-right" style="margin-left:6px;"></i>
      </button>
    </div>`;
}

async function submitOcorrencia() {
  if (!ocorrenciaForm.tipo) {
    showToast('Selecione o tipo de ocorrência', 'warning');
    window.scrollTo(0, 0); return;
  }
  if (!(ocorrenciaForm._naturezas || []).length) {
    showToast('Selecione ao menos uma natureza', 'warning');
    return;
  }
  if (!ocorrenciaForm.data_ocorrencia) {
    showToast('Informe a data da ocorrência', 'warning');
    highlightOcError('oc-data'); return;
  }
  const nome = (document.getElementById('env-nome')?.value || ocorrenciaForm.envolvido_nome || '').trim();
  if (!nome) {
    showToast('Informe o nome do comunicante / envolvido', 'warning');
    highlightOcError('env-nome'); return;
  }
  ocorrenciaForm.envolvido_nome = nome;
  const desc = (document.getElementById('oc-descricao')?.value || ocorrenciaForm.descricao || '').trim();
  if (!desc || desc.length < 30) {
    showToast(`Descrição muito curta - escreva pelo menos ${30 - desc.length} caractere(s) a mais`, 'warning');
    highlightOcError('oc-descricao'); return;
  }
  ocorrenciaForm.descricao = desc;

  const nats = ocorrenciaForm._naturezas || [];
  let natureza = 'pessoal';
  if (nats.length === 1) natureza = nats[0];
  else if (nats.length === 2) natureza = nats.includes('pessoal') && nats.includes('material') ? 'pessoal_material' : nats.includes('pessoal') && nats.includes('meio_ambiente') ? 'pessoal_meio_ambiente' : 'material_meio_ambiente';
  else if (nats.length >= 3) natureza = 'multipla';

  const acoes = [];
  if (ocorrenciaForm.area_isolada)                  acoes.push('Área isolada/sinalizada');
  if (ocorrenciaForm.comunicado_superior)           acoes.push('Supervisor comunicado');
  if (ocorrenciaForm.acionado_primeiros_socorros)   acoes.push('Primeiros socorros acionados');
  if (ocorrenciaForm.equipamento_interditado)       acoes.push('Equipamento interditado');
  const textoAcoes = (document.getElementById('oc-acoes')?.value || ocorrenciaForm.acoes_imediatas_texto || '').trim();
  if (textoAcoes) acoes.push(textoAcoes);

  const payload = {
    ...ocorrenciaForm,
    natureza,
    gravidade: ocorrenciaForm.gravidade || 'moderada',
    acoes_imediatas: acoes.join('. ') || null,
    anexos: ocorrenciaAnexos.map(a => ({ nome: a.nome, tipo: a.tipo, tamanho: a.tamanho, dados: a.dados }))
  };
  delete payload._naturezas;
  delete payload.acoes_imediatas_texto;
  delete payload._unidade_nome;

  showLoading(true);
  try {
    const result = await api('/ocorrencias', { method: 'POST', body: JSON.stringify(payload) });
    showLoading(false);

    const app = document.getElementById('app');
    app.innerHTML = `
      <div style="min-height:100vh;background:linear-gradient(150deg,#b91c1c 0%,#ef4444 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;">
        <div style="background:#fff;border-radius:28px;padding:32px 24px;max-width:360px;width:100%;box-shadow:0 24px 64px rgba(0,0,0,.2);text-align:center;">
          <div style="width:72px;height:72px;background:#e6f7ef;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
            <i class="fas fa-check" style="font-size:32px;color:#009A44;"></i>
          </div>
          <h2 style="font-size:22px;font-weight:900;color:#0f172a;margin-bottom:8px;">Relato Enviado!</h2>
          <p style="font-size:14px;color:#64748b;margin-bottom:16px;line-height:1.5;">
            Sua ocorrência foi registrada. A equipe Previneprevine será notificada e iniciará a investigação.
          </p>
          <div style="background:#fef2f2;border:1.5px solid #fecaca;border-radius:14px;padding:14px;margin-bottom:20px;">
            <p style="font-size:11px;color:#64748b;margin-bottom:4px;">Número do Relato</p>
            <p style="font-size:20px;font-weight:900;color:#ef4444;">${result.numero}</p>
          </div>
          <button onclick="navigate('home')" style="width:100%;padding:15px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;border:none;border-radius:14px;font-size:15px;font-weight:700;cursor:pointer;margin-bottom:10px;">
            Voltar ao Início
          </button>
          <button onclick="renderRelato()" style="width:100%;padding:14px;background:#f8fafc;color:#64748b;border:1.5px solid #e2e8f0;border-radius:14px;font-size:14px;font-weight:600;cursor:pointer;">
            Registrar Outra Ocorrência
          </button>
        </div>
      </div>`;
  } catch(e) {
    showLoading(false);
    showToast('Erro ao enviar: ' + e.message, 'error');
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('SW registered'))
      .catch(err => console.log('SW error:', err));
  });
}

window.addEventListener('online', () => { isOnline = true; showToast('Conexão restabelecida', 'success'); });
window.addEventListener('offline', () => { isOnline = false; showToast('Sem conexão - dados locais', 'warning'); });

function bootApp() {
  console.log('[EHS] bootApp() iniciado, readyState='+ document.readyState);
  const boot = document.getElementById('boot-screen');
  const app  = document.getElementById('app');
  console.log('[EHS] boot='+ (boot ? 'OK': 'NULL') + 'app='+ (app ? 'OK': 'NULL'));

  if (app) app.classList.remove('app-hidden');

  if (boot) {
    requestAnimationFrame(() => {
      boot.classList.add('fade-out');
      setTimeout(() => { boot.classList.add('gone'); }, 380);
    });
  }

  try {
    if (loadSession()) {
      console.log('[EHS] sessao encontrada, navigate home');
      applyDefaultLayout(currentUser?.perfil);
      navigate('home');
    } else {
      console.log('[EHS] sem sessao, renderLogin');
      renderLogin();
      console.log('[EHS] renderLogin OK');
    }
  } catch(e) {
    console.error('[EHS] ERRO em bootApp:', e.message, e.stack);
    if (app) app.innerHTML = '<div style="padding:20px;background:#fff;color:red;font-family:monospace;font-size:12px;"><b>ERRO JAVASCRIPT:</b><br>' + e.message + '<br><pre>' + (e.stack||'') + '</pre></div>';
    if (app) app.classList.remove('app-hidden');
  }
}

console.log('[EHS] app.js carregado, readyState='+ document.readyState);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}

window.addEventListener('popstate', () => {
  if (currentView !== 'login') navigateBack();
});
