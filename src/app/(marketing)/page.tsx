"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Orbit, Rocket, ShieldCheck } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Starfield } from "@/components/game/starfield";
import { ThemeToggle } from "@/components/game/theme-toggle";

// Landing page (marketing, public) — docs/DESIGN.md §9: cosmic theme, hero,
// CTA. Keeps the existing e2e-tested contract exactly ("QE-Learner" heading +
// "Bắt đầu học" link — see tests/e2e/landing.spec.ts) while replacing the
// Phase 0 placeholder with a real hero + feature explainer.
const FEATURES = [
  {
    icon: Orbit,
    title: "6 Hành tinh, 18 Level",
    description:
      "Một bản đồ học tập trọn vẹn: từ tư duy chất lượng, kỹ thuật thiết kế test cổ điển, tới thực chiến AI — mỗi hành tinh một chủ đề, một tông màu riêng.",
  },
  {
    icon: Rocket,
    title: "XP, huy hiệu, tiến độ thật",
    description:
      "Làm lại bao nhiêu lần cũng được — XP chỉ tính cho lần đầu bạn vượt qua mỗi hoạt động, khuyến khích ôn tập không sợ mất điểm.",
  },
  {
    icon: ShieldCheck,
    title: "Checkpoint nền tảng",
    description:
      'Muốn học nhanh cùng AI (Track A)? Bạn vẫn phải vượt Checkpoint nền tảng — đảm bảo hiểu bản chất, không bị AI "dắt mũi".',
  },
];

export default function LandingPage() {
  const shouldReduceMotion = useReducedMotion();
  const fadeUp = (delay: number) => ({
    initial: shouldReduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: shouldReduceMotion ? { duration: 0 } : { delay, duration: 0.5, ease: "easeOut" as const },
  });

  return (
    <div className="relative min-h-screen overflow-hidden">
      <Starfield />
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <span className="font-heading text-lg font-semibold">QE-Learner</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/auth/signin" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Đăng nhập
            </Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center sm:px-8">
          <motion.span
            {...fadeUp(0)}
            className="rounded-full bg-primary/10 px-4 py-1 text-sm font-medium text-primary"
          >
            Vừa chơi vừa học Quality Engineering
          </motion.span>
          <motion.h1 {...fadeUp(0.05)} className="font-heading text-4xl font-bold tracking-tight sm:text-6xl">
            QE-Learner
          </motion.h1>
          <motion.p {...fadeUp(0.1)} className="max-w-2xl text-lg text-muted-foreground">
            Chinh phục bản đồ 6 hành tinh Quality Engineering qua các hoạt động tương tác — quiz, kéo-thả, phân
            tích tình huống thật — thay vì đọc tài liệu suông. Nhận XP, huy hiệu, và một AI mentor đồng hành.
          </motion.p>
          <motion.div {...fadeUp(0.15)} className="flex flex-col gap-3 sm:flex-row">
            <Link href="/auth/signin" className={buttonVariants({ variant: "default", size: "lg" })}>
              Bắt đầu học
            </Link>
          </motion.div>
        </main>

        <section className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-16 sm:grid-cols-3 sm:px-8">
          {FEATURES.map((feature, i) => (
            <motion.div key={feature.title} {...fadeUp(0.2 + i * 0.08)}>
              <Card className="h-full">
                <CardHeader>
                  <feature.icon className="size-6 text-primary" aria-hidden />
                  <CardTitle>{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </section>
      </div>
    </div>
  );
}
