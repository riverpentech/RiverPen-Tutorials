This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## RiverPen UI patterns

- Use the semantic colors and surface, radius, glow, and motion tokens in `app/globals.css` instead of hard-coded light-only colors. The light theme retains the cream background; `.dark` supplies corresponding dark values.
- Use `lib/motion.ts` and `motion/react` for composed motion, and `motion-safe` utilities for optional effects. Keep content usable with reduced motion; the global stylesheet also limits CSS animation and transition durations.
- Use `components/ui/dialog.tsx` for modal forms and `components/shared/ConfirmActionDialog.tsx` for destructive confirmations. Include a title and description, keep decisions in the dialog, and restore focus to the initiating control when managing a dialog without a trigger.
- Use `lib/notifications.ts` for transient feedback. Keep validation errors and important instructions visible inline, and give each operation one feedback owner to avoid duplicate outcomes.
- Use shared loading and empty-state components with route-shaped skeletons when appropriate. Distinguish a failed request from an empty result and offer a retry when recovery is possible.

Browser verification remains outstanding for mobile navigation and dialogs, including keyboard focus restoration, Escape handling, focus trapping, and reduced-motion behavior. The `chrome-devtools` command was unavailable in the development environment; lint and TypeScript checks are not a substitute for these checks.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
