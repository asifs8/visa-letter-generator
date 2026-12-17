# Visa Letter Converter (AY → MN)

Client-side Next.js web app that parses `<PassportNo> AY.pdf` and generates `<PassportNo> MN.pdf` using `public/template.pdf`—zero server uploads.

## Quick Start

```bash
npm install
npm run dev
```

(`postinstall` automatically copies `pdf.worker.min.mjs` into `public/` so PDF parsing works on localhost and Vercel.)

## Deploy to GitHub + Vercel

1. Create a **private** GitHub repository (since `public/template.pdf` includes the hospital signature and stamp).
2. Push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial visa letter converter"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. In Vercel, click **Add New → Project**, import the repo, and click **Deploy**.
4. Consider enabling Vercel Deployment Protection / password protection so only authorized staff can access the letterhead.
