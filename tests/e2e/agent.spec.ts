import { expect, test, type Page } from "@playwright/test";

async function runSample(page: Page, id = "kettle-crane") {
  await page.goto(`/app?sample=${id}`);
  await expect(page.getByTestId("results")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-ready", "1");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/app");
  await page.evaluate(() => localStorage.clear());
});

test("landing page leads to a full run on a sample store", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try it with a sample store" }).click();
  await expect(page.getByTestId("results")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kettle & Crane" })).toBeVisible();
  await expect(page.getByText("Sample store (fictional)")).toBeVisible();
  await expect(page.getByRole("img", { name: /Store score \d+ out of 100/ })).toBeVisible();
  await expect(page.getByTestId("agent-trace").locator("li")).toHaveCount(9);
  await expect(page.getByTestId("agent-trace")).toContainText("Checked every draft");
});

test("audit and keyword plan show evidence and page briefs", async ({ page }) => {
  await runSample(page, "lumen-desk");
  await page.getByRole("tab", { name: /Audit/ }).click();
  const noindex = page.locator("[data-issue=noindex]");
  await expect(noindex).toContainText("hidden from Google");
  await noindex.getByText(/Evidence/).click();
  await expect(noindex).toContainText("/product/lumen-pro-standing-desk/");
  await page.getByRole("tab", { name: /Keyword plan/ }).click();
  await expect(page.getByTestId("keyword-brief")).toContainText("Page title");
  await page.getByRole("button", { name: /standing desks austin/ }).click();
  await expect(page.getByTestId("keyword-brief")).toContainText("Standing Desks Austin");
});

test("approve a reply, then track it in the queue across a reload", async ({ page }) => {
  await runSample(page);
  await page.getByRole("tab", { name: /Buyers/ }).click();
  const first = page.getByTestId("buyer-lead").first();
  await expect(first).toHaveAttribute("data-tier", "hot");
  await expect(first.getByTestId("reply-draft")).toContainText("Full disclosure: I run Kettle & Crane");
  await first.getByRole("button", { name: "Approve" }).click();
  await expect(first.getByRole("button", { name: "Approved ✓" })).toBeDisabled();
  await expect(page.getByRole("tab", { name: /Approval queue/ })).toContainText("1");
  await page.getByRole("tab", { name: /Approval queue/ }).click();
  const item = page.getByTestId("queue-item");
  await expect(item).toHaveAttribute("data-status", "approved");
  await item.getByRole("button", { name: "Mark as posted" }).click();
  await expect(item).toHaveAttribute("data-status", "sent");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe("growthpilot-outreach.csv");
  await page.reload();
  await expect(page.getByTestId("results")).toBeVisible();
  await page.getByRole("tab", { name: /Approval queue/ }).click();
  await expect(page.getByTestId("queue-item")).toHaveAttribute("data-status", "sent");
});

test("the reviewer re-checks edits live and blocks unsafe ones", async ({ page }) => {
  await runSample(page);
  await page.getByRole("tab", { name: /Buyers/ }).click();
  const draft = page.getByTestId("reply-draft").first();
  const box = draft.getByLabel("Draft text");
  const original = await box.inputValue();
  await box.fill(`${original} Order today at https://kettleandcrane.example!!`);
  await expect(draft.locator("[data-check=links]")).toHaveAttribute("data-ok", "false");
  await expect(draft.locator("[data-check=spam]")).toHaveAttribute("data-ok", "false");
  await expect(draft.getByRole("button", { name: "Approve" })).toBeDisabled();
  await box.fill(original.replace("Full disclosure: I run Kettle & Crane, so I'm biased.", "Kettle & Crane is great."));
  await expect(draft.locator("[data-check=disclosure]")).toHaveAttribute("data-ok", "false");
  await box.fill(original);
  await expect(draft.getByRole("button", { name: "Approve" })).toBeEnabled();
});

test("a community that bans promotion gets a reply without the store", async ({ page }) => {
  await runSample(page);
  await page.getByRole("tab", { name: /Buyers/ }).click();
  const portland = page.getByTestId("buyer-lead").filter({ hasText: "Best local coffee roasters in Portland?" });
  await expect(portland).toContainText("bans self-promotion");
  await expect(portland.getByLabel("Draft text")).not.toHaveValue(/Kettle & Crane/);
});

test("partner emails pass CAN-SPAM checks until the opt-out is removed", async ({ page }) => {
  await runSample(page, "pawsome-threads");
  await page.getByRole("tab", { name: /Partners/ }).click();
  const first = page.getByTestId("partner-lead").first();
  await expect(first).toContainText("Wag & Whistle");
  const draft = first.getByTestId("email-draft");
  await expect(draft.locator("[data-check=address]")).toHaveAttribute("data-ok", "true");
  const box = draft.getByLabel("Draft text");
  await box.fill((await box.inputValue()).replace(/\n\nIf this isn't relevant.*$/s, ""));
  await expect(draft.locator("[data-check=opt-out]")).toHaveAttribute("data-ok", "false");
  await expect(draft.getByRole("button", { name: "Approve" })).toBeDisabled();
  await expect(page.getByTestId("partner-lead").filter({ hasText: "PetMart" })).toContainText("Not worth emailing");
});

test("a live store is read over HTTP and missing sources are explained", async ({ page }) => {
  await page.goto("/app");
  await page.getByLabel("Store address").fill("http://localhost:3901");
  await page.getByRole("button", { name: "Run the agents" }).click();
  await expect(page.getByTestId("results")).toBeVisible();
  await expect(page.getByText("Live store")).toBeVisible();
  await expect(page.getByText("Shopify", { exact: true })).toBeVisible();
  await expect(page.getByText(/needs Reddit API keys/)).toBeVisible();
  await page.getByRole("tab", { name: /Audit/ }).click();
  await expect(page.locator("[data-issue=home-title-generic]")).toBeVisible();
  await page.getByRole("tab", { name: /Buyers/ }).click();
  await expect(page.getByTestId("buyers-empty")).toContainText("soy candles");
});

test("blocked and invalid addresses show a clear error", async ({ page }) => {
  await page.goto("/app");
  await page.getByLabel("Store address").fill("http://10.0.0.1/admin");
  await page.getByRole("button", { name: "Run the agents" }).click();
  await expect(page.getByTestId("run-error")).toContainText("Private and local addresses can't be audited.");
  await page.getByLabel("Store address").fill("not a store");
  await page.getByRole("button", { name: "Run the agents" }).click();
  await expect(page.getByTestId("run-error")).toContainText(/doesn't look like a web address|full domain/);
});

test("works on a phone-sized screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await runSample(page, "lumen-desk");
  await page.getByRole("tab", { name: /Partners/ }).click();
  await expect(page.getByTestId("partner-lead").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("docs page links to the OpenAPI schema", async ({ page, request }) => {
  await page.goto("/docs");
  await expect(page.getByRole("heading", { name: "POST /api/v1/run" })).toBeVisible();
  const spec = await (await request.get("/api/v1/openapi.json")).json();
  expect(spec.info.title).toBe("GrowthPilot API");
});
