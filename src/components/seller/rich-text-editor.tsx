"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo2,
  Redo2,
} from "lucide-react";

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Please input",
  className,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const t = useTranslations("SellerProductForm");
  const ref = useRef<HTMLDivElement | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [imageValue, setImageValue] = useState("");

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value || "";
    }
  }, [value]);

  function exec(cmd: string, arg?: string) {
    document.execCommand(cmd, false, arg);
    ref.current?.focus();
    if (ref.current) onChange(ref.current.innerHTML);
  }

  function submitLink() {
    if (linkValue.trim()) exec("createLink", linkValue.trim());
    setLinkOpen(false);
    setLinkValue("");
  }

  function submitImage() {
    if (imageValue.trim()) exec("insertImage", imageValue.trim());
    setImageOpen(false);
    setImageValue("");
  }

  return (
    <div className={cn("overflow-hidden rounded-lg border bg-background", className)}>
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/40 px-2 py-1.5">
        <button type="button" onClick={() => exec("undo")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Undo"><Undo2 className="size-4" /></button>
        <button type="button" onClick={() => exec("redo")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Redo"><Redo2 className="size-4" /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" onClick={() => exec("bold")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bold"><Bold className="size-4" /></button>
        <button type="button" onClick={() => exec("italic")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Italic"><Italic className="size-4" /></button>
        <button type="button" onClick={() => exec("underline")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Underline"><Underline className="size-4" /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" onClick={() => exec("insertUnorderedList")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bullet list"><List className="size-4" /></button>
        <button type="button" onClick={() => exec("insertOrderedList")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Numbered list"><ListOrdered className="size-4" /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" onClick={() => exec("justifyLeft")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align left"><AlignLeft className="size-4" /></button>
        <button type="button" onClick={() => exec("justifyCenter")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align center"><AlignCenter className="size-4" /></button>
        <button type="button" onClick={() => exec("justifyRight")} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align right"><AlignRight className="size-4" /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onClick={() => setLinkOpen((v) => !v)}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Link"
        >
          <LinkIcon className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setImageOpen((v) => !v)}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Image"
        >
          <ImageIcon className="size-4" />
        </button>
      </div>
      {linkOpen && (
        <div className="flex items-center gap-2 border-b bg-muted/20 px-2 py-1.5">
          <input
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitLink();
              }
              if (e.key === "Escape") {
                setLinkOpen(false);
                setLinkValue("");
              }
            }}
            placeholder={t("richLinkPlaceholder")}
            className="h-8 flex-1 rounded-md border bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" onClick={submitLink} className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">{t("richAdd")}</button>
        </div>
      )}
      {imageOpen && (
        <div className="flex items-center gap-2 border-b bg-muted/20 px-2 py-1.5">
          <input
            value={imageValue}
            onChange={(e) => setImageValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitImage();
              }
              if (e.key === "Escape") {
                setImageOpen(false);
                setImageValue("");
              }
            }}
            placeholder={t("richImagePlaceholder")}
            className="h-8 flex-1 rounded-md border bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" onClick={submitImage} className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">{t("richAdd")}</button>
        </div>
      )}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={() => {
          if (ref.current) onChange(ref.current.innerHTML);
        }}
        data-placeholder={placeholder}
        className="min-h-[120px] w-full px-3 py-2 text-sm outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
