# mentor-mentee

## How to run the site (fix "site can't be reached")

The app has **two parts**: the **API** (backend) and the **frontend** (web UI). Both must be running.

### Option A – One command (recommended)

From the `mentor-mentee` folder in a terminal:

```bash
npm install
npm run dev:all
```

Then open in your browser: **http://localhost:5173**

### Option B – Two terminals

**Terminal 1 – API**

```bash
cd mentor-mentee
npm install
npm run dev
```

**Terminal 2 – Frontend**

```bash
cd mentor-mentee/frontend
npm install
npm run dev
```

Then open: **http://localhost:5173**

---

- **Frontend (site):** http://localhost:5173  
- **API:** http://localhost:3000  

If the site still can’t be reached, check that no other app is using port 5173 or 3000, and that your firewall allows Node.
