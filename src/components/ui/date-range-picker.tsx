"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Props = {
  from?: string;
  to?: string;
  status?: string | null;
  orderId?: string;
  q?: string;
  // যে রুটে push করা হবে (ডিফল্ট /seller/shipping)
  basePath?: string;
  // সেলার একাউন্ট খোলার দিন (yyyy-MM-dd) — এর আগের তারিখ নির্বাচন করা যাবে না
  minDate?: string;
  // আজকের দিন (yyyy-MM-dd) — এর পরের তারিখ নির্বাচন করা যাবে না
  maxDate?: string;
};

export function DateRangePicker({ from, to, status, orderId, q, basePath, minDate, maxDate }: Props) {
  const resolvedBasePath = basePath ?? "/seller/shipping";
  const t = useTranslations("Common");
  const minDateObj = minDate ? new Date(minDate + "T00:00:00") : undefined;
  const maxDateObj = maxDate ? new Date(maxDate + "T00:00:00") : undefined;

  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState(2);
  const [range, setRange] = useState<DateRange | undefined>(() => {
    if (from || to) {
      return {
        from: from ? new Date(from + "T00:00:00") : undefined,
        to: to ? new Date(to + "T00:00:00") : undefined,
      };
    }
    return undefined;
  });

  useEffect(() => {
    const updateMonths = () => setMonths(window.innerWidth < 640 ? 1 : 2);
    updateMonths();
    window.addEventListener("resize", updateMonths);
    return () => window.removeEventListener("resize", updateMonths);
  }, []);

  function pushParams(nextFrom?: string, nextTo?: string) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (orderId) params.set("orderId", orderId);
    if (q) params.set("q", q);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    const qs = params.toString();
    router.push(qs ? `${resolvedBasePath}?${qs}` : resolvedBasePath);
  }

  const label =
    from && to
      ? `${format(new Date(from + "T00:00:00"), "dd-MMM-yyyy")} → ${format(
          new Date(to + "T00:00:00"),
          "dd-MMM-yyyy"
        )}`
      : from
      ? `${format(new Date(from + "T00:00:00"), "dd-MMM-yyyy")} → ...`
      : t("selectDate");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-9 gap-2 rounded-lg border-border/80 bg-background px-3 font-normal shadow-sm transition-colors hover:border-primary/50"
          aria-label={t("selectDateRange")}
        >
          <CalendarIcon className="size-4" />
          <span className="truncate">{label}</span>
          {(from || to) && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                setRange(undefined);
                pushParams();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  setRange(undefined);
                  pushParams();
                }
              }}
              className="ml-1 inline-flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted"
              aria-label={t("clearDate")}
            >
              <X className="size-3" />
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto rounded-xl border-border/60 p-0 shadow-lg" align="end">
        <Calendar
          mode="range"
          selected={range}
          onSelect={(r) => {
            setRange(r);
            if (r?.from && r?.to) {
              pushParams(
                format(r.from, "yyyy-MM-dd"),
                format(r.to, "yyyy-MM-dd")
              );
              setOpen(false);
            }
          }}
          numberOfMonths={months}
          defaultMonth={range?.from ?? (from ? new Date(from + "T00:00:00") : new Date())}
          startMonth={minDateObj}
          endMonth={maxDateObj}
          disabled={
            minDateObj || maxDateObj
              ? (date) => {
                  if (minDateObj && date < minDateObj) return true;
                  if (maxDateObj && date > maxDateObj) return true;
                  return false;
                }
              : undefined
          }
        />
      </PopoverContent>
    </Popover>
  );
}
