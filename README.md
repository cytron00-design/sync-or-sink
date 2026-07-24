# 💕 SYNC OR SINK - Couple's Real-Time Game

A full-stack, real-time multiplayer browser game for couples. No download needed. Play together from anywhere in the world.

## ✨ Features

- **Real-time sync gameplay** — Both players see questions simultaneously, answers reveal at the exact same moment
- **Multiple game modes** — Sweet & Romantic, Deep & Real, Funny & Silly, Spicy & Flirty (Premium)
- **No signup required** — Just open, share code, play
- **Mobile-first design** — Works perfectly on phones, tablets, and desktops
- **Monetization ready** — Google AdSense + Stripe subscriptions built-in
- **Shareable results** — Instagram-story-style result cards

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 18+ installed
- A Stripe account (for payments)
- A Google AdSense account (for ads)

### Step 1: Install Dependencies
```bash
cd sync-or-sink
npm install
```

### Step 2: Configure Environment
```bash
cp .env.example .env
# Edit .env with your actual keys
```

### Step 3: Run the Server
```bash
npm start
# Or for development with auto-reload:
npm run dev
```

### Step 4: Open in Browser
```
http://localhost:3000
```

Open TWO browser tabs to simulate two players:
1. Tab 1: Click "Play Together Now" → Pick vibe → Enter name → Create room
2. Tab 2: Click "Play Together Now" → Enter name → Enter room code → Join

## 📁 Project Structure

```
sync-or-sink/
├── server.js              # Main server + Socket.IO + game logic
├── package.json           # Dependencies
├── .env.example           # Environment template
├── public/
│   ├── index.html         # Complete UI (all screens)
│   └── js/
│       └── game.js        # Frontend game logic
└── README.md              # This file
```

## 💰 Monetization Setup

### 1. Google AdSense (Free Users)

1. Go to https://www.google.com/adsense
2. Sign up and get approved (takes 1-2 days)
3. Get your **Publisher ID**: `ca-pub-XXXXXXXXXXXXXXXX`
4. Create ad units and get **Slot IDs**
5. Update these in `public/index.html`:
   - Replace `ca-pub-YOUR_ID` with your actual ID
   - Replace `YOUR_SLOT_TOP`, `YOUR_SLOT_BOTTOM` with actual slot IDs

**Ad Placements:**
- Top banner (above game)
- Bottom banner (below game)
- Rewarded video ad (for bonus rounds)

### 2. Stripe (Premium Subscriptions)

1. Go to https://dashboard.stripe.com
2. Create an account
3. Get your **Publishable Key** and **Secret Key**
4. Create products in Stripe Dashboard:
   - Weekly: $4.99
   - Monthly: $9.99 (best value)
   - Lifetime: $49.99
5. Get the **Price IDs** for each product
6. Update `.env`:
```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_PRICE_WEEKLY=price_...
STRIPE_PRICE_MONTHLY=price_...
STRIPE_PRICE_LIFETIME=price_...
```

### 3. Rewarded Video Ads (Bonus Rounds)

- Users watch a 15-30 second ad
- Gets +1 bonus round for free
- Highest eCPM ad format (~$5-15 per 1000 views)

## 🌐 Deployment

### Option A: Railway (Easiest - Free Tier Available)

1. Push code to GitHub
2. Go to https://railway.app
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your repo
5. Add environment variables in Railway dashboard
6. Click "Deploy"
7. Get your URL: `https://sync-or-sink.up.railway.app`

### Option B: Render (Free Forever)

1. Push code to GitHub
2. Go to https://render.com
3. Click "New Web Service"
4. Connect your GitHub repo
5. Set:
   - Build Command: `npm install`
   - Start Command: `npm start`
6. Add environment variables
7. Click "Create Web Service"

### Option C: Heroku

```bash
# Install Heroku CLI
heroku login
heroku create sync-or-sink-game
heroku config:set NODE_ENV=production
heroku config:set STRIPE_SECRET_KEY=your_key
# ... set other env vars
git push heroku main
```

### Option D: VPS (DigitalOcean, Linode, AWS EC2)

```bash
# On your server
sudo apt update && sudo apt install nodejs npm nginx
# Clone repo
cd sync-or-sink
npm install
# Use PM2 to keep server running
npm install -g pm2
pm2 start server.js --name "sync-or-sink"
pm2 startup
pm2 save

# Setup Nginx reverse proxy
sudo nano /etc/nginx/sites-available/sync-or-sink
# Add:
server {
    listen 80;
    server_name yourdomain.com;
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
# Enable:
sudo ln -s /etc/nginx/sites-available/sync-or-sink /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Custom Domain

1. Buy domain from Namecheap/GoDaddy/Cloudflare
2. Point A record to your server IP
3. Setup SSL with Let's Encrypt:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

## 🎮 How the Game Works

### Scoring System
| Result | Points | Description |
|--------|--------|-------------|
| Perfect Sync | +20 (x multiplier) | Both guessed each other right |
| Partial Sync | +5 / -5 | One got it right |
| Sunk! | -10 (x multiplier) | Both got it wrong |

### Game Flow
1. Player 1 creates room → gets code
2. Player 2 joins with code
3. Countdown: 3... 2... 1...
4. Question appears on BOTH screens simultaneously
5. Both players answer:
   - About themselves
   - About their partner
6. Both hit "Ready"
7. **THE REVEAL** — Both screens unlock at exact same second
8. See who guessed right, score updates
9. Repeat for 5 rounds
10. Final sync percentage + shareable result

## 🔧 Customization

### Add More Questions
Edit `server.js` → `questionBank` object:
```javascript
yourCategory: [
  { id: 'x1', text: "Your question here?", category: 'yourCategory' },
]
```

### Change Colors
Edit `public/index.html` → `<style>` section or Tailwind classes

### Add New Vibes
1. Add to `questionBank` in `server.js`
2. Add to `vibeConfig` in `public/js/game.js`
3. Add button in `public/index.html`

## 📊 Analytics & Tracking

Add Google Analytics 4:
```html
<!-- In index.html <head> -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXX');
</script>
```

Track events:
- Game started
- Round completed
- Premium modal shown
- Subscription purchased
- Ad watched

## 🛡️ Security Considerations

1. **Rate limiting** — Already implemented on `/api/` routes
2. **Input sanitization** — Max length on all inputs
3. **Room expiration** — Rooms auto-clean after 1 hour (add this)
4. **CORS** — Configured for production
5. **HTTPS only** — Stripe requires HTTPS

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Socket connection fails | Check firewall, port 3000 open |
| Ads not showing | AdSense approval takes 1-2 days |
| Stripe payment fails | Check keys are test/live mode matching |
| Mobile keyboard covers input | Already handled with viewport meta |
| Partner not receiving events | Check both on same server URL |

## 📈 Growth Tips

1. **TikTok/Instagram Reels** — Record couples reacting to reveals
2. **Reddit** — Post in r/LongDistance, r/couples
3. **SEO** — Target "free couple games online", "long distance games"
4. **Referral program** — "Invite a couple, both get 1 week free"
5. **Email collection** — "Get notified when new questions drop"

## 📄 License

MIT License — Build something amazing!

---

Built with ❤️ for couples everywhere.
