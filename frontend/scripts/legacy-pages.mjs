import { copyFileSync } from 'node:fs';
for (const page of ['login', 'register', 'products', 'orders']) copyFileSync('dist/index.html', 'dist/'+page+'.html');
