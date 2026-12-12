import { parsePositiveId } from '../../utils/parsePositiveId.js';

test('accepts positive SQLite row identifiers without truncating malformed values', () => {
    expect(parsePositiveId('42')).toBe(42);
    for (const value of ['42x', '1e2', '0x12', '3.1', '-1', '0', ' 42', '9007199254740992', undefined]) {
        expect(parsePositiveId(value)).toBeUndefined();
    }
});
