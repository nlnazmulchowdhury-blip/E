import { Construction } from "lucide-react";

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <Construction className="mx-auto size-10 text-muted-foreground" />
      <h1 className="mt-4 text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        এই ফিচারটি শীঘ্রই যোগ করা হবে।
      </p>
    </div>
  );
}
