This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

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

---

## NC Cash Unclaimed Property Search

### Overview

This CRM includes tools to scrape unclaimed property data from NC Cash (https://unclaimed.nccash.gov) and import it into the database for lead management.

### How the Search Works

#### Step 1: Open Chrome with Remote Debugging

NC Cash has CAPTCHA protection that blocks automated browsers. The solution is to:
1. Launch Chrome with remote debugging enabled on port 9222
2. Manually solve the CAPTCHA once
3. Connect Puppeteer to the existing browser session

```bash
npx tsx scripts/nc-remote-browser.ts open
```

This opens Chrome at the NC Cash search page. Solve any CAPTCHA that appears.

#### Step 2: Run the Search Script

For single surname extraction:
```bash
npx tsx scripts/nc-full-extract.ts
```

For automated multi-surname search (wealthy families):
```bash
npx tsx scripts/nc-wealthy-auto-search.ts
```

The wealthy families script searches these surnames automatically:
- VANDERBILT, GROVE, SEELY, REED, BAIRD, PATTON, MCDOWELL, PACK, WESTALL, VANCE
- THORNTON, MORRISON, BLACKWELL, RUTHERFORD, BRADFORD, WELLINGTON, WORTHINGTON
- PEMBERTON, KINGSTON, WINDSOR, REYNOLDS, DAVIDSON, MONTGOMERY, FITZGERALD
- HAMILTON, MERRIMON, RANKIN, WEAVER, JUSTICE, CECIL

#### Step 3: Import Scraped Data

```bash
npx tsx scripts/import-scraped-data.ts
```

Or specify a specific file:
```bash
npx tsx scripts/import-scraped-data.ts wealthy-families-1765216423101.json
```

The import script:
- Creates properties with parsed address components
- Creates leads with priority based on value
- Creates contacts for each property owner
- Skips duplicates (by propertyId)

#### Step 4: Social Discovery

Run social profile discovery on new contacts:
```bash
npx tsx scripts/discover-social-parallel.ts
```

This searches for Instagram and Facebook profiles using name + location.

### Data Results (Dec 8, 2025)

- **4,606 properties** imported from wealthy family surnames
- **~$293,000** estimated total value
- **1,155 high-value properties** ($100+)
- **15,984 total contacts** in database

### Key Scripts

| Script | Purpose |
|--------|---------|
| `nc-remote-browser.ts` | Opens Chrome with remote debugging (port 9222) |
| `nc-full-extract.ts` | Extracts data from current search results with pagination |
| `nc-wealthy-auto-search.ts` | Automated search for 29 wealthy family surnames |
| `import-scraped-data.ts` | Imports JSON data into database |
| `discover-social-parallel.ts` | Finds social profiles (6 parallel workers) |

### Troubleshooting

**CAPTCHA blocks automation:**
- Use `nc-remote-browser.ts` to open Chrome with remote debugging
- Solve CAPTCHA manually, then run extraction scripts

**Browser not found on port 9222:**
- Make sure Chrome was opened with `nc-remote-browser.ts open`
- Check that no other Chrome instances are using the same user data directory

**Pagination not working:**
- The scripts handle up to 10 pages per search
- Check that results are loading before running extraction
