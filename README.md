# 🕵️ Dark Web Monitoring System

---

## 🎯 Overview

The **Dark Web Monitoring System** enables law enforcement to safely monitor dark web activities without direct exposure to illegal content. Using **real Tor network integration**, the system crawls actual .onion sites, detects threats, and manages investigations through an intuitive interface.

**⚠️ This is not a simulation - we crawl real .onion sites using actual Tor network connections.**

---

## ✨ Key Features

### 🌐 Real Tor Network Integration
- Live connection to Tor SOCKS5 proxy
- Real-time connection status monitoring
- Automatic anonymity verification
- Actual dark web crawling (no fake data)

### 🔍 Dark Web Crawling
- **Torch Search Engine** integration
- Keyword-based site discovery
- Automated content extraction
- Supports 135+ .onion sites per search

### 🚨 Intelligent Alert System
- Automated threat detection
- Risk scoring (0-100 scale)
- Category classification: Weapons, Drugs, Fraud, Hacking, Extremism, Trafficking
- Advanced filtering and search

### 📁 Case Management
- Create investigation cases from alerts
- Assign cases to analysts
- Link multiple alerts to cases
- Track case status and investigation notes
- Complete case details view

### 👥 Role-Based Access Control
- **Admin**: User management, system monitoring, full access
- **Officer**: Create cases, assign to analysts, initiate crawls
- **Analyst**: Investigate assigned cases, update status

### 📊 Real-Time Dashboard
- Live statistics and metrics
- Tor connection status
- Recent alerts overview
- Case tracking

---

## 🛠️ Tech Stack

**Backend**
- FastAPI, SQLAlchemy, SQLite
- Selenium, BeautifulSoup4
- PySocks (Tor integration)
- JWT Authentication

**Frontend**
- React 18, Vite
- TailwindCSS, Framer Motion
- React Router, Axios

**Infrastructure**
- Tor Expert Bundle
- Torch Search Engine (.onion)

---

## 📦 Installation

### Prerequisites
- Python 3.12+
- Node.js 18+
- Tor Expert Bundle

### 1. Clone Repository
```bash
git clone https://github.com/yourusername/darkweb-monitor.git
cd darkweb-monitor
```

### 2. Install Tor

**Windows:**
```bash
# Download from https://www.torproject.org/download/tor/
# Extract and run tor.exe (listens on port 9050)
```

**Linux/Mac:**
```bash
sudo apt-get install tor  # Ubuntu/Debian
brew install tor          # macOS
tor                       # Start Tor
```

### 3. Backend Setup
```bash
cd backend
python -m venv venv
venv\Scripts\activate     # Windows
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
```

### 4. Frontend Setup
```bash
cd frontend
npm install
```

---

## 🚀 Usage

### Start the System

**Terminal 1 - Tor:**
```bash
tor
```

**Terminal 2 - Backend:**
```bash
cd backend
python minimal_main.py
# Runs on http://localhost:8000
```

**Terminal 3 - Frontend:**
```bash
cd frontend
npm run dev
# Runs on http://localhost:5173
```

### Default Login
```
Username: admin
Password: admin123
```

### Quick Start
1. Login with admin credentials
2. Check Tor status (green = connected)
3. Go to Alerts → "Crawl Dark Web"
4. Enter keywords: `weapons, drugs, hacking`
5. View detected threats with risk scores
6. Create cases and assign to analysts

---

---

## 🔒 Security

- JWT authentication with 30-min expiration
- SHA256 password hashing
- Role-based access control (RBAC)
- All dark web requests routed through Tor
- No direct IP exposure
- Input sanitization and SQL injection prevention

---

## 🧪 Testing

```bash
# Test Tor connection
cd backend
python test_torch.py

# Health check
curl http://localhost:8000/health

# Tor status
curl http://localhost:8000/tor-status
```

---

## 🔮 Future Roadmap

- [ ] Machine learning for threat classification
- [ ] Real-time notifications (WebSocket)
- [ ] Multi-language support
- [ ] Blockchain analysis for crypto tracking
- [ ] Mobile application
- [ ] Advanced analytics dashboard
- [ ] Multi-agency collaboration

---

