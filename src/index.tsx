import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import authRoutes from './routes/auth'
import cartoesRoutes from './routes/cartoes'
import planosRoutes from './routes/planos'
import dadosRoutes from './routes/dados'
import aiRoutes from './routes/ai'
import ocorrenciasRoutes from './routes/ocorrencias'

type Bindings = {
  DB: D1Database
  OPENAI_API_KEY: string
  OPENAI_BASE_URL: string
}

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

app.use('*', async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'DENY')
  c.header('X-XSS-Protection', '1; mode=block')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
})

app.route('/api/auth', authRoutes)
app.route('/api/cartoes', cartoesRoutes)
app.route('/api/planos', planosRoutes)
app.route('/api/dados', dadosRoutes)
app.route('/api/ai', aiRoutes)
app.route('/api/ocorrencias', ocorrenciasRoutes)

app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

app.post('/api/debug', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  console.log('DEBUG FROM BROWSER:', JSON.stringify(body))
  return c.json({ received: true })
})

app.use('/static/*', serveStatic({ root: './' }))
app.use('/icons/*', serveStatic({ root: './' }))
app.use('/manifest.json', serveStatic({ root: './' }))
app.use('/sw.js', serveStatic({ root: './' }))
app.use('/webfonts/*', serveStatic({ root: './public' }))

app.get('*', (c) => {
  return c.html(getHtml())
})

function getHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#004B8D">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Previneprevine">
  <meta name="description" content="Previneprevine - Sistema de Segurança e Saúde Ocupacional">
  <title>Previneprevine</title>
  <link rel="manifest" href="/manifest.json">
  <link rel="apple-touch-icon" href="/icons/icon-192.png">
  <link rel="icon" type="image/png" href="/icons/icon-192.png">
  <!-- CSS pre-compilado no head - carrega em paralelo, nao bloqueia JS -->
  <link rel="stylesheet" href="/static/fa/all.min.css">
  <link rel="stylesheet" href="/static/tailwind-app.css">

  <!-- CSS critico inline - design system moderno Previneprevine -->
  <style>
    :root {
      --c-primary:   #004B8D;
      --c-primary-d: #003a6e;
      --c-primary-l: #e8f1fa;
      --c-surface:   #f0f4f8;
      --c-white:     #ffffff;
      --c-text:      #0f172a;
      --c-muted:     #64748b;
      --c-border:    #e2e8f0;
      --nav-h: 68px;
      --header-h: 72px;
      --radius-sm: 10px;
      --radius-md: 16px;
      --radius-lg: 22px;
      --radius-xl: 28px;
      --shadow-sm: 0 1px 3px rgba(0,0,0,.07), 0 1px 2px rgba(0,0,0,.05);
      --shadow-md: 0 4px 12px rgba(0,0,0,.08), 0 2px 4px rgba(0,0,0,.05);
      --shadow-lg: 0 12px 32px rgba(0,0,0,.12), 0 4px 8px rgba(0,0,0,.06);
      --shadow-xl: 0 24px 56px rgba(0,0,0,.16), 0 8px 16px rgba(0,0,0,.08);
    }

    *, *::before, *::after { box-sizing: border-box; -webkit-tap-highlight-color: transparent; margin: 0; padding: 0; }
    html, body { height: 100%; overflow-x: hidden; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: var(--c-surface); color: var(--c-text); line-height: 1.5;
      -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
    }

    /* ── Animations ── */
    @keyframes _spin    { to { transform: rotate(360deg); } }
    @keyframes _fadeIn  { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
    @keyframes _slideUp { from { transform:translateY(100%); } to { transform:translateY(0); } }
    @keyframes _pulse   { 0%,100%{opacity:1} 50%{opacity:.5} }
    @keyframes _pop     { 0%{transform:scale(.92);opacity:0} 70%{transform:scale(1.03)} 100%{transform:scale(1);opacity:1} }
    @keyframes _shimmer { from{background-position:-400px 0} to{background-position:400px 0} }

    /* ── Boot screen ── */
    #boot-screen {
      position: fixed; inset: 0; z-index: 9999;
      background: linear-gradient(150deg, #004B8D 0%, #003370 60%, #001a3c 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      opacity: 1; transition: opacity .4s cubic-bezier(.4,0,.2,1);
    }
    #boot-screen::before {
      content:''; position:absolute; inset:0;
      background: radial-gradient(ellipse 80% 60% at 50% 30%, rgba(255,255,255,.06) 0%, transparent 70%);
      pointer-events:none;
    }
    #boot-screen.fade-out { opacity:0 !important; pointer-events:none !important; }
    #boot-screen.gone     { display:none !important; }

    .boot-logo {
      background: rgba(255,255,255,.97); border-radius: 24px; padding: 20px 36px;
      text-align: center; margin-bottom: 48px;
      box-shadow: 0 24px 64px rgba(0,0,0,.32), 0 0 0 1px rgba(255,255,255,.15);
      animation: _pop .5s cubic-bezier(.4,0,.2,1) both;
    }
    .boot-logo-name { font-size: 28px; font-weight: 800; color: #004B8D; letter-spacing: -.8px; }
    .boot-logo-sub  { font-size: 12px; color: #64748b; margin-top: 2px; letter-spacing: .5px; text-transform: uppercase; }
    .boot-ring {
      width: 40px; height: 40px; border-radius: 50%;
      border: 3px solid rgba(255,255,255,.2);
      border-top-color: #fff;
      animation: _spin .9s cubic-bezier(.4,0,.6,1) infinite;
      margin-bottom: 14px;
    }
    .boot-label { color: rgba(255,255,255,.6); font-size: 12px; letter-spacing: .5px; }

    /* ── App root ── */
    #app { min-height: 100vh; }
    #app.app-hidden { visibility: hidden; }

    /* ── Toast ── */
    #toast-container {
      position: fixed; bottom: calc(var(--nav-h) + 16px); left: 50%;
      transform: translateX(-50%); z-index: 8000; pointer-events: none;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
    }
    .ehs-toast {
      background: #1e293b; color: #fff; padding: 12px 22px; border-radius: 50px;
      font-size: 13.5px; font-weight: 500; white-space: nowrap;
      box-shadow: 0 8px 24px rgba(0,0,0,.3), 0 0 0 1px rgba(255,255,255,.06);
      animation: _fadeIn .25s cubic-bezier(.4,0,.2,1);
    }
    .ehs-toast.success { background: linear-gradient(135deg,#005c2e,#009A44); }
    .ehs-toast.error   { background: linear-gradient(135deg,#991b1b,#b91c1c); }
    .ehs-toast.warning { background: linear-gradient(135deg,#c49000,#FDB913); }

    /* ── Transitions ── */
    .fade-in  { animation: _fadeIn  .28s cubic-bezier(.4,0,.2,1); }
    .slide-up { animation: _slideUp .32s cubic-bezier(.4,0,.2,1); }
    .spinner  { animation: _spin .8s linear infinite; }

    /* ── Gradients ── */
    .previne-gradient {
      background: linear-gradient(135deg, #004B8D 0%, #0086CE 45%, #003370 100%);
    }
    .previne-gradient-v {
      background: linear-gradient(170deg, #004B8D 0%, #003370 100%);
    }
    /* Manter alias legado para classes Tailwind customizadas */
    .brand-gradient { background: linear-gradient(135deg, #004B8D 0%, #0086CE 45%, #003370 100%); }
    .brand-gradient-v { background: linear-gradient(170deg, #004B8D 0%, #003370 100%); }

    /* ── Safe areas ── */
    .safe-top    { padding-top:    env(safe-area-inset-top,    0px); }
    .safe-bottom { padding-bottom: env(safe-area-inset-bottom, 0px); }

    /* ── Status badges - pílula moderna (paleta Previne) ── */
    .badge-pendente     { background:#fff8e1; color:#c49000;  border:1.5px solid #f7d56e; font-weight:600; }
    .badge-em_analise   { background:#e6f4fb; color:#004B8D;  border:1.5px solid #b3dcf0; font-weight:600; }
    .badge-aprovado     { background:#e6f7ef; color:#007a3d;  border:1.5px solid #80d4a8; font-weight:600; }
    .badge-rejeitado    { background:#fef2f2; color:#b91c1c;  border:1.5px solid #fecaca; font-weight:600; }
    .badge-devolvido    { background:#fff8e1; color:#c49000;  border:1.5px solid #f7d56e; font-weight:600; }
    .badge-em_tratativa { background:#e6f4fb; color:#0069a8;  border:1.5px solid #b3dcf0; font-weight:600; }
    .badge-concluido    { background:#e6f7ef; color:#005c2e;  border:1.5px solid #80d4a8; font-weight:600; }

    /* ── Priority indicators (paleta Previne) ── */
    .priority-critica { border-left: 3px solid #ef4444 !important; }
    .priority-alta    { border-left: 3px solid #00B2E3 !important; }
    .priority-media   { border-left: 3px solid #FDB913 !important; }
    .priority-baixa   { border-left: 3px solid #009A44 !important; }

    /* ── Card interactions ── */
    .card-hover { transition: transform .18s cubic-bezier(.4,0,.2,1), box-shadow .18s cubic-bezier(.4,0,.2,1); cursor: pointer; }
    .card-hover:active { transform: scale(.978); }

    /* ── Bottom Nav - design moderno ── */
    .bottom-nav {
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 50;
      background: rgba(255,255,255,.96);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border-top: 1px solid rgba(0,0,0,.06);
      padding-bottom: env(safe-area-inset-bottom, 0px);
      box-shadow: 0 -4px 20px rgba(0,0,0,.06);
    }
    .nav-item {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 3px;
      padding: 8px 4px; flex: 1;
      background: none; border: none; cursor: pointer;
      color: #94a3b8; font-size: 10px; font-weight: 500;
      transition: color .2s cubic-bezier(.4,0,.2,1);
      -webkit-tap-highlight-color: transparent;
    }
    .nav-item.active { color: var(--c-primary); }
    .nav-item .nav-icon {
      width: 44px; height: 28px;
      display: flex; align-items: center; justify-content: center;
      border-radius: 14px;
      transition: background .2s cubic-bezier(.4,0,.2,1), transform .15s cubic-bezier(.4,0,.2,1);
    }
    .nav-item.active .nav-icon {
      background: var(--c-primary-l);
      transform: translateY(-1px);
    }
    .nav-item .nav-icon i { font-size: 18px; transition: transform .2s; }
    .nav-item.active .nav-icon i { transform: scale(1.1); }

    /* ── App Header ── */
    .app-header {
      position: sticky; top: 0; z-index: 40;
      background: var(--c-primary);
      background: linear-gradient(135deg, #004B8D 0%, #0086CE 50%, #003370 100%);
      padding-top: env(safe-area-inset-top, 0px);
      box-shadow: 0 2px 16px rgba(0,92,169,.3);
    }
    .app-header::after {
      content: ''; position: absolute; bottom: -1px; left: 0; right: 0;
      height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.15), transparent);
    }

    /* ── Chips/Pills ── */
    .chip {
      display: inline-flex; align-items: center; padding: 7px 14px;
      border-radius: 50px; border: 1.5px solid var(--c-border); cursor: pointer;
      transition: all .18s cubic-bezier(.4,0,.2,1); user-select: none; font-size: 13px;
      background: var(--c-white); font-weight: 500;
    }
    .chip:active { transform: scale(.95); }
    .chip.selected {
      border-color: var(--c-primary); background: var(--c-primary-l);
      color: var(--c-primary); font-weight: 600;
      box-shadow: 0 0 0 3px rgba(0,92,169,.1);
    }

    /* ── Modals ── */
    .modal-overlay {
      position: fixed; inset: 0;
      background: rgba(15,23,42,.6);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 200; display: flex; align-items: flex-end;
    }
    .modal-content {
      background: var(--c-white); border-radius: 28px 28px 0 0;
      width: 100%; max-height: 92vh; overflow-y: auto;
      animation: _slideUp .3s cubic-bezier(.4,0,.2,1);
      box-shadow: 0 -8px 40px rgba(0,0,0,.16);
    }
    .modal-desktop { align-items: center; }
    .modal-desktop .modal-content {
      border-radius: 20px; max-width: 640px; margin: auto; max-height: 88vh;
    }

    /* ── Timeline ── */
    .timeline-item { position: relative; padding-left: 30px; margin-bottom: 18px; }
    .timeline-item::before {
      content:''; position:absolute; left:9px; top:26px; bottom:-18px;
      width: 2px; background: linear-gradient(to bottom, #e2e8f0, transparent);
    }
    .timeline-item:last-child::before { display: none; }
    .timeline-dot {
      position: absolute; left: 0; top: 8px;
      width: 20px; height: 20px; border-radius: 50%;
      background: var(--c-primary);
      box-shadow: 0 0 0 3px rgba(0,92,169,.15);
    }

    /* ── Forms ── */
    input, select, textarea { font-size: 16px !important; }
    .form-input {
      width: 100%; padding: 13px 16px;
      border: 1.5px solid var(--c-border); border-radius: var(--radius-md);
      font-size: 15px !important; color: var(--c-text); outline: none;
      background: var(--c-white); transition: border-color .18s, box-shadow .18s;
      -webkit-appearance: none; appearance: none;
    }
    .form-input:focus {
      border-color: var(--c-primary);
      box-shadow: 0 0 0 3px rgba(0,92,169,.12);
    }
    .form-label {
      display: block; font-size: 12px; font-weight: 600;
      color: var(--c-muted); margin-bottom: 6px;
      text-transform: uppercase; letter-spacing: .4px;
    }

    /* ── Scrollbar ── */
    ::-webkit-scrollbar { width: 3px; height: 3px; }
    ::-webkit-scrollbar-thumb { background: rgba(0,92,169,.3); border-radius: 2px; }

    /* ── Buttons ── */
    .btn-primary {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 14px 24px; border-radius: var(--radius-md);
      background: linear-gradient(135deg, #004B8D 0%, #003a6e 100%);
      color: #fff; font-size: 15px; font-weight: 700;
      border: none; cursor: pointer; width: 100%;
      box-shadow: 0 4px 16px rgba(0,92,169,.35), 0 1px 3px rgba(0,0,0,.1);
      transition: all .18s cubic-bezier(.4,0,.2,1);
      -webkit-tap-highlight-color: transparent;
    }
    .btn-primary:active { transform: scale(.97); box-shadow: 0 2px 8px rgba(0,92,169,.3); }

    .btn-secondary {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 13px 24px; border-radius: var(--radius-md);
      background: var(--c-white); color: var(--c-primary);
      font-size: 15px; font-weight: 600; border: 1.5px solid rgba(0,92,169,.3);
      cursor: pointer; width: 100%;
      transition: all .18s cubic-bezier(.4,0,.2,1);
    }
    .btn-secondary:active { transform: scale(.97); background: var(--c-primary-l); }

    /* ── Cards ── */
    .card {
      background: var(--c-white); border-radius: var(--radius-lg);
      box-shadow: var(--shadow-sm); border: 1px solid rgba(0,0,0,.05);
      overflow: hidden;
    }
    .card-elevated {
      background: var(--c-white); border-radius: var(--radius-lg);
      box-shadow: var(--shadow-md);
    }

    /* ── Photo preview ── */
    .photo-preview { position: relative; }
    .photo-preview .remove-btn {
      position: absolute; top: -8px; right: -8px; background: #ef4444;
      color: #fff; border-radius: 50%; width: 26px; height: 26px;
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; cursor: pointer; border: none;
      box-shadow: 0 2px 8px rgba(239,68,68,.4);
    }

    /* ── Step indicators ── */
    .step-active  { background: var(--c-primary); color: #fff; box-shadow: 0 4px 12px rgba(0,92,169,.4); }
    .step-done    { background: #009A44; color: #fff; }
    .step-pending { background: var(--c-border); color: #94a3b8; }

    /* ── Page loading ── */
    .page-loading { display: flex; justify-content: center; padding: 48px 0; }
    .page-spinner {
      width: 36px; height: 36px;
      border: 3px solid rgba(0,92,169,.15);
      border-top-color: var(--c-primary); border-radius: 50%;
      animation: _spin .8s linear infinite;
    }

    /* ── Skeleton shimmer ── */
    .skeleton {
      background: linear-gradient(90deg, #f0f4f8 25%, #e2e8f0 50%, #f0f4f8 75%);
      background-size: 400px 100%;
      animation: _shimmer 1.4s infinite linear;
      border-radius: 8px;
    }

    .u-hidden    { display: none !important; }
    .u-invisible { visibility: hidden; }

    /* ═══════════════════════════════════════════════════════════════
       MODO DESKTOP - ativado pela classe  body.layout-desktop
       O app exibe como "phone frame" centralizado, fundo gradiente azul.
       Colaboradores: padrão = mobile.  Admin/EHS/Gestor: padrão = desktop.
       O usuário pode alternar a qualquer momento via botão no header.
    ═══════════════════════════════════════════════════════════════ */
    body.layout-desktop {
      background: linear-gradient(150deg, #001020 0%, #002147 45%, #004B8D 100%);
      min-height: 100vh;
      display: flex;
      align-items: flex-start;
      justify-content: center;
    }
    body.layout-desktop #app {
      width: 100%;
      max-width: 500px;
      min-height: 100vh;
      background: var(--c-surface);
      position: relative;
      box-shadow:
        0 0 0 1px rgba(255,255,255,.07),
        0 32px 96px rgba(0,0,0,.55),
        0 8px 24px rgba(0,0,0,.3);
    }
    body.layout-desktop .app-header {
      position: sticky;
      top: 0;
    }
    body.layout-desktop .bottom-nav {
      position: fixed;
      bottom: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 100%;
      max-width: 500px;
    }
    body.layout-desktop #toast-container {
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      bottom: 88px;
      width: 460px;
    }
    body.layout-desktop .safe-top    { padding-top:    0; }
    body.layout-desktop .safe-bottom { padding-bottom: 0; }
    body.layout-desktop input,
    body.layout-desktop select,
    body.layout-desktop textarea { font-size: 15px !important; }

    /* ── Botão de alternância de layout - pill no header, sempre visível ── */
    #layout-toggle-btn {
      display: flex;
      align-items: center;
      gap: 5px;
    }
  </style>

</head>
<body>
  <!-- Boot screen: CSS 100% inline, nao depende de nenhum CDN -->
  <div id="boot-screen">
    <div class="boot-logo" style="padding:18px 28px 14px;">
      <svg viewBox="0 0 100 46" xmlns="http://www.w3.org/2000/svg" style="width:auto;height:72px;display:block;">
        <defs>
          <linearGradient id="bYG" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stop-color="#F7B519"/>
            <stop offset="100%" stop-color="#009A44"/>
          </linearGradient>
          <linearGradient id="bB" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stop-color="#0086CE"/>
            <stop offset="100%" stop-color="#004B8D"/>
          </linearGradient>
        </defs>
        <path d="M38 2 C52 0, 70 0, 82 7 C90 12, 88 20, 78 22"
              fill="none" stroke="url(#bYG)" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M20 14 C32 9, 50 7, 66 10 C80 13, 90 18, 100 10"
              fill="none" stroke="url(#bB)" stroke-width="3" stroke-linecap="round"/>
        <text x="0" y="44" font-family="Arial Black, Arial, sans-serif"
              font-size="32" font-weight="900" font-style="italic"
              fill="#004B8D" letter-spacing="-1">Previne</text>
      </svg>
    </div>
    <div class="boot-ring"></div>
    <div class="boot-label">Carregando sistema Previneprevine...</div>
  </div>

  <!-- App root -->
  <div id="app" class="app-hidden"></div>

  <!-- Toast container -->
  <div id="toast-container"></div>

  <!-- Captura erros ANTES do app.js para debug -->
  <script>
    window.__errors = [];
    window.onerror = function(msg, src, line, col, err) {
      window.__errors.push({msg, src, line, col, stack: err && err.stack});
      // Mostrar erro no boot-screen para diagnostico
      var lbl = document.getElementById('boot-label') || document.querySelector('.boot-label');
      if (lbl) lbl.textContent = 'ERRO JS: ' + msg + ' L' + line;
      return false;
    };
    window.addEventListener('unhandledrejection', function(e) {
      window.__errors.push({msg: 'UnhandledPromise: ' + e.reason, stack: e.reason && e.reason.stack});
    });
  </script>

  <!-- app.js - CSS inline no login, Tailwind ja carregado no head -->
  <script src="/static/app.js"></script>
</body>
</html>`
}

export default app
