// Static source audit: literal and finite conditional translation calls, plus dynamic call inventory.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const locales = ['ar', 'en'];
const namespaces = ['common', 'auth', 'patient', 'provider', 'public', 'landing', 'assistant'];
const messages = Object.fromEntries(locales.map(locale => [locale, Object.fromEntries(namespaces.map(ns => [ns, JSON.parse(fs.readFileSync(path.join(root, 'src/messages', locale, `${ns}.json`), 'utf8'))]))]));
const errors = new Set(), dynamic = new Set();
function leaves(obj, prefix = '') {
  // arrays (read with t.raw) are walked like objects, so every string inside them is checked too
  return Object.entries(obj).flatMap(([k, v]) => typeof v === 'object' && v !== null ? leaves(v, `${prefix}${k}.`) : [`${prefix}${k}`]);
}
function get(obj, key) { return key ? key.split('.').reduce((v, k) => v?.[k], obj) : obj; }
for (const locale of locales) {
  for (const key of leaves(messages[locale])) {
    if (typeof get(messages[locale], key) !== 'string' || !get(messages[locale], key).trim()) errors.add(`${locale}: invalid message ${key}`);
    for (const other of locales) if (typeof get(messages[other], key) !== 'string') errors.add(`${other}: parity missing ${key}`);
  }
}
const files = ts.sys.readDirectory(path.join(root, 'src'), ['.js', '.jsx', '.ts', '.tsx']);
const program = ts.createProgram(files, { allowJs: true, jsx: ts.JsxEmit.Preserve, noResolve: true, noLib: true });
const checker = program.getTypeChecker();
function unwrap(n) { while(n && (ts.isAwaitExpression(n) || ts.isParenthesizedExpression(n))) n = n.expression; return n; }
function strings(n) {
  n = unwrap(n);
  if (!n) return null;
  if (ts.isStringLiteralLike(n)) return [n.text];
  if (ts.isConditionalExpression(n)) { const a = strings(n.whenTrue), b = strings(n.whenFalse); return a && b ? [...a, ...b] : null; }
  if (ts.isTemplateExpression(n)) {
    let out = [n.head.text];
    for (const s of n.templateSpans) { const values = strings(s.expression); if (!values) return null; out = out.flatMap(p => values.map(v => p + v + s.literal.text)); }
    return out;
  }
  return null;
}
function translator(decl) {
  if (!decl || !ts.isVariableDeclaration(decl)) return null;
  const init = unwrap(decl.initializer);
  if (!init || !ts.isCallExpression(init) || !ts.isIdentifier(init.expression)) return null;
  if (init.expression.text === 'useText' && decl.getSourceFile().fileName.includes('/features/feedback/')) return ['common.feedback'];
  if (init.expression.text === 'useBookingText') return ['common.booking'];
  if (!['useTranslations', 'getTranslations'].includes(init.expression.text)) return null;
  const arg = init.arguments[0];
  if (!arg) return [''];
  if (ts.isObjectLiteralExpression(arg)) return strings(arg.properties.find(p => p.name?.getText() === 'namespace')?.initializer) || [''];
  return strings(arg);
}
let checked = 0;
for (const sf of program.getSourceFiles()) {
  for (const diagnostic of sf.parseDiagnostics || []) errors.add(`${path.relative(root, sf.fileName)}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
  const loc = n => `${path.relative(root, sf.fileName)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  function visit(n) {
    if (ts.isVariableDeclaration(n)) {
      const spaces = translator(n);
      if (spaces) for (const ns of spaces) for (const locale of locales) if (typeof get(messages[locale], ns) !== 'object') errors.add(`${loc(n)} ${locale}: missing namespace ${ns}`);
    }
    if (ts.isCallExpression(n)) {
      const callee = n.expression;
      const id = ts.isIdentifier(callee) ? callee : ts.isPropertyAccessExpression(callee) && ['rich','markup','raw'].includes(callee.name.text) ? callee.expression : null;
      // t.raw() reads a whole list or group, so any value counts; every other call needs a string
      const raw = ts.isPropertyAccessExpression(callee) && callee.name.text === 'raw';
      const spaces = id && ts.isIdentifier(id) && translator(checker.getSymbolAtLocation(id)?.valueDeclaration);
      if (spaces) {
        const keys = strings(n.arguments[0]);
        if (!keys) dynamic.add(`${loc(n)} ${spaces.join('|')}: ${n.arguments[0]?.getText()}`);
        else for (const ns of spaces) for (const key of keys) {
          const full = ns ? `${ns}.${key}` : key; checked++;
          for (const locale of locales) if (raw ? get(messages[locale], full) === undefined : typeof get(messages[locale], full) !== 'string') errors.add(`${loc(n)} ${locale}: missing ${full}`);
        }
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);
}
console.log(`Checked ${checked} literal/conditional call keys in ${files.length} source files. Dynamic call sites: ${dynamic.size}.`);
console.log([...dynamic].sort().join('\n'));
if (errors.size) { console.error([...errors].sort().join('\n')); process.exitCode = 1; }
else console.log('PASS: message parity, namespace existence and static call keys. Dynamic call sites require separate review.');
