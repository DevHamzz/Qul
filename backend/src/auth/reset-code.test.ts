import assert from 'node:assert/strict';
import { generateCode, hashCode, hashesEqual } from './reset-code.ts';
const c = generateCode();
assert.match(c, /^[A-HJKMNP-Z2-9]{8}$/);
assert.ok(hashesEqual(hashCode('u1', c), hashCode('u1', c.toLowerCase().replace(/(.{4})/, '$1-'))));  // case and dashes ignored
assert.ok(!hashesEqual(hashCode('u1', c), hashCode('u2', c)));                                          // bound to the user
assert.notEqual(generateCode(), generateCode());
console.log('reset-code tests passed');
