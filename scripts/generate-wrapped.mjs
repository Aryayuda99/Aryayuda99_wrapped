import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GH_USERNAME || 'Aryayuda99';
const TOKEN = process.env.GH_TOKEN;
const YEAR = new Date().getFullYear();

// Sesuaikan teks di Hero Card
const DISPLAY_NAME = "Yuda's";
const SUBTITLE = 'Information Systems Student · Web Dev & UI/UX.';

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

if (!TOKEN) {
  console.error('Error: GH_TOKEN environment variable is required.');
  process.exit(1);
}

const query = `
  query($username: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $username) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
              weekday
            }
          }
        }
      }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
        nodes {
          stargazerCount
          languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name color }
            }
          }
        }
      }
    }
  }
`;

async function fetchGitHubData() {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables: {
        username: USERNAME,
        from: `${YEAR}-01-01T00:00:00Z`,
        to: `${YEAR}-12-31T23:59:59Z`,
      },
    }),
  });

  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.user;
}

function computeStats(user) {
  const calendar = user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((w) => w.contributionDays);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Bulanan & Harian
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayFull = ['SUNDAYS', 'MONDAYS', 'TUESDAYS', 'WEDNESDAYS', 'THURSDAYS', 'FRIDAYS', 'SATURDAYS'];

  const monthlyTotals = Array(12).fill(0);
  const weekdayTotals = Array(7).fill(0);

  let longestStreak = 0;
  let tempStreak = 0;

  for (const d of days) {
    const monthIdx = Number(d.date.slice(5, 7)) - 1;
    monthlyTotals[monthIdx] += d.contributionCount;
    weekdayTotals[d.weekday] += d.contributionCount;

    if (d.contributionCount > 0) {
      tempStreak++;
      if (tempStreak > longestStreak) longestStreak = tempStreak;
    } else {
      tempStreak = 0;
    }
  }

  // Current streak (dihitung mundur dari hari ini / kemarin)
  const pastDays = days.filter((d) => d.date <= todayStr).reverse();
  let currentStreak = 0;
  for (let i = 0; i < pastDays.length; i++) {
    if (pastDays[i].contributionCount > 0) {
      currentStreak++;
    } else if (i === 0) {
      continue; // toleransi jika hari ini belum commit
    } else {
      break;
    }
  }

  const bestMonthIdx = monthlyTotals.indexOf(Math.max(...monthlyTotals));
  const bestDayIdx = weekdayTotals.indexOf(Math.max(...weekdayTotals));

  // Stars & Top Languages
  const repos = user.repositories.nodes;
  const totalRepos = user.repositories.totalCount;
  const totalStars = repos.reduce((sum, r) => sum + r.stargazerCount, 0);

  const langMap = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      const prev = langMap.get(edge.node.name) || { size: 0, color: edge.node.color || '#8b949e' };
      langMap.set(edge.node.name, { size: prev.size + edge.size, color: prev.color });
    }
  }
  const languages = [...langMap.entries()]
    .map(([name, info]) => ({ name, ...info }))
    .sort((a, b) => b.size - a.size)
    .slice(0, 6);

  return {
    totalContributions: calendar.totalContributions,
    monthlyTotals,
    longestStreak,
    currentStreak,
    bestMonth: monthNames[bestMonthIdx],
    bestMonthCount: monthlyTotals[bestMonthIdx],
    bestDay: dayNames[bestDayIdx],
    bestDayFull: dayFull[bestDayIdx],
    bestDayCount: weekdayTotals[bestDayIdx],
    totalStars,
    totalRepos,
    languages,
  };
}

function buildHeroSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="310" viewBox="0 0 850 310">
  <rect width="850" height="310" rx="18" fill="#111111" />
  <line x1="36" y1="24" x2="814" y2="24" stroke="#2c2c2c" stroke-width="1.5" />

  <!-- Dekorasi Geometris Kanan -->
  <circle cx="685" cy="120" r="88" fill="#d9f93b" />
  <rect x="572" y="168" width="86" height="86" rx="16" fill="#2146ff" transform="rotate(-10 615 211)" />
  <path d="M 658 286 A 105 105 0 0 1 763 181 L 763 286 Z" fill="#ff5fa2" />
  <path d="M 738 148 Q 738 172 762 172 Q 738 172 738 196 Q 738 172 714 172 Q 738 172 738 148 Z" fill="#d8b4fe" />

  <!-- Teks Hero -->
  <text x="40" y="68" fill="#d9f93b" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="1.5">GITHUB WRAPPED • @${escapeXml(USERNAME.toUpperCase())}</text>
  <text x="38" y="132" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="60" font-weight="900" letter-spacing="-2">${escapeXml(DISPLAY_NAME)}</text>
  <text x="38" y="192" fill="#d9f93b" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="60" font-weight="900" letter-spacing="-2">${YEAR}</text>
  <text x="38" y="250" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="60" font-weight="900" letter-spacing="-2">Wrapped</text>
  <text x="40" y="286" fill="#c9d1d9" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="600">${escapeXml(SUBTITLE)}</text>
</svg>`;
}

function buildStatsSVG(s) {
  const maxMonth = Math.max(...s.monthlyTotals, 1);
  const monthInitials = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

  const bars = s.monthlyTotals
    .map((val, idx) => {
      const h = Math.max(4, Math.round((val / maxMonth) * 58));
      const x = 32 + idx * 40;
      const y = 172 - h;
      const isMax = val === maxMonth && val > 0;
      return `
      <rect x="${x}" y="${y}" width="24" height="${h}" rx="4" fill="${isMax ? '#111111' : '#96ae26'}" />
      <text x="${x + 12}" y="192" text-anchor="middle" fill="#4f5c14" font-family="ui-monospace, monospace" font-size="11" font-weight="700">${monthInitials[idx]}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="430" viewBox="0 0 850 430">
  <!-- Contributions Card (Lime) -->
  <rect x="0" y="0" width="540" height="212" rx="22" fill="#d9f93b" />
  <text x="30" y="38" fill="#4f5c14" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">CONTRIBUTIONS</text>
  <text x="28" y="114" fill="#111111" font-family="system-ui, -apple-system, sans-serif" font-size="76" font-weight="900" letter-spacing="-3">${s.totalContributions}</text>
  ${bars}

  <!-- Longest Streak Card (Pink) -->
  <rect x="556" y="0" width="294" height="212" rx="22" fill="#ff5fa2" />
  <text x="584" y="38" fill="#631b3a" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">LONGEST STREAK</text>
  <text x="582" y="116" fill="#111111" font-family="system-ui, -apple-system, sans-serif" font-size="76" font-weight="900" letter-spacing="-2">${s.longestStreak}</text>
  <text x="584" y="148" fill="#111111" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800">days in a row</text>
  <text x="584" y="188" fill="#631b3a" font-family="ui-monospace, monospace" font-size="12" font-weight="700" letter-spacing="1">CURRENT STREAK: ${s.currentStreak} DAYS</text>

  <!-- Best Month Card (Lavender) -->
  <rect x="0" y="228" width="272" height="202" rx="22" fill="#d8b4fe" />
  <text x="28" y="266" fill="#4c2c73" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">BEST MONTH</text>
  <text x="26" y="352" fill="#111111" font-family="system-ui, -apple-system, sans-serif" font-size="64" font-weight="900" letter-spacing="-2">${s.bestMonth}</text>
  <text x="28" y="398" fill="#4c2c73" font-family="ui-monospace, monospace" font-size="12" font-weight="700" letter-spacing="1">${s.bestMonthCount} CONTRIBUTIONS</text>

  <!-- Best Day Card (Orange) -->
  <rect x="288" y="228" width="272" height="202" rx="22" fill="#ff5a26" />
  <text x="316" y="266" fill="#5e1d08" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">BEST DAY</text>
  <text x="314" y="352" fill="#111111" font-family="system-ui, -apple-system, sans-serif" font-size="64" font-weight="900" letter-spacing="-2">${s.bestDay}</text>
  <text x="316" y="398" fill="#5e1d08" font-family="ui-monospace, monospace" font-size="12" font-weight="700" letter-spacing="1">${s.bestDayCount} ON ${s.bestDayFull}</text>

  <!-- Stars Card (Blue) -->
  <rect x="576" y="228" width="274" height="202" rx="22" fill="#2146ff" />
  <text x="604" y="266" fill="#b8c6ff" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">STARS</text>
  <path d="M 806 250 Q 806 270 826 270 Q 806 270 806 290 Q 806 270 786 270 Q 806 270 806 250 Z" fill="#d9f93b" />
  <text x="602" y="352" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="68" font-weight="900" letter-spacing="-2">${s.totalStars}</text>
  <text x="604" y="398" fill="#b8c6ff" font-family="ui-monospace, monospace" font-size="12" font-weight="700" letter-spacing="1">ACROSS ${s.totalRepos} PUBLIC REPOS</text>
</svg>`;
}

function buildLanguagesSVG(s) {
  const palette = ['#d9f93b', '#ff5fa2', '#d8b4fe', '#ff5a26', '#2146ff', '#22d3ee'];
  const totalSize = s.languages.reduce((acc, l) => acc + l.size, 0) || 1;
  const topLang = escapeXml(s.languages[0]?.name || 'No Data');

  let cursorX = 0;
  const barWidth = 850;
  const segments = s.languages
    .map((lang, i) => {
      const w = (lang.size / totalSize) * barWidth;
      const seg = `<rect x="${cursorX}" y="54" width="${Math.max(w - 4, 2)}" height="22" rx="6" fill="${palette[i % palette.length]}" />`;
      cursorX += w;
      return seg;
    })
    .join('');

  const legend = s.languages
    .map((lang, i) => {
      const pct = ((lang.size / totalSize) * 100).toFixed(1);
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = col * 285;
      const y = 100 + row * 24;
      return `
      <circle cx="${x + 6}" cy="${y}" r="5" fill="${palette[i % palette.length]}" />
      <text x="${x + 18}" y="${y + 4}" fill="#c9d1d9" font-family="ui-monospace, monospace" font-size="12" font-weight="600">${escapeXml(lang.name)} ${pct}%</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="140" viewBox="0 0 850 140">
  <text x="2" y="34" fill="#8b949e" font-family="ui-monospace, monospace" font-size="13" font-weight="700" letter-spacing="1.2">TOP LANGUAGES</text>
  <text x="848" y="36" text-anchor="end" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="900" letter-spacing="-0.8">${topLang}</text>
  ${segments}
  ${legend}
</svg>`;
}

async function main() {
  const user = await fetchGitHubData();
  const stats = computeStats(user);
  const outDir = path.resolve('wrapped/cards');
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, 'hero.svg'), buildHeroSVG());
  fs.writeFileSync(path.join(outDir, 'stats.svg'), buildStatsSVG(stats));
  fs.writeFileSync(path.join(outDir, 'languages.svg'), buildLanguagesSVG(stats));

  console.log('Generated wrapped SVG cards successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
