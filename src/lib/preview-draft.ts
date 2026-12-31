export const PREVIEW_DRAFT_KEY = "seller:productPreviewDraft";

export type PreviewDraft = {
  title: string;
  categoryName: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  imageUrls: string[];
  videoUrl?: string;
  description: string;
  highlights?: string;
};
