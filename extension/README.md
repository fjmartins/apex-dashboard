# Apex Dashboard Enhancer

A browser extension that improves the **Trading Details** page on [Apex Trader Funding](https://dashboard.apextraderfunding.com) by adding **Trading Stats** and replacing the default chart with an **Account Balance** chart.

## Features

### Trading Stats (from Trading Sessions table)

- **Total P&L** – Sum of Closed P&L across all sessions  
- **Win rate** – % of sessions with positive Closed P&L  
- **Profit factor** – Gross profit ÷ gross loss (∞ if no losing sessions)  
- **Winning / Losing / Total sessions** – Counts  
- **Avg Win / Avg Loss** – Average P&L per winning and losing session  
- **Total Fills** – Sum of fills across sessions  
- **Start / Current balance** – First and last session account balance  

### Account Balance chart

- Replaces the original “Trading Chart” (which doesn’t show breach level) with a single **Account Balance over time** line chart.
- Uses the same data as the Trading Sessions table: one point per session (Trade Date + Account Balance).
- Makes it easier to see how the balance changes over time without relying on breach levels.

## Installation (Chrome / Edge)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the folder that contains `manifest.json` (this repo root).

## Usage

1. Log in to [dashboard.apextraderfunding.com](https://dashboard.apextraderfunding.com).
2. Go to **Accounts → Account Details** and open the **Trading Details** tab (or open a direct link like  
   `https://dashboard.apextraderfunding.com/member/account/trading?account=APEX-XXXXX-XX`).
3. The page will show:
   - **Trading Stats** under the “Trading Chart” heading.
   - The **Account Balance** chart in place of the original chart.

Data is derived only from the **Trading Sessions** table (Trade Date, Account Balance, Closed P&L, Fills). Stats and the chart use the sessions currently in the table—if you use pagination, choose **“All”** in “Show … sessions per page” so every session is included. If the table is loaded asynchronously, the extension may need a short moment to compute stats and draw the chart.

## Files

- `manifest.json` – Extension manifest (Manifest V3).
- `content.js` – Injects stats and chart script on the Trading Details page.
- `styles.css` – Styles for the Trading Stats panel.
- `README.md` – This file.

## Permissions

- **Host permission**: `https://dashboard.apextraderfunding.com/*` so the content script can run on the dashboard.
- No other permissions (no storage, no tabs, no identity).

## License

Use and modify as you like. Not affiliated with Apex Trader Funding.
