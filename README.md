# WQR — Bulk QR Code Generator

A professional, high-performance, 100% client-side bulk QR code generator. Built with **React 19**, **Vite**, **TypeScript**, and **Tailwind CSS v4**.

## ✨ Features

- **100% Client-Side**: All generation, ZIP packing, PDF layouts, and Excel exports happen entirely in the browser. Zero data is sent to any server, guaranteeing maximum privacy and speed.
- **Bulk Creation**: Support for up to 999 codes in a single batch.
- **Auto-Numbering Sequences**: Generate custom numeric sequences (e.g., `WCS-001-TEST` through `WCS-100-TEST`) with zero configuration.
- **Customizable Designs**: Custom foreground colors, background transparencies, margins, custom block scales, and custom text labels embedded under the QR codes.
- **Multi-Format Exports**:
  - **ZIP File**: Pack all generated QR codes into individual high-resolution PNGs.
  - **PDF Document**: Perfectly arranged and styled sheet grid layouts (supports custom rows, columns, margins, and page sizes like A4, Letter, etc.) ready to print.
  - **Excel Spreadsheet**: List and audit of all generated values.

---

## 🚀 Local Development

To run the application locally, follow these simple steps:

### Prerequisites

Ensure you have [Node.js](https://nodejs.org/) (v18 or higher) and a package manager installed. We recommend **PNPM**, but **NPM** or **Yarn** works perfectly.

### Running the App

1. **Install dependencies**:
   ```bash
   pnpm install
   # or: npm install
   ```

2. **Start the development server**:
   ```bash
   pnpm run dev
   # or: npm run dev
   ```

3. **Open the browser**:
   Navigate to [http://localhost:5173](http://localhost:5173) to view the application.

4. **Verify TypeScript & Production Build**:
   ```bash
   pnpm run typecheck
   pnpm run build
   ```

---

## ⚡ Vercel Deployment Guide

Deploying this optimized application to Vercel is incredibly straightforward. Because we have refactored the project into a standard, single-package Vite application, Vercel will automatically detect all settings.

### Option 1: Deploy with Git Integration (Recommended & Zero-Config)

This is the easiest method. Every time you push to your Git repository (GitHub, GitLab, or Bitbucket), Vercel will automatically trigger a build and deploy it.

1. **Push your code to GitHub/GitLab/Bitbucket**:
   Ensure all files at the root are committed and pushed to a remote repository.
2. **Log into Vercel**:
   Go to [Vercel](https://vercel.com/) and log in (or sign up).
3. **Import Project**:
   - Click the **"Add New..."** button and select **"Project"**.
   - Connect your Git provider and import your `Bulk-Qr-Creator` repository.
4. **Configure Project Settings**:
   Vercel will auto-detect the configuration, but double-check that they match:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./` (leave default)
   - **Build Command**: `pnpm run build` (or `npm run build` if using npm)
   - **Output Directory**: `dist`
5. **Environment Variables**:
   - **No environment variables are needed!** The application is 100% client-side and standalone.
6. **Click "Deploy"**:
   - Within 30 seconds, Vercel will compile the React bundle and host it on a fast global CDN.
   - You will receive a secure `*.vercel.app` URL immediately.

---

### Option 2: Deploy using Vercel CLI (Command Line)

If you prefer to deploy directly from your local terminal:

1. **Install Vercel CLI globally**:
   ```bash
   npm install -g vercel
   ```
2. **Log in to your Vercel account**:
   ```bash
   vercel login
   ```
3. **Run the deployment command**:
   In the root of the project directory, run:
   ```bash
   vercel
   ```
   - *Set up and deploy?* `yes`
   - *Which scope?* (Select your account)
   - *Link to existing project?* `no`
   - *What's your project's name?* `bulk-qr-creator`
   - *In which directory is your code located?* `./`
   - *Want to modify these settings?* `no` (Vercel will auto-detect Vite settings)
4. **Deploy to Production**:
   Once the preview deployment is verified, push it to production:
   ```bash
   vercel --prod
   ```

---

## 🛠️ File Structure

The project has been optimized and cleaned of all non-essential files. The cleaned repository contains:

```
├── .gitignore          # Configured to ignore local node_modules, build outputs, and logs
├── components.json     # Shadcn/ui configurations
├── index.html          # HTML entry point (Preloaded with Google Inter fonts)
├── package.json        # Unified dependency manager (explicit versioning, no catalogs)
├── tsconfig.json       # Simplified React/Vite TypeScript compiler paths
├── vite.config.ts      # Standard high-performance dev & build engine
├── public/             # Static public assets (Favicon, OpenGraph social card)
└── src/                # Core application codebase
    ├── App.tsx         # App entry and Page Router
    ├── main.tsx        # React client entry mount point
    ├── index.css       # Tailwind CSS v4 design layers and color theme variables
    ├── components/     # Reusable custom UI components (Shadcn/ui dialogs, buttons)
    ├── hooks/          # Custom hooks (Toasts, responsiveness)
    ├── lib/            # Specialized utilities (QR Generator library, Export packages)
    └── pages/          # Full page wrappers (Bulk QR Builder, Not Found page)
```

---

## 🎨 Technology Stack

- **Core Framework**: React 19 (TypeScript)
- **Bundler & Tooling**: Vite 7
- **Styling**: Tailwind CSS v4 & Lucide Icons
- **PDF Generation**: `jspdf`
- **ZIP Packaging**: `jszip`
- **Excel Exporting**: `xlsx`
- **QR Encoding**: `qrcode`
- **State & UI components**: Shadcn UI (Radix Primitives)
