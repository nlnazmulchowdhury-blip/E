"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";

type Initial = {
  q: string;
  filter: string;
  sort: string;
  regFrom: string;
  regTo: string;
  ordersMin: string;
  ordersMax: string;
  spendMin: string;
  spendMax: string;
  activeFrom: string;
  activeTo: string;
};

export default function CustomersToolbar({ initial }: { initial: Initial }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(initial.q);
  const [filter, setFilter] = useState(initial.filter);
  const [sort, setSort] = useState(initial.sort);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [regFrom, setRegFrom] = useState(initial.regFrom);
  const [regTo, setRegTo] = useState(initial.regTo);
  const [ordersMin, setOrdersMin] = useState(initial.ordersMin);
  const [ordersMax, setOrdersMax] = useState(initial.ordersMax);
  const [spendMin, setSpendMin] = useState(initial.spendMin);
  const [spendMax, setSpendMax] = useState(initial.spendMax);
  const [activeFrom, setActiveFrom] = useState(initial.activeFrom);
  const [activeTo, setActiveTo] = useState(initial.activeTo);

  // Debounced search
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (q !== initial.q) apply({ q });
    }, 450);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function apply(next: Partial<Record<string, string>>) {
    const params = new URLSearchParams(sp.toString());
    const merged = {
      q,
      filter,
      sort,
      regFrom,
      regTo,
      ordersMin,
      ordersMax,
      spendMin,
      spendMax,
      activeFrom,
      activeTo,
      ...next,
    };
    // reset page on new filter
    params.delete("page");
    Object.entries(merged).forEach(([k, v]) => {
      if (v) params.set(k, v);
      else params.delete(k);
    });
    // map keys to expected query names
    // q->q, filter->filter, sort->sort already
    startTransition(() => {
      router.push(`/admin/customers?${params.toString()}`);
    });
  }

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") apply({ q });
            }}
            placeholder="নাম, ইমেইল, ফোন বা ID দিয়ে খুঁজুন..."
            className="pl-8"
          />
        </div>
        <Select value={filter} onValueChange={(v) => { setFilter(v); apply({ filter: v }); }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="ফিল্টার" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">সব কাস্টমার</SelectItem>
            <SelectItem value="NEW">নতুন</SelectItem>
            <SelectItem value="REGULAR">রেগুলার</SelectItem>
            <SelectItem value="VIP">VIP</SelectItem>
            <SelectItem value="RISK">রিস্ক/ফ্রড</SelectItem>
            <SelectItem value="ACTIVE">সক্রিয়</SelectItem>
            <SelectItem value="BLOCKED">ব্লকড</SelectItem>
            <SelectItem value="VERIFIED">ভেরিফাইড</SelectItem>
            <SelectItem value="UNVERIFIED">আনভেরিফাইড</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => { setSort(v); apply({ sort: v }); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="সর্ট" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="NEWEST">নতুন প্রথম</SelectItem>
            <SelectItem value="OLDEST">পুরনো প্রথম</SelectItem>
            <SelectItem value="MOST_ORDERS">সবচেয়ে বেশি অর্ডার</SelectItem>
            <SelectItem value="HIGHEST_SPEND">সর্বোচ্চ কেনাকাটা</SelectItem>
            <SelectItem value="RECENTLY_ACTIVE">সম্প্রতি সক্রিয়</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => setShowAdvanced((s) => !s)}>
          {showAdvanced ? "ফিল্টার লুকান" : "এডভান্সড ফিল্টার"}
        </Button>
        <Button size="sm" onClick={() => apply({ q })} disabled={isPending}>
          খুঁজুন
        </Button>
      </div>

      {showAdvanced && (
        <div className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <label className="text-xs text-muted-foreground">রেজিস্ট্রেশন থেকে</label>
            <Input type="date" value={regFrom} onChange={(e) => setRegFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">রেজিস্ট্রেশন পর্যন্ত</label>
            <Input type="date" value={regTo} onChange={(e) => setRegTo(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">মিন অর্ডার</label>
            <Input type="number" value={ordersMin} onChange={(e) => setOrdersMin(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">ম্যাক্স অর্ডার</label>
            <Input type="number" value={ordersMax} onChange={(e) => setOrdersMax(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">মিন কেনাকাটা (৳)</label>
            <Input type="number" value={spendMin} onChange={(e) => setSpendMin(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">ম্যাক্স কেনাকাটা (৳)</label>
            <Input type="number" value={spendMax} onChange={(e) => setSpendMax(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">শেষ সক্রিয় থেকে</label>
            <Input type="date" value={activeFrom} onChange={(e) => setActiveFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">শেষ সক্রিয় পর্যন্ত</label>
            <Input type="date" value={activeTo} onChange={(e) => setActiveTo(e.target.value)} />
          </div>
          <div className="sm:col-span-2 md:col-span-4">
            <Button size="sm" onClick={() => apply({})} disabled={isPending}>
              ফিল্টার প্রয়োগ করুন
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
