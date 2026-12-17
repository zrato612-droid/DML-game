/* Monta public/index.html (um arquivo só) a partir de shared/ e client/. Uso: node tools/build.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const SHARED = ['data', 'maps', 'world', 'bots', 'match'].map(n => `shared/${n}.js`);
const CLIENT = ['gfx', 'icons', 'world3d', 'guns', 'chars', 'viewmodel', 'fx', 'audio', 'net', 'game', 'controls', 'hud', 'ui', 'main'].map(n => `client/js/${n}.js`);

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
<title>DML: CROSSFIRE</title>
<link rel="manifest" href="/manifest.json">
<style>
${read('client/css/style.css')}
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
console.log(`public/index.html: ${(html.length / 1024).toFixed(0)} KB`);
