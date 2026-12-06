// No dependencies. Compile the exact same rules as the standalone HTML.
const fs = require('node:fs');
const path = require('node:path');
const file = name => path.join(__dirname, name);
const read = name => fs.readFileSync(file(name), 'utf8');
const config = JSON.parse(read('wrangler.template.json'));
const previous = fs.existsSync(file('wrangler.local.json')) ? JSON.parse(read('wrangler.local.json')) : null;
const uuid = process.argv[2] || previous?.d1_databases?.[0]?.database_id;
if (!uuid || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(uuid)) {
  throw Error('Run node build.cjs <D1 database UUID>. Use 00000000-0000-4000-8000-000000000000 only for local testing.');
}
config.d1_databases[0].database_id = uuid;
const bundle = read('rules.js') + '\n;\n' + read('worker.js') + '\n';
fs.writeFileSync(file('worker.bundle.mjs'), bundle);
fs.writeFileSync(file('wrangler.local.json'), JSON.stringify(config,null,2)+'\n');
console.log('Built worker.bundle.mjs and wrangler.local.json. No network actions taken.');
