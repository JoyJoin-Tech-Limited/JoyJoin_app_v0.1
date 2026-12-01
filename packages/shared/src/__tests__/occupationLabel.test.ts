import { describe, it, expect } from 'vitest';
import { resolveOccupationDisplayLabel } from '../occupations';

/**
 * 入场卡职业行的唯一回退链：canonical display name → 用户原话 → ''。
 *
 * 这张表锁住三件曾经同时出错的事：
 * 1. `occupationId` 存的是用户原话时，不能因为查不到目录 id 就返回空；
 * 2. 空职业不能靠行业顶替（行业由调用方单独渲染）；
 * 3. workMode 前缀只在 canonical 命中时生效，原话不能凭空加上「创业中 ·」。
 */
describe('resolveOccupationDisplayLabel', () => {
  const cases: Array<{
    label: string;
    input: Parameters<typeof resolveOccupationDisplayLabel>[0];
    expected: string;
  }> = [
    {
      label: 'canonical 命中：投行(IBD)',
      input: {
        standardizedOccupationId: 'investment_banker',
        occupationId: '投行',
        workMode: 'employee',
        showWorkMode: true,
      },
      expected: '投行(IBD)',
    },
    {
      label: '无 canonical，原话回退',
      input: { standardizedOccupationId: null, occupationId: '剧本杀 DM' },
      expected: '剧本杀 DM',
    },
    {
      label: '原话带空白，trim 后返回',
      input: { occupationId: '  独立摄影师  ' },
      expected: '独立摄影师',
    },
    {
      label: '全空返回空串（调用方负责「职业待补充」）',
      input: { standardizedOccupationId: null, occupationId: null },
      expected: '',
    },
    {
      label: '学生身份沿用学生展示',
      input: {
        standardizedOccupationId: 'student_grad',
        occupationId: '在读研究生',
        workMode: 'student',
        showWorkMode: true,
      },
      expected: '学生',
    },
    {
      label: '创业前缀只在 canonical 命中时拼接',
      input: {
        standardizedOccupationId: 'investment_banker',
        workMode: 'founder',
        showWorkMode: true,
      },
      expected: '创业中 · 投行(IBD)',
    },
    {
      label: '原话 + workMode 不加前缀（避免编造身份）',
      input: { occupationId: '投行', workMode: 'founder', showWorkMode: true },
      expected: '投行',
    },
    {
      label: 'canonical 失效时退回原话',
      input: { standardizedOccupationId: 'not_a_real_id', occupationId: '投行' },
      expected: '投行',
    },
  ];

  it.each(cases)('$label', ({ input, expected }) => {
    expect(resolveOccupationDisplayLabel(input)).toBe(expected);
  });

  it('未传 occupationId 时不返回 undefined', () => {
    expect(resolveOccupationDisplayLabel({})).toBe('');
  });
});
