export type Platform = "shopify" | "woocommerce" | "website";
export type DataSource = "live" | "sample";

export interface PageSnap {
  url: string;
  kind: "home" | "product" | "collection" | "blog" | "page";
  status: number;
  loadMs: number;
  htmlBytes: number;
  title: string;
  metaDescription: string;
  h1: string[];
  h2: string[];
  text: string;
  wordCount: number;
  images: number;
  imagesMissingAlt: number;
  internalLinks: string[];
  canonical: string;
  ogImage: string;
  hasViewport: boolean;
  lang: string;
  noindex: boolean;
  structuredData: string[];
  hasEmailCapture: boolean;
}

export interface Product {
  title: string;
  url: string;
  price: number | null;
  currency: string;
  type: string;
  tags: string[];
  description: string;
  images: number;
}

export interface StoreSnapshot {
  url: string;
  origin: string;
  name: string;
  platform: Platform;
  source: DataSource;
  pages: PageSnap[];
  products: Product[];
  robotsTxt: string | null;
  sitemapUrls: number | null;
  https: boolean;
  fetchedAt: string;
  warnings: string[];
}

export type Severity = "critical" | "high" | "medium" | "low";
export type AuditCategory = "findability" | "product-pages" | "trust" | "technical";

export interface AuditIssue {
  id: string;
  category: AuditCategory;
  severity: Severity;
  title: string;
  why: string;
  fix: string;
  evidence: string[];
}

export interface Audit {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  categoryScores: Record<AuditCategory, number>;
  issues: AuditIssue[];
  passed: string[];
}

export interface StoreProfile {
  name: string;
  platform: Platform;
  terms: string[];
  categories: string[];
  audience: string[];
  location: string | null;
  priceMin: number | null;
  priceMax: number | null;
  currency: string;
  productCount: number;
  tips: string[];
  /** Two catalog variants shoppers compare, e.g. ["light roast", "medium roast"]. */
  comparison: [string, string] | null;
  /** The store's own pages mention volume, bulk or wholesale pricing. */
  bulkPricing: boolean;
}

export type Intent = "transactional" | "commercial" | "informational" | "local";
export type Coverage = "covered" | "partial" | "gap";

export interface KeywordIdea {
  keyword: string;
  intent: Intent;
  coverage: Coverage;
  coveredBy: string | null;
  priority: "high" | "medium" | "low";
  action: string;
  pageType: "product" | "collection" | "guide" | "comparison" | "landing";
  suggestedTitle: string;
  suggestedMeta: string;
  outline: string[];
}

export interface Post {
  id: string;
  source: "reddit" | "sample";
  community: string;
  title: string;
  body: string;
  url: string;
  createdAt: string;
  comments: number;
  rules?: string;
}

export interface Check {
  id: string;
  ok: boolean;
  message: string;
}

export interface Draft {
  text: string;
  subject?: string;
  checks: Check[];
  approvedByReviewer: boolean;
  revisions: number;
  mentionsStore: boolean;
}

export interface BuyerLead {
  post: Post;
  score: number;
  tier: "hot" | "warm" | "cold";
  reasons: string[];
  matchedTerms: string[];
  suggestedProducts: { title: string; price: number | null; url: string }[];
  draft: Draft | null;
  skipReason: string | null;
}

export interface Business {
  id: string;
  source: "serper" | "sample";
  name: string;
  url: string;
  contactUrl: string | null;
  location: string;
  snippet: string;
}

export interface PartnerLead {
  business: Business;
  partnerType: string;
  score: number;
  reasons: string[];
  draft: Draft | null;
}

export interface Sender {
  name: string;
  storeName: string;
  email: string;
  address: string;
}

export interface AgentStep {
  agent: "reader" | "auditor" | "profiler" | "keywords" | "buyers" | "replier" | "partners" | "emailer" | "reviewer";
  label: string;
  detail: string;
  ms: number;
  mode: "rules" | "ai" | "live" | "sample" | "skipped";
}

export interface RunResult {
  store: Omit<StoreSnapshot, "pages"> & { pages: Omit<PageSnap, "text">[] };
  audit: Audit;
  profile: StoreProfile;
  keywords: KeywordIdea[];
  buyers: BuyerLead[];
  partners: PartnerLead[];
  steps: AgentStep[];
  modes: { ai: "anthropic" | "openai" | "rules"; posts: "reddit" | "sample" | "none"; businesses: "serper" | "sample" | "none" };
  notes: string[];
  /** The sender details the emails were written with (the reviewer re-checks edits against them). */
  sender: Sender;
}
