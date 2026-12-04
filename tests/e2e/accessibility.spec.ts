import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const screens = [
  { name: "about", path: "/about" },
  { name: "home", path: "/" },
  { name: "catalog", path: "/projects" },
  { name: "project", path: "/projects/build-a-discounted-cash-flow-valuation-of-a-regional-retailer" },
  { name: "instructor", path: "/instructors/amara-okafor" },
  { name: "admin login", path: "/admin/login" },
];

for (const width of [390, 1440]) {
  for (const { name, path } of screens) {
    test(`axe finds no serious or critical violations on ${name} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.filter(({ impact }) => impact === "serious" || impact === "critical"),
        violations.map(({ id, impact, nodes }) => `${id} (${impact}): ${nodes.map(({ target }) => target.join(" ")).join(", ")}`).join("\n"),
      ).toEqual([]);
    });
  }
}
