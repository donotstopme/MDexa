// Deja la compilación de un solo archivo con el nombre que se publica: dist-html/mdexa.html
import { renameSync } from 'node:fs';
renameSync(new URL('../dist-html/index.html', import.meta.url), new URL('../dist-html/mdexa.html', import.meta.url));
