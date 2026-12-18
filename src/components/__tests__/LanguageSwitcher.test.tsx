import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "../LanguageProvider";
import LanguageSwitcher from "../LanguageSwitcher";
import FileUpload from "../FileUpload";
import FramingControl from "../FramingControl";
import { DEFAULT_RECIPE } from "@/lib/constants";
import { LANGUAGE_STORAGE_KEY, translateText } from "@/lib/i18n";

function Editor() {
  const [recipe, setRecipe] = useState(DEFAULT_RECIPE);
  return <LanguageProvider>
    <LanguageSwitcher />
    <FileUpload currentFile={new File(["video"], "Export.mp4", { type: "video/mp4" })} duration={5} fileError="" onFileSelect={() => {}} />
    <FramingControl recipe={recipe} onChange={(patch) => setRecipe({ ...recipe, ...patch })} />
  </LanguageProvider>;
}

describe("language switching", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("switches labels and accessibility text, keeps edits, and restores the saved language", async () => {
    const user = userEvent.setup();
    const view = render(<Editor />);
    await user.click(screen.getByRole("button", { name: "Fill, crop to frame" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Language" }), "zh-CN");
    expect(screen.getByRole("button", { name: "填满画面，裁切超出部分" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "更换视频" })).toBeInTheDocument();
    expect(screen.getByText("Export.mp4")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
    view.unmount();
    render(<Editor />);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh-CN"));
    await user.selectOptions(screen.getByRole("combobox", { name: "语言" }), "en");
    expect(screen.getByRole("button", { name: "Replace video" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("uses Chinese browser language unless the user saved English", () => {
    vi.spyOn(navigator, "language", "get").mockReturnValue("zh-TW");
    const view = render(<Editor />);
    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh-CN");
    view.unmount();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    render(<Editor />);
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
  });

  it("still switches when browser storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    render(<Editor />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "zh-CN");
    expect(screen.getByRole("button", { name: "更换视频" })).toBeInTheDocument();
  });

  it("translates dynamic text, preserves whitespace, and falls back for unknown messages", () => {
    expect(translateText("Export 1 video", "zh-CN")).toBe("导出 1 个视频");
    expect(translateText("Export 3 videos", "zh-CN")).toBe("导出 3 个视频");
    expect(translateText(" High quality ", "zh-CN")).toBe(" 高画质 ");
    expect(translateText("a-custom-file.mp4", "zh-CN")).toBe("a-custom-file.mp4");
    expect(translateText("Download Export", "zh-CN")).toBe("下载 Export");
    expect(translateText("my video is too large", "zh-CN")).toBe("my video is too large");
    expect(translateText("constructor", "zh-CN")).toBe("constructor");
    expect(translateText("Export", "en")).toBe("Export");
  });
});
