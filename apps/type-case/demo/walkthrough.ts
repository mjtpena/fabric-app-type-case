import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Type Case — Data Estate Almanac',
  scenes: [
    {
      name: 'opening',
      say: 'Every year-end, platform teams reconstruct Fabric estate growth from portal screenshots. Type Case turns that into a live letterpress almanac.',
      act: async (page) => {
        await page.goto('/');
        await page.getByTestId('type-case-stage').waitFor();
      },
    },
    {
      name: 'case',
      say: 'Each compartment in the California job case holds one Fabric item kind, with dark ink blocks for active items, oxidised lead for dormant ones, and stamped blanks for retired assets.',
      act: async (page) => {
        await page.getByTestId('compartment-lakehouse').click();
      },
    },
    {
      name: 'lens-activity',
      say: 'Switch to the Activity lens to isolate dormant items older than ninety days with zero users.',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Activity/ }).click();
      },
    },
    {
      name: 'today-focus',
      say: 'The Today panel ranks what needs attention: fastest-growing workspace, dormant blocks ready to retire, orphaned assets, and the peak CU month.',
      act: async (page) => {
        await page.getByRole('button', { name: /orphaned assets/i }).click();
      },
    },
    {
      name: 'view-as',
      say: 'Toggle View As to switch between the platform lead perspective and an individual item owner.',
      act: async (page) => {
        await page.getByRole('radio', { name: /Item owner/i }).click();
        await page.getByRole('radio', { name: /Platform lead/i }).click();
      },
    },
    {
      name: 'register',
      say: 'Switch to the Register view for the accessible, filterable inventory showing the exact same retired and dormant states.',
      act: async (page) => {
        await page.getByRole('radio', { name: 'Register' }).click();
      },
    },
    {
      name: 'press',
      say: 'In Almanac Press, Type Case computes first-half survival, longest unthrottled run, ownership concentration, and the twelve-month seasonal CU forecast.',
      act: async (page) => {
        await page.getByRole('link', { name: 'Almanac Press' }).click();
      },
    },
  ],
};
