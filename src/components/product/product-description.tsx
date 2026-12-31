"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { sanitizeRichHtml } from "@/lib/rich-text";

// বেশি লম্বা বিবরণ ভাঁজ করে রাখার উচ্চতা (পিক্সেল)
const COLLAPSED_HEIGHT = 760;

// পণ্যের বিবরণ — আসল পেজ ও প্রিভিউ দুটোতেই একই দেখায়
export function ProductDescription({
  description,
  highlights = [],
}: {
  description: string;
  highlights?: string[];
}) {
  const html = sanitizeRichHtml(description ?? "");
  const hasHighlights = highlights.length > 0;
  const [expanded, setExpanded] = useState(false);
  const [needsToggle, setNeedsToggle] = useState(false);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const check = () => setNeedsToggle(el.scrollHeight > COLLAPSED_HEIGHT + 24);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [html]);

  if (!html.trim() && !hasHighlights) return null;

  const collapsed = needsToggle && !expanded;

  return (
    <section className="mt-6 rounded-2xl border bg-card p-4 shadow-sm md:mt-10 md:p-6 lg:p-8">
      <div className="mb-5 flex items-center gap-2.5 border-b pb-4">
        <span className="h-5 w-1 rounded-full bg-primary" aria-hidden="true" />
        <h2 className="text-lg font-bold md:text-xl">প্রোডাক্ট বিবরণ</h2>
      </div>

      {hasHighlights && (
        <ul className="mb-5 list-disc space-y-2 rounded-xl border border-border/60 bg-muted/30 px-5 py-4 pl-8 text-[15px] leading-relaxed text-foreground/85 marker:text-primary">
          {highlights.map((item, i) => (
            <li key={i} className="break-words [overflow-wrap:anywhere]">
              {item}
            </li>
          ))}
        </ul>
      )}

      {html.trim() && (
        <div className="relative">
          <div
            ref={innerRef}
            className="overflow-hidden"
            style={collapsed ? { maxHeight: COLLAPSED_HEIGHT } : undefined}
          >
            <div
              className="break-words whitespace-pre-line text-base leading-8 text-foreground/90 [overflow-wrap:anywhere] [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_b]:font-semibold [&_b]:text-foreground [&_blockquote]:my-4 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:bg-muted/40 [&_blockquote]:py-2 [&_blockquote]:pl-4 [&_h1]:mt-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-foreground [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_hr]:my-5 [&_img]:mx-auto [&_img]:my-5 [&_img]:block [&_img]:h-auto [&_img]:max-h-[560px] [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-border/70 [&_img]:bg-white [&_img]:object-contain [&_li]:ml-5 [&_ol]:my-2 [&_ol]:list-decimal [&_p]:my-2 [&_strong]:font-semibold [&_strong]:text-foreground [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2 [&_ul]:my-2 [&_ul]:list-disc"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
          {collapsed && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card to-transparent" />
          )}
        </div>
      )}

      {needsToggle && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border px-5 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/5"
          >
            {expanded ? (
              <>
                কম দেখুন <ChevronUp className="size-4" />
              </>
            ) : (
              <>
                আরও দেখুন <ChevronDown className="size-4" />
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
