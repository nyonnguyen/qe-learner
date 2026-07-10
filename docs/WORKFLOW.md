# 🔄 WORKFLOW & QUY TẮC LÀM VIỆC — QE-Learner

> Tài liệu này định nghĩa "luật chơi" khi phát triển dự án. Mọi agent/phiên làm việc phải tuân thủ.

## 1. Vòng đời một tính năng (Feature lifecycle)

> **Rút gọn từ 2026-07-10** (chủ đích người dùng, ưu tiên tốc độ implement hơn độ kỹ của QA). Bản đầy đủ cũ (re-verify sạch từ đầu, tấn công bảo mật/race condition mỗi lần, PM bắt buộc) đã dùng cho Phase 0-1 — xem lịch sử trong `PLAN.md`/`LESSONS-LEARNED.md`. **Ngoại lệ:** Module Player (Phase 1, đang dở lúc đổi quy tắc) hoàn tất nốt theo quy trình cũ; quy tắc dưới đây áp dụng từ tính năng tiếp theo trở đi.

```
[DESIGN ngắn] → [DEV + test cơ bản] → [QA smoke nhanh] → RELEASE
      │                 │                    │
   chốt spec          qe-dev               qe-qa
   vào DESIGN         (sonnet)             (sonnet)
```

1. **DESIGN**: Ghi spec ngắn gọn (không cần đầy đủ mọi chi tiết) vào `docs/DESIGN.md` / `docs/design/*` trước khi code.
2. **DEV**: `qe-dev` implement + test **cơ bản** — `typecheck + lint` PASS, unit test cho logic chính (không cần phủ hết edge-case/boundary), tự chạy thử nhanh 1 lần thay vì lặp lại toàn bộ kịch bản.
3. **QA**: `qe-qa` **smoke test nhanh** — đi qua luồng chính (happy path) 1 lần, không re-verify sạch từ đầu (`rm -rf node_modules && npm ci`), không lặp lại tấn công bảo mật/race condition mỗi lần. Vẫn phải test kỹ (kể cả tấn công thật) khi: sửa trực tiếp vùng auth/bảo mật, ghi dữ liệu đồng thời (race condition), hoặc Docker runtime — vì đây là 3 lớp đã từng có bug thật che giấu bởi test hời hợt (xem `LESSONS-LEARNED.md`).
4. Chỉ **RELEASE** khi QA PASS. Main tự đối chiếu nhanh với yêu cầu gốc (`initial-document.md`), không cần cổng PM riêng. Ghi lesson vào `docs/lessons/LESSONS-LEARNED.md` nếu có bug đáng nhớ.
5. **Commit git ngay khi checkpoint/tính năng xong** — không gộp nhiều việc mới commit một lần.

> Vai trò senior engineer (main): điều phối, review kiến trúc, tự đánh giá & quyết định approve cuối cùng, đảm bảo bám sát yêu cầu. Không tự ý giả định — confirm với người dùng khi có quyết định lớn/mơ hồ.
>
> Agent `qe-pm` vẫn còn trong `.claude/agents/` (không xoá) — dùng tuỳ chọn cho milestone lớn cần nghiệm thu độc lập kỹ hơn, nhưng KHÔNG bắt buộc trong lifecycle mặc định.

## 2. Chiến lược Model & Agent (tối ưu chi phí)

Nguyên tắc: **chỉ dùng model mạnh khi cần**.

| Loại việc | Model | Ghi chú |
|---|---|---|
| Điều phối, kiến trúc, quyết định release lớn (bao gồm nghiệm thu theo yêu cầu gốc) | Opus (main) | Chỉ khi phán đoán phức tạp |
| Implement feature + unit test (`qe-dev`) | Sonnet | Mặc định cho coding |
| QA kiểm thử (`qe-qa`) | Sonnet | |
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

Một tính năng DONE khi: spec ngắn có trong DESIGN · typecheck/lint/unit cơ bản PASS · QA smoke PASS · main đã đối chiếu nhanh yêu cầu gốc & approve · lesson đã ghi (nếu có) · PLAN.md đã cập nhật · **đã commit git**.

## 6. Docker & Deploy

- **Local dev & test: KHÔNG dùng Docker** (chạy `npm run dev`, Postgres local hoặc docker chỉ cho DB nếu tiện).
- **Deploy & release: BẮT BUỘC Docker** — build image, chạy qua docker-compose. GitHub Actions lo build/push/deploy.
