import { describe, expect, it, vi } from 'vitest';
import { later, mayReopen } from './again';

describe('用到才下的那几块', () => {
  it('第一次没下到，等一下再要一次', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('404')).mockResolvedValueOnce('有了');
    expect(await later(load, 1)).toBe('有了');
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('下到了就只要一次；两次都没有才算没有', async () => {
    const good = vi.fn().mockResolvedValue(1);
    await later(good, 1);
    expect(good).toHaveBeenCalledTimes(1);
    const bad = vi.fn().mockRejectedValue(new Error('404'));
    await expect(later(bad, 1)).rejects.toThrow('404');
    expect(bad).toHaveBeenCalledTimes(2);
  });
  it('一分钟里最多自己重开一次', () => {
    expect(mayReopen(100_000, null)).toBe(true);
    expect(mayReopen(100_000, '99000')).toBe(false);
    expect(mayReopen(200_000, '99000')).toBe(true);
    // 手机的钟往回拨过、记坏了：照样能重开
    expect(mayReopen(100_000, '900000')).toBe(true);
    expect(mayReopen(100_000, 'x')).toBe(true);
  });
});
