import { beforeAll, describe, expect, it } from "vitest";
import { forbidsLinks, forbidsPromotion, matchProducts, scorePost, writeReplyRules } from "@/lib/agents/buyers";
import { partnerTypes, scoreBusiness, writeEmailRules } from "@/lib/agents/partners";
import { profileStore } from "@/lib/agents/profiler";
import { passes, reviewEmail, reviewReply } from "@/lib/agents/reviewer";
import { readStore } from "@/lib/reader/read-store";
import { SAMPLE_BUSINESSES } from "@/lib/samples/posts";
import { SAMPLE_STORES, sampleFetch } from "@/lib/samples/stores";
import type { Product, StoreProfile } from "@/lib/types";
import { post } from "./helpers";

let coffee: { profile: StoreProfile; products: Product[] };
let dogs: { profile: StoreProfile; products: Product[] };
beforeAll(async () => {
  const load = async (i: number) => {
    const s = await readStore(`https://${SAMPLE_STORES[i].host}`, sampleFetch(SAMPLE_STORES[i]));
    return { profile: profileStore(s), products: s.products };
  };
  coffee = await load(0);
  dogs = await load(1);
});

describe("buyer intent scoring", () => {
  it("scores a fresh, specific request with a fitting budget as hot, and explains why", () => {
    const l = scorePost(post({ title: "Any recommendations for coffee beans for pour over?", body: "Looking for something bright, budget around $20." }), coffee.profile, coffee.products);
    expect(l.tier).toBe("hot");
    expect(l.reasons.join(" | ")).toMatch(/recommendations.*Budget \$20 fits your/);
    expect(l.suggestedProducts[0].price).toBeLessThanOrEqual(22);
  });
  it("excludes sellers and other businesses' promotions outright", () => {
    expect(scorePost(post({ title: "Selling my coffee grinder", body: "$40" }), coffee.profile, coffee.products)).toMatchObject({ score: 0, skipReason: "Seller post, not a buyer" });
    expect(scorePost(post({ title: "[Promo] 20% off coffee beans", body: "use code X" }), coffee.profile, coffee.products).skipReason).toMatch(/Promotion/);
  });
  it("ignores posts that aren't about what the store sells", () => {
    expect(scorePost(post({ title: "Best oolong for beginners?", body: "Looking for tea under $15" }), coffee.profile, coffee.products).skipReason).toBe("Not relevant");
  });
  it("lowers DIY and health questions below the reply threshold", () => {
    expect(scorePost(post({ title: "Free pattern for a dog sweater?", body: "I want to knit it myself" }), dogs.profile, dogs.products).tier).toBe("cold");
    expect(scorePost(post({ title: "Dog sweater gave her a rash", body: "Should I see the vet?" }), dogs.profile, dogs.products).tier).toBe("cold");
  });
  it("doesn't match products on generic words like 'gift'", () => {
    expect(matchProducts(post({ title: "Gift ideas for a new dachshund mom?", body: "under $40" }), coffee.products)).toEqual([]);
  });
});

describe("community rules", () => {
  it.each(["No self-promotion or advertising by businesses.", "Rule 3: Self-promotion is not allowed.", "No ads."])("%j forbids promotion", (r) => expect(forbidsPromotion(r)).toBe(true));
  it.each(["Self-promotion must be clearly disclosed.", undefined, "Be kind."])("%j allows disclosed promotion", (r) => expect(forbidsPromotion(r)).toBe(false));
  it("detects link bans", () => expect(forbidsLinks("Don't post links to your own shop.")).toBe(true));
});

describe("rule-based reply writer", () => {
  it("helps first, discloses, uses only real prices and adds no links", () => {
    const p = post({ title: "Need a warm sweater for my greyhound", body: "Nothing fits his deep chest. Up to $50 for a dog sweater." });
    const lead = scorePost(p, dogs.profile, dogs.products);
    const { text, mentionsStore } = writeReplyRules(lead, dogs.profile, dogs.products);
    expect(mentionsStore).toBe(true);
    expect(text.indexOf("Pawsome Threads")).toBeGreaterThan(text.indexOf("\n\n"));
    expect(text).toMatch(/I run Pawsome Threads/);
    expect(text).not.toMatch(/https?:/);
    expect(passes(reviewReply(text, p, dogs.profile, dogs.products))).toBe(true);
  });
  it("leaves the store out entirely where promotion is banned", () => {
    const p = post({ title: "Do dogs actually need sweaters?", body: "Is a dog sweater necessary?", rules: "No advertising or self-promotion." });
    const { text, mentionsStore } = writeReplyRules(scorePost(p, dogs.profile, dogs.products), dogs.profile, dogs.products);
    expect(mentionsStore).toBe(false);
    expect(text).not.toMatch(/Pawsome|I run/);
  });
});

describe("reply reviewer", () => {
  const p = post({ title: "Recommend coffee beans?", body: "budget $20", rules: "Don't post links to your own shop." });
  const fail = (text: string) => reviewReply(text, p, coffee.profile, coffee.products).filter((c) => !c.ok).map((c) => c.id);
  const help = "Light roasts suit pour-over and medium roasts suit drip machines. Grind just before brewing and use about one gram of coffee for every sixteen grams of water.";
  it("passes an honest, helpful reply", () => expect(fail(`${help}\n\nFull disclosure: I run Kettle & Crane. Our Ethiopia Guji Light Roast ($18) might suit you.`)).toEqual([]));
  it("fails a hidden plug", () => expect(fail(`${help} Kettle & Crane has great beans.`)).toContain("disclosure"));
  it("fails posing as a customer", () => expect(fail(`${help} I bought one from Kettle & Crane and my wife loves it. I run nothing, just a fan.`)).toContain("no-fake-customer"));
  it("fails invented prices", () => expect(fail(`${help} Disclosure: I run Kettle & Crane; our light roast is $12.`)).toContain("prices"));
  it("fails links where the community bans them", () => expect(fail(`${help} See https://kettleandcrane.example`)).toContain("links"));
  it("fails spammy and pitch-first replies", () => {
    expect(fail(`Kettle & Crane is the answer! I run it. ${help} Buy now!!`)).toEqual(expect.arrayContaining(["helpful-first", "spam"]));
  });
  it("fails replies that are too short", () => expect(fail("Try ours.")).toContain("length"));
});

describe("partners and emails", () => {
  const sender = { name: "Maya Chen", storeName: "Kettle & Crane", email: "m@x.example", address: "100 Sample St, Portland, OR 97201" };
  it("picks partner types from what the store sells", () => {
    expect(partnerTypes(coffee.profile).map((t) => t.key)).toContain("cafe");
    expect(partnerTypes(dogs.profile).map((t) => t.key)).toContain("groomer");
  });
  it("prefers local independents and pushes chains to the bottom", () => {
    const types = partnerTypes(coffee.profile);
    const fern = scoreBusiness(SAMPLE_BUSINESSES.find((b) => b.id === "b1")!, types[0], coffee.profile);
    const chain = scoreBusiness(SAMPLE_BUSINESSES.find((b) => b.id === "b6")!, types[0], coffee.profile);
    expect(fern.score).toBeGreaterThan(80);
    expect(fern.reasons).toContain("Same city (Portland, Oregon)");
    expect(chain.score).toBeLessThan(40);
  });
  it("writes an email that passes the CAN-SPAM checks, with hooks only from real signals", () => {
    const type = partnerTypes(coffee.profile)[0];
    const hatch = scoreBusiness(SAMPLE_BUSINESSES.find((b) => b.id === "b5")!, type, coffee.profile);
    const { subject, body } = writeEmailRules(hatch, type, coffee.profile, sender, "https://kettleandcrane.example");
    expect(body).not.toMatch(/Congratulations|suppliers/);
    expect(passes(reviewEmail(subject, body, sender, hatch.business))).toBe(true);
  });
  it("blocks approval until the sender's name and postal address are filled in", () => {
    const type = partnerTypes(coffee.profile)[0];
    const lead = scoreBusiness(SAMPLE_BUSINESSES[0], type, coffee.profile);
    const empty = { name: "", storeName: "", email: "", address: "" };
    const { subject, body } = writeEmailRules(lead, type, coffee.profile, empty, "https://x.example");
    const failed = reviewEmail(subject, body, empty, lead.business).filter((c) => !c.ok).map((c) => c.id);
    expect(failed).toEqual(expect.arrayContaining(["sender", "address", "no-placeholders"]));
  });
  it("rejects fake reply subjects and missing opt-outs", () => {
    const body = `Hi Fern & Fig Café team,\n\n${"We roast coffee locally and would love to talk. ".repeat(6)}\n\nThanks,\nMaya Chen\n100 Sample St, Portland, OR 97201`;
    const failed = reviewEmail("Re: our call", body, sender, { name: "Fern & Fig Café" }).filter((c) => !c.ok).map((c) => c.id);
    expect(failed).toEqual(expect.arrayContaining(["subject", "opt-out"]));
  });
});
