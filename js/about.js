// About, audio diagnostics, credits and licences.
import { D } from "./data.js";
import { esc } from "./ui.js";
import { hasTTS, zhVoices, playText } from "./audio.js";

export function renderAbout(el) {
  const rec = Object.keys(D.audio.words).length;
  const voices = zhVoices();
  const sr = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>ℹ️ Giới thiệu & giấy phép</h1><p>Mandarin Journey là ứng dụng web tĩnh, chạy hoàn toàn trên trình duyệt. Không cần tài khoản, không có máy chủ, tiến độ lưu trong LocalStorage.</p></div>

    <div class="card stack"><h3>🔊 Kiểm tra âm thanh trên máy bạn</h3>
      <div class="row between"><span>Giọng đọc máy (Speech Synthesis)</span><b>${hasTTS() ? (voices.length ? `✅ ${voices.length} giọng tiếng Trung` : "⚠️ Chưa có giọng zh-CN") : "❌ Không hỗ trợ"}</b></div>
      ${voices.length ? `<div class="small muted">${voices.map((v) => esc(`${v.name} (${v.lang})`)).join(" · ")}</div>` : `<div class="notice warn">Máy chưa có giọng đọc tiếng Trung: câu ví dụ và hội thoại có thể không đọc đúng. Trên Windows: Cài đặt → Thời gian & ngôn ngữ → Giọng nói → Thêm giọng “Chinese (Simplified)”. Chrome và Edge thường có sẵn giọng trực tuyến.</div>`}
      <div class="row between"><span>Nhận dạng giọng nói</span><b>${sr ? "✅ Có (Chrome/Edge)" : "❌ Không — dùng chế độ ghi âm tự luyện"}</b></div>
      <div class="row between"><span>Bản ghi người thật</span><b>${D.syllableSet.size} âm tiết Pinyin · ${rec}/${D.words.length} từ vựng</b></div>
      <div><button class="btn sm ink" id="testTTS">🤖 Thử giọng máy: 你好，欢迎！</button> <button class="btn sm ghost" data-syl="ni3">🎙️ Thử bản ghi: nǐ</button></div>
      <p class="small muted" style="margin:0">Từ một chữ dùng bản ghi âm tiết (đúng thanh điệu từ điển); từ nhiều chữ dùng bản ghi từ audio-cmn khi có; câu và hội thoại dùng giọng máy, luôn có nhãn 🤖.</p>
    </div>

    <div class="grid c2 section">
      <div class="card"><h3>✅ Đã có trong phiên bản này</h3><ul class="small">
        <li>${D.levels.length} cấp độ, ${D.lessons.length} bài học có giải thích, câu mẫu và bài kiểm tra</li>
        <li>${D.words.length} từ vựng có hình, Pinyin, nghĩa Việt/Anh, câu ví dụ, từ liên quan</li>
        <li>${D.dialogues.length} hội thoại, ${Object.keys(D.grammar).length} điểm ngữ pháp, ${D.exercises.sentenceBuilder.length} câu xếp từ</li>
        <li>Học viện Pinyin: thanh điệu, 21 thanh mẫu, 36 vận mẫu, ghép âm tiết, lỗi thường gặp của người Việt</li>
        <li>${D.characters.characters.length} chữ Hán có giải thích nguồn gốc + thứ tự nét cho mọi chữ trong từ vựng</li>
        <li>8 trò chơi, luyện nghe 4 chế độ, luyện nói có nhận dạng giọng nói</li>
        <li>Ôn tập ngắt quãng 4 mức, bảng tiến độ, chuỗi ngày, thành tích, sao lưu/khôi phục</li>
        <li>Cài lên điện thoại như ứng dụng (PWA), học ngoại tuyến sau khi tải dữ liệu</li></ul></div>
      <div class="card"><h3>🗺️ Dự kiến (chưa làm)</h3><ul class="small">
        <li>Bản ghi người thật cho câu ví dụ và hội thoại</li>
        <li>Chấm điểm thanh điệu bằng phân tích cao độ (pitch)</li>
        <li>Nội dung HSK 2 trở lên, đọc hiểu đoạn văn ngắn</li>
        <li>Đồng bộ tiến độ giữa các thiết bị (cần máy chủ)</li>
        <li>Chế độ tối</li></ul></div>
    </div>

    <div class="card section"><h3>📜 Nguồn tài nguyên & giấy phép</h3>
      <ul class="small">
        <li><b>Bản ghi âm tiết Pinyin</b> — <a href="https://github.com/davinfifield/mp3-chinese-pinyin-sound" target="_blank" rel="noopener">davinfifield/mp3-chinese-pinyin-sound</a>, Unlicense (phạm vi công cộng).</li>
        <li><b>Bản ghi từ vựng</b> — <a href="https://github.com/hugolpz/audio-cmn" target="_blank" rel="noopener">hugolpz/audio-cmn</a>, người đọc Yue Tan (dự án Shtooka), <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Không chỉnh sửa nội dung âm thanh.</li>
        <li><b>Hình minh họa</b> — <a href="https://openmoji.org" target="_blank" rel="noopener">OpenMoji</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</li>
        <li><b>Hoạt hình nét chữ</b> — <a href="https://hanziwriter.org" target="_blank" rel="noopener">Hanzi Writer</a> (MIT) và dữ liệu hanzi-writer-data từ Make Me a Hanzi (Arphic Public License).</li>
        <li><b>Đối chiếu Pinyin</b> — từ vựng được kiểm tra thanh điệu với <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> (chỉ dùng để kiểm tra, không đóng gói).</li>
        <li>Nội dung bài học, câu ví dụ, hội thoại, giải thích tiếng Việt và mã nguồn: tác phẩm gốc của dự án. Chi tiết trong <code>LICENSES.md</code>.</li>
      </ul>
    </div>
  </div>`;
  el.querySelector("#testTTS").onclick = () => playText("你好，欢迎！");
}
