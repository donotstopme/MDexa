// Escribe en mdexa.html el diccionario inglés de packages/core/src/i18n.ts (entre los marcadores)
const esbuild = require('esbuild'), fs = require('fs');
const R = require('path').resolve(__dirname, '..') + '/';
const { EN } = eval('(function(){const module={exports:{}};' + esbuild.buildSync({ entryPoints: [R + 'packages/core/src/i18n.ts'], bundle: true, format: 'cjs', write: false }).outputFiles[0].text + ';return module.exports})()');
const lineas = Object.entries(EN).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',');
const bloque = '/*EN-INICIO*/\nconst EN = {\n' + lineas.join('\n') + '\n};\n/*EN-FIN*/';
let h = fs.readFileSync(R + 'mdexa.html', 'utf8');
h = h.replace(/\/\*EN-INICIO\*\/[\s\S]*?\/\*EN-FIN\*\//, () => bloque);
fs.writeFileSync(R + 'mdexa.html', h); console.log(Object.keys(EN).length, 'entradas');
