// Configurable backend target contract test for duality-ui.
// Verifies VITE_* target normalization and that each service wiring uses the
// expected static env key with its legacy localhost default.
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import path from 'node:path';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${extra}`); }
};

const server = await createServer({
  root: process.cwd(),
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
const { normalizeTarget } = await server.ssrLoadModule('/src/lib/targets.ts');

check('defaults to fallback when env is absent',
  normalizeTarget(undefined, 'http://localhost:3107') === 'http://localhost:3107');
check('honors VITE_* env override',
  normalizeTarget('http://192.168.1.208:4107', 'http://localhost:3107') === 'http://192.168.1.208:4107');
check('trims whitespace and trailing slashes',
  normalizeTarget('  http://192.168.1.208:4101///  ', 'http://localhost:3101') === 'http://192.168.1.208:4101');
check('blank env value falls back',
  normalizeTarget('   ', 'http://localhost:3101') === 'http://localhost:3101');

const assembly = readFileSync(path.join(process.cwd(), 'src/services/AssemblyBackendService.ts'), 'utf8');
const app = readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
const endpoint = readFileSync(path.join(process.cwd(), 'src/lib/endpoint.ts'), 'utf8');

check('AssemblyBackendService wires assembly target env',
  assembly.includes('VITE_ASSEMBLY_SRV_TARGET') && assembly.includes('http://localhost:3107'));
check('AssemblyBackendService wires nebula target env',
  assembly.includes('VITE_NEBULA_SRV_TARGET') && assembly.includes('http://localhost:3101'));
check('AssemblyBackendService wires file-srv target env',
  assembly.includes('VITE_FILE_SRV_URL') && assembly.includes('http://localhost:4042'));
check('App wires tackle target env',
  app.includes('VITE_TACKLE_SRV_TARGET') && app.includes('http://localhost:3410'));
check('App wires event-bus target env',
  app.includes('VITE_EVENT_BUS_URL') && app.includes('http://localhost:3200'));
check('endpoint resolver wires lookup env',
  endpoint.includes('VITE_LOOKUP_URL') && endpoint.includes('http://localhost:8084'));
check('endpoint env target is authoritative over lookup',
  endpoint.includes('VITE_* env target is authoritative'));

await server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
