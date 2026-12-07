# Mandarin Journey — Học tiếng Trung bằng hình ảnh

**🌐 Dùng ngay:** <https://vuquang225-art.github.io/mandarin-journey/> — trên điện thoại bấm **📲 Cài app** để cài như ứng dụng.

Ứng dụng web tĩnh dạy **tiếng Trung phổ thông (chữ giản thể)** cho **người Việt bắt đầu từ con số 0**: Pinyin, từ vựng có hình minh họa, phát âm, hội thoại, luyện nghe, luyện nói, trò chơi và ôn tập ngắt quãng.
Không cần máy chủ riêng, không cần tài khoản, không có API trả phí. Tiến độ lưu trong LocalStorage của trình duyệt.

## Chạy trên máy

Ứng dụng dùng ES modules và `fetch()` nên **phải chạy qua một máy chủ HTTP** (mở trực tiếp `index.html` bằng `file://` sẽ hiện hướng dẫn thay vì ứng dụng).

- **Windows:** bấm đúp `start-server.bat` (cần Python).
- **Mọi hệ điều hành:**
  ```bash
  python -m http.server 8080
  # hoặc: npx serve .
  ```
  rồi mở <http://localhost:8080>.

Khuyến nghị **Chrome** hoặc **Edge** (có giọng đọc tiếng Trung và nhận dạng giọng nói).

## Cài lên điện thoại (dạng ứng dụng)

Ứng dụng là một **PWA**: cài lên màn hình chính, mở toàn màn hình với biểu tượng riêng như app thật, và học được khi **không có mạng**. Không cần App Store hay Google Play.

**Bước 1. Đưa lên mạng có https.** Điện thoại chỉ cho cài app, dùng chế độ ngoại tuyến và micro khi trang chạy qua `https`. Cách miễn phí: **GitHub Pages** (xem mục bên dưới).

**Bước 2. Cài trên điện thoại:**
- **Android (Chrome):** mở địa chỉ `https://<tên-bạn>.github.io/<tên-repo>/`, bấm nút **📲 Cài app** ở thanh trên, hoặc menu **⋮ → Cài đặt ứng dụng**.
- **iPhone/iPad (Safari):** mở địa chỉ trên, bấm **Chia sẻ ⬆️ → Thêm vào MH chính → Thêm**.

**Bước 3. Tải dữ liệu để học ngoại tuyến:** vào **Tiến độ → 📱 Ứng dụng trên điện thoại**:
- **Âm thanh từ vựng, hình minh họa, nét chữ:** 2,8 MB.
- **Bản ghi âm tiết Pinyin:** 32 MB. Tải phần này nếu muốn luyện Pinyin khi không có mạng.

Khi chưa tải, ứng dụng vẫn tự lưu những gì bạn đã mở. Mã ứng dụng và bài học luôn được lưu sẵn.

Khi không có mạng:
- Giọng máy (🤖) vẫn đọc được nếu điện thoại có giọng tiếng Trung.
- Nhận dạng giọng nói **cần mạng**.

> Thử nhanh trên điện thoại trong cùng mạng Wi-Fi: mở `http://<IP-máy-tính>:8080`. Cách này xem được giao diện, nhưng **không cài app và không dùng micro được** vì không phải https.

**Khi sửa mã hoặc dữ liệu**, chạy `python tools/build_pwa.py` trước khi đưa lên. Lệnh này cập nhật phiên bản trong `sw.js` để app đã cài tự nhận bản mới.

## Triển khai lên GitHub Pages

1. Tạo repository mới trên GitHub và đẩy toàn bộ thư mục này lên nhánh `main`:
   ```bash
   git init
   git add .
   git commit -m "Mandarin Journey"
   git branch -M main
   git remote add origin https://github.com/<tên-bạn>/<tên-repo>.git
   git push -u origin main
   ```
2. Trên GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, chọn `main` và thư mục `/ (root)`, bấm **Save**.
3. Sau 1–2 phút, trang có địa chỉ `https://<tên-bạn>.github.io/<tên-repo>/`.

Tất cả đường dẫn trong ứng dụng là đường dẫn tương đối nên chạy được ở thư mục con. Tệp `.nojekyll` đã có sẵn.
Dung lượng khoảng 40 MB, phần lớn là 1.632 bản ghi âm tiết Pinyin. Các tệp này chỉ tải khi bạn bấm nghe.

## Cấu trúc

```
index.html              Khung ứng dụng (sidebar, thanh trên, vùng nội dung)
css/main.css            Design tokens, bố cục, thành phần dùng chung
css/lessons.css         Giao diện từng trang (bài học, từ vựng, Pinyin, trò chơi…)
css/responsive.css      Máy tính bảng & điện thoại (menu trượt, thanh điều hướng dưới)
js/pwa.js               Cài ứng dụng, chế độ ngoại tuyến, tải dữ liệu về máy
sw.js                   Service worker (bộ nhớ ngoại tuyến)
manifest.webmanifest    Tên, biểu tượng, màu của ứng dụng khi cài
js/app.js               Khởi động, cài đặt hiển thị, phát âm thanh dùng chung, khai báo route
js/navigation.js        Router dạng hash (#/vocab, #/lesson/l2-1…) và menu
js/data.js              Tải & lập chỉ mục dữ liệu JSON
js/audio.js             Bản ghi người thật → giọng máy zh-CN (có nhãn rõ ràng), tốc độ, lặp lại, phát chuỗi
js/pronunciation.js     Học viện Pinyin: thanh điệu, thanh mẫu, vận mẫu, ghép âm tiết, lỗi thường gặp
js/lessons.js           Danh sách & nội dung bài học, bài kiểm tra cuối bài
js/vocab.js             Từ vựng bằng hình ảnh: tìm kiếm, lọc, chi tiết từ
js/characters.js        Chữ Hán: nguồn gốc, âm Hán Việt, thứ tự nét, luyện viết (Hanzi Writer)
js/dialogues.js         Hội thoại: nghe từng câu / cả đoạn, ẩn dịch, nhập vai
js/listening.js         Luyện nghe 4 chế độ
js/speaking.js          Luyện nói: ghi âm, nhận dạng giọng nói, so khớp từng chữ
js/quiz.js              Bộ máy trắc nghiệm + sinh câu hỏi
js/games.js             8 trò chơi
js/review.js            Ôn tập ngắt quãng (kiểu SM-2) + trang Ôn tập
js/progress.js          Lưu tiến độ, thời gian học, chuỗi ngày, thành tích, biểu đồ, trang Tiến độ
js/home.js, about.js    Trang chủ, trang Giới thiệu & giấy phép
data/*.json             Nội dung: curriculum, vocabulary, pinyin, grammar, dialogues, exercises, characters, audio-manifest
assets/audio/pinyin/    1.632 bản ghi âm tiết Pinyin (phạm vi công cộng)
assets/audio/words/     179 bản ghi từ vựng (CC BY-SA 3.0)
assets/images/openmoji/ Hình minh họa OpenMoji (CC BY-SA 4.0)
assets/strokes/         Dữ liệu nét chữ cho 243 chữ Hán
assets/vendor/          hanzi-writer.min.js (MIT)
tools/                  Công cụ dựng & kiểm tra dữ liệu (Python, không cần khi chạy ứng dụng)
```


## Nội dung (đã kiểm chứng)

| Nội dung | Số lượng |
|---|---|
| Cấp độ / bài học | 6 cấp (0–5) / 29 bài, mỗi bài có mục tiêu, giải thích tiếng Việt, câu mẫu và bài kiểm tra |
| Từ vựng | 203 từ trong 16 chủ đề, mỗi từ có hình, Pinyin, nghĩa Việt/Anh, câu ví dụ và từ liên quan |
| Câu ví dụ | 203 câu ví dụ theo từ + 50 câu trong bài học và ngữ pháp |
| Hội thoại | 13 hội thoại (91 câu) |
| Ngữ pháp | 14 điểm ngữ pháp kèm lỗi thường gặp của người Việt |
| Bài tập | 24 câu xếp từ, 56 câu trắc nghiệm theo bài, cộng câu hỏi sinh tự động từ từ vựng |
| Chữ Hán | 34 chữ có giải thích nguồn gốc + âm Hán Việt; có hoạt hình nét cho 243 chữ |
| Pinyin | 5 thanh, 21 thanh mẫu, 36 vận mẫu, 6 bộ luyện 4 thanh, 10 nhóm lỗi phát âm (30 cặp âm) |

### Kiểm tra dữ liệu

```bash
python tools/build_data.py                    # dựng vocabulary.json từ tools/vocab_source.txt + kiểm tra toàn bộ dữ liệu
python tools/build_data.py --check            # chỉ kiểm tra
python tools/check_cedict.py <cedict_ts.u8>   # đối chiếu Pinyin với từ điển CC-CEDICT
python tools/fetch_assets.py                  # tải lại âm thanh / hình / dữ liệu nét chữ
python tools/build_pwa.py                     # cập nhật sw.js + danh sách tệp ngoại tuyến (chạy trước khi đưa lên)
python tools/make_icons.py                    # vẽ lại biểu tượng ứng dụng PNG
```

`build_data.py` kiểm tra: dấu thanh hợp lệ, **số âm tiết Pinyin khớp số chữ Hán** cho mọi từ, câu ví dụ, câu hội thoại và ví dụ ngữ pháp. Ngoài ra kiểm tra mỗi câu ví dụ có chứa từ được dạy và mọi id tham chiếu đều tồn tại.
`check_cedict.py` đối chiếu thanh điệu của cả 203 từ với CC-CEDICT. Kết quả: không có sai lệch thực sự. Riêng 不客气 được ghi là *bú kèqi* theo cách đọc thực tế (biến điệu), giống giáo trình HSK.

**Quy ước Pinyin:** từ đứng riêng ghi thanh gốc (一 yī, 不 bù). Trong câu, 一 và 不 ghi theo cách đọc thực tế (yí ge, bú shì) như giáo trình HSK chuẩn. Biến điệu 3-3 không ghi lại mà được giải thích trong bài thanh điệu.

## Âm thanh — nguồn nào đang phát?

Ứng dụng **luôn hiển thị** nguồn âm thanh (ở thanh trên cùng và trên các nhãn):

- 🎙️ **Người thật**:
  - Từ **một chữ** và toàn bộ Học viện Pinyin dùng bản ghi **âm tiết** (đúng thanh trong từ điển).
  - Từ **nhiều chữ** dùng bản ghi từ của dự án audio-cmn khi có (179/203 từ).
- 🤖 **Giọng máy**: giọng tổng hợp `zh-CN` của trình duyệt (Web Speech API). Dùng cho câu ví dụ, hội thoại và các từ chưa có bản ghi. Ứng dụng không bao giờ gọi giọng máy là bản ghi người thật.

Tốc độ 0.6x / 0.8x / 1.0x / 1.2x áp dụng cho cả hai loại. Chọn giọng đọc tiếng Trung ở thanh trên cùng.
Nếu máy chưa có giọng tiếng Trung, trang *Giới thiệu* sẽ hướng dẫn cài.

## Luyện nói — giới hạn trung thực

Ứng dụng làm các bước sau:
1. Dùng **nhận dạng giọng nói** của trình duyệt (`SpeechRecognition`, `zh-CN`) để chuyển lời nói thành chữ.
2. So khớp **từng chữ** với câu mẫu: chữ khớp, chữ thiếu/sai, chữ thừa.

Đây **không phải** chấm điểm phát âm, và ứng dụng không tạo ra bất kỳ “điểm phát âm” nào.
Trên Chrome/Edge, âm thanh được gửi tới dịch vụ nhận dạng của nhà cung cấp trình duyệt.
Trình duyệt không hỗ trợ nhận dạng (Firefox, Safari cũ) sẽ dùng chế độ **ghi âm + nghe lại + tự đánh giá**.

## Ôn tập ngắt quãng

Bạn tự đánh giá mỗi thẻ: **Quên / Khó / Nhớ / Dễ**. Lần ôn sau được tính theo cách giống SM-2. Trạng thái từ dựa trên khoảng cách ôn:
- **Mới**: chưa ôn lần nào.
- **Đang học**: khoảng ôn dưới 3 ngày.
- **Quen**: khoảng ôn từ 3 ngày (cần ít nhất 2 lần nhớ).
- **Thành thạo**: khoảng ôn từ 21 ngày.

Mở thẻ, xem chi tiết hay chơi trò chơi **không** làm thay đổi trạng thái từ.
Từ được đưa vào bộ ôn khi bạn đạt ≥ 70% ở bài kiểm tra cuối bài, hoặc khi bấm “Thêm vào ôn tập”. Mỗi ngày có giới hạn số từ mới (có thể chỉnh).

## Đã làm & dự kiến

**Đã làm (đều hoạt động, không có nút giả):**
- **Điều hướng:** 11 mục, menu trượt và thanh điều hướng dưới trên điện thoại.
- **Hiển thị:** bật/tắt Pinyin và chữ Hán; tốc độ đọc; chọn giọng đọc.
- **Bài học:** 29 bài; nút bài trước/bài sau; bài kiểm tra cuối bài có chấm điểm.
- **Từ vựng:** tìm kiếm (chữ Hán, Pinyin có/không dấu, tiếng Việt, tiếng Anh); lọc theo chủ đề và trạng thái; chi tiết từ với nghe chậm/thường/lặp 3 lần.
- **Pinyin:** bảng thanh mẫu/vận mẫu có âm; ghép âm tiết; luyện cặp âm dễ nhầm.
- **Chữ Hán:** hoạt hình thứ tự nét và luyện viết bằng chuột/cảm ứng.
- **Hội thoại:** nghe cả đoạn, ẩn bản dịch, nhập vai.
- **Luyện nghe** (4 chế độ) và **luyện nói** (nhận dạng hoặc ghi âm).
- **8 trò chơi:** ghép tranh, nghe và chọn, Pinyin, thanh điệu, ghép chữ–nghĩa, xếp câu, thẻ ghi nhớ, thử thách hằng ngày.
- **Ôn tập ngắt quãng.**
- **Trang chủ và Tiến độ:** biểu đồ thời gian, phân bố trạng thái từ, lịch ôn, mục tiêu ngày, chuỗi ngày, thành tích, lịch sử luyện nghe/nói.
- **Dữ liệu:** sao lưu/khôi phục tiến độ; đặt lại tiến độ có xác nhận.
- **Ứng dụng điện thoại (PWA):** cài lên màn hình chính, chạy ngoại tuyến, tải trước dữ liệu.

**Dự kiến (chưa làm):**
- Bản ghi người thật cho câu và hội thoại.
- Phân tích cao độ để nhận xét thanh điệu.
- Nội dung HSK 2+ và bài đọc.
- Đồng bộ giữa thiết bị.
- Chế độ tối.

## Giới hạn đã biết

- Chất lượng giọng máy phụ thuộc hệ điều hành/trình duyệt. Nếu máy không có giọng `zh-CN`, câu sẽ đọc sai hoặc không đọc. Bản ghi người thật vẫn hoạt động bình thường.
- 24 từ nhiều chữ chưa có bản ghi người thật (ví dụ 你好, 中国, 超市) nên dùng giọng máy, có nhãn 🤖.
- Bản ghi âm tiết đọc từ một chữ theo thanh gốc. Các trợ từ thanh nhẹ (吗, 呢, 了, 的) dùng giọng máy.
- Nhận dạng giọng nói cần Internet trên Chrome/Edge và không đánh giá thanh điệu.
- Tiến độ chỉ nằm trên trình duyệt hiện tại. Hãy dùng “Sao lưu tiến độ” để chuyển sang máy khác.
- Giải thích nguồn gốc chữ Hán là **cách ghi nhớ** phổ biến, đã đơn giản hóa. Không phải nghiên cứu văn tự học đầy đủ.

## Kiểm thử đã thực hiện

- Đã duyệt tự động **99 route** (mọi bài học, bài kiểm tra, hội thoại, trò chơi, tab Pinyin): không có lỗi JavaScript, không có trang trống.
- Đã làm trọn bài kiểm tra ở cả hai trường hợp:
  - Trượt: không hoàn thành bài.
  - Đạt 100%: hoàn thành bài và thêm 9 từ vào ôn tập.
- Đã thử ôn tập với cả 4 mức đánh giá; tải lại trang thì tiến độ vẫn còn.
- Đã chơi hết các trò: xếp câu, ghép chữ–nghĩa, thẻ ghi nhớ, nhận diện thanh.
- Đã thử tìm kiếm có dấu/không dấu, tiếng Việt, tiếng Anh, chữ Hán; lọc theo chủ đề và trạng thái.
- Đã thử hàm so khớp luyện nói, gồm cả chuyển số “25” → 二十五.
- Đã kiểm tra mọi tệp hình, âm thanh và nét chữ được tham chiếu đều tồn tại. Số nét của 34 chữ khớp dữ liệu nét.
- Đã xem giao diện ở 375 px (điện thoại) và màn hình máy tính.

Chưa kiểm tra trên Safari/Firefox thật và với micro thật. Hãy thử trên thiết bị của bạn.

## Giấy phép

Xem [LICENSES.md](LICENSES.md).
