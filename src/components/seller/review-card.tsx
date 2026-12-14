"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Flag, MessageCircle, ShieldAlert, Star, UserRound } from "lucide-react";
import {
  replyToSellerReview,
  reportFakeSellerReview,
  type ReviewActionState,
} from "@/lib/actions/seller-reviews";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ReviewCardProps = {
  review: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    user: { name: string; avatarUrl: string | null };
    product: { title: string };
  };
  reply?: { message: string; createdAt: string };
  report?: { reason: string; createdAt: string };
};

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} / 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn(
            "size-4",
            index < rating
              ? "fill-amber-400 text-amber-400"
              : "fill-muted text-muted-foreground/30"
          )}
        />
      ))}
    </span>
  );
}

export function ReviewCard({ review, reply, report }: ReviewCardProps) {
  const t = useTranslations("SellerCommon");
  const [replyState, replyAction, replyPending] = useActionState<ReviewActionState, FormData>(
    replyToSellerReview,
    {}
  );
  const [reportState, reportAction, reportPending] = useActionState<
    ReviewActionState,
    FormData
  >(reportFakeSellerReview, {});

  return (
    <article className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {review.user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={review.user.avatarUrl}
              alt=""
              className="size-10 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserRound className="size-5" />
            </span>
          )}
          <div>
            <p className="text-sm font-semibold">{review.user.name}</p>
            <p className="text-xs text-muted-foreground">{formatDate(review.createdAt)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {report && (
            <Badge variant="destructive">
              <ShieldAlert className="size-3" />
              Reported
            </Badge>
          )}
          <Stars rating={review.rating} />
        </div>
      </div>

      <div className="mt-3 rounded-lg bg-muted/40 p-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Customer Review Details
        </p>
        <p className="mt-1 text-sm font-medium">{review.product.title}</p>
        <p className="mt-2 text-sm text-foreground/90">
          {review.comment?.trim() || t("noComment")}
        </p>
      </div>

      {reply && (
        <div className="mt-3 rounded-lg border-l-2 border-primary bg-primary/5 p-3">
          <p className="flex items-center gap-1 text-xs font-medium text-primary">
            <MessageCircle className="size-3.5" />
            {t("yourReply")}
          </p>
          <p className="mt-1 text-sm">{reply.message}</p>
          {reply.createdAt && (
            <p className="mt-1 text-xs text-muted-foreground">{formatDate(reply.createdAt)}</p>
          )}
        </div>
      )}

      {report && (
        <p className="mt-2 text-xs text-destructive">
          {t("reported", { reason: report.reason })}
        </p>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <form action={replyAction} className="space-y-2">
          <input type="hidden" name="reviewId" value={review.id} />
          <Textarea
            name="message"
            rows={2}
            defaultValue={reply?.message ?? ""}
            placeholder={t("replyPlaceholder")}
            className="min-h-16"
            required
          />
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={replyPending}>
              <MessageCircle className="size-3.5" />
              {replyPending ? t("replySending") : t("replyButton")}
            </Button>
            {replyState.message && !replyState.errors && (
              <span className="text-xs text-emerald-600">{replyState.message}</span>
            )}
          </div>
          {replyState.errors?.message && (
            <p className="text-xs text-destructive">{replyState.errors.message[0]}</p>
          )}
        </form>

        <form action={reportAction} className="space-y-2">
          <input type="hidden" name="reviewId" value={review.id} />
          <Textarea
            name="reason"
            rows={2}
            placeholder={t("reportPlaceholder")}
            className="min-h-16"
            required
          />
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" variant="destructive" disabled={reportPending}>
              <Flag className="size-3.5" />
              {reportPending ? t("reportSubmitting") : t("reportButton")}
            </Button>
            {reportState.message && !reportState.errors && (
              <span className="text-xs text-emerald-600">{reportState.message}</span>
            )}
          </div>
          {reportState.errors?.reason && (
            <p className="text-xs text-destructive">{reportState.errors.reason[0]}</p>
          )}
        </form>
      </div>
    </article>
  );
}
