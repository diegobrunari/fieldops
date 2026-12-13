import { escapeLike, parseOrderNumber } from './search';

describe('search helpers', () => {
  it('parseOrderNumber aceita só formatos de número de OS que cabem em int4', () => {
    expect(parseOrderNumber('42')).toBe(42);
    expect(parseOrderNumber('OS-000123')).toBe(123);
    expect(parseOrderNumber('os123')).toBe(123);
    expect(parseOrderNumber('(11) 99999-9999')).toBeNull();
    expect(parseOrderNumber('11999999999')).toBeNull();
    expect(parseOrderNumber('ar-condicionado')).toBeNull();
  });

  it('escapeLike neutraliza curingas do LIKE', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('c:\\x')).toBe('c:\\\\x');
  });
});
