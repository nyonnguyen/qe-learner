# 🔄 WORKFLOW & QUY TẮC LÀM VIỆC — QE-Learner

> Tài liệu này định nghĩa "luật chơi" khi phát triển dự án. Mọi agent/phiên làm việc phải tuân thủ.

## 1. Vòng đời một tính năng (Feature lifecycle)

> **Rút gọn lần 2 từ 2026-07-10** (chủ đích người dùng, ưu tiên tốc độ tối đa). Lần rút gọn đầu (cùng ngày) vẫn giữ `qe-qa` smoke test bắt buộc — nay bỏ luôn bước đó. Bản đầy đủ cũ (re-verify sạch từ đầu, tấn công bảo mật/race condition mỗi lần, PM bắt buộc, QA smoke bắt buộc) đã dùng cho Phase 0-1 — xem lịch sử trong `PLAN.md`/`LESSONS-LEARNED.md`. **Ngoại lệ đã áp dụng:** Module Player (Phase 1) đã hoàn tất theo quy trình cũ trước khi đổi quy tắc — không hồi tố.

```
[DESIGN ngắn] → [DEV + test cơ bản + tự chạy thử] → RELEASE
      │                       │
   chốt spec               qe-dev
   vào DESIGN              (sonnet)
```

1. **DESIGN**: Ghi spec ngắn gọn (không cần đầy đủ mọi chi tiết) vào `docs/DESIGN.md` / `docs/design/*` trước khi code.
2. **DEV**: `qe-dev` implement + test **cơ bản** — `typecheck + lint` PASS, unit test cho logic chính (không cần phủ hết edge-case/boundary), **tự chạy thử luồng chính 1 lần** (không có QA riêng nữa nên dev tự chịu trách nhiệm xác nhận happy path chạy thật, không chỉ tin unit test mock).
3. Không còn cổng `qe-qa`/`qe-pm` bắt buộc trong lifecycle mặc định. Main tự đối chiếu nhanh với yêu cầu gốc (`initial-document.md`) trước khi coi là RELEASE/DONE. Ghi lesson vào `docs/lessons/LESSONS-LEARNED.md` nếu có bug đáng nhớ.
4. **Vẫn phải tự chạy thật (không chỉ tin mock), bất kể bỏ QA**, cho 3 lớp rủi ro đã từng có bug thật che giấu bởi test hời hợt (xem `LESSONS-LEARNED.md`): auth/bảo mật, ghi dữ liệu đồng thời (race condition), Docker runtime.
5. **Commit git ngay khi checkpoint/tính năng xong** — không gộp nhiều việc mới commit một lần.

> Vai trò senior engineer (main): điều phối, review kiến trúc, tự đánh giá & quyết định approve cuối cùng, đảm bảo bám sát yêu cầu. Không tự ý giả định — confirm với người dùng khi có quyết định lớn/mơ hồ.
>
> Agent `qe-qa`/`qe-pm` vẫn còn trong `.claude/agents/` (không xoá) — dùng tuỳ chọn khi nghi ngờ có lỗi nghiêm trọng hoặc cho milestone lớn cần kiểm thử/nghiệm thu độc lập kỹ hơn, nhưng KHÔNG bắt buộc trong lifecycle mặc định.

## 2. Chiến lược Model & Agent (tối ưu chi phí)

Nguyên tắc: **chỉ dùng model mạnh khi cần**.

| Loại việc | Model | Ghi chú |
|---|---|---|
| Điều phối, kiến trúc, quyết định release lớn (bao gồm nghiệm thu theo yêu cầu gốc) | Opus (main) | Chỉ khi phán đoán phức tạp |
| Implement feature + unit test (`qe-dev`) | Sonnet | Mặc định cho coding |
| QA kiểm thử (`qe-qa`) | Sonnet | Không bắt buộc — chỉ dùng tuỳ chọn khi nghi ngờ có lỗi nghiêm trọng |
| PM nghiệm thu (`qe-pm`) | Sonnet | Không bắt buộc — chỉ dùng tuỳ chọn cho milestone lớn |
| Soạn nội dung (`qe-content`) | Sonnet | |
| Việc lặp cơ học (codegen, seed, format) | Script/Haiku | Ưu tiên **script hoá**, xem §3 |

## 3. Tự động hoá việc lặp (scripts)

Việc lặp lại không cần suy nghĩ → viết script trong `scripts/`, không tốn token agent:
- `scripts/new-module.mjs` — sinh khung file nội dung module theo schema.
- `scripts/validate-content.mjs` — validate nội dung module theo Zod schema.
- `scripts/check.sh` — chạy typecheck + lint + unit (dùng chung mọi nơi).
- Thêm script khi phát hiện tác vụ lặp ≥ 3 lần.

## 4. Tracking & Resume

- `docs/PLAN.md` = nguồn sự thật về tiến độ (checkbox trạng thái từng task). Cập nhật mỗi khi xong 1 mục.
- Task list trong phiên = tracking ngắn hạn.
- Khi resume: đọc `PLAN.md` → mục chưa xong tiếp theo → đọc `LESSONS-LEARNED.md` để không lặp lỗi.

## 5. Định nghĩa "Done" (Definition of Done)

Một tính năng DONE khi: spec ngắn có trong DESIGN · typecheck/lint/unit cơ bản PASS · dev đã tự chạy thử luồng chính thật · main đã đối chiếu nhanh yêu cầu gốc & approve · lesson đã ghi (nếu có) · PLAN.md đã cập nhật · **đã commit git**.

## 6. Docker & Deploy

- **Local dev & test: KHÔNG dùng Docker** (chạy `npm run dev`, Postgres local hoặc docker chỉ cho DB nếu tiện).
- **Deploy & release: BẮT BUỘC Docker** — build image, chạy qua docker-compose. GitHub Actions lo build/push/deploy.
