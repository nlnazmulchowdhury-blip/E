"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Printer, Search, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Row = {
  id: string;
  orderNumber: string;
  recipientName: string;
  courier: string;
  courierId: string;
  status: string;
  trackingCode: string;
  createdAt: string;
  totalItems: number;
  cost: number;
};

export function BulkLabelManager({ rows, dateLocale }: { rows: Row[]; dateLocale: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [courierFilter, setCourierFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const couriers = useMemo(() => Array.from(new Set(rows.map((r) => r.courier))), [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (q && !r.orderNumber.toLowerCase().includes(q.toLowerCase())) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (courierFilter !== "all" && r.courier !== courierFilter) return false;
      const d = new Date(r.createdAt);
      if (from && d < new Date(from + "T00:00:00")) return false;
      if (to && d > new Date(to + "T23:59:59.999")) return false;
      return true;
    });
  }, [rows, q, statusFilter, courierFilter, from, to]);

  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  function toggleAll() {
    if (allSelected) {
      const next = new Set(selected);
      filtered.forEach((r) => next.delete(r.id));
      setSelected(next);
    } else {
      const next = new Set(selected);
      filtered.forEach((r) => next.add(r.id));
      setSelected(next);
    }
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function goPrint() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    const params = new URLSearchParams();
    params.set("ids", ids.join(","));
    params.set("size", "a6");
    router.push(`/seller/shipping/labels/print?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search Order ID..."
            className="pl-8"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="all">All Status</option>
          {Array.from(new Set(rows.map((r) => r.status))).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={courierFilter}
          onChange={(e) => setCourierFilter(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="all">All Couriers</option>
          {couriers.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <span className="text-sm">
          Selected: <strong>{selected.size}</strong> / {filtered.length} shown
        </span>
        <div className="flex gap-2">
          <Button onClick={goPrint} disabled={selected.size === 0} size="sm" variant="outline">
            <Printer className="size-4" /> Generate Labels
          </Button>
          <Button onClick={goPrint} disabled={selected.size === 0} size="sm" variant="outline">
            <Printer className="size-4" /> Print
          </Button>
          <Button onClick={goPrint} disabled={selected.size === 0} size="sm">
            <Printer className="size-4" /> Download PDF
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <button onClick={toggleAll} className="inline-flex">
                  {allSelected ? <CheckSquare className="size-4" /> : <Square className="size-4" />}
                </button>
              </TableHead>
              <TableHead>Order ID</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Courier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tracking</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  No shipments found
                </TableCell>
              </TableRow>
            )}
            {filtered.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <button onClick={() => toggle(r.id)} className="inline-flex">
                    {selected.has(r.id) ? <CheckSquare className="size-4" /> : <Square className="size-4" />}
                  </button>
                </TableCell>
                <TableCell className="font-mono text-xs">{r.orderNumber}</TableCell>
                <TableCell>{r.recipientName}</TableCell>
                <TableCell>{r.courier}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{r.status}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{r.trackingCode || "—"}</TableCell>
                <TableCell>{r.totalItems}</TableCell>
                <TableCell>
                  <Link
                    href={`/seller/shipping/label/${r.id}`}
                    className="text-xs text-primary hover:underline"
                  >
                    Label
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}