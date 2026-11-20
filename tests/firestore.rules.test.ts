import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: 'designer-rules-test',
        firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    });
});
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async ctx => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'tasks/t1'), { title: 'x' });
        await setDoc(doc(db, 'admins/boss@digitalmojo.in'), { email: 'boss@digitalmojo.in' });
    });
});

const as = (email: string, verified = true) => env.authenticatedContext(email.split('@')[0], { email, email_verified: verified }).firestore();

describe('company members', () => {
    it('can read and write day-to-day data', async () => {
        const db = as('sam@digitalmojo.in');
        await assertSucceeds(getDoc(doc(db, 'tasks/t1')));
        await assertSucceeds(setDoc(doc(db, 'tasks/t2'), { title: 'y' }));
        await assertSucceeds(setDoc(doc(db, 'counts/c1'), { count: 1 }));
    });
    it('are case-insensitive on the email', async () => {
        await assertSucceeds(getDoc(doc(as('Sam@DigitalMojo.IN'), 'tasks/t1')));
    });
    it('cannot write admin-only collections', async () => {
        const db = as('sam@digitalmojo.in');
        await assertFails(setDoc(doc(db, 'admins/sam@digitalmojo.in'), { email: 'sam@digitalmojo.in' }));
        await assertFails(setDoc(doc(db, 'designers/d1'), { name: 'x' }));
        await assertFails(setDoc(doc(db, 'quotas/q1'), { targets: {} }));
    });
    it('can only write their own users doc', async () => {
        const db = as('sam@digitalmojo.in');
        await assertSucceeds(setDoc(doc(db, 'users/sam'), { kind: 'manager' }));
        await assertFails(setDoc(doc(db, 'users/someone-else'), { kind: 'manager' }));
    });
    it('can also be a confirmed gmail.com account', async () => {
        const db = as('sam@gmail.com');
        await assertSucceeds(getDoc(doc(db, 'tasks/t1')));
        await assertSucceeds(setDoc(doc(db, 'tasks/t2'), { title: 'y' }));
        await assertFails(setDoc(doc(db, 'designers/d1'), { name: 'x' }));
    });
    it('cannot touch unknown collections', async () => {
        await assertFails(setDoc(doc(as('sam@digitalmojo.in'), 'secrets/s1'), { a: 1 }));
    });
});

describe('admins', () => {
    it('main admin can manage admins and designers', async () => {
        const db = as('abiram@digitalmojo.in');
        await assertSucceeds(setDoc(doc(db, 'designers/d1'), { name: 'x' }));
        await assertSucceeds(setDoc(doc(db, 'admins/new@digitalmojo.in'), { email: 'new@digitalmojo.in' }));
    });
    it('listed admin can write quotas', async () => {
        await assertSucceeds(setDoc(doc(as('boss@digitalmojo.in'), 'quotas/q1'), { targets: {} }));
    });
    it('main admin email without a confirmed email is refused', async () => {
        await assertFails(setDoc(doc(as('abiram@digitalmojo.in', false), 'designers/d1'), { name: 'x' }));
    });
});

describe('outsiders', () => {
    it('signed-out users get nothing', async () => {
        const db = env.unauthenticatedContext().firestore();
        await assertFails(getDoc(doc(db, 'tasks/t1')));
        await assertFails(setDoc(doc(db, 'tasks/t3'), { title: 'z' }));
    });
    it('a non-company account is refused everywhere', async () => {
        const db = as('mallory@outlook.com');
        await assertFails(getDoc(doc(db, 'tasks/t1')));
        await assertFails(setDoc(doc(db, 'tasks/t3'), { title: 'z' }));
        await assertFails(getDoc(doc(db, 'users/x')));
        await assertFails(getDoc(doc(db, 'admins/boss@digitalmojo.in')));
        await assertFails(setDoc(doc(db, 'users/mallory'), { kind: 'manager' }));
    });
    it('an unconfirmed company address (anyone can register it) is refused', async () => {
        const db = as('sam@digitalmojo.in', false);
        await assertFails(getDoc(doc(db, 'tasks/t1')));
        await assertFails(setDoc(doc(db, 'tasks/t3'), { title: 'z' }));
    });
    it('an unconfirmed gmail address is refused', async () => {
        await assertFails(getDoc(doc(as('sam@gmail.com', false), 'tasks/t1')));
    });
    it('a look-alike domain is refused', async () => {
        const db = as('sam@digitalmojo.in.evil.com');
        await assertFails(getDoc(doc(db, 'tasks/t1')));
        await assertFails(getDoc(doc(as('sam@evildigitalmojo.in'), 'tasks/t1')));
        await assertFails(getDoc(doc(as('sam@gmail.com.evil.com'), 'tasks/t1')));
        await assertFails(getDoc(doc(as('sam@notgmail.com'), 'tasks/t1')));
    });
});
