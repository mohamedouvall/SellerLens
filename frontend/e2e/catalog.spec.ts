import { expect, test } from "@playwright/test";
test.beforeEach(async ({ request }) => {
  for (const p of await (await request.get("/api/v1/products")).json())
    await request.delete("/api/v1/products/" + p.id);
  await request.put("/api/v1/settings", { data: { language: "en" } });
});
test("create, calculate, import, export and switch language", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New product", exact: true }).click();
  for (const [label, value] of Object.entries({
    "Product name": "Headphones",
    SKU: "CHECK-001",
    Category: "Electronics",
    "Selling price": "500",
    "Product cost": "200",
    "Commission (%)": "15",
    "Shipping cost": "40",
    "Packaging cost": "10",
    "Advertising cost": "25",
  })) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await expect(page.locator(".profit-box strong")).toContainText("150.00");
  await expect(page.locator("dl")).toContainText("323.53");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByRole("cell", { name: /CHECK-001/ })).toBeVisible();
  await page
    .getByRole("button", { name: "Import / Export", exact: true })
    .click();
  const template = await request.get(
    "/api/v1/exports/products?kind=template&format=xlsx",
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "template.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await template.body(),
  });
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByText(/Added 1/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.locator('a[href*="kind=products"][href$="format=csv"]').click();
  expect((await download).suggestedFilename()).toBe("sellerlens-products.csv");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("tr");
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(
    page.getByRole("heading", { name: "Ayarlar", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Katalog özeti" }),
  ).toBeVisible();
});
test("demo dashboard and mobile navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load illustrative demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Recent products" }),
  ).toBeVisible();
  await page.locator(".notice").waitFor({ state: "visible" });
  const pricingPanel = page.locator("section").filter({has:page.getByRole("heading",{name:"Profit by selling price"})});
  await expect(pricingPanel.locator(".recharts-line-curve")).toBeAttached();
  await page.mouse.move(0, 0);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Recent products" }),
  ).toBeVisible();
  if (process.env.CAPTURE_DOCS)
    await page.screenshot({ path: "../docs/dashboard.png" });
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page
    .getByRole("button", { name: "Edit Wireless headphones", exact: true })
    .click();
  await expect(page.locator(".profit-box strong")).toContainText("150.00");
  if (process.env.CAPTURE_DOCS)
    await page.screenshot({ path: "../docs/calculator.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page
    .getByRole("button", { name: "Pricing simulator", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Profit change", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
