"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function DeleteSellerProductButton({
  action,
  label,
  confirmMessage,
}: {
  action: () => Promise<void>;
  label: string;
  confirmMessage: string;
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
        if (!window.confirm(confirmMessage)) e.preventDefault();
      }}
    >
      <Button type="submit" size="sm" variant="destructive" disabled={pending}>
        {pending ? "..." : label}
      </Button>
    </form>
  );
}
