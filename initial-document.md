# 📘 CURRICULUM MASTER PLAN - QE-AI WebApp Game

> **Mục tiêu:** Xây dựng một WebApp Game hóa (Gamified Learning Platform) dựa trên nội dung repo [QE-AI](https://github.com/huyphan13189/QE-AI), nhưng **nâng cấp toàn diện** thành một lộ trình đào tạo Quality Engineering (QE) hoàn chỉnh, kết hợp giữa **Nền tảng Cổ điển** và **Thực chiến AI**, phù hợp cho mọi cấp độ từ Fresher đến Senior/Lead.

---

## 1. 🧠 TRIẾT LÝ ĐÀO TẠO CỐT LÕI (3 Nguyên tắc Vàng)

1.  **Không AI tách rời Nền tảng:** Người học dùng AI (Track A) nhưng luôn được nhắc nhở và phải vượt qua các **Checkpoint nền tảng (Foundation Checkpoints)** để tránh bị AI "dắt mũi" và hiểu sâu bản chất.
2.  **Hai Luồng Song Song (Dual-Track):**
    - **Track A (AI-Powered - Thực chiến):** Dành cho người cần làm việc ngay, tập trung vào 8 skill của repo.
    - **Track B (Foundation - Cổ điển):** Dành cho người cần nền tảng vững chắc, đi theo 6 Pillars (từ tư duy đến kiến trúc).
3.  **Học qua Hành động (Project-based):** Mỗi cấp độ có một "Dự án mô phỏng" (Ví dụ: Website Thương mại điện tử ABC) để người học áp dụng tổng hợp.

---

## 2. 📊 PHÂN TÍCH & ĐÁNH GIÁ NỘI DUNG REPO QE-AI

### 2.1. Điểm mạnh
- **Bám sát xu hướng AI:** 8 skill phản ánh đúng vai trò "AI Orchestrator" mà các chuyên gia (ISTQB, Forrester) đang chỉ ra.
- **Thực tiễn cao:** Giải quyết các tác vụ QE hàng ngày (prompting, sinh test case, audit, automation).
- **Cấu trúc sạch:** Tách bạch bản gốc skill (`SKILL.md`) và adapter cho từng công cụ AI.

### 2.2. Điểm yếu / Lỗ hổng (Cần bổ sung để đào tạo con người)
1.  **Thiếu kỹ thuật test design cổ điển:** Không có EP (Equivalence Partitioning), BVA (Boundary Value Analysis), Decision Table.
2.  **Thiếu văn hóa & quy trình:** Không đề cập đến Bug Lifecycle, Testing Pyramid, SDLC, CI/CD.
3.  **Thiếu kiểm thử phi chức năng:** Không có Performance, Security, Accessibility Testing.
4.  **Thiếu tư duy kiến trúc:** Không có Page Object Model (POM), Testability, Contract Testing.
5.  **Không phù hợp cho người mới:** Đòi hỏi kiến thức nền mà không có hướng dẫn.

---

## 3. 🎮 CẤU TRÚC TỔNG THỂ WEBAPP GAME

### 3.1. Bản đồ Game (3 Hành tinh chính + 3 DLC mở rộng)

⚡ PHẦN 1: HÀNH TRÌNH CƠ BẢN (0-24 tháng kinh nghiệm)
├── Hành tinh 1: Foundation           (Tân binh QA) - 3 Levels
├── Hành tinh 2: AI-Powered           (QE thực chiến) - 3 Levels
├── Hành tinh 3: Advanced             (Senior QE) - 3 Levels

⚡ PHẦN 2: HÀNH TRÌNH KIẾN TRÚC SƯ (24-60 tháng kinh nghiệm)
├── Hành tinh 4: System Architecture  (Lead QE) - 3 Levels
├── Hành tinh 5: AI Transformation    (Principal QE / AI Innovator) - 3 Levels
├── Hành tinh 6: Leadership           (QA Manager / Architect) - 3 Levels

⚡ DLC MỞ RỘNG (Theo nhu cầu chuyên sâu)
├── DLC 1: Ngành đặc thù (Banking, Healthcare, E-commerce, Games, Automotive)
├── DLC 2: Data & AIOps (Test Analytics, AI Observability, Privacy Engineering)
└── DLC 3: Chứng chỉ quốc tế (ISTQB Advanced, ISO 29119, Cloud Certification)

### 3.2. Cơ chế Checkpoint (Cổng kiểm tra bắt buộc)
- Mỗi skill AI trong Hành tinh 2 đều có **Checkpoint nền tảng** tương ứng ở Hành tinh 1.
- Nếu người học không vượt qua Checkpoint, họ sẽ bị **"khóa"** và phải quay lại học bù module nền tảng.
- Đây là cơ chế đảm bảo người học **không bị AI dắt mũi**.

---

## 4. 📚 CHI TIẾT 6 HÀNH TINH (NỘI DUNG ĐÀO TẠO)

### 🌍 HÀNH TINH 1: KIẾN TRÚC NỀN TẢNG (THE FOUNDATION)
*Mục tiêu: Xây dựng tư duy và kỹ năng cốt lõi KHÔNG AI.*

#### 🏰 Level 1.1: Tư duy Chất lượng (Quality Mindset)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 1.1.1 | Chất lượng là gì? (Quality vs. Testing, Shift-Left) | Interactive story: Lịch sử ngành QA |
| 1.1.2 | Vòng đời phát triển phần mềm (SDLC) & Vai trò QE | Timeline kéo-thả |
| 1.1.3 | Các nguyên tắc kiểm thử (ISTQB 7 nguyên tắc) | Flashcard + Quiz ghép đôi |
| 1.1.4 | Testing Pyramid – Phân bổ test hợp lý | Game xây kim tự tháp |
| 1.1.5 | Tư duy phản biện & Đặt câu hỏi (Critical Thinking) | Case study: Phát hiện mâu thuẫn trong requirement |

#### 🗺️ Level 1.2: Kỹ thuật Thiết kế Test (Test Design Techniques)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 1.2.1 | Phân vùng tương đương (EP) | Thực hành: Cho domain, vẽ các vùng giá trị |
| 1.2.2 | Phân tích giá trị biên (BVA) | Thực hành: Tìm biên trên/dưới |
| 1.2.3 | Bảng quyết định (Decision Table) | Game: Xây bảng cho tình huống mua hàng |
| 1.2.4 | Đồ thị chuyển trạng thái (State Transition) | Mô phỏng: Vẽ trạng thái máy ATM |
| 1.2.5 | Kiểm thử dựa trên ca sử dụng (Use Case Testing) | Case study: Viết test case từ use case |

#### 🖥️ Level 1.3: Viết Test Case & Quản lý Lỗi (Test Case & Bug Management)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 1.3.1 | Cấu trúc Test Case chuẩn (ID, Title, Steps, Expected) | Template + bài tập viết test case |
| 1.3.2 | Quản lý Test Suite (TestRail, Xray) | Mô phỏng UI quản lý test case |
| 1.3.3 | Bug Lifecycle (New → Assigned → Fixed → Verified → Closed) | Game: Mô phỏng luồng bug |
| 1.3.4 | Viết Bug Report chuyên nghiệp | Thực hành: Viết bug cho ứng dụng mẫu |
| 1.3.5 | Giao tiếp với Dev (Cách trình bày bug để được fix) | Role-play: Đối thoại với dev ảo (AI) |

---

### 🤖 HÀNH TINH 2: THỰC CHIẾN CÙNG AI (AI-POWERED)
*Mục tiêu: Làm chủ 8 skill của repo, kết hợp với tư duy nền tảng.*

#### 🧠 Level 2.1: Làm chủ Prompt & Sinh Test
| Module | Skill repo | Nền tảng đi kèm (Checkpoint) |
|--------|------------|------------------------------|
| 2.1.1 | `prompting-for-qe` | **Checkpoint:** Trước khi dùng, phải làm quiz về **Cấu trúc câu hỏi hiệu quả** |
| 2.1.2 | `generating-test-cases` | **Checkpoint:** Phải hoàn thành module 1.2 (EP/BVA/Decision Table) để biết **"sinh cái gì là đúng"** |
| 2.1.3 | `generating-test-data` | **Checkpoint:** Phải hiểu về **Biên và phân vùng** để biết dữ liệu nào là quan trọng |
| 2.1.4 | *📌 BỔ SUNG: Prompt Engineering nâng cao* (Chain-of-Thought, Few-shot) | Thực hành: Soạn prompt để AI phân tích requirement |

#### 🗺️ Level 2.2: Chiến lược & Audit với AI
| Module | Skill repo | Nền tảng đi kèm (Checkpoint) |
|--------|------------|------------------------------|
| 2.2.1 | `designing-test-strategy` | **Checkpoint:** Phải hiểu về **Risk-Based Testing** (Module 1.1.4) |
| 2.2.2 | `auditing-test-quality` | **Checkpoint:** Phải biết **Testing Pyramid** để đánh giá phân phối test |
| 2.2.3 | *📌 BỔ SUNG: Non-functional Testing với AI* (Performance, Security) | Thực hành: Dùng AI để tạo kịch bản test tải |

#### 🛠️ Level 2.3: Automation & Tool Building với AI
| Module | Skill repo | Nền tảng đi kèm (Checkpoint) |
|--------|------------|------------------------------|
| 2.3.1 | `writing-automation-tests` | **Checkpoint:** Phải hiểu về **Page Object Model (POM)** và **Selector bền vững** |
| 2.3.2 | `analyzing-bugs-and-logs` | **Checkpoint:** Phải biết **Bug Lifecycle** và cấu trúc log cơ bản |
| 2.3.3 | `building-test-tools-with-api` | **Checkpoint:** Phải hiểu về **API & RESTful** căn bản |
| 2.3.4 | `writing-qe-skills` | **Checkpoint:** Tổng hợp: Phải biết đóng gói quy trình thành skill |
| 2.3.5 | *📌 BỔ SUNG: CI/CD & AI Test Automation* | Mô phỏng: Tích hợp AI test vào GitHub Actions |

---

### 🌌 HÀNH TINH 3: CHUYÊN SÂU & DỰ ÁN (ADVANCED & PROJECT)
*Mục tiêu: Tích hợp toàn diện và ứng dụng vào dự án thực tế.*

#### 🚀 Level 3.1: Kiểm thử Phi chức năng (Non-functional Testing)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 3.1.1 | Kiểm thử Hiệu năng (Performance Testing) | Thực hành: Tạo kịch bản load test với JMeter (có AI hỗ trợ) |
| 3.1.2 | Kiểm thử Bảo mật (Security Testing) | Case study: OWASP Top 10, SQL Injection, XSS |
| 3.1.3 | Kiểm thử Khả năng truy cập (Accessibility) | Thực hành: Kiểm tra ứng dụng cho người khiếm thị |
| 3.1.4 | Kiểm thử Tương thích (Compatibility) | Game: Chọn trình duyệt/thiết bị cần test |

#### 💼 Level 3.2: Quản lý & Chiến lược nâng cao
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 3.2.1 | Quản lý dự án kiểm thử (Test Management) | Mô phỏng: Lập kế hoạch test cho dự án 6 tháng |
| 3.2.2 | Đo lường & Báo cáo chất lượng (QA Metrics) | Dashboard: Phân tích defect density, test coverage |
| 3.2.3 | Tối ưu chi phí & Thời gian với AI | Case study: Dùng AI để giảm 30% thời gian test |
| 3.2.4 | Đánh giá rủi ro khi dùng AI trong QE (AI Hallucination, Bias, Security) | Workshop: Phân tích tình huống AI tạo ra test sai |

#### 🎯 Level 3.3: Đồ án Tốt nghiệp (Capstone Project)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 3.3.1 | Dự án WebApp E-commerce | **Nhiệm vụ:** Test một ứng dụng bán hàng hoàn chỉnh (được cung cấp sẵn) |
| 3.3.2 | Yêu cầu: Viết Test Strategy, Test Cases, Automation Script, Bug Report, và dùng AI để tăng hiệu suất | **Hình thức:** Nộp bộ sản phẩm, được AI và peer review |
| 3.3.3 | *📌 BỔ SUNG: Xây dựng Skill mới* | Đóng góp 1 quy trình mới thành skill cho repo |

---

## 5. 🚀 PHẦN 2: HÀNH TRÌNH KIẾN TRÚC SƯ (NEXT STAGE)

### 🌍 HÀNH TINH 4: KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE)

#### 🏗️ Level 4.1: Thiết kế cho khả năng kiểm thử (Design for Testability)
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 4.1.1 | Testability là gì? – Observability, Controllability | Interactive: Đánh giá testability của 1 kiến trúc microservices |
| 4.1.2 | Thiết kế API & UI cho test tự động (Test Hooks, Feature Toggles) | Case study: Thêm API endpoint `/test/reset-db` để hỗ trợ test |
| 4.1.3 | Test Double (Stub, Mock, Fake, Spy) – Khi nào dùng cái gì? | Game: Chọn Test Double phù hợp cho từng tình huống |
| 4.1.4 | Contract Testing (Pact) trong kiến trúc microservices | Thực hành: Viết contract test cho 1 service |
| 4.1.5 | *📌 BỔ SUNG: Thiết kế hệ thống test data pipeline* | Mô phỏng: Xây dựng pipeline sinh dữ liệu cho staging/prod |

#### 📊 Level 4.2: Chiến lược Tự động hóa cấp doanh nghiệp
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 4.2.1 | Đánh giá ROI của Automation – Khi nào nên automation? | Workshop: Tính toán cost-benefit cho 1 dự án thực tế |
| 4.2.2 | Chọn Framework phù hợp (Selenium, Cypress, Playwright, RestAssured) | Decision Tree: Chọn framework dựa trên yêu cầu dự án |
| 4.2.3 | Thiết kế Test Framework từ đầu | Code sandbox: Xây dựng framework template |
| 4.2.4 | Quản lý dữ liệu test trong CI/CD (Test Data as Code) | Thực hành: Tạo script seed database cho pipeline |
| 4.2.5 | Parallel Execution & Grid Testing | Mô phỏng: Cấu hình Selenium Grid trên cloud |

#### 🌐 Level 4.3: Performance & Scalability Architecture
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 4.3.1 | Performance Testing Strategy – Load, Stress, Spike, Soak | Case study: Thiết kế kịch bản cho Black Friday sale |
| 4.3.2 | Phân tích kết quả performance test (Throughput, Latency, Error Rate) | Dashboard: Chỉ ra bottleneck từ biểu đồ |
| 4.3.3 | Giám sát ứng dụng (APM) – Datadog, New Relic, Dynatrace | Thực hành: Cài đặt và đọc metrics |
| 4.3.4 | Tối ưu hóa hiệu năng – Caching, database indexing | Workshop: Đề xuất giải pháp tối ưu từ kết quả test |

---

### 🌍 HÀNH TINH 5: AI CHUYỂN ĐỔI & INNOVATION (AI TRANSFORMATION)

#### 🤯 Level 5.1: AI Strategy & Governance
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 5.1.1 | Xây dựng chiến lược AI cho QE – Tầm nhìn, lộ trình 1-3 năm | Workshop: Trình bày chiến lược AI cho 1 công ty giả định |
| 5.1.2 | Quản trị rủi ro AI trong QE (Hallucination, Bias, Data Privacy) | Case study: Đánh giá rủi ro cho AI testing tool |
| 5.1.3 | Đánh giá và Lựa chọn công cụ AI Testing | Decision Matrix: So sánh 5 công cụ AI (Test.ai, Mabl, Functionize...) |
| 5.1.4 | Xây dựng AI Testing Playbook – Quy trình, tiêu chuẩn, metric | Nhiệm vụ: Soạn 1 playbook mẫu cho team |

#### 🛠️ Level 5.2: Xây dựng AI Tooling nội bộ
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 5.2.1 | Fine-tune LLM cho tác vụ QE đặc thù | Thực hành: Fine-tune trên dataset bug report |
| 5.2.2 | Xây dựng Agent AI cho tự động hóa test | Project: Xây dựng agent với LangChain |
| 5.2.3 | RAG (Retrieval-Augmented Generation) cho QE | Thực hành: Xây RAG pipeline từ Jira tickets |
| 5.2.4 | Autonomous Testing – AI tự khám phá và test ứng dụng | Demo + thảo luận: Ưu/nhược điểm |

#### 📈 Level 5.3: Metrics & Measurement 4.0
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 5.3.1 | QE Metrics hiện đại – AI efficiency, test coverage AI-generated | Workshop: Xây dựng dashboard metric mới |
| 5.3.2 | Measuring AI effectiveness – Tỷ lệ bug do AI phát hiện | Case study: Phân tích dữ liệu thực tế |
| 5.3.3 | Data-driven Decision Making trong QE | Thực hành: Dùng AI để phân tích metrics và đề xuất chiến lược |

---

### 🌍 HÀNH TINH 6: LÃNH ĐẠO & TƯ VẤN (LEADERSHIP & CONSULTING)

#### 🧭 Level 6.1: Quality Culture & Organizational Change
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 6.1.1 | Xây dựng văn hóa chất lượng trong tổ chức | Role-play: Thuyết phục leadership đầu tư QA |
| 6.1.2 | Quản lý sự thay đổi (Change Management) khi áp dụng AI | Case study: Lộ trình chuyển đổi cho team 20 người |
| 6.1.3 | Mentoring & Coaching kỹ năng QE cho junior | Simulation: Hướng dẫn người mới qua các tình huống |
| 6.1.4 | Talent development – Xây dựng lộ trình phát triển cho team | Workshop: Tạo competency matrix cho QA team |

#### 💰 Level 6.2: Financial & Business Acumen
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 6.2.1 | Tối ưu hóa chi phí QE – Giảm cost mà vẫn đảm bảo chất lượng | Case study: Cắt giảm budget 30% nhưng giữ chất lượng |
| 6.2.2 | Calculating ROI of QE – Thuyết phục đầu tư cho QA | Workshop: Xây dựng business case |
| 6.2.3 | Vendor Management – Thuê ngoài test, chọn vendor | Role-play: Đàm phán hợp đồng với vendor |
| 6.2.4 | Tối ưu hóa test automation cost | Workshop: Tối ưu cloud cost cho CI/CD pipeline |

#### 🎯 Level 6.3: Strategic Consulting & Roadmap
| Module | Nội dung | Hình thức trong game |
|--------|----------|----------------------|
| 6.3.1 | Xây dựng QA Strategy 3-5 năm cho 1 tổ chức | Project: Viết QA vision & roadmap |
| 6.3.2 | Tư vấn chuyển đổi số trong QE cho khách hàng | Role-play: Tư vấn cho CIO của 1 ngân hàng |
| 6.3.3 | Xây dựng Center of Excellence (CoE) cho QA | Workshop: Thiết kế tổ chức CoE |
| 6.3.4 | Đo lường Maturity level của QE (CMMI, TMMi) | Assessment: Đánh giá mức độ trưởng thành của 1 công ty |

---

## 6. 🛠️ CÔNG NGHỆ & KIẾN TRÚC WEBAPP ĐỀ XUẤT

| Tầng | Công nghệ |
|------|-----------|
| Frontend | React/Next.js + TailwindCSS + Framer Motion (hiệu ứng game) |
| Game Engine | Phaser.js hoặc Canvas (cho bản đồ, nhân vật) |
| Backend | Node.js + Express hoặc Firebase |
| Database | PostgreSQL hoặc MongoDB (lưu tiến độ người dùng) |
| Code Runner | Judge0 API hoặc Docker sandbox |
| Auth | Google/GitHub OAuth |
| AI Integration | Claude API, Gemini API, OpenAI API |

---

## 7. 🎯 HỆ THỐNG ĐIỂM & PHẦN THƯỞNG

| Hoạt động | XP | Lưu ý |
|-----------|-----|-------|
| Xem bài học (video/text) | +20 | Tối đa 5 lần 1 bài |
| Làm quiz đúng | +30 | Sai không được điểm |
| Nộp bài thực hành | +50 – +150 | Chấm tự động hoặc mentor duyệt |
| Hoàn thành 1 module | +100 | Bonus cuối module |
| Hoàn thành 1 Pillar/Level | **+1000** + Huy hiệu | Phần thưởng lớn |
| Đồ án cuối khóa (Capstone) | **+2000** | Mở khóa khoá học nâng cao |

### 7.1. Huy hiệu đặc biệt
| Hành tinh | Huy hiệu |
|-----------|----------|
| Hành tinh 1 | 🏅 "Tân binh QA", "Người lập kế hoạch", "Thợ săn bug" |
| Hành tinh 2 | 🤖 "AI Orchestrator", "Prompt Master" |
| Hành tinh 3 | 🛡️ "Senior QE", "Security Guardian" |
| Hành tinh 4 | 🏗️ "Kiến trúc sư" |
| Hành tinh 5 | 🧠 "Nhà đổi mới AI" |
| Hành tinh 6 | 👑 "Lãnh đạo chất lượng" |

---

## 8. 📅 LỘ TRÌNH PHÁT TRIỂN SẢN PHẨM (ROADMAP)

| Phase | Thời gian | Nội dung |
|-------|-----------|----------|
| **MVP** | 4-6 tháng | Hành tinh 1 + 2 + 3 (8 skill repo + nền tảng cốt lõi) |
| **V2.0** | 6-12 tháng | Hành tinh 4 + 5 + 6 (Phần 2: Kiến trúc sư) |
| **V3.0** | 12-18 tháng | Tích hợp AI Mentor cá nhân hóa + Battle Mode (đấu trường) |
| **V4.0** | 18-24 tháng | Mở rộng DLC 1, 2, 3; kết nối với doanh nghiệp |

---

## 9. 🏆 TÍNH NĂNG ĐẶC BIỆT (KILLER FEATURES)

1.  **Dual-Track Selection:** Người dùng chọn Track A (AI trước) hoặc Track B (Nền tảng trước) khi bắt đầu.
2.  **Foundation Alert (Checkpoint):** Pop-up cảnh báo và quiz bắt buộc trước khi dùng AI ở Hành tinh 2.
3.  **AI Mentor với Personality:** Người học chọn mentor (VD: "Ông chủ khó tính", "Technical Guru").
4.  **Battle Mode:** Đấu trường giải quyết tình huống QE giữa các người học, có đồng hồ đếm ngược.
5.  **Peer Learning Circle:** Nhóm 3-5 người cùng level, review bài tập cho nhau.
6.  **Mô phỏng ứng dụng thực tế:** WebApp E-commerce giả, Log giả, Dashboard giả để thực hành.

---

## 10. 📋 CHECKLIST TRIỂN KHAI (ACTION ITEMS)

- [ ] Phân tích chi tiết 8 skill repo
- [ ] Thiết kế database schema (User, Progress, XP, Badges, Modules, Quizzes, Labs)
- [ ] Viết nội dung chi tiết cho 3 module đầu tiên (1.2.1 EP, 2.1.2 Generating Test Cases, Checkpoint kết nối)
- [ ] Xây dựng prototype UI cho bản đồ 3 Hành tinh đầu
- [ ] Phát triển hệ thống checkpoint (cơ chế khóa/mở khóa)
- [ ] Tích hợp AI API (Claude/Gemini) để chấm bài và gợi ý
- [ ] Xây dựng code sandbox cho thực hành automation

---

## 11. 📝 TÓM TẮT CÁC QUYẾT ĐỊNH CHÍNH TỪ CUỘC TRAO ĐỔI

1.  **Mục tiêu:** Xây dựng WebApp Game hóa đào tạo QE toàn diện, kết hợp cổ điển và AI.
2.  **Giá trị cốt lõi:** Người dùng AI phải hiểu nền tảng (Checkpoint bắt buộc).
3.  **Cấu trúc:** 6 Hành tinh (3 phần cơ bản + 3 phần nâng cao) + 3 DLC mở rộng.
4.  **Track A (AI):** Dùng 8 skill của repo làm nội dung chính, bổ sung một số module AI nâng cao.
5.  **Track B (Nền tảng):** Bổ sung toàn bộ phần kiến thức còn thiếu (EP/BVA, SDLC, Bug Lifecycle, POM, Non-functional, Testability...).
6.  **Kế hoạch phát triển:** MVP (4-6 tháng) tập trung vào Phần 1 (3 Hành tinh đầu), sau đó mở rộng sang Phần 2 và DLC.

---

## 12. 🔗 TÀI LIỆU THAM KHẢO

- Repo gốc: [https://github.com/huyphan13189/QE-AI](https://github.com/huyphan13189/QE-AI)
- ISTQB CT-GenAI Syllabus (Testing with Generative AI)
- Testing Pyramid & Test Design Techniques (ISTQB Foundation)
- Page Object Model & Test Automation Best Practices
- OWASP Top 10 (Security Testing)

---

**📌 Lưu ý:** Đây là bản kế hoạch tổng thể. Các module chi tiết (nội dung, quiz, thực hành) sẽ được thiết kế cụ thể trong các giai đoạn phát triển tiếp theo.

**🗓️ Ngày tạo:** 04/07/2026  
**✍️ Tác giả:** Senior QE & Instructional Designer
