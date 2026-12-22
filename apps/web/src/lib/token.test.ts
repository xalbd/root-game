import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { parsePath, readCode } from './router.ts';
import {
  captureToken,
  forgetPending,
  forgetToken,
  loadPending,
  loadToken,
  personalLink,
  promotePending,
  rejectToken,
  savePending,
  saveToken,
  tokenInFragment,
} from './token.ts';

const CODE = 'BCDFGH';
beforeEach(() => {
  rejectToken(CODE, loadToken(CODE));
  forgetPending(CODE, loadPending(CODE));
  history.replaceState(null, '', '/');
});
afterEach(() => vi.restoreAllMocks());

describe('personal links', () => {
  test('opening one stores the token and clears the address bar', () => {
    const { length } = history;
    history.replaceState(null, '', `/r/${CODE}#t=se%2Bcret`);
    expect(captureToken(CODE)).toBe(true);
    expect(loadToken(CODE)).toBe('se+cret');
    expect(location.href).toBe(`${location.origin}/r/${CODE}`);
    expect(history.length).toBe(length);
  });
  test('survive a round trip', () => {
    const link = new URL(personalLink(CODE, 'a+b/c&d=='));
    expect(link.pathname + link.search).toBe(`/r/${CODE}`);
    expect(tokenInFragment(link.hash)).toBe('a+b/c&d==');
  });
  test('a room link leaves everything alone', () => {
    history.replaceState(null, '', `/r/${CODE}`);
    expect(captureToken(CODE)).toBe(false);
    expect(loadToken(CODE)).toBeNull();
  });
  test('nonsense after the # is ignored', () => {
    expect(tokenInFragment('')).toBeNull();
    expect(tokenInFragment('#top')).toBeNull();
    expect(tokenInFragment(`#t=${'x'.repeat(101)}`)).toBeNull();
  });
});

describe('stored tokens', () => {
  test('belong to one room', () => {
    saveToken(CODE, 'mine');
    expect(loadToken('XXXXXX')).toBeNull();
  });
  test('a broken link does not cost you your seat', () => {
    saveToken(CODE, 'good');
    history.replaceState(null, '', `/r/${CODE}#t=broken`);
    captureToken(CODE);
    expect(loadToken(CODE)).toBe('broken');
    rejectToken(CODE, loadToken(CODE));
    expect(loadToken(CODE)).toBe('good');
    rejectToken(CODE, loadToken(CODE));
    expect(loadToken(CODE)).toBeNull();
  });
  test('a newer token from another tab is left alone', () => {
    saveToken(CODE, 'old');
    localStorage.setItem(`root:token:${CODE}`, 'new');
    rejectToken(CODE, 'old');
    forgetToken(CODE, 'old');
    expect(loadToken(CODE)).toBe('new');
  });
  test('work for this tab when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    saveToken(CODE, 'kept');
    expect(loadToken(CODE)).toBe('kept');
  });
});

describe('pending tokens', () => {
  test('are kept apart, and become the token once somebody agrees', () => {
    savePending(CODE, 'new');
    expect(loadToken(CODE)).toBeNull();
    promotePending(CODE, 'new');
    expect([loadToken(CODE), loadPending(CODE)]).toEqual(['new', null]);
    promotePending(CODE, 'new'); // another tab hears of it too
    expect(loadToken(CODE)).toBe('new');
  });
  test('never replace a token that may still work', () => {
    saveToken(CODE, 'mine');
    savePending(CODE, 'new');
    promotePending(CODE, 'new');
    expect([loadToken(CODE), loadPending(CODE)]).toEqual(['mine', 'new']);
  });
});

describe('addresses', () => {
  test.each([
    ['/', { page: 'home' }],
    ['/r/BCDFGH', { page: 'room', code: 'BCDFGH' }],
    ['/r/bcdfgh/', { page: 'room', code: 'BCDFGH' }],
    ['/r/ABCDEF', { page: 'missing' }],
    ['/r/BCDFGH/more', { page: 'missing' }],
    ['/other', { page: 'missing' }],
  ])('%s', (path, route) => {
    expect(parsePath(path)).toEqual(route);
  });
  test.each([
    [' bcd fgh ', 'BCDFGH'],
    ['https://example.com/r/BCDFGH', 'BCDFGH'],
    ['BCDFG', null],
    ['', null],
  ])('typing %j', (input, code) => {
    expect(readCode(input)).toBe(code);
  });
});
