import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display-lg',
            'display-lg-mobile',
            'headline-lg',
            'headline-lg-mobile',
            'headline-md',
            'title-lg',
            'title-md',
            'body-lg',
            'body-md',
            'body-sm',
            'label-lg',
            'label-md',
            'label-sm',
            'mono-md',
          ],
        },
      ],
    },
  },
});

/** Merges conditional class names while resolving Tailwind utility conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return customTwMerge(clsx(inputs));
}
