#!/usr/bin/env node
/**
 * seed-gathering-room-fixture.mjs — 集结房间 QA fixture（可重跑）
 *
 * 造一桌"可进入"的已排桌局：pool + blind_box_event + group + 6 条 registration
 * + 一组刻意混合的 attendance，覆盖房间的全部渲染态：
 *
 *   confirmed ×2  → 到场头像
 *   late      ×1  → 到场 + 迟到标记
 *   (无行)     ×2  → pending，渲染为座位上的灰阶缺席剪影
 *   absent    ×1  → 显式缺席
 *
 * 计数口径以 `lib/gatheringRoomAttendance.ts` 为准：confirmedCount 3 / arrivingLate 1 / total 6。
 *
 * 日期是**滚动的**（now + 2 天 19:00，报名截止 = 场次前 26h，满足 `lib/poolScheduleRules.ts`），
 * 重跑即把 fixture 推到未来，不会像固定日期那样两天后烂成"结束的夜晚"。
 *
 * 用法：
 *   node apps/server/scripts/seed-gathering-room-fixture.mjs                # 直连 DATABASE_URL
 *   node --env-file=.env apps/server/scripts/seed-gathering-room-fixture.mjs # 本地 dev
 *   node apps/server/scripts/seed-gathering-room-fixture.mjs --print | \
 *     ssh -i "$PEM" root@host "docker exec -i postgres-staging psql -U joyjoin -d joyjoin_staging -v ON_ERROR_STOP=1"
 *   node apps/server/scripts/seed-gathering-room-fixture.mjs --clean        # 只删 fixture 自身
 *   node apps/server/scripts/seed-gathering-room-fixture.mjs --rename-seats # 把桌位改成真人名
 *   ... --rename-seats --print | ssh ...                                    # 产 SQL 走 psql
 *
 * 注意（踩过的坑）：`event_pools.price` 是 integer；`event_attendance.intent` 是数组列。
 * 两者都不要塞空字符串。
 *
 * `--rename-seats` 会把 fixture 里那五个测试号改成像人的名字（苏晚/江野/陈默/林小满/周知夏），
 * 避免房间里出现「萤火虫」「小溪」这种一眼假的花名。**1 号桌位默认不改名**：那通常是
 * 操作者自己的账号，房间应该显示他真正会看到的样子。要改就设 SEED_NAME_1。
 */

const ID = {
  pool: 'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f60',
  group: 'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f61',
  blindBox: 'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f62',
  regs: [
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f63',
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f64',
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f65',
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f66',
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f67',
    'c0a1b2c3-d4e5-4f60-8a71-9b2c3d4e5f68',
  ],
};

/** 可覆盖：SEED_MEMBER_<n> 环境变量替换某一桌位的 user_id。 */
const SEATS = [
  { user: process.env.SEED_MEMBER_1 ?? 'ea5b10a9-8f9b-44e4-a4a5-e8337f29fc72', score: 88, attendance: 'confirmed' },
  { user: process.env.SEED_MEMBER_2 ?? '085a8395-4b5c-4a93-a675-d332497aa7ab', score: 85, attendance: 'late' },
  { user: process.env.SEED_MEMBER_3 ?? '4fdf2101-2ca0-4fbb-9c02-fd3a9d7f2738', score: 83, attendance: 'confirmed' },
  { user: process.env.SEED_MEMBER_4 ?? 'e97e4c7f-51c6-4b2a-98d6-077d1a8d2d91', score: 82, attendance: null },
  { user: process.env.SEED_MEMBER_5 ?? 'a346b486-b58f-484a-9a0f-6bc8d9a405a2', score: 80, attendance: null },
  { user: process.env.SEED_MEMBER_6 ?? '2cdf81c1-74de-49eb-bc8f-367016ccc95e', score: 79, attendance: 'absent' },
];

const CREATED_BY = process.env.SEED_CREATED_BY ?? '1b401eba-18c4-45fc-9324-a45dea2b1c3e';

/**
 * `--rename-seats` 用的显示名。1 号位默认不填 —— 那通常是操作者自己的账号，
 * 留空才能在房间里看到「我自己」的真实状态；SEED_NAME_1 可显式覆盖。
 */
const SEAT_NAMES = [
  process.env.SEED_NAME_1 ?? null,
  process.env.SEED_NAME_2 ?? '江野',
  process.env.SEED_NAME_3 ?? '苏晚',
  process.env.SEED_NAME_4 ?? '陈默',
  process.env.SEED_NAME_5 ?? '林小满',
  process.env.SEED_NAME_6 ?? '周知夏',
];

/** now + 2 天，19:00（设备本地时区，CST）。 */
function eventStart() {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  d.setHours(19, 0, 0, 0);
  return d;
}

// `date_time` is a naive timestamp — format in local time, never via toISOString()
// (19:00 CST would become 11:00 UTC and the room would show the wrong hour).
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
  `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

function buildSql() {
  const start = eventStart();
  const deadline = new Date(start.getTime() - 26 * 3600 * 1000);

  const regs = SEATS.map(
    (s, i) => `  (${q(ID.regs[i])}, ${q(ID.pool)}, ${q(s.user)}, 'matched', ${q(ID.group)}, ${s.score}, now(), now(), now())`,
  ).join(',\n');

  const attended = SEATS.filter((s) => s.attendance);
  const att = attended
    .map(
      (s) =>
        `  (NULL, ${q(ID.blindBox)}, ${q(s.user)}, ${q(s.attendance === 'absent' ? 'absent' : 'attending')}, ${q(s.attendance)}, now())`,
    )
    .join(',\n');

  return `\\pset pager off
BEGIN;

INSERT INTO event_pools (
  id, title, description, event_type, city, district,
  date_time, registration_deadline, preference_lock_at,
  status, is_test_pool, min_group_size, max_group_size,
  target_groups, total_registrations, successful_matches,
  created_by, created_at, updated_at, matched_at
) VALUES (
  ${q(ID.pool)}, '集结房间测试局', 'QA seed: 验证集结房间 presence / 缺席剪影 / poke',
  '饭局', '深圳', '南山区',
  ${q(fmt(start))}, ${q(fmt(deadline))}, ${q(fmt(deadline))},
  'matched', true, 3, 6,
  1, 6, 1,
  ${q(CREATED_BY)}, now(), now(), now()
)
ON CONFLICT (id) DO UPDATE SET
  date_time = EXCLUDED.date_time,
  registration_deadline = EXCLUDED.registration_deadline,
  preference_lock_at = EXCLUDED.preference_lock_at,
  status = EXCLUDED.status,
  matched_at = EXCLUDED.matched_at,
  updated_at = now();

INSERT INTO blind_box_events (
  id, user_id, title, event_type, city, district, date_time,
  budget_tier, total_participants, pool_id, created_at, updated_at
) VALUES (
  ${q(ID.blindBox)}, ${q(SEATS[0].user)}, '集结房间测试局', '饭局', '深圳', '南山区', ${q(fmt(start))},
  '', 6, ${q(ID.pool)}, now(), now()
)
ON CONFLICT (id) DO UPDATE SET
  date_time = EXCLUDED.date_time,
  user_id = EXCLUDED.user_id,
  updated_at = now();

INSERT INTO event_pool_groups (
  id, pool_id, group_number, member_count, formed_member_count,
  status, final_date_time, blind_box_event_id,
  venue_assignment_status, venue_name, venue_address,
  theme, subtitle, vibe, theme_emoji, overall_score, avg_chemistry_score,
  created_at, updated_at
) VALUES (
  ${q(ID.group)}, ${q(ID.pool)}, 1, 6, 6,
  'matched', ${q(fmt(start))}, ${q(ID.blindBox)},
  'assigned', '南山测试餐厅', '深圳市南山区科苑路 15 号',
  '冬夜暖锅', '六个还没见过的人，一桌热汤', 'warm', '🍲', 86, 84,
  now(), now()
)
ON CONFLICT (id) DO UPDATE SET
  final_date_time = EXCLUDED.final_date_time,
  blind_box_event_id = EXCLUDED.blind_box_event_id,
  member_count = EXCLUDED.member_count,
  formed_member_count = EXCLUDED.formed_member_count,
  updated_at = now();

INSERT INTO event_pool_registrations (
  id, pool_id, user_id, match_status, assigned_group_id,
  match_score, registered_at, updated_at, revealed_at
) VALUES
${regs}
ON CONFLICT (id) DO UPDATE SET
  user_id = EXCLUDED.user_id,
  assigned_group_id = EXCLUDED.assigned_group_id,
  match_status = EXCLUDED.match_status,
  revealed_at = EXCLUDED.revealed_at,
  updated_at = now();

-- 清掉 fixture 里不该有记录的人，保证 (无行 == pending) 这一态可复现
DELETE FROM event_attendance
 WHERE blind_box_event_id = ${q(ID.blindBox)}
   AND user_id NOT IN (${attended.map((s) => q(s.user)).join(', ')});

INSERT INTO event_attendance (event_id, blind_box_event_id, user_id, status, attendance_status, joined_at)
VALUES
${att}
ON CONFLICT (blind_box_event_id, user_id) WHERE blind_box_event_id IS NOT NULL
DO UPDATE SET attendance_status = EXCLUDED.attendance_status,
              status            = EXCLUDED.status;

COMMIT;

SELECT u.display_name,
       coalesce(u.primary_archetype, u.archetype) AS archetype,
       coalesce(a.attendance_status, 'pending')   AS attendance
  FROM event_pool_registrations r
  JOIN users u ON u.id = r.user_id
  LEFT JOIN event_attendance a
         ON a.blind_box_event_id = ${q(ID.blindBox)}
        AND a.user_id = r.user_id
 WHERE r.assigned_group_id = ${q(ID.group)}
 ORDER BY r.match_score DESC;
`;
}

const CLEAN_SQL = `BEGIN;
DELETE FROM event_attendance WHERE blind_box_event_id = ${q(ID.blindBox)};
DELETE FROM event_pool_registrations WHERE pool_id = ${q(ID.pool)};
DELETE FROM event_pool_groups WHERE id = ${q(ID.group)};
DELETE FROM blind_box_events WHERE id = ${q(ID.blindBox)};
DELETE FROM event_pools WHERE id = ${q(ID.pool)};
COMMIT;
`;

/**
 * 把 fixture 的花名换成真人名。只改 display_name，座位与 attendance 一律不动 ——
 * 这两样是房间渲染态的契约，改名不该顺手把它们重置了。
 */
function buildRenameSql() {
  const updates = SEATS.map((s, i) => ({ user: s.user, name: SEAT_NAMES[i] }))
    .filter((x) => x.name)
    .map(
      (x) =>
        `UPDATE users SET display_name = ${q(x.name)}, updated_at = now() WHERE id = ${q(x.user)};`,
    )
    .join('\n');

  return `\\pset pager off
BEGIN;
${updates}
COMMIT;

SELECT u.display_name,
       coalesce(u.primary_archetype, u.archetype) AS archetype,
       coalesce(a.attendance_status, 'pending')   AS attendance
  FROM event_pool_registrations r
  JOIN users u ON u.id = r.user_id
  LEFT JOIN event_attendance a
         ON a.blind_box_event_id = ${q(ID.blindBox)}
        AND a.user_id = r.user_id
 WHERE r.assigned_group_id = ${q(ID.group)}
 ORDER BY r.match_score DESC;
`;
}

const args = process.argv.slice(2);

if (args.includes('--clean')) {
  process.stdout.write(CLEAN_SQL);
  process.exit(0);
}

const sql = args.includes('--rename-seats') ? buildRenameSql() : buildSql();

if (args.includes('--print') || !process.env.DATABASE_URL) {
  if (!args.includes('--print')) {
    console.error('No DATABASE_URL — printing SQL instead.');
  }
  process.stdout.write(sql);
  process.exit(0);
}

const { default: pg } = await import('pg');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query(sql);
  console.log('✓ gathering-room fixture seeded');
} finally {
  await client.end();
}
