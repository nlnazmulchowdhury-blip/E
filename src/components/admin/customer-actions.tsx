"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  blockCustomer,
  unblockCustomer,
  deleteCustomer,
  markCustomerRisk,
  removeCustomerRisk,
  addCustomerNote,
} from "@/lib/actions/admin-customers";

export default function CustomerActions({
  customerId,
  status,
  riskLevel,
}: {
  customerId: string;
  status: string;
  riskLevel: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Block dialog state
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  const [blockType, setBlockType] = useState<"PERMANENT" | "TEMPORARY">("PERMANENT");
  const [expiresAt, setExpiresAt] = useState("");
  const [blockNote, setBlockNote] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  const [riskOpen, setRiskOpen] = useState(false);
  const [riskLevelSel, setRiskLevelSel] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("MEDIUM");
  const [riskReasons, setRiskReasons] = useState("");
  const [riskNote, setRiskNote] = useState("");

  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  function run(fn: () => Promise<{ ok: boolean } | void>, successMsg: string, onSuccess?: () => void) {
    startTransition(async () => {
      try {
        await fn();
        toast.success(successMsg);
        router.refresh();
        if (onSuccess) onSuccess();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ত্রুটি হয়েছে");
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status === "SUSPENDED" ? (
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => run(() => unblockCustomer(customerId, ""), "আনব্লক হয়েছে")}
        >
          আনব্লক
        </Button>
      ) : (
        <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="destructive">ব্লক করুন</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>কাস্টমার ব্লক করুন</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>কারণ</Label>
                <Input value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="ব্লকের কারণ" />
              </div>
              <div>
                <Label>ব্লক টাইপ</Label>
                <Select value={blockType} onValueChange={(v) => setBlockType(v as "PERMANENT" | "TEMPORARY")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERMANENT">স্থায়ী</SelectItem>
                    <SelectItem value="TEMPORARY">সাময়িক</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {blockType === "TEMPORARY" && (
                <div>
                  <Label>মেয়াদ শেষের তারিখ</Label>
                  <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
                </div>
              )}
              <div>
                <Label>অতিরিক্ত নোট (ঐচ্ছিক)</Label>
                <Textarea value={blockNote} onChange={(e) => setBlockNote(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button
                disabled={isPending}
                onClick={() =>
                  run(
                    () => blockCustomer(customerId, blockReason, blockType, blockType === "TEMPORARY" ? new Date(expiresAt).toISOString() : null, blockNote),
                    "ব্লক হয়েছে",
                    () => setBlockOpen(false)
                  )
                }
              >
                নিশ্চিত করুন
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={riskOpen} onOpenChange={setRiskOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">{riskLevel ? "রিস্ক আপডেট" : "রিস্ক চিহ্নিত"}</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Customer Risk Management</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Risk Level</Label>
              <Select value={riskLevelSel} onValueChange={(v) => setRiskLevelSel(v as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="CRITICAL">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>কারণ (কমা দিয়ে আলাদা)</Label>
              <Input value={riskReasons} onChange={(e) => setRiskReasons(e.target.value)} placeholder="বারবার বাতিল, সন্দেহজনক ফোন" />
            </div>
            <div>
              <Label>Admin Note</Label>
              <Textarea value={riskNote} onChange={(e) => setRiskNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={isPending}
              onClick={() =>
                run(
                  () => markCustomerRisk(customerId, riskLevelSel, riskReasons.split(",").map((s) => s.trim()).filter(Boolean), riskNote),
                  "Risk চিহ্নিত হয়েছে",
                  () => setRiskOpen(false)
                )
              }
            >
              নিশ্চিত করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {riskLevel && (
        <Button
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => run(() => removeCustomerRisk(customerId, ""), "Risk flag সরানো হয়েছে")}
        >
          Risk Flag সরান
        </Button>
      )}

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">নোট যোগ</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Admin Note</DialogTitle>
          </DialogHeader>
          <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Internal note..." />
          <DialogFooter>
            <Button
              disabled={isPending}
              onClick={() =>
                run(() => addCustomerNote(customerId, noteText), "নোট যোগ হয়েছে", () => {
                  setNoteOpen(false);
                  setNoteText("");
                })
              }
            >
              সেভ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="text-destructive">ডিলিট</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>কাস্টমার ডিলিট করুন</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Soft delete হবে — অর্ডার/লেনদেন রেকর্ড অক্ষত থাকবে।
          </p>
          <div>
            <Label>কারণ</Label>
            <Input value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button
              disabled={isPending}
              variant="destructive"
              onClick={() =>
                run(() => deleteCustomer(customerId, deleteReason), "ডিলিট হয়েছে", () => setDeleteOpen(false))
              }
            >
              নিশ্চিত করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
