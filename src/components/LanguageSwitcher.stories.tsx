import type { Meta, StoryObj } from "@storybook/nextjs";
import { LanguageProvider } from "./LanguageProvider";
import LanguageSwitcher from "./LanguageSwitcher";

const meta = {
  title: "Controls/LanguageSwitcher",
  component: LanguageSwitcher,
  decorators: [(Story) => <LanguageProvider><Story /></LanguageProvider>],
  parameters: {
    docs: {
      description: {
        component: "Switch between English and Simplified Chinese. The browser remembers the selection.",
      },
    },
  },
} satisfies Meta<typeof LanguageSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
