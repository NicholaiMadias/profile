import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL(p,import.meta.url),'utf8');
test('LMS supports optional Google and Firebase password authentication',()=>{const s=read('../components/MD102Course.tsx');for(const method of ['signInWithEmailAndPassword','createUserWithEmailAndPassword','sendPasswordResetEmail','signInWithPopup']) assert.ok(s.includes('await '+method+'('));assert.ok(s.includes('Guest access remains available'));assert.ok(s.includes('autoComplete={authMode'));});
test('extension routes credentials to hosted LMS',()=>{const p=read('../nexus-public/extension/panel.html');assert.ok(p.includes('https://nicholai.online/academy/md-102#sign-in'));assert.ok(p.includes('The extension does not access LMS credentials'));});
