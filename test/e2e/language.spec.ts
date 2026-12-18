import { test, expect } from "@playwright/test";
import { join } from "node:path";

test.beforeEach(async ({ page }) => {
  // Optional local cache of the exact official engine package. The unmodified
  // application still verifies SRI and runs the real FFmpeg encode.
  const engineDirectory = process.env.REFRAME_TEST_ENGINE_DIR;
  if (engineDirectory) {
    await page.context().route("https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/*", async (route) => {
      const filename = new URL(route.request().url()).pathname.split("/").pop();
      if (filename !== "ffmpeg-core.js" && filename !== "ffmpeg-core.wasm") {
        await route.continue();
        return;
      }
      await route.fulfill({
        path: join(engineDirectory, filename),
        contentType: filename.endsWith(".wasm") ? "application/wasm" : "application/javascript",
        headers: { "access-control-allow-origin": "*", "cross-origin-resource-policy": "cross-origin" },
      });
    });
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    localStorage.setItem("reframe_onboarding_complete", "1");
    if (!localStorage.getItem("reframe_language")) {
      localStorage.setItem("reframe_language", "en");
    }
  });
});

test("language changes preserve edits through export and download", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto("/");
  const language = page.locator("header select");
  await expect(language).toBeEnabled();
  // Exercise the native language selector using the keyboard.
  await language.press("Home");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "语言", exact: true })).toHaveValue("zh-CN");

  // This public repository fixture contains no private user media.
  await page.locator('input[type="file"][accept="video/*"]').first()
    .setInputFiles(join(__dirname, "../../docs/assets/demo.mp4"));
  await expect(page.getByText("demo.mp4", { exact: true }).first()).toBeVisible();
  await page.locator("#trim-header").click();
  await page.getByLabel("剪辑终点（秒）", { exact: true }).fill("1");
  await page.getByTitle("自定义 — 设置画面尺寸", { exact: true }).click();
  await page.locator("#custom-width").fill("160");
  await page.locator("#custom-height").fill("90");
  await page.getByRole("button", { name: "填满画面，裁切超出部分", exact: true }).click();

  await page.getByRole("combobox", { name: "语言", exact: true }).selectOption("en");
  await expect(page.getByText("demo.mp4", { exact: true }).first()).toBeVisible();
  await expect(page.locator("#custom-width")).toHaveValue("160");
  await expect(page.locator("#custom-height")).toHaveValue("90");
  await expect(page.getByLabel("Trim end time in seconds", { exact: true })).toHaveValue("1");
  await expect(page.getByRole("button", { name: "Fill, crop to frame", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#trim-header")).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("zh-CN");
  await page.getByRole("button", { name: "导出视频", exact: true }).first().click();
  const downloadLink = page.getByRole("link", { name: "下载 MP4", exact: true });
  await expect(downloadLink).toBeVisible({ timeout: 180_000 });
  await page.getByLabel("文件名", { exact: true }).fill("language-demo-original");
  await page.getByRole("combobox", { name: "语言", exact: true }).selectOption("en");
  await expect(page.getByLabel("File name", { exact: true })).toHaveValue("language-demo-original");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download MP4", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("language-demo-original.mp4");
  await download.saveAs(testInfo.outputPath("language-demo-original.mp4"));
  expect(await download.failure()).toBeNull();
});

test("the language control works at phone width and on the privacy page", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("zh-CN");
  await expect(page.getByRole("combobox", { name: "语言", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "隐私政策", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "语言", exact: true }).selectOption("en");
  await expect(page.getByRole("heading", { name: "Privacy Policy", exact: true })).toBeVisible();
});
