"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function DeleteProductInline({
  action,
  label = "ডিলিট",
}: {
  action: () => Promise<void>;
  label?: string;
}) {
  const [pending, setPending] = useState(false);

  return (
    <form
      action={async () => {
        setPending(true);
        try {
          await action();
        } finally {
          setPending(false);
        }
      }}
      onSubmit={(e) => {
        if (!window.confirm("এই প্রোডাক্টটি ডিলিট করবেন?")) e.preventDefault();
      }}
    >
      <Button
        type="submit"
        size="sm"
        variant="ghost"
        className="h-7 px-2 text-xs text-destructive"
        disabled={pending}
      >
        {pending ? "..." : label}
      </Button>
    </form>
  );
}
