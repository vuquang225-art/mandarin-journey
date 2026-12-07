# Licenses and third-party attribution

## Original work of this project

The following were written for Mandarin Journey and are not copied from any of the reviewed repositories:
- Application source code: `index.html`, `css/`, `js/`, `tools/`
- Lesson texts, Vietnamese explanations, example sentences, dialogues, grammar notes and exercises in `data/`

No code or data was copied from the reviewed repositories that have no license:
- `ALiangPang/hsk1-chinese-learning`
- `daligao/learn-chinese-free`
- `digglesby/plain-pinyin` (only its audio source, listed below, was followed)

## Bundled third-party assets

| Asset | Location | Source | Author | License |
|---|---|---|---|---|
| Pinyin syllable recordings (1,632 MP3) | `assets/audio/pinyin/` | https://github.com/davinfifield/mp3-chinese-pinyin-sound | davinfifield | **Unlicense** (public domain dedication) |
| Word recordings (179 MP3, 64 kbps) | `assets/audio/words/` | https://github.com/hugolpz/audio-cmn (`64k/hsk/`) | Speaker **Yue Tan**, Shtooka project; curation by Hugo Lopez | **CC BY-SA 3.0** — https://creativecommons.org/licenses/by-sa/3.0/ |
| Illustrations (OpenMoji SVG) | `assets/images/openmoji/` | https://openmoji.org — https://github.com/hfg-gmuend/openmoji | OpenMoji contributors | **CC BY-SA 4.0** — https://creativecommons.org/licenses/by-sa/4.0/ |
| Hanzi Writer 3.7.3 | `assets/vendor/hanzi-writer.min.js` | https://github.com/chanind/hanzi-writer | David Chanin | **MIT** |
| Stroke data (hanzi-writer-data 2.0.1) | `assets/strokes/` | https://github.com/chanind/hanzi-writer-data, derived from Make Me a Hanzi (https://github.com/skishore/makemeahanzi) | Shaunak Kishore et al.; Arphic Technology fonts | **Arphic Public License** |

The audio files and SVG files are redistributed **unmodified**; they are only renamed by headword or emoji code point.
Share-alike obligations apply to those files: if you modify and redistribute the CC BY-SA assets, keep the same license and the attribution above.
The share-alike terms of the bundled assets do not extend to the original code and lesson content of this project.

## Reference data used only for validation (not bundled)

- **CC-CEDICT** (https://www.mdbg.net/chinese/dictionary?page=cc-cedict), CC BY-SA 4.0. Used by `tools/check_cedict.py` to check the pinyin tones of every vocabulary headword. No CC-CEDICT text is included in the app.

## Repositories reviewed

| Repository | License found | Decision |
|---|---|---|
| ALiangPang/hsk1-chinese-learning | none | Studied for structure only. Its pinyin audio comes from davinfifield (used directly from the original public-domain source). |
| daligao/learn-chinese-free | none | Hub page only. Nothing reused. |
| digglesby/plain-pinyin | MIT per README (no LICENSE file) | Not reused. Its audio credit led to the davinfifield source. |
| Roman-Andr/chinese-character-widget | MIT | Not bundled; the project's own vocabulary was written and checked against CC-CEDICT instead. |
| ManfuG/HanPit | MIT (code); CC BY-SA 4.0 (vocabulary); Kokoro-TTS synthesized audio | Not reused. Its word audio is machine-synthesized, so it was not presented as native recordings. |
