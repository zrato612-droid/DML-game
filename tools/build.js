/* Monta public/index.html (um arquivo só) a partir de shared/ e client/. Uso: node tools/build.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const SHARED = ['data', 'maps', 'world', 'bots', 'match'].map(n => `shared/${n}.js`);
const CLIENT = ['gfx', 'icons', 'world3d', 'guns', 'chars', 'viewmodel', 'fx', 'audio', 'music', 'fb', 'fbnet', 'net', 'art', 'social', 'game', 'controls', 'hud', 'ui', 'screens', 'royale', 'settings', 'main'].map(n => `client/js/${n}.js`);

const script = ["'use strict';", ...[...SHARED, ...CLIENT].map(f => `/* ===== ${f} ===== */\n` + read(f).replace(/^\s*'use strict';\s*$/m, '').replace(/<\/script/gi, '<\\/script'))].join('\n');

/* verifica a sintaxe do pacote todo: pega nomes repetidos entre arquivos, que o navegador rejeitaria */
const tmp = path.join(require('os').tmpdir(), 'dml-bundle-check.js');
fs.writeFileSync(tmp, script);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }) }
catch (e) { console.error(String(e.stderr || e)); process.exit(1) }

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#080b0e">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="screen-orientation" content="landscape">
<meta name="x5-orientation" content="landscape">
<meta name="full-screen" content="yes">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-192.png">
<title>DML: CROSSFIRE</title>
<style>
${read('client/css/style.css')}
${read('client/css/screens.css')}
#csTop{--banner:url(data:image/png;base64,${fs.readFileSync(path.join(root, 'client/img-banner.png')).toString('base64')})}
</style>
</head>
<body>
${read('client/js/body.html')}
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js" onerror="this.onerror=null;document.write('<script src=&quot;vendor/three.min.js&quot;><\\/script>')"></script>
<script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js" async></script>
<script>
${script}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'public', 'index.html'), html);
/* arquivos estáticos (manifesto do app e ícones) vão junto para public/ */
(function copy(from, to) { fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from, { withFileTypes: true })) f.isDirectory() ? copy(path.join(from, f.name), path.join(to, f.name)) : fs.copyFileSync(path.join(from, f.name), path.join(to, f.name)) })(path.join(root, 'client', 'static'), path.join(root, 'public'));
console.log(`public/index.html: ${(html.length / 1024).toFixed(0)} KB`);
