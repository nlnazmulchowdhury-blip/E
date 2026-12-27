"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarIcon, ChevronDown, RotateCcw, Sun } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";


const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const parseDay = (value: string) => new Date(`${value}T00:00:00`);

type Props = {
  from?: string;
  to?: string;
  minDate: string;
  maxDate: string;
};

type Range = { from: Date | undefined; to?: Date | undefined };

export function EarningsDateFilter({ from, to, minDate, maxDate }: Props) {
  const t = useTranslations("SellerDateFilter");
  const router = useRouter();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-GB";
  const fmtInput = (d: Date) =>
    new Intl.DateTimeFormat(intlLocale, { day: "2-digit", month: "short", year: "numeric" }).format(d);
  const weekdayName = (d: Date) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: "short" }).format(d);
  const [open, setOpen] = useState(false);

  const min = parseDay(minDate);
  const max = parseDay(maxDate);

  const appliedFrom = from ? parseDay(from) : undefined;
  const appliedTo = to ? parseDay(to) : undefined;

  const [anchor, setAnchor] = useState<Date | undefined>();
  const [rangeEnd, setRangeEnd] = useState<Date | undefined>();
  const [selecting, setSelecting] = useState(false);
  const [hovered, setHovered] = useState<Date | undefined>();

  useEffect(() => {
    setAnchor(appliedFrom ?? max);
    setRangeEnd(appliedTo ?? (appliedFrom ? appliedFrom : max));
    setSelecting(false);
    setHovered(undefined);
  }, [from, to, minDate, maxDate]);

  useEffect(() => {
    setOpen(false);
  }, [from, to]);

  function handleDayClick(day: Date) {
    if (!selecting || !anchor) {
      setAnchor(day);
      setRangeEnd(undefined);
      setSelecting(true);
      return;
    }
    const start = day < anchor ? day : anchor;
    const end = day < anchor ? anchor : day;
    setAnchor(start);
    setRangeEnd(end);
    setSelecting(false);
    setHovered(undefined);
    apply(start, end);
  }

  function apply(start: Date, end: Date) {
    const f = isoDay(start);
    const t = isoDay(end);
    router.push(`/seller/earnings?from=${f}&to=${t}`);
    setOpen(false);
  }

  function clear() {
    setAnchor(undefined);
    setRangeEnd(undefined);
    setSelecting(false);
    setHovered(undefined);
    router.push("/seller/earnings");
    setOpen(false);
  }

  const displayRange: Range = (() => {
    if (anchor) {
      if (rangeEnd) return { from: anchor, to: rangeEnd };
      const end = hovered ?? anchor;
      const start = hovered && hovered < anchor ? hovered : anchor;
      const finish = hovered && hovered < anchor ? anchor : end;
      return { from: start, to: finish };
    }
    return { from: max, to: max };
  })();

  // ট্রিগারে দেখানোর তারিখ (বাছা না থাকলে পুরো সময়সীমা)
  const leftDate = appliedFrom ?? min;
  const rightDate = appliedTo ?? (appliedFrom ? appliedFrom : max);

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        if (!v) setHovered(undefined);
        setOpen(v);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("selectDate")}
          className="flex items-center gap-0 rounded-lg border border-info bg-white px-1 py-1 shadow-sm transition hover:shadow-md"
        >
          <span className="rounded-md border border-info/30 bg-info-soft/40 px-2.5 py-1 text-sm font-medium text-foreground">
            {fmtInput(leftDate)}
          </span>
          <span className="px-2 text-disabled-foreground">→</span>
          <span className="rounded-md border border-info/30 bg-info-soft/40 px-2.5 py-1 text-sm font-medium text-foreground">
            {fmtInput(rightDate)}
          </span>
          <span className="ml-1 flex size-8 items-center justify-center rounded-md text-info">
            <CalendarIcon className="size-4" />
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-auto rounded-xl border border-border bg-white p-0 shadow-xl"
      >
        <div className="relative">
          {/* উপরের ছোট তীর */}
          <div className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 border-l border-t border-border bg-white" />
          <Calendar
            mode="range"
            selected={displayRange}
            onDayClick={(day) => handleDayClick(day)}
            onDayMouseEnter={(day) => {
              if (selecting) setHovered(day);
            }}
            onDayMouseLeave={() => setHovered(undefined)}
            defaultMonth={(() => {
              const oneMonthBeforeMax = new Date(max.getFullYear(), max.getMonth() - 1, 1);
              const from = displayRange.from ?? max;
              return from > oneMonthBeforeMax ? oneMonthBeforeMax : from;
            })()}
            disabled={(day) => day < min || day > max}
            numberOfMonths={2}
            className="p-3 [--cell-radius:0.375rem] [--cell-size:--spacing(8)]"
            formatters={{
              formatWeekdayName: (day: Date) => weekdayName(day),
              formatCaption: (day: Date) => day.toLocaleString("en-GB", { month: "short", year: "numeric" }),
            }}
            classNames={{
              month_caption: "flex h-8 w-full items-center justify-center px-8 text-sm font-semibold text-foreground",
              nav: "absolute inset-x-0 top-0 flex items-center justify-between px-1",
              weekday: "flex-1 py-1 text-[0.7rem] font-medium text-muted-foreground",
              week: "mt-1 flex w-full",
              months: "flex flex-col gap-4 sm:flex-row",
            }}
          />

          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
            <button
              type="button"
              onClick={clear}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              {t("allDays")}
            </button>
            <button
              type="button"
              onClick={() => apply(max, max)}
              className="flex items-center gap-1.5 rounded-md bg-info-soft px-2 py-1 text-xs font-semibold text-info transition hover:bg-info-soft"
            >
              <Sun className="size-3.5" />
              {t("today")}
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}