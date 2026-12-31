"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { uploadImageFile } from "@/lib/upload-image";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo2,
  Redo2,
  Eraser,
  Palette,
  Table2,
  Code2,
  Image as ImageIcon,
  Loader2,
  X,
  ChevronDown,
  Heading2,
  Quote,
  Minus,
} from "lucide-react";

const FONT_SIZES = [
  { label: "11", value: "1" },
  { label: "13", value: "2" },
  { label: "16", value: "3" },
  { label: "18", value: "4" },
  { label: "24", value: "5" },
  { label: "32", value: "6" },
  { label: "48", value: "7" },
];

const TEMPLATES: Record<"bn" | "en", { nameKey: string; html: string }[]> = {
  bn: [
    {
      nameKey: "tplIntro",
      html: "<h3>পণ্যের পরিচিতি</h3><p>এখানে পণ্যের সাধারণ বর্ণনা লিখুন...</p><p><br></p>",
    },
    {
      nameKey: "tplFeatures",
      html: "<h3>মূল বৈশিষ্ট্য</h3><ul><li>প্রথম বৈশিষ্ট্য</li><li>দ্বিতীয় বৈশিষ্ট্য</li><li>তৃতীয় বৈশিষ্ট্য</li></ul><p><br></p>",
    },
    {
      nameKey: "tplSpecs",
      html: '<h3>স্পেসিফিকেশন</h3><table><tbody><tr><th style="padding: 4px">বিষয়</th><th style="padding: 4px">বিবরণ</th></tr><tr><td style="padding: 4px">ব্র্যান্ড</td><td style="padding: 4px">—</td></tr><tr><td style="padding: 4px">মডেল</td><td style="padding: 4px">—</td></tr></tbody></table><p><br></p>',
    },
    {
      nameKey: "tplWarranty",
      html: "<h3>ওয়ারেন্টি</h3><p>ওয়ারেন্টির তথ্য এখানে লিখুন...</p><h3>রিটার্ন পলিসি</h3><p>রিটার্নের তথ্য এখানে লিখুন...</p><p><br></p>",
    },
  ],
  en: [
    {
      nameKey: "tplIntro",
      html: "<h3>Product introduction</h3><p>Write a general description of the product here...</p><p><br></p>",
    },
    {
      nameKey: "tplFeatures",
      html: "<h3>Key features</h3><ul><li>First feature</li><li>Second feature</li><li>Third feature</li></ul><p><br></p>",
    },
    {
      nameKey: "tplSpecs",
      html: '<h3>Specification</h3><table><tbody><tr><th style="padding: 4px">Item</th><th style="padding: 4px">Details</th></tr><tr><td style="padding: 4px">Brand</td><td style="padding: 4px">—</td></tr><tr><td style="padding: 4px">Model</td><td style="padding: 4px">—</td></tr></tbody></table><p><br></p>',
    },
    {
      nameKey: "tplWarranty",
      html: "<h3>Warranty</h3><p>Write warranty details here...</p><h3>Return policy</h3><p>Write return details here...</p><p><br></p>",
    },
  ],
};

const FREE_DESIGN_SNIPPET: Record<"bn" | "en", string> = {
  bn: '<div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px"><p><strong>শিরোনাম লিখুন</strong></p><p>এখানে আপনার লেখা লিখুন...</p></div><p><br></p>',
  en: '<div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px"><p><strong>Write a heading</strong></p><p>Write your text here...</p></div><p><br></p>',
};

const EXTRA_ELEMENTS: Record<"bn" | "en", { key: string; snippet: string }[]> = {
  bn: [
    { key: "heading", snippet: "<h3>শিরোনাম লিখুন</h3><p>এখানে আপনার লেখা লিখুন...</p><p><br></p>" },
    { key: "bulletList", snippet: "<ul><li>প্রথম পয়েন্ট</li><li>দ্বিতীয় পয়েন্ট</li></ul><p><br></p>" },
    { key: "quote", snippet: "<blockquote>এখানে গুরুত্বপূর্ণ কথা লিখুন...</blockquote><p><br></p>" },
    { key: "divider", snippet: "<hr><p><br></p>" },
    { key: "specTable", snippet: TEMPLATES.bn[2].html },
  ],
  en: [
    { key: "heading", snippet: "<h3>Write a heading</h3><p>Write your text here...</p><p><br></p>" },
    { key: "bulletList", snippet: "<ul><li>First point</li><li>Second point</li></ul><p><br></p>" },
    { key: "quote", snippet: "<blockquote>Write an important line here...</blockquote><p><br></p>" },
    { key: "divider", snippet: "<hr><p><br></p>" },
    { key: "specTable", snippet: TEMPLATES.en[2].html },
  ],
};

function ElementCard({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={title}
      className="group flex w-full flex-col items-center gap-1.5 rounded-lg border bg-background p-2 text-center transition-colors hover:border-primary/60 hover:bg-primary-soft/40"
    >
      <span className="flex h-10 w-full items-center justify-center gap-1 rounded-md border border-dashed border-border bg-muted/40 px-1 group-hover:border-primary/40">
        {children}
      </span>
      <span className="text-[11px] font-medium leading-tight text-muted-foreground group-hover:text-foreground">
        {title}
      </span>
    </button>
  );
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function imageTag(url: string) {
  return `<img src="${escapeAttr(url)}" alt="">`;
}

function imagesSnippet(urls: string[]) {
  if (urls.length <= 1) return `<p>${urls.map(imageTag).join("")}</p>`;
  const cells = urls.map((u) => `<td style="padding: 4px">${imageTag(u)}</td>`).join("");
  return `<table><tbody><tr>${cells}</tr></tbody></table><p><br></p>`;
}

function textImageSnippet(url: string, side: "left" | "right", text: string) {
  const imgCell = `<td style="padding: 4px; width: 40%">${imageTag(url)}</td>`;
  const textCell = `<td style="padding: 8px">${text}</td>`;
  return `<table><tbody><tr>${side === "left" ? imgCell + textCell : textCell + imgCell}</tr></tbody></table><p><br></p>`;
}

function tableSnippet(rows = 3, cols = 3) {
  const cells = Array.from({ length: cols }, () => '<td style="padding: 4px">—</td>').join("");
  const row = `<tr>${cells}</tr>`;
  return `<table><tbody>${row.repeat(rows)}</tbody></table><p><br></p>`;
}

type PickMode =
  | { kind: "images"; count: number }
  | { kind: "text-image"; side: "left" | "right" };

function neededCount(mode: PickMode) {
  return mode.kind === "images" ? mode.count : 1;
}

export function AdvancedDescriptionEditor({
  value,
  images,
  onSave,
  onCancel,
  onPreview,
}: {
  value: string;
  /** প্রোডাক্টে আগে থেকে আপলোড করা ছবির URL — এডিটরে বসানোর জন্য */
  images: string[];
  onSave: (html: string) => void;
  onCancel: () => void;
  onPreview: (html: string) => void;
}) {
  const t = useTranslations("SellerAdvancedEditor");
  const locale = useLocale() === "en" ? "en" : "bn";
  const templates = TEMPLATES[locale];
  const [html, setHtml] = useState(value);
  const [codeMode, setCodeMode] = useState(false);
  const [tab, setTab] = useState<"elements" | "templates">("elements");
  const [fontSize, setFontSize] = useState("3");

  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRange = useRef<Range | null>(null);
  const textColorRef = useRef<HTMLInputElement | null>(null);
  const highlightColorRef = useRef<HTMLInputElement | null>(null);

  const [picker, setPicker] = useState<PickMode | null>(null);
  const [pickerImages, setPickerImages] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [pickerUrl, setPickerUrl] = useState("");
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const pickerFileRef = useRef<HTMLInputElement | null>(null);

  // এডিটরের HTML সবসময় state-এর সাথে মিলিয়ে রাখি (কোড মোড থেকে ফিরলে বা প্রথমবার)
  useEffect(() => {
    if (!codeMode && editorRef.current && editorRef.current.innerHTML !== html) {
      editorRef.current.innerHTML = html || "";
    }
  }, [html, codeMode]);

  // মোডাল খোলা থাকলে পেছনের পেজ স্ক্রল বন্ধ
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current && editorRef.current.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", saveSelection);
    return () => document.removeEventListener("selectionchange", saveSelection);
  }, [saveSelection]);

  function restoreSelection() {
    const range = savedRange.current;
    const el = editorRef.current;
    if (!range || !el || !range.startContainer.isConnected || !el.contains(range.startContainer)) {
      return false;
    }
    const sel = window.getSelection();
    if (!sel) return false;
    try {
      sel.removeAllRanges();
      sel.addRange(range);
      return true;
    } catch {
      return false;
    }
  }

  function syncFromEditor() {
    if (editorRef.current) setHtml(editorRef.current.innerHTML);
  }

  function exec(cmd: string, arg?: string) {
    if (codeMode) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    restoreSelection();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(cmd, false, arg);
    saveSelection();
    syncFromEditor();
  }

  function insertHtml(snippet: string) {
    if (codeMode) {
      setHtml((prev) => prev + snippet);
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (!restoreSelection()) {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    document.execCommand("insertHTML", false, snippet);
    saveSelection();
    syncFromEditor();
  }

  function openPicker(mode: PickMode) {
    setPicker(mode);
    setPickerImages(images);
    setSelected([]);
    setPickerUrl("");
    setPickerError(null);
  }

  function closePicker() {
    setPicker(null);
    setSelected([]);
    setPickerUrl("");
    setPickerError(null);
  }

  function toggleSelect(url: string) {
    if (!picker) return;
    const max = neededCount(picker);
    setSelected((prev) => {
      if (prev.includes(url)) return prev.filter((x) => x !== url);
      if (prev.length < max) return [...prev, url];
      if (max === 1) return [url];
      return [...prev.slice(0, max - 1), url];
    });
  }

  function addToPicker(url: string) {
    setPickerImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
    toggleSelect(url);
  }

  async function handlePickerUpload(file: File) {
    setUploading(true);
    setPickerError(null);
    try {
      const url = await uploadImageFile(file, undefined, "products");
      addToPicker(url);
    } catch (e) {
      setPickerError(e instanceof Error ? e.message : t("uploadError"));
    } finally {
      setUploading(false);
    }
  }

  function addPickerUrl() {
    const url = pickerUrl.trim();
    if (!/^(https?:\/\/|\/(?!\/))/i.test(url)) {
      setPickerError(t("invalidUrl"));
      return;
    }
    setPickerError(null);
    addToPicker(url);
    setPickerUrl("");
  }

  function confirmPicker() {
    if (!picker || selected.length === 0) return;
    const urls = selected.slice(0, neededCount(picker));
    if (picker.kind === "images") {
      insertHtml(imagesSnippet(urls));
    } else {
      insertHtml(textImageSnippet(urls[0], picker.side, t("editorPlaceholder")));
    }
    closePicker();
  }

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-base font-semibold text-foreground md:text-lg">{t("title")}</h2>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onPreview(html)}>
            {t("preview")}
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
            onClick={() => onSave(html)}
          >
            {t("save")}
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-3 py-2">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("undo")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Undo"
        >
          <Undo2 className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("redo")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Redo"
        >
          <Redo2 className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => highlightColorRef.current?.click()}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Paint"
          title={t("highlightColor")}
        >
          <Palette className="size-4" />
        </button>
        <input
          ref={highlightColorRef}
          type="color"
          defaultValue="#fef08a"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => exec("hiliteColor", e.target.value)}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("removeFormat")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Eraser"
          title={t("clearFormat")}
        >
          <Eraser className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <div className="relative">
          <select
            aria-label={t("fontSize")}
            value={fontSize}
            onChange={(e) => {
              setFontSize(e.target.value);
              exec("fontSize", e.target.value);
            }}
            className="h-7 appearance-none rounded border-0 bg-transparent pl-2 pr-5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none"
          >
            {FONT_SIZES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
        </div>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("bold")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Bold"
        >
          <Bold className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("italic")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Italic"
        >
          <Italic className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("underline")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Underline"
        >
          <Underline className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => textColorRef.current?.click()}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Color"
          title={t("textColor")}
        >
          <span className="text-xs font-bold text-foreground">A</span>
          <span className="block h-0.5 w-3 bg-primary" />
        </button>
        <input
          ref={textColorRef}
          type="color"
          defaultValue="#111827"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => exec("foreColor", e.target.value)}
        />
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyLeft")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Align left"
        >
          <AlignLeft className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyCenter")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Align center"
        >
          <AlignCenter className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyRight")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Align right"
        >
          <AlignRight className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("justifyFull")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Justify"
        >
          <AlignJustify className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("insertUnorderedList")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Bullet list"
        >
          <List className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => exec("insertOrderedList")}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Numbered list"
        >
          <ListOrdered className="size-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertHtml(tableSnippet())}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Table"
          title={t("addTable")}
        >
          <Table2 className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => openPicker({ kind: "images", count: 1 })}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Image"
          title={t("addImage")}
        >
          <ImageIcon className="size-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setCodeMode((v) => !v)}
          aria-pressed={codeMode}
          className={cn(
            "rounded p-1.5 hover:bg-muted hover:text-foreground",
            codeMode ? "bg-primary/10 text-primary" : "text-muted-foreground"
          )}
          aria-label="Code"
          title={t("codeTitle")}
        >
          <Code2 className="size-4" />
        </button>
        {codeMode && (
          <span className="ml-2 text-xs text-muted-foreground">{t("codeModeNote")}</span>
        )}
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className="w-64 shrink-0 overflow-y-auto border-r bg-muted/20 p-3">
          <div className="mb-3 flex border-b">
            <button
              type="button"
              onClick={() => setTab("elements")}
              className={cn(
                "flex-1 px-2 py-1.5 text-sm",
                tab === "elements"
                  ? "border-b-2 border-primary font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              {t("tabElements")}
            </button>
            <button
              type="button"
              onClick={() => setTab("templates")}
              className={cn(
                "flex-1 px-2 py-1.5 text-sm",
                tab === "templates"
                  ? "border-b-2 border-primary font-semibold text-primary"
                  : "font-medium text-muted-foreground"
              )}
            >
              {t("tabTemplates")}
            </button>
          </div>

          {tab === "elements" ? (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-semibold">{t("images")}</div>
                <div className="grid grid-cols-3 gap-2">
                  <ElementCard title={t("imgOne")} onClick={() => openPicker({ kind: "images", count: 1 })}>
                    <ImageIcon className="size-4 text-muted-foreground" />
                  </ElementCard>
                  <ElementCard title={t("imgTwo")} onClick={() => openPicker({ kind: "images", count: 2 })}>
                    <ImageIcon className="size-3.5 text-muted-foreground" />
                    <ImageIcon className="size-3.5 text-muted-foreground" />
                  </ElementCard>
                  <ElementCard title={t("imgThree")} onClick={() => openPicker({ kind: "images", count: 3 })}>
                    <ImageIcon className="size-3 text-muted-foreground" />
                    <ImageIcon className="size-3 text-muted-foreground" />
                    <ImageIcon className="size-3 text-muted-foreground" />
                  </ElementCard>
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold">{t("textAndImage")}</div>
                <div className="grid grid-cols-2 gap-2">
                  <ElementCard
                    title={t("imgLeftShort")}
                    onClick={() => openPicker({ kind: "text-image", side: "left" })}
                  >
                    <span className="flex size-6 items-center justify-center rounded bg-muted">
                      <ImageIcon className="size-3 text-muted-foreground" />
                    </span>
                    <span className="text-[10px] text-muted-foreground">{t("textWord")}</span>
                  </ElementCard>
                  <ElementCard
                    title={t("imgRightShort")}
                    onClick={() => openPicker({ kind: "text-image", side: "right" })}
                  >
                    <span className="text-[10px] text-muted-foreground">{t("textWord")}</span>
                    <span className="flex size-6 items-center justify-center rounded bg-muted">
                      <ImageIcon className="size-3 text-muted-foreground" />
                    </span>
                  </ElementCard>
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold">{t("freeDesign")}</div>
                <ElementCard
                  title={t("freeDesignShort")}
                  onClick={() => insertHtml(FREE_DESIGN_SNIPPET[locale])}
                >
                  <span className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {t("textWord")}
                  </span>
                </ElementCard>
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold">{t("moreElements")}</div>
                <div className="grid grid-cols-2 gap-2">
                  {EXTRA_ELEMENTS[locale].map((el) => (
                    <ElementCard key={el.key} title={t(el.key)} onClick={() => insertHtml(el.snippet)}>
                      {el.key === "heading" && <Heading2 className="size-4 text-muted-foreground" />}
                      {el.key === "bulletList" && <List className="size-4 text-muted-foreground" />}
                      {el.key === "quote" && <Quote className="size-4 text-muted-foreground" />}
                      {el.key === "divider" && <Minus className="size-4 text-muted-foreground" />}
                      {el.key === "specTable" && <Table2 className="size-4 text-muted-foreground" />}
                    </ElementCard>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.nameKey}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertHtml(tpl.html)}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-left text-sm hover:border-primary/50 hover:bg-muted"
                >
                  {t(tpl.nameKey)}
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Main editor */}
        <main className="min-w-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto max-w-3xl">
            {codeMode ? (
              <textarea
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                aria-label={t("htmlCode")}
                spellCheck={false}
                className="min-h-[420px] w-full resize-y rounded-lg border bg-background p-4 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            ) : (
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={() => syncFromEditor()}
                onKeyUp={saveSelection}
                onMouseUp={saveSelection}
                data-placeholder={t("editorPlaceholder")}
                className="min-h-[420px] w-full rounded-lg border bg-background p-4 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-primary/30 empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)] [&_a]:text-primary [&_a]:underline [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3"
              />
            )}
          </div>
        </main>
      </div>

      {/* Image picker */}
      {picker && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t("pickImage")}>
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h3 className="text-base font-semibold">{t("pickImage")}</h3>
              <button
                type="button"
                onClick={closePicker}
                aria-label={t("close")}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              {pickerImages.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {pickerImages.map((url) => {
                    const idx = selected.indexOf(url);
                    const active = idx >= 0;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => toggleSelect(url)}
                        aria-pressed={active}
                        className={cn(
                          "relative aspect-square overflow-hidden rounded-lg border-2",
                          active ? "border-primary" : "border-transparent hover:border-primary/40"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="size-full object-cover" />
                        {active && (
                          <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                            {idx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("noImages")}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium">{t("upload")}</p>
                  <input
                    ref={pickerFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePickerUpload(f);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => pickerFileRef.current?.click()}
                    disabled={uploading}
                    className="gap-1.5"
                  >
                    {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
                    {uploading ? t("uploading") : t("chooseImage")}
                  </Button>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium">{t("imageUrl")}</p>
                  <div className="flex gap-2">
                    <input
                      value={pickerUrl}
                      onChange={(e) => setPickerUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addPickerUrl();
                        }
                      }}
                      placeholder="https://..."
                      className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={addPickerUrl}>
                      {t("add")}
                    </Button>
                  </div>
                </div>
              </div>
              {pickerError && <p className="text-xs text-destructive">{pickerError}</p>}
            </div>
            <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
              <span className="text-xs text-muted-foreground">
                {t("selectedCount", { selected: selected.length, needed: neededCount(picker) })}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={closePicker}>
                  {t("cancelBtn")}
                </Button>
                <Button type="button" size="sm" onClick={confirmPicker} disabled={selected.length === 0}>
                  {t("addBtn")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
