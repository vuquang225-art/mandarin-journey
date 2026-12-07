// Dashboard (Trang chủ).
import { D } from "./data.js";
import { store, today, dayKey, streak, totalSeconds, completedLessons, lessonDone, lastDays, barChart, ACHIEVEMENTS, stateBar } from "./progress.js";
import { srsCounts, upcoming, dueQueue } from "./review.js";
import { esc, ring, fmtMinutes, pic, sayBtn } from "./ui.js";

export function levelInfo() {
  // current level = first level that still has unfinished lessons
  const lv = D.levels.find((l) => l.lessons.some((x) => !lessonDone(x.id))) || D.levels[D.levels.length - 1];
  return { level: lv, current: `Cấp ${lv.id}` };
}

export function nextLesson() {
  return D.lessons.find((l) => !lessonDone(l.id)) || null;
}

function wordOfDay() {
  const d = new Date();
  const idx = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % D.words.length;
  return D.words[idx];
}

export function renderHome(el) {
  const t = today();
  const goalMin = store.settings.dailyGoalMin || 10;
  const min = Math.round(t.sec / 60);
  const counts = srsCounts();
  const up = upcoming();
  const due = dueQueue().length;
  const nl = nextLesson();
  const lv = levelInfo();
  const wod = wordOfDay();
  const done = completedLessons();
  const hour = new Date().getHours();
  const greet = hour < 11 ? "早上好！Chào buổi sáng" : hour < 18 ? "你好！Chào bạn" : "晚上好！Chào buổi tối";
  const goals = [
    { label: `Học ${goalMin} phút`, cur: min, max: goalMin, unit: "phút" },
    { label: "Ôn 10 thẻ từ", cur: t.reviews, max: 10, unit: "thẻ" },
    { label: "Đạt 50 XP", cur: t.xp, max: 50, unit: "XP" },
  ];
  const unlocked = ACHIEVEMENTS.filter((a) => store.achievements[a.id]);

  el.innerHTML = `<div class="view">
    <section class="hero">
      <div class="small" style="opacity:.9;font-weight:600">${greet}</div>
      <h1>${nl ? `Tiếp tục: ${esc(nl.title)}` : "Bạn đã hoàn thành toàn bộ lộ trình! 🎉"}</h1>
      <p>${nl ? esc(nl.summary) : "Hãy tiếp tục ôn tập để giữ vững trí nhớ và luyện nghe, luyện nói mỗi ngày."}</p>
      <div class="row">
        ${nl ? `<a class="btn lg" href="#/lesson/${nl.id}">▶ Học tiếp</a>` : ""}
        <a class="btn ghost lg" href="#/review">🔁 Ôn tập ${due ? `(${due})` : ""}</a>
      </div>
    </section>

    <div class="grid c4 stats section" style="margin-top:20px">
      <div class="card stat"><span class="ico" style="background:var(--red-soft)">🎯</span><span class="k">Cấp độ hiện tại</span><span class="v">${lv.current}</span><span class="small muted">${esc(lv.level.title.split("—")[1] || "")}</span></div>
      <div class="card stat"><span class="ico" style="background:var(--jade-soft)">📘</span><span class="k">Bài đã hoàn thành</span><span class="v">${done}<small>/${D.lessons.length}</small></span></div>
      <div class="card stat"><span class="ico" style="background:var(--ink-soft)">🧠</span><span class="k">Từ đã học (Quen+)</span><span class="v">${counts.familiar + counts.mastered}<small>/${D.words.length}</small></span><span class="small muted">Đang học: ${counts.learning}</span></div>
      <div class="card stat"><span class="ico" style="background:var(--gold-soft)">🔥</span><span class="k">Chuỗi ngày học</span><span class="v">${streak()} <small>ngày</small></span><span class="small muted">Tổng: ${fmtMinutes(totalSeconds())}</span></div>
    </div>

    <div class="grid c3 section">
      <div class="card stack">
        <h3>🎯 Mục tiêu hôm nay</h3>
        ${goals.map((g) => `<div class="goal">${ring(g.cur / g.max, g.cur >= g.max ? "var(--jade)" : "var(--red)")}
          <div><b>${g.label}</b><div class="small muted">${Math.min(g.cur, g.max)}/${g.max} ${g.unit}${g.cur >= g.max ? " · ✅ Hoàn thành" : ""}</div></div></div>`).join("")}
      </div>
      <div class="card stack">
        <h3>📅 Lịch ôn tập</h3>
        <div class="row between"><span>Đến hạn hôm nay</span><b style="color:var(--red)">${up.today}</b></div>
        <div class="row between"><span>Ngày mai</span><b>${up.tomorrow}</b></div>
        <div class="row between"><span>7 ngày tới</span><b>${up.week}</b></div>
        <div style="margin-top:auto">${stateBar(counts)}</div>
        <a class="btn primary block" href="#/review">Bắt đầu ôn tập</a>
      </div>
      <div class="card stack" style="align-items:center;text-align:center">
        <h3 style="align-self:flex-start">🌟 Từ của ngày</h3>
        <div style="width:110px">${pic(wod)}</div>
        <span class="zhw" style="font-size:2.4rem"><span class="hz">${esc(wod.zh)}</span><span class="py">${esc(wod.py)}</span></span>
        <b>${esc(wod.vi)}</b>
        <div class="row">${sayBtn(wod.id)}<button class="btn sm ghost" data-word="${wod.id}">Xem chi tiết</button></div>
      </div>
    </div>

    <div class="grid c2 section">
      <div class="card"><div class="section-head"><h3>Thời gian học 7 ngày</h3><a class="small" href="#/progress">Chi tiết →</a></div>${barChart(lastDays(7))}</div>
      <div class="card stack">
        <div class="section-head"><h3>🎧 Luyện tập gần đây</h3></div>
        <div class="row between"><span>Luyện nghe</span><b>${store.listening.total ? `${store.listening.correct}/${store.listening.total} đúng` : "—"}</b></div>
        <div class="row between"><span>Luyện nói</span><b>${store.speaking.history.length} lần</b></div>
        <div class="row between"><span>Trò chơi đã chơi</span><b>${Object.values(store.games).reduce((s, g) => s + g.plays, 0)} lượt</b></div>
        <div class="row between"><span>Thử thách hôm nay</span><b>${store.daily[dayKey()] ? "✅" : "Chưa làm"}</b></div>
        <div class="row" style="margin-top:auto"><a class="btn ghost sm" href="#/listening">🎧 Nghe</a><a class="btn ghost sm" href="#/speaking">🎤 Nói</a><a class="btn ghost sm" href="#/games/daily">📅 Thử thách</a></div>
      </div>
    </div>

    <div class="section">
      <div class="section-head"><h2>🚀 Khám phá</h2></div>
      <div class="grid auto-sm">
        ${[["#/pinyin", "🔤", "Học viện Pinyin", "Thanh điệu & phát âm"], ["#/vocab", "🖼️", "Từ vựng", `${D.words.length} từ có hình`], ["#/chars", "✍️", "Chữ Hán", "Thứ tự nét viết"], ["#/dialogues", "💬", "Hội thoại", `${D.dialogues.length} tình huống`], ["#/games", "🎮", "Trò chơi", "8 trò chơi"], ["#/speaking", "🎤", "Luyện nói", "Nhận dạng giọng nói"]]
          .map(([h, i, n, d]) => `<a class="card click" href="${h}" style="text-decoration:none;color:inherit"><div style="font-size:1.8rem">${i}</div><b>${n}</b><div class="small muted">${d}</div></a>`).join("")}
      </div>
    </div>

    ${unlocked.length ? `<div class="section"><div class="section-head"><h2>🏅 Thành tích</h2><a class="small" href="#/progress">Tất cả →</a></div>
      <div class="row">${unlocked.map((a) => `<span class="pill gold" title="${esc(a.desc)}">${a.icon} ${esc(a.name)}</span>`).join("")}</div></div>` : ""}
  </div>`;
}
