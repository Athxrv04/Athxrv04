import { mulberry32 } from './palette.mjs';

export function getSampleData(username) {
  const rng = mulberry32(4042026);
  const weeks = [];
  const baseDate = new Date('2025-12-21T00:00:00Z');
  let totalContributions = 0;

  // Create 52 weeks (364 days), with a deterministic 18-day longest streak in weeks 26..28
  for (let w = 0; w < 52; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const idx = w * 7 + d;
      const date = new Date(baseDate.getTime() + idx * 86400000).toISOString().slice(0, 10);

      let count = 0;
      if (idx >= 184 && idx <= 201) {
        // 18-day longest streak
        count = 2 + Math.floor(rng() * 7);
      } else if (idx >= 359 && idx <= 363) {
        // 5-day current streak
        count = 1 + Math.floor(rng() * 5);
      } else if (rng() > 0.42) {
        count = 1 + Math.floor(rng() * 6);
      }

      totalContributions += count;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4;
      days.push({ date, count, level });
    }
    weeks.push({ days });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 37,
      repos: 19,
      followers: 24
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', size: 420000, percentage: 42 },
      { name: 'Python', color: '#3572A5', size: 260000, percentage: 26 },
      { name: 'JavaScript', color: '#F1E05A', size: 170000, percentage: 17 },
      { name: 'C', color: '#555555', size: 90000, percentage: 9 },
      { name: 'CSS', color: '#563D7C', size: 60000, percentage: 6 }
    ],
    calendar: {
      totalContributions,
      weeks,
      streaks: {
        current: { count: 5, start: '2026-12-15', end: '2026-12-19' },
        longest: { count: 18, start: '2026-06-23', end: '2026-07-10' }
      }
    }
  };
}
