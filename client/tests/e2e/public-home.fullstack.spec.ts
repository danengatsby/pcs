import { expect, test } from "@playwright/test";

test("public homepage renders its headline and primary call to action", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const response = await page.goto("/");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: "PARTIDUL CONSERVATOR AL SENIORILOR" })).toBeVisible();

  const primaryCta = page.getByRole("link", { name: "Citește programul" });
  await expect(primaryCta).toBeVisible();
  await expect(primaryCta).toHaveAttribute("href", "/documente/program-politic");
  expect(pageErrors).toEqual([]);
});

test.describe("public navigation on phones", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens contact sections, separates membership and supports the former link", async ({ page }) => {
    await page.route("**/api/organizations**", route => route.fulfill({ json: { data: [], error: null } }));
    await page.route("**/api/meta/counties", route => route.fulfill({ json: { data: ["Iași"], error: null } }));
    await page.goto("/");
    const notice = page.getByRole("complementary", { name: "Statistici opționale" });
    await expect(notice).toBeVisible();
    expect(await notice.evaluate(node => node.clientHeight)).toBeLessThan(300);
    await page.getByRole("button", { name: "Refuz" }).click();
    await expect(notice).toHaveCount(0);
    await page.locator('footer a[href="/aderare"]').click();
    await expect(page.getByRole("heading", { name: "Aderare la PCS" })).toBeInViewport();
    await expect(page.getByLabel("Nume complet")).toBeVisible();
    await page.goBack();
    await expect(page.locator("footer")).toBeInViewport();
    await page.locator('main a[href="/contact#filiale"]').click();
    await expect(page.locator("#filiale")).toBeInViewport();
    await expect(page.locator("#filiale")).toBeFocused();
    await expect(page.locator("#aderare")).toHaveCount(0);
    await page.goto("/contact");
    await expect(page.locator('#coordonate a[href^="tel:"]')).toHaveCount(0);
    await expect(page.locator('#coordonate a[href^="mailto:"]')).toBeInViewport();
    await page.goto("/contact#aderare");
    await expect(page).toHaveURL(/\/aderare$/);
    await expect(page.getByRole("heading", { name: "Aderare la PCS" })).toBeInViewport();
  });

  test("chapters can be opened from the contents and by direct link", async ({ page }) => {
    for (const slug of ["statut", "program-politic", "legea-14", "legea-334", "regulament-gdpr", "manifest"]) {
      const path = slug === "manifest" ? "/manifest" : "/documente/" + slug;
      await page.goto(path);
      const contents = page.locator(".document-reader__contents");
      await contents.locator("summary").click();
      const link = contents.getByRole("link").nth(2);
      const hash = await link.evaluate((a: HTMLAnchorElement) => a.hash);
      expect(hash).toBeTruthy();
      await link.click();
      const chapter = page.frameLocator(".document-reader iframe").locator(hash);
      await expect(chapter).toBeInViewport();
      await expect(chapter).toBeFocused();
      expect(await chapter.evaluate(el => el.ownerDocument.documentElement.scrollWidth <= el.ownerDocument.documentElement.clientWidth)).toBe(true);
      await expect(page).toHaveURL(path + hash);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
    await page.goto("/documente/program-politic#cap10");
    await expect(page.frameLocator("iframe").locator("#cap10")).toBeInViewport();
  });
});

test("statistics stay optional and the decision can be withdrawn from the footer", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/site-visits**", async route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    await route.fulfill({ json: { data: path.endsWith("/revoke") ? { revoked: true } : { accepted: true } } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Refuz" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Preferințe statistici" }).click();
  expect(calls).toEqual([]);
  await page.getByRole("button", { name: "Accept statistici" }).click();
  await expect.poll(() => calls.length).toBe(1);
  await page.getByRole("button", { name: "Preferințe statistici" }).click();
  await page.getByRole("button", { name: "Retrag acordul" }).click();
  await expect(page.getByRole("button", { name: "Preferințe statistici" })).toBeVisible();
  expect(calls).toEqual(["/api/site-visits", "/api/site-visits/revoke"]);
});
