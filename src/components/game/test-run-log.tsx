"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

// The landing page's signature motion (docs/DESIGN.md §60, mirroring
// sde-learner's boot log): a test run that types itself out. The last three
// lines are the whole product in miniature — a bug found by a boundary case, an
// AI mentor that explains WHY instead of just handing over the answer.
const LINES: Array<[string, string]> = [
  ["PASS", "TC-001 đăng nhập với email hợp lệ"],
  ["PASS", "TC-002 đăng nhập sai mật khẩu → thông báo lỗi"],
  ["PASS", "TC-014 giỏ hàng: 1 sản phẩm, tồn kho = 1"],
  ["INFO", "phân tích giá trị biên: qty ∈ {0, 1, 99, 100, 101}"],
  ["FAIL", "TC-021 qty = 100 (biên trên) → server 500"],
  ["INFO", "mentor: bạn vừa tìm ra bug bằng BVA — đây là vì sao nó hiệu quả"],
  ["PASS", "TC-021 chạy lại sau khi dev sửa → 200 OK"],
  ["INFO", "24/24 test case · 1 bug thật · +150 XP"],
];

export function TestRunLog() {
  const reduced = useReducedMotion();
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (reduced) return;
    // setState happens in the timer callback, never synchronously in the effect
    // body — the latter causes cascading renders and React lints against it.
    const timer = setInterval(() => {
      setTyped((n) => {
        if (n >= LINES.length) {
          clearInterval(timer);
          return n;
        }
        return n + 1;
      });
    }, 380);
    return () => clearInterval(timer);
  }, [reduced]);

  // Reduced motion gets the whole log immediately: the information is the point,
  // the typing is the flourish.
  const shown = reduced ? LINES.length : typed;

  return (
    <div className="panel terminal overflow-hidden p-4 text-left" aria-label="Kết quả một lượt chạy test">
      <div className="mb-3 flex items-center gap-2 border-b border-hairline pb-2">
        <span className="size-2 rounded-full bg-fault/70" aria-hidden />
        <span className="size-2 rounded-full bg-power/70" aria-hidden />
        <span className="size-2 rounded-full bg-ok/70" aria-hidden />
        <span className="silkscreen ml-2">qe-learner — test run</span>
      </div>
      <ul className="space-y-1">
        {LINES.slice(0, shown).map(([status, text], index) => (
          <li
            key={text}
            className={reduced ? undefined : "rise-in"}
            style={{ animationDelay: `${index * 20}ms` }}
          >
            <span
              className={
                status === "PASS" ? "text-ok" : status === "FAIL" ? "text-fault" : "text-ink-faint"
              }
            >
              [{status.padEnd(4)}]
            </span>{" "}
            <span className="text-ink-dim">{text}</span>
          </li>
        ))}
      </ul>
      {shown >= LINES.length && (
        <p className="mt-2 text-signal">
          qe@learner:~$ <span className="caret-blink">▌</span>
        </p>
      )}
    </div>
  );
}
