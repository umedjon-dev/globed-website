"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, HelpCircle } from "lucide-react";
import { useState } from "react";
import { useT } from "@/i18n";

export function LandingFaq() {
  const { t } = useT();
  const FAQ_ITEMS = [
    { q: t.faq.q1, a: t.faq.a1 },
    { q: t.faq.q2, a: t.faq.a2 },
    { q: t.faq.q3, a: t.faq.a3 },
    { q: t.faq.q4, a: t.faq.a4 },
  ];
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="py-16 sm:py-20 border-t border-[var(--border-subtle)]">
      <div className="max-w-[820px] mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-1.5 font-mono-num text-[11.5px] font-bold text-[var(--accent-text)] mb-3">
            <HelpCircle className="w-3.5 h-3.5" />
            {t.faq.kicker}
          </div>
          <h2 className="font-display text-[28px] sm:text-[36px] font-semibold leading-[1.12]">
            {t.faq.title}
          </h2>
        </div>

        <div className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className={`card transition-colors ${
                  isOpen
                    ? "border-[var(--accent)]/60"
                    : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="font-display font-bold text-[15.5px] text-[var(--text-primary)]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--accent-text)] shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-[14px] text-[var(--text-secondary)] leading-relaxed">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
