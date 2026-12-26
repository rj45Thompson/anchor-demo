import vm from 'node:vm'; import fs from 'node:fs';
for (const f of process.argv.slice(2)) { try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), {identifier: f}); console.log('parse ok  ', f); } catch (e) { console.log('PARSE ERR ', f, e.message.slice(0, 160)); } }
