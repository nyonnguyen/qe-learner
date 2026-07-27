// Flat vi/en dictionaries for the "UI chrome" i18n layer (docs/DESIGN.md §50.3).
// Deliberately NOT next-intl / route-based `[locale]` — see §50.3 for why.
// Scope of translation (2026-07-13): GameNav labels, the /help page, and the
// 2 new "Ngôn ngữ"/"Hiển thị" sections on /settings. Everything else (map,
// planet, module, profile, learning content) stays Vietnamese-only for now.
//
// `vi` is the source of truth for the key set; `en` is typed against
// `Record<TranslationKey, string>` below so TypeScript itself catches any
// missing/typo'd key in `en` (excess-property + missing-property checking on
// an object literal assigned to an explicit type).
export const vi = {
  // --- Nav (GameNav) ---
  "nav.map": "Bản đồ",
  "nav.dlc": "DLC",
  "nav.profile": "Hồ sơ",
  "nav.help": "Trợ giúp",
  "nav.settings": "Cài đặt",
  "nav.logout": "Đăng xuất",

  // --- /help page ---
  "help.title": "Trợ giúp & Câu hỏi thường gặp",
  "help.subtitle": "Mọi thứ bạn cần biết để tự tìm câu trả lời trước khi hỏi.",

  "help.howItWorks.title": "Cách hoạt động",
  "help.howItWorks.intro":
    "Mỗi module trong game có 1 trong 3 trạng thái, xác định module nào bạn có thể chơi ngay bây giờ:",
  "help.howItWorks.lockedTitle": "🔒 Khoá (Locked)",
  "help.howItWorks.lockedDesc":
    "Module chưa mở — module TRƯỚC ĐÓ trong cùng Level (hoặc Level trước đó) chưa hoàn thành, hoặc module này có 1 \"Checkpoint\" (Foundation Alert) gắn kèm mà bạn chưa vượt qua.",
  "help.howItWorks.availableTitle": "🔓 Mở (Available)",
  "help.howItWorks.availableDesc":
    "Module đã mở, bạn có thể chơi ngay. Hoàn thành từng activity để nhận XP; module chuyển sang \"Hoàn thành\" khi mọi activity trong module đã đạt (pass) ít nhất 1 lần.",
  "help.howItWorks.completedTitle": "✅ Hoàn thành (Completed)",
  "help.howItWorks.completedDesc":
    "Bạn đã hoàn thành mọi activity trong module. Module hoàn thành mở khoá module tiếp theo trong Level; hoàn thành mọi module của 1 Level mở khoá module đầu tiên của Level tiếp theo.",
  "help.howItWorks.checkpointTitle": "🚧 Checkpoint (Foundation Alert)",
  "help.howItWorks.checkpointDesc":
    "Một số module quan trọng gắn thêm 1 bài kiểm tra nền tảng (\"checkpoint\") — module đó vẫn hiện \"Khoá\" cho tới khi bạn làm bài checkpoint và đạt điểm tối thiểu, DÙ module trước đó đã xong. Đây gọi là \"Foundation Alert\" — chỉ áp dụng cho ĐÚNG module được gắn checkpoint, không khoá cả Level hay cả Hành Tinh.",
  "help.howItWorks.note":
    "Đổi Track (A/B) ở trang Cài đặt KHÔNG khoá hay mở bất kỳ module nào — track chỉ là thứ tự gợi ý hiển thị.",

  "help.overview.title": "Tổng quan nội dung",
  "help.overview.intro":
    "Lộ trình chính gồm 6 Hành Tinh (theo thứ tự), cộng 3 gói DLC mở rộng chơi tự do.",
  "help.overview.planet1":
    "Hành Tinh 1 — Kiến Trúc Nền Tảng: tư duy & kỹ năng kiểm thử cốt lõi, chưa cần AI.",
  "help.overview.planet2":
    "Hành Tinh 2 — Thực Chiến Cùng AI: dùng AI như trợ lý kỷ luật, có checkpoint kiểm tra nền tảng.",
  "help.overview.planet3":
    "Hành Tinh 3 — Chuyên Sâu & Dự Án: tích hợp kỹ năng vào dự án thực tế, kiểm thử phi chức năng.",
  "help.overview.planet4":
    "Hành Tinh 4 — Kiến Trúc Hệ Thống: từ kiểm thử tính năng có sẵn tới thiết kế hệ thống kiểm thử được ngay từ đầu.",
  "help.overview.planet5":
    "Hành Tinh 5 — AI Chuyển Đổi & Innovation: chiến lược AI cấp tổ chức, quản trị rủi ro, đo lường hiệu quả.",
  "help.overview.planet6":
    "Hành Tinh 6 — Lãnh Đạo & Tư Vấn: văn hoá tổ chức, tài chính, tư vấn chiến lược chất lượng dài hạn.",
  "help.overview.dlcIntro": "3 gói DLC — nội dung mở rộng, không bắt buộc, không có khoá hay huy hiệu:",
  "help.overview.dlc1":
    "DLC 1 — Ngành Đặc Thù: rủi ro chất lượng riêng của từng ngành (Banking, Healthcare, E-commerce, Games, Automotive).",
  "help.overview.dlc2":
    "DLC 2 — Data & AIOps: phân tích dữ liệu test, giám sát chất lượng model AI, kiểm thử privacy.",
  "help.overview.dlc3":
    "DLC 3 — Chứng chỉ Quốc tế: kỹ thuật nâng cao (pairwise), chuẩn tài liệu ISO 29119, chaos engineering trên cloud.",

  "help.faq.title": "Câu hỏi thường gặp",
  "help.faq.q1": "Vì sao Hành Tinh 2 vẫn khoá dù tôi đã xong Hành Tinh 1?",
  "help.faq.a1":
    "Module đầu tiên của Hành Tinh 2 (\"2.1.1\") gắn 1 Checkpoint (\"checkpoint-prompt-structure\" — đặt câu hỏi rõ ràng trước khi Prompt AI). Bạn cần làm bài checkpoint này và đạt điểm tối thiểu (70%) trước khi module 2.1.1 mở — đây KHÔNG phải khoá \"phải xong toàn bộ Hành Tinh 1 mới mở Hành Tinh 2\" (không có gate liên-hành-tinh trong game), mà là Foundation Alert gắn riêng vào đúng module đó. Vào trang checkpoint được gợi ý ngay trên module để làm bài.",
  "help.faq.q2": "XP dùng để làm gì?",
  "help.faq.a2":
    "XP là điểm tích luỹ khi hoàn thành activity (chỉ tính lần ĐẦU TIÊN đạt/pass mỗi activity), cộng thêm khi hoàn thành cả module hoặc cả Level (ở 6 Hành Tinh chính). XP hiển thị trên thanh XP ở đầu trang và trang Hồ sơ — hiện tại chưa dùng để mở khoá gì thêm, chỉ để theo dõi tiến độ.",
  "help.faq.q3": "Đổi Track (A/B) có mất tiến độ không?",
  "help.faq.a3":
    "Không. Track chỉ là thứ tự gợi ý hiển thị nội dung, không phải cơ chế khoá — đổi tự do bất kỳ lúc nào ở trang Cài đặt mà không ảnh hưởng module đã mở khoá hay XP đã có.",
  "help.faq.q4": "DLC có cần mở khoá theo thứ tự không?",
  "help.faq.a4":
    "Không. Nội dung DLC (Ngành Đặc Thù, Data & AIOps, Chứng chỉ Quốc tế) luôn ở trạng thái mở (\"Available\"), không có checkpoint hay thứ tự bắt buộc — chơi module nào bạn muốn, bất kỳ lúc nào.",
  "help.faq.q5": "Làm sao dùng API key AI của riêng tôi?",
  "help.faq.a5":
    "Vào trang Cài đặt → mục \"AI của bạn\" → chọn nhà cung cấp (Claude/Gemini/OpenAI) và dán API key riêng. Sau khi lưu, mọi lượt dùng AI của bạn (roleplay, chấm điểm...) sẽ dùng key riêng, không giới hạn số lượt như key chung.",
  "help.faq.q6": "Khi nào tôi nhận huy hiệu?",
  "help.faq.a6":
    "Mỗi Hành Tinh chính (1-6) có 1 huy hiệu, trao tự động ngay khi bạn hoàn thành module CUỐI CÙNG của Hành Tinh đó. DLC không có huy hiệu (nội dung mở rộng, không cần cam kết hoàn thành).",

  "help.tips.title": "Mẹo nhanh",
  "help.tips.item1":
    "Đổi Track (A/B) bất kỳ lúc nào ở Cài đặt — không mất tiến độ, chỉ đổi thứ tự gợi ý hiển thị.",
  "help.tips.item2": "Dùng API key AI riêng (BYOK) ở Cài đặt để không giới hạn số lượt gọi AI.",
  "help.tips.item3": "DLC luôn ở trạng thái mở (Available), không có gate — chơi bất kỳ module DLC nào ngay bây giờ.",

  // --- /settings additions ---
  "settings.language.title": "Ngôn ngữ",
  "settings.language.description":
    "Chỉ áp dụng cho giao diện (nav, trang Trợ giúp, mục này) — nội dung học vẫn bằng tiếng Việt.",
  "settings.language.vi": "Tiếng Việt",
  "settings.language.en": "English",
  "settings.display.title": "Hiển thị",
  "settings.display.description": "Tuỳ chỉnh cỡ chữ và kiểu chữ cho riêng thiết bị này.",
  "settings.display.fontSize": "Cỡ chữ",
  "settings.display.fontFamily": "Kiểu chữ",
  "settings.display.sizeSm": "Nhỏ",
  "settings.display.sizeMd": "Vừa",
  "settings.display.sizeLg": "Lớn",
  "settings.display.sizeXl": "Rất lớn",
  "settings.display.familyDefault": "Mặc định",
  "settings.display.familyAccessible": "Dễ đọc hơn",
// --- Notification + Nhóm thảo luận (docs/DESIGN.md §59.7) ---
  // Chỉ 2 trang học viên nhìn thấy được dịch; /admin/* cố ý giữ tiếng Việt.
  "nav.notifications": "Thông báo",
  "nav.rooms": "Nhóm thảo luận",
  "nav.admin": "Admin",

  "notifications.title": "Thông báo",
  "notifications.subtitle": "Thông báo hệ thống, tin từ admin và gợi ý bài học dành riêng cho bạn.",
  "notifications.loading": "Đang tải thông báo…",
  "notifications.loadError": "Không tải được thông báo. Thử lại sau.",
  "notifications.empty": "Bạn chưa có thông báo nào.",
  "notifications.allRead": "Bạn đã đọc hết thông báo.",
  "notifications.unreadCount": "{count} thông báo chưa đọc",
  "notifications.markAllRead": "Đánh dấu đã đọc tất cả",
  "notifications.markRead": "Đánh dấu đã đọc",
  "notifications.openLink": "Mở phần học",
  "notifications.unreadDot": "Chưa đọc",

  "rooms.title": "Nhóm thảo luận",
  "rooms.subtitle": "Thảo luận cùng các học viên khác trong nhóm bạn được thêm vào.",
  "rooms.manage": "Quản lý nhóm",
  "rooms.loading": "Đang tải…",
  "rooms.loadError": "Không tải được nội dung nhóm. Thử lại sau.",
  "rooms.empty": "Chưa có tin nhắn nào — hãy mở đầu cuộc thảo luận.",
  "rooms.emptyList": "Bạn chưa thuộc nhóm nào. Admin sẽ thêm bạn vào nhóm khi có buổi học/thảo luận chung.",
  "rooms.members": "thành viên",
  "rooms.messages": "tin nhắn",
  "rooms.newBadge": "mới",
  "rooms.messageLabel": "Nội dung tin nhắn",
  "rooms.placeholder": "Nhập tin nhắn… (Enter để gửi, Shift+Enter để xuống dòng)",
  "rooms.send": "Gửi",
  "rooms.sending": "Đang gửi…",
  "rooms.formatHint": "Hỗ trợ markdown cơ bản (**đậm**, `code`), emoji, link web; link YouTube/Vimeo sẽ được nhúng video.",
};


export type TranslationKey = keyof typeof vi;

export const en: Record<TranslationKey, string> = {
  "nav.map": "Map",
  "nav.dlc": "DLC",
  "nav.profile": "Profile",
  "nav.help": "Help",
  "nav.settings": "Settings",
  "nav.logout": "Log out",

  "help.title": "Help & FAQ",
  "help.subtitle": "Everything you need to find your own answers before asking.",

  "help.howItWorks.title": "How it works",
  "help.howItWorks.intro":
    "Every module in the game has one of three states, which determine what you can play right now:",
  "help.howItWorks.lockedTitle": "🔒 Locked",
  "help.howItWorks.lockedDesc":
    "The module isn't open yet — either the PREVIOUS module in the same Level (or the previous Level) isn't finished, or this module has a \"Checkpoint\" (Foundation Alert) attached that you haven't passed yet.",
  "help.howItWorks.availableTitle": "🔓 Available",
  "help.howItWorks.availableDesc":
    "The module is open and ready to play. Complete each activity to earn XP; the module becomes \"Completed\" once every activity in it has passed at least once.",
  "help.howItWorks.completedTitle": "✅ Completed",
  "help.howItWorks.completedDesc":
    "You've finished every activity in the module. Completing a module unlocks the next module in the same Level; finishing every module in a Level unlocks the first module of the next Level.",
  "help.howItWorks.checkpointTitle": "🚧 Checkpoint (Foundation Alert)",
  "help.howItWorks.checkpointDesc":
    "Some key modules attach an extra foundational quiz (a \"checkpoint\") — that module stays \"Locked\" until you take the checkpoint and reach the minimum score, EVEN IF the previous module is done. This is called a \"Foundation Alert\" — it only gates the ONE module it's attached to, never an entire Level or Planet.",
  "help.howItWorks.note":
    "Switching Track (A/B) on the Settings page does NOT lock or unlock any module — track is only a suggested display order.",

  "help.overview.title": "Content overview",
  "help.overview.intro": "The main roadmap has 6 Planets (in order), plus 3 optional DLC packs you can play freely.",
  "help.overview.planet1":
    "Planet 1 — Foundational Architecture: core testing mindset & skills, no AI needed yet.",
  "help.overview.planet2":
    "Planet 2 — Working With AI: use AI as a disciplined assistant, includes foundational checkpoints.",
  "help.overview.planet3":
    "Planet 3 — Deep Dive & Projects: integrate skills into real projects, non-functional testing.",
  "help.overview.planet4":
    "Planet 4 — System Architecture: from testing existing features to designing systems that are testable by design.",
  "help.overview.planet5":
    "Planet 5 — AI Transformation & Innovation: org-level AI strategy, risk governance, measuring impact.",
  "help.overview.planet6":
    "Planet 6 — Leadership & Consulting: org culture, finance, long-term quality strategy consulting.",
  "help.overview.dlcIntro": "3 DLC packs — optional extra content, no locks or badges:",
  "help.overview.dlc1":
    "DLC 1 — Industry Specifics: quality risks unique to each industry (Banking, Healthcare, E-commerce, Games, Automotive).",
  "help.overview.dlc2":
    "DLC 2 — Data & AIOps: test data analytics, AI model quality monitoring, privacy testing.",
  "help.overview.dlc3":
    "DLC 3 — International Certifications: advanced techniques (pairwise), ISO 29119 documentation, cloud chaos engineering.",

  "help.faq.title": "FAQ",
  "help.faq.q1": "Why is Planet 2 still locked even though I finished Planet 1?",
  "help.faq.a1":
    "The first module of Planet 2 (\"2.1.1\") attaches a Checkpoint (\"checkpoint-prompt-structure\" — asking clear questions before prompting AI). You need to take this checkpoint and reach the minimum score (70%) before module 2.1.1 opens — this is NOT a \"finish all of Planet 1 first\" gate (there is no cross-planet gate in the game), it's a Foundation Alert attached to that one module. Take the checkpoint via the link shown on the module itself.",
  "help.faq.q2": "What is XP for?",
  "help.faq.a2":
    "XP accumulates when you complete activities (only counted the FIRST time you pass each activity), plus bonuses for finishing a module or a whole Level (on the 6 main Planets). It's shown on the XP bar and your Profile page — right now it doesn't unlock anything else, it's just progress tracking.",
  "help.faq.q3": "Does switching Track (A/B) lose my progress?",
  "help.faq.a3":
    "No. Track is only a suggested display order, not a lock mechanism — switch freely anytime on the Settings page without affecting unlocked modules or earned XP.",
  "help.faq.q4": "Do I need to unlock DLC modules in order?",
  "help.faq.a4":
    "No. DLC content (Industry Specifics, Data & AIOps, International Certifications) is always \"Available\", with no checkpoints or required order — play whichever module you want, whenever you want.",
  "help.faq.q5": "How do I use my own AI API key?",
  "help.faq.a5":
    "Go to Settings → \"Your AI\" → pick a provider (Claude/Gemini/OpenAI) and paste your own API key. Once saved, every AI call you make (roleplay, grading...) uses your own key, with no usage limit like the shared key.",
  "help.faq.q6": "When do I earn a badge?",
  "help.faq.a6":
    "Each main Planet (1-6) has one badge, awarded automatically as soon as you complete the LAST module of that Planet. DLC content has no badges (it's optional bonus content).",

  "help.tips.title": "Quick tips",
  "help.tips.item1":
    "Switch Track (A/B) anytime in Settings — no progress lost, it only changes the suggested display order.",
  "help.tips.item2": "Use your own AI API key (BYOK) in Settings for unlimited AI calls.",
  "help.tips.item3": "DLC is always Available, with no gate — play any DLC module right now.",

  "settings.language.title": "Language",
  "settings.language.description":
    "Only applies to the UI chrome (nav, Help page, this section) — learning content stays in Vietnamese.",
  "settings.language.vi": "Tiếng Việt",
  "settings.language.en": "English",
  "settings.display.title": "Display",
  "settings.display.description": "Customize font size and font family for this device.",
  "settings.display.fontSize": "Font size",
  "settings.display.fontFamily": "Font family",
  "settings.display.sizeSm": "Small",
  "settings.display.sizeMd": "Medium",
  "settings.display.sizeLg": "Large",
  "settings.display.sizeXl": "Extra large",
  "settings.display.familyDefault": "Default",
  "settings.display.familyAccessible": "Accessible",
"nav.notifications": "Notifications",
  "nav.rooms": "Discussion",
  "nav.admin": "Admin",

  "notifications.title": "Notifications",
  "notifications.subtitle": "System alerts, admin messages and learning recommendations for you.",
  "notifications.loading": "Loading notifications…",
  "notifications.loadError": "Couldn't load notifications. Try again later.",
  "notifications.empty": "You have no notifications yet.",
  "notifications.allRead": "You're all caught up.",
  "notifications.unreadCount": "{count} unread notifications",
  "notifications.markAllRead": "Mark all as read",
  "notifications.markRead": "Mark as read",
  "notifications.openLink": "Open lesson",
  "notifications.unreadDot": "Unread",

  "rooms.title": "Discussion groups",
  "rooms.subtitle": "Talk with the other learners in the groups you've been added to.",
  "rooms.manage": "Manage groups",
  "rooms.loading": "Loading…",
  "rooms.loadError": "Couldn't load this group. Try again later.",
  "rooms.empty": "No messages yet — start the conversation.",
  "rooms.emptyList": "You're not in any group yet. An admin adds you when a shared session starts.",
  "rooms.members": "members",
  "rooms.messages": "messages",
  "rooms.newBadge": "new",
  "rooms.messageLabel": "Message body",
  "rooms.placeholder": "Type a message… (Enter to send, Shift+Enter for a new line)",
  "rooms.send": "Send",
  "rooms.sending": "Sending…",
  "rooms.formatHint": "Basic markdown (**bold**, `code`), emoji and web links supported; YouTube/Vimeo links are embedded.",
};

