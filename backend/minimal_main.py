from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import create_engine, Column, Integer, String, DateTime, Text, ForeignKey, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from pydantic import BaseModel
from datetime import datetime, timedelta
from jose import JWTError, jwt
import hashlib
import json
import os
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from requests.packages.urllib3.exceptions import InsecureRequestWarning
requests.packages.urllib3.disable_warnings(InsecureRequestWarning)
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from bs4 import BeautifulSoup
import time
import uuid
import socket
import re
from urllib.parse import urljoin, urlparse

# Database setup
SQLALCHEMY_DATABASE_URL = "sqlite:///./database.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Auth setup
SECRET_KEY = "darkweb-monitor-secret-key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
security = HTTPBearer()

# Models
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String)

class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    content = Column(Text)
    category = Column(String)
    score = Column(Float)
    source = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)
    entities = Column(Text)
    created_by = Column(Integer, ForeignKey("users.id"))
    screenshot_path = Column(String)
    full_url = Column(String)

# Models will be created after all are defined

# Pydantic models
class UserCreate(BaseModel):
    username: str
    password: str
    role: str = "Officer"

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class AlertResponse(BaseModel):
    id: int
    content: str
    category: str
    score: float
    source: str
    timestamp: datetime
    entities: dict
    screenshot_path: str = None
    full_url: str = None

class CrawlRequest(BaseModel):
    keywords: list
    max_results: int = 20

class UserUpdate(BaseModel):
    username: str = None
    role: str = None
    password: str = None

class AlertUpdate(BaseModel):
    content: str = None
    category: str = None
    score: float = None
    source: str = None

class SystemStats(BaseModel):
    total_users: int
    total_alerts: int
    high_risk_alerts: int
    recent_activity: int

class CaseCreate(BaseModel):
    title: str
    description: str = ""
    notes: str = ""
    status: str = "Open"
    alert_ids: list = []
    assigned_to: int = None

# Dark Web Crawler Class
class DarkWebCrawler:
    def __init__(self):
        self.screenshots_dir = "../evidence/screenshots"
        os.makedirs(self.screenshots_dir, exist_ok=True)
        
    def check_tor_connection(self):
        """Check if Tor is running on port 9050"""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(3)
            result = sock.connect_ex(('127.0.0.1', 9050))
            sock.close()
            
            if result == 0:
                print("[+] Tor SOCKS proxy detected on port 9050")
                return True
            else:
                print("[-] Tor SOCKS proxy not found on port 9050")
                return False
        except Exception as e:
            print(f"Tor connection check failed: {e}")
            return False
    
    def setup_tor_session(self):
        """Setup requests session with Tor proxy"""
        session = requests.Session()
        session.proxies = {
            'http': 'socks5h://127.0.0.1:9050',
            'https': 'socks5h://127.0.0.1:9050'
        }
        session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; rv:91.0) Gecko/20100101 Firefox/91.0'
        })
        
        # Configure retry strategy
        retry_strategy = Retry(
            total=2,
            backoff_factor=1,
            status_forcelist=[429, 500, 502, 503, 504],
        )
        adapter = HTTPAdapter(max_retries=retry_strategy)
        session.mount("http://", adapter)
        session.mount("https://", adapter)
        
        return session
        
    def setup_tor_browser(self):
        """Setup Firefox with Tor proxy for screenshots"""
        from selenium.webdriver.firefox.options import Options as FirefoxOptions
        from selenium.webdriver.firefox.service import Service
        
        firefox_options = FirefoxOptions()
        firefox_options.add_argument('--headless')
        firefox_options.set_preference('network.proxy.type', 1)
        firefox_options.set_preference('network.proxy.socks', '127.0.0.1')
        firefox_options.set_preference('network.proxy.socks_port', 9050)
        firefox_options.set_preference('network.proxy.socks_version', 5)
        firefox_options.set_preference('network.proxy.socks_remote_dns', True)
        
        try:
            return webdriver.Firefox(options=firefox_options)
        except:
            # Fallback to Chrome if Firefox not available
            chrome_options = Options()
            chrome_options.add_argument('--headless')
            chrome_options.add_argument('--proxy-server=socks5://127.0.0.1:9050')
            return webdriver.Chrome(options=chrome_options)
        
    def take_screenshot(self, driver, url):
        """Take screenshot of the webpage"""
        try:
            screenshot_filename = f"screenshot_{uuid.uuid4().hex[:8]}.png"
            screenshot_path = os.path.join(self.screenshots_dir, screenshot_filename)
            driver.save_screenshot(screenshot_path)
            return screenshot_path
        except Exception as e:
            print(f"Screenshot error: {e}")
            return None
            
    def search_torch(self, keywords, max_results=20):
        """Search Torch search engine for real .onion sites"""
        TORCH_URL = "http://torchdeedp3i2jigzjdmfpn5ttjhthh5wbmda2rr3jvqjg5p77c54dqd.onion"
        print(f"Searching Torch for keywords: {keywords}")
        
        session = self.setup_tor_session()
        results = []
        
        for keyword in keywords:
            try:
                search_url = f"{TORCH_URL}/search?query={keyword}&action=search"
                print(f"Querying: {search_url}")
                
                response = session.get(search_url, timeout=45, verify=False)
                
                if response.status_code == 200:
                    soup = BeautifulSoup(response.text, 'html.parser')
                    
                    # Try multiple parsing strategies for Torch
                    # Strategy 1: Look for <dt> tags (classic Torch format)
                    dt_results = soup.find_all('dt')
                    if dt_results:
                        for result in dt_results[:max_results]:
                            link = result.find('a')
                            if link and link.get('href'):
                                url = link.get('href')
                                title = link.get_text(strip=True)
                                dd = result.find_next_sibling('dd')
                                description = dd.get_text(strip=True) if dd else ''
                                
                                if '.onion' in url:
                                    results.append({
                                        'url': url if url.startswith('http') else f'http://{url}',
                                        'title': title or 'Unknown',
                                        'description': description,
                                        'keyword': keyword
                                    })
                                    print(f"Found: {title[:50]}")
                    
                    # Strategy 2: Look for all links with .onion
                    if not results:
                        all_links = soup.find_all('a', href=True)
                        for link in all_links[:max_results]:
                            url = link.get('href')
                            if '.onion' in url:
                                title = link.get_text(strip=True) or 'Unknown Site'
                                parent = link.parent
                                description = parent.get_text(strip=True)[:200] if parent else ''
                                
                                results.append({
                                    'url': url if url.startswith('http') else f'http://{url}',
                                    'title': title,
                                    'description': description,
                                    'keyword': keyword
                                })
                                print(f"Found: {title[:50]}")
                    
                    if len(results) >= max_results:
                        break
                else:
                    print(f"Torch returned status: {response.status_code}")
                        
            except Exception as e:
                print(f"Torch search error for '{keyword}': {str(e)[:100]}")
                continue
        
        print(f"Torch returned {len(results)} .onion sites")
        return results
    
    def crawl_onion_sites(self, keywords, max_results=20):
        """Crawl real .onion sites using Torch search and Tor"""
        results = []
        driver = None
        
        if not self.check_tor_connection():
            print("\nTor connection failed!")
            print("Please ensure Tor is running on port 9050")
            return []
        
        print("[+] Tor detected - Using Torch to find .onion sites")
        
        # Search Torch for .onion sites
        torch_sites = self.search_torch(keywords, max_results)
        
        if not torch_sites:
            print("No sites found via Torch search")
            return []
        
        session = self.setup_tor_session()
        
        # Setup browser for screenshots
        try:
            driver = self.setup_tor_browser()
            print("[+] Browser initialized for screenshots")
        except Exception as e:
            print(f"[!] Browser setup failed: {e}. Screenshots will be skipped.")
        
        for site_info in torch_sites[:max_results]:
            site_url = site_info['url']
            try:
                print(f"Crawling: {site_url}")
                response = session.get(site_url, timeout=20, verify=False)
                
                if response.status_code == 200:
                    soup = BeautifulSoup(response.text, 'html.parser')
                    page_text = soup.get_text().lower()
                    
                    found_keywords = [kw for kw in keywords if kw.lower() in page_text]
                    
                    if found_keywords or site_info.get('description'):
                        content = self.extract_relevant_content(soup, keywords)
                        if not content and site_info.get('description'):
                            content = site_info['description']
                        
                        # Take screenshot
                        screenshot_path = None
                        if driver:
                            try:
                                driver.get(site_url)
                                time.sleep(3)
                                screenshot_path = self.take_screenshot(driver, site_url)
                                if screenshot_path:
                                    print(f"[+] Screenshot saved: {screenshot_path}")
                            except Exception as e:
                                print(f"[!] Screenshot failed: {str(e)[:50]}")
                        
                        results.append({
                            'url': site_url,
                            'content': content,
                            'screenshot_path': screenshot_path,
                            'keywords_found': found_keywords if found_keywords else [site_info['keyword']],
                            'title': site_info.get('title', 'Unknown'),
                            'source_type': 'torch_crawl'
                        })
                        print(f"[+] Crawled: {site_info.get('title', site_url)[:50]}")
                    else:
                        print(f"[-] No relevant content in {site_url[:50]}")
                        
            except requests.exceptions.Timeout:
                print(f"[-] Timeout: {site_url}")
            except Exception as e:
                print(f"[-] Error: {site_url} - {str(e)[:50]}")
                continue
        
        if driver:
            try:
                driver.quit()
                print("[+] Browser closed")
            except:
                pass
        
        print(f"[+] Successfully crawled {len(results)} sites via Torch")
        return results
        
    def extract_relevant_content(self, soup, keywords):
        """Extract content relevant to keywords"""
        text = soup.get_text()
        sentences = text.split('.')
        
        relevant_sentences = []
        for sentence in sentences:
            if any(kw.lower() in sentence.lower() for kw in keywords):
                clean_sentence = sentence.strip()
                if clean_sentence and len(clean_sentence) > 20:  # Only meaningful sentences
                    relevant_sentences.append(clean_sentence)
                if len(relevant_sentences) >= 5:  # Get more context
                    break
        
        if relevant_sentences:
            return '. '.join(relevant_sentences) + '.'
        else:
            # Fallback: get text around keyword
            text_lower = text.lower()
            for keyword in keywords:
                idx = text_lower.find(keyword.lower())
                if idx != -1:
                    start = max(0, idx - 100)
                    end = min(len(text), idx + 200)
                    return f"...{text[start:end]}..."
            return f"Keywords found: {', '.join(keywords)}"
        


# Simple auth functions using SHA256
def get_password_hash(password):
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(plain_password, hashed_password):
    return hashlib.sha256(plain_password.encode()).hexdigest() == hashed_password

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Could not validate credentials"
            )
        return username
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    username = verify_token(credentials.credentials)
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )
    return user

def require_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != "Admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user

# FastAPI app
app = FastAPI(title="Dark Web Monitoring System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
@app.post("/auth/signup", response_model=Token)
def signup(user: UserCreate, db: Session = Depends(get_db)):
    print(f"Signup attempt: {user.username}, role: {user.role}")
    
    db_user = db.query(User).filter(User.username == user.username).first()
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    hashed_password = get_password_hash(user.password)
    db_user = User(
        username=user.username,
        password_hash=hashed_password,
        role=user.role
    )
    db.add(db_user)
    db.commit()
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    print(f"User created successfully: {user.username}")
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/auth/login", response_model=Token)
def login(user: UserLogin, db: Session = Depends(get_db)):
    print(f"Login attempt: {user.username}")
    
    db_user = db.query(User).filter(User.username == user.username).first()
    if not db_user:
        print(f"User not found: {user.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    if not verify_password(user.password, db_user.password_hash):
        print(f"Password verification failed for: {user.username}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    print(f"Login successful: {user.username}")
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"username": current_user.username, "role": current_user.role}

@app.get("/")
def read_root():
    return {"message": "Dark Web Monitoring System API"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.get("/tor-status")
def check_tor_status():
    """Check if Tor is running and accessible"""
    try:
        # Check if port 9050 is open (SOCKS proxy)
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(2)
        result = sock.connect_ex(('127.0.0.1', 9050))
        sock.close()
        
        if result == 0:
            # Port is open - Tor is running
            return {
                'tor_running': True,
                'tor_ip': 'Tor Network Active',
                'regular_ip': 'Local Network',
                'using_tor': True,
                'message': 'Tor SOCKS proxy detected on port 9050'
            }
        else:
            return {
                'tor_running': False,
                'error': 'Port 9050 not accessible',
                'message': 'Make sure Tor Expert Bundle is running on port 9050'
            }
        
    except Exception as e:
        return {
            'tor_running': False,
            'error': str(e),
            'message': 'Failed to check Tor status'
        }

@app.get("/alerts")
def get_alerts(skip: int = 0, limit: int = 100, search: str = None, category: str = None, db: Session = Depends(get_db)):
    query = db.query(Alert)
    
    if search:
        query = query.filter(Alert.content.contains(search))
    
    if category and category != "all":
        query = query.filter(Alert.category == category)
    
    alerts = query.order_by(Alert.timestamp.desc()).offset(skip).limit(limit).all()
    
    result = []
    for alert in alerts:
        entities = json.loads(alert.entities) if alert.entities else {}
        result.append({
            "id": alert.id,
            "content": alert.content,
            "category": alert.category,
            "score": alert.score,
            "source": alert.source,
            "timestamp": alert.timestamp,
            "entities": entities,
            "screenshot_path": alert.screenshot_path,
            "full_url": alert.full_url
        })
    
    return result

class Case(Base):
    __tablename__ = "cases"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String)
    notes = Column(Text)
    status = Column(String, default="Open")
    created_at = Column(DateTime, default=datetime.utcnow)
    assigned_to = Column(Integer, ForeignKey("users.id"))
    alert_ids = Column(Text)
    report = Column(Text)
    closed_at = Column(DateTime)

@app.get("/users")
def get_users(db: Session = Depends(get_db)):
    """Get all users"""
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "role": u.role} for u in users]

@app.get("/cases")
def get_cases(db: Session = Depends(get_db)):
    """Get all cases"""
    cases = db.query(Case).order_by(Case.created_at.desc()).all()
    result = []
    for case in cases:
        alert_ids = json.loads(case.alert_ids) if case.alert_ids else []
        result.append({
            "id": case.id,
            "title": case.title,
            "notes": case.notes,
            "status": case.status,
            "created_at": case.created_at,
            "assigned_to": case.assigned_to,
            "alert_count": len(alert_ids)
        })
    return result

@app.get("/cases/{case_id}")
def get_case_details(case_id: int, db: Session = Depends(get_db)):
    """Get case details with linked alerts"""
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    alert_ids = json.loads(case.alert_ids) if case.alert_ids else []
    alerts = db.query(Alert).filter(Alert.id.in_(alert_ids)).all() if alert_ids else []
    
    assigned_user = db.query(User).filter(User.id == case.assigned_to).first()
    
    return {
        "id": case.id,
        "title": case.title,
        "notes": case.notes,
        "status": case.status,
        "created_at": case.created_at,
        "assigned_to": case.assigned_to,
        "assigned_to_name": assigned_user.username if assigned_user else "Unassigned",
        "report": case.report,
        "closed_at": case.closed_at,
        "alerts": [{
            "id": a.id,
            "content": a.content,
            "category": a.category,
            "score": a.score,
            "source": a.source,
            "full_url": a.full_url
        } for a in alerts]
    }

@app.post("/cases/create")
def create_case(case_data: CaseCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Create a new case"""
    assigned_to = case_data.assigned_to if case_data.assigned_to else current_user.id
    
    new_case = Case(
        title=case_data.title,
        notes=case_data.notes or case_data.description,
        status=case_data.status,
        assigned_to=assigned_to,
        alert_ids=json.dumps(case_data.alert_ids)
    )
    db.add(new_case)
    db.commit()
    db.refresh(new_case)
    return {"message": "Case created successfully", "case_id": new_case.id}

class CaseCloseRequest(BaseModel):
    report: str

@app.put("/cases/{case_id}/close")
def close_case(case_id: int, close_data: CaseCloseRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Close case with report (Analyst only for assigned cases)"""
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    if case.assigned_to != current_user.id and current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="You can only close cases assigned to you")
    
    case.status = "Closed"
    case.report = close_data.report
    case.closed_at = datetime.utcnow()
    db.commit()
    return {"message": "Case closed successfully"}

@app.post("/crawl")
def crawl_dark_web(request: CrawlRequest, db: Session = Depends(get_db)):
    crawler = DarkWebCrawler()
    
    # Crawl sites from Torch search
    results = crawler.crawl_onion_sites(request.keywords, request.max_results)
    
    if not results:
        return {
            'message': 'No sites found or crawled',
            'alerts_created': 0,
            'sites_crawled': 0,
            'keywords_searched': request.keywords
        }
    
    created_alerts = []
    risk_keywords = {
        'weapons': ['weapon', 'gun', 'rifle', 'explosive', 'ammunition', 'firearm'],
        'drugs': ['drug', 'cocaine', 'heroin', 'methamphetamine', 'fentanyl', 'cannabis'],
        'fraud': ['fraud', 'credit card', 'stolen', 'hack', 'phishing', 'scam'],
        'hacking': ['exploit', 'vulnerability', 'malware', 'ransomware', 'ddos', 'breach'],
        'extremism': ['terrorist', 'extremist', 'radical', 'attack', 'bomb'],
        'trafficking': ['trafficking', 'smuggling', 'illegal', 'contraband']
    }
    
    admin_user = db.query(User).filter(User.username == "admin").first()
    
    for result in results:
        content_lower = result['content'].lower()
        
        category = 'general'
        max_score = 50
        
        for cat, keywords_list in risk_keywords.items():
            matches = sum(1 for kw in keywords_list if kw in content_lower)
            if matches > 0:
                cat_score = 60 + (matches * 10)
                if cat_score > max_score:
                    max_score = cat_score
                    category = cat
        
        alert = Alert(
            content=result['content'],
            category=category,
            score=float(min(max_score, 100)),
            source=f"Torch Search: {result.get('title', 'Unknown')}",
            screenshot_path=result['screenshot_path'],
            full_url=result['url'],
            entities=json.dumps({'keywords': result['keywords_found'], 'site_title': result.get('title', 'Unknown')}),
            created_by=admin_user.id if admin_user else 1
        )
        
        db.add(alert)
        created_alerts.append(alert)
    
    db.commit()
    
    return {
        'message': f'Created {len(created_alerts)} alerts from Torch search',
        'alerts_created': len(created_alerts),
        'sites_crawled': len(results),
        'keywords_searched': request.keywords,
        'matched_sites': [{'url': r['url'], 'title': r.get('title', 'Unknown'), 'keywords': r['keywords_found']} for r in results]
    }

# Admin Panel Endpoints
@app.get("/admin/stats")
def get_admin_stats(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Get system statistics for admin dashboard"""
    total_users = db.query(User).count()
    total_alerts = db.query(Alert).count()
    high_risk_alerts = db.query(Alert).filter(Alert.score >= 80).count()
    recent_activity = db.query(Alert).filter(Alert.timestamp >= datetime.utcnow() - timedelta(days=7)).count()
    
    return {
        "total_users": total_users,
        "total_alerts": total_alerts,
        "high_risk_alerts": high_risk_alerts,
        "recent_activity": recent_activity
    }

@app.get("/admin/users")
def get_all_users(skip: int = 0, limit: int = 100, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Get all users for admin management"""
    users = db.query(User).offset(skip).limit(limit).all()
    return [{
        "id": user.id,
        "username": user.username,
        "role": user.role
    } for user in users]

@app.put("/admin/users/{user_id}")
def update_user(user_id: int, user_update: UserUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Update user details"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user_update.username:
        user.username = user_update.username
    if user_update.role:
        user.role = user_update.role
    if user_update.password:
        user.password_hash = get_password_hash(user_update.password)
    
    db.commit()
    return {"message": "User updated successfully"}

@app.delete("/admin/users/{user_id}")
def delete_user(user_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Delete user"""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    db.delete(user)
    db.commit()
    return {"message": "User deleted successfully"}

@app.put("/admin/alerts/{alert_id}")
def update_alert(alert_id: int, alert_update: AlertUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Update alert details"""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    if alert_update.content:
        alert.content = alert_update.content
    if alert_update.category:
        alert.category = alert_update.category
    if alert_update.score is not None:
        alert.score = alert_update.score
    if alert_update.source:
        alert.source = alert_update.source
    
    db.commit()
    return {"message": "Alert updated successfully"}

@app.delete("/admin/alerts/{alert_id}")
def delete_alert(alert_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Delete alert"""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    db.delete(alert)
    db.commit()
    return {"message": "Alert deleted successfully"}

@app.delete("/alerts/delete-all")
def delete_all_alerts(db: Session = Depends(get_db)):
    """Delete all alerts"""
    count = db.query(Alert).count()
    db.query(Alert).delete()
    db.commit()
    return {"message": f"Deleted {count} alerts successfully", "deleted_count": count}

@app.delete("/admin/cases/{case_id}")
def delete_case(case_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Delete case (Admin only)"""
    case = db.query(Case).filter(Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    db.delete(case)
    db.commit()
    return {"message": "Case deleted successfully"}

@app.get("/admin/system-health")
def get_system_health(current_user: User = Depends(require_admin)):
    """Get system health status"""
    try:
        crawler = DarkWebCrawler()
        tor_status = "connected" if crawler.check_tor_connection() else "disconnected"
        
        return {
            "status": "healthy",
            "tor_status": tor_status,
            "database_status": "connected",
            "api_status": "running"
        }
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
            "tor_status": "unknown",
            "database_status": "unknown",
            "api_status": "running"
        }

@app.get("/test-torch")
def test_torch_connection(keyword: str = "hacking"):
    """Test Torch connectivity and search functionality"""
    crawler = DarkWebCrawler()
    
    if not crawler.check_tor_connection():
        return {"error": "Tor not connected", "tor_status": False}
    
    try:
        search_results = crawler.search_torch([keyword], 5)
        return {
            "tor_status": True,
            "keyword_searched": keyword,
            "results_found": len(search_results),
            "results": search_results,
            "status": "success"
        }
    except Exception as e:
        return {
            "error": str(e),
            "tor_status": True,
            "keyword_searched": keyword,
            "status": "failed"
        }



# Create all tables
Base.metadata.create_all(bind=engine)

# Create admin user and load sample data
def create_admin_user():
    db = SessionLocal()
    try:
        admin_user = db.query(User).filter(User.username == "admin").first()
        if not admin_user:
            admin_user = User(
                username="admin",
                password_hash=get_password_hash("admin123"),
                role="Admin"
            )
            db.add(admin_user)
            db.commit()
            print("Created admin user: admin/admin123")
        else:
            print("Admin user already exists")
    except Exception as e:
        print(f"Error creating admin user: {e}")
    finally:
        db.close()



# Create admin user on startup
create_admin_user()

print("\n" + "="*50)
print("🕵️ Dark Web Monitoring System Started")
print("📡 API running on http://localhost:8000")
print("🌐 Frontend should be on http://localhost:5173")
print("🔐 Admin login: admin / admin123")
print("="*50 + "\n")

if __name__ == "__main__":
    import uvicorn
    print("Starting Dark Web Monitoring System...")
    uvicorn.run(app, host="0.0.0.0", port=8000)