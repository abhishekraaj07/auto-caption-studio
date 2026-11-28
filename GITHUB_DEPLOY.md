# GitHub & GitHub Pages Deployment Guide

## 1. Create a New Repository on GitHub
1. Open https://github.com/new
2. Repository name: `auto-caption-studio`
3. Keep it **Public** (required for free GitHub Pages)
4. Do **NOT** initialize with README, `.gitignore`, or license (they already exist locally)
5. Click **Create repository**

## 2. Initialize, Commit & Push to GitHub (PowerShell)
Run these commands in PowerShell:

```powershell
cd d:\YT\auto-caption-studio
git init -b main
git add .
git commit -m "Initial commit: ClipType CapCut-Style Auto Caption Studio"
git remote add origin https://github.com/abhishekraaj07/auto-caption-studio.git
git push -u origin main
```

*(If you ever need to replace an existing `origin`, run `git remote set-url origin https://github.com/abhishekraaj07/auto-caption-studio.git`)*

## 3. Enable GitHub Pages
1. Go to your repo on GitHub → **Settings** → **Pages**
2. Under **Build and deployment → Source**, select **GitHub Actions**
3. The workflow `.github/workflows/deploy.yml` will automatically run on push to `main` and publish your site to:
   `https://abhishekraaj07.github.io/auto-caption-studio/`

## 4. Pushing Future Updates
Whenever you make changes locally:

```powershell
cd d:\YT\auto-caption-studio
git add .
git commit -m "Update caption studio"
git push
```
