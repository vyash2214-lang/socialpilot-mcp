# 🚀 SocialPilot MCP

### One assistant. Multiple social platforms. One automation layer.

PostPilot MCP is an AI-powered social media automation platform built using the **Model Context Protocol (MCP)**. It brings multiple social media platforms together through a unified dashboard and AI assistant, allowing users to manage and automate their social media workflows from one place.

Instead of switching between different platforms and tools, PostPilot MCP provides a centralized workspace for publishing content, managing social accounts, scheduling posts, and interacting with social media automation tools.

---

## ✨ Features

### 🤖 AI-Powered Assistant
- AI assistant for social media workflows.
- MCP-based tool integration.
- Natural-language interaction with supported automation tools.
- Centralized interface for managing social media tasks.

### 📱 Multi-Platform Integration

**Facebook**
- Publish text and image posts.
- Schedule posts.
- Manage published content.
- Delete posts.
- Retrieve engagement and comment information where supported.

**Instagram**
- Publish image posts.
- Publish Reels.
- Manage supported Instagram content.
- Connect Instagram through a linked Facebook Page.

**LinkedIn**
- Publish posts to a personal LinkedIn profile.
- LinkedIn integration using the official REST API.
- Some management capabilities are currently limited by API permissions.

### 📅 Content Management
- Content scheduling.
- Publishing calendar.
- Published posts dashboard.
- Media management.
- Centralized social media workspace.

### 🔐 Authentication & Security
- Private account registration.
- Secure password hashing using Argon2 through pwdlib.
- Session-based authentication.
- HTTP-only authentication cookies.
- Protected API endpoints.
- Environment-based configuration for sensitive credentials.

---

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | Next.js 16 |
| UI | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Backend | Python |
| API Framework | FastAPI |
| AI Integration | Gemini API |
| Automation Protocol | Model Context Protocol (MCP) |
| Browser Automation | Playwright |
| Database | SQLite / PostgreSQL |
| Authentication | pwdlib / Argon2 |
| Media Storage | Cloudinary |
| Deployment | Render / Vercel |

---

## 🏗️ Project Architecture

```text
PostPilot-MCP/
│
├── frontend/
│   ├── app/
│   │   ├── assistant/
│   │   ├── calendar/
│   │   ├── integrations/
│   │   ├── login/
│   │   ├── signup/
│   │   ├── media/
│   │   ├── published/
│   │   ├── scheduled/
│   │   ├── settings/
│   │   └── studio/
│   │
│   └── package.json
│
├── api.py
├── auth.py
├── server.py
├── token_manager.py
├── requirements.txt
└── README.md
```

### How It Works

1. The Next.js frontend provides the user dashboard and assistant interface.
2. The FastAPI backend handles authentication, API requests, uploads, and application workflows.
3. The MCP server exposes social media automation capabilities as tools.
4. The AI assistant interacts with supported tools through the MCP integration.
5. Connected platform APIs execute the requested social media operations.

---

## ⚙️ Installation & Setup

### Prerequisites

Make sure you have installed:

- Python 3.11+
- Node.js and npm
- Git
- Required API credentials for the social platforms you want to connect.

### 1. Clone the Repository

```bash
git clone https://github.com/vyash2214-lang/socialpilot-mcp.git

cd socialpilot-mcp
```

### 2. Set Up the Python Backend

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create a `.env` file in the project root.

Configure the required credentials and settings for your environment, including:

```env
# AI configuration
GEMINI_API_KEY=your_gemini_api_key

# Private registration
SOCIALPILOT_SIGNUP_KEY=your_private_signup_key

# Database (optional when using SQLite)
DATABASE_URL=your_database_url

# Media storage
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

You must also configure the credentials and access tokens required by your connected social platforms.

**Important:** The values above are placeholders. Never commit your actual `.env` file, API keys, passwords, or access tokens to GitHub.

### 4. Start the Backend

```bash
python -m uvicorn api:app --host 127.0.0.1 --port 8001 --reload
```

The backend will be available at:

`http://127.0.0.1:8001`

Health endpoint:

`http://127.0.0.1:8001/health`

### 5. Set Up the Frontend

Open another terminal:

```bash
cd frontend

npm install
```

Start the development server:

```bash
npm run dev
```

Open:

`http://localhost:3000`

---

## 🔑 Private Registration

PostPilot MCP currently uses private registration.

To enable account creation, configure the following environment variable on the backend:

```env
SOCIALPILOT_SIGNUP_KEY=your_private_signup_key
```

The same key must be entered when creating an account.

Registration is disabled if the backend signup key is not configured.

---

## 🌐 Deployment

PostPilot MCP supports a separate frontend and backend deployment.

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |

For the frontend, configure:

```env
SOCIALPILOT_BACKEND_URL=https://your-backend-url.onrender.com
```

For the backend, configure the required environment variables through the hosting provider's environment settings.

Make sure your database and platform credentials are configured correctly before enabling production usage.

---

## 🔒 Security

- Never expose API credentials in frontend code.
- Keep `.env` out of version control.
- Use strong private signup keys.
- Use HTTPS in production.
- Protect authentication and session endpoints.
- Use platform-authorized OAuth access tokens.
- Restrict access to administrative and sensitive operations.

---

## 🚧 Current Limitations

PostPilot MCP is an actively developed project.

- Platform capabilities depend on API permissions and access levels.
- Some LinkedIn management operations are currently unavailable due to API permission restrictions.
- Instagram publishing requires a properly configured professional account and linked Facebook Page.
- Browser automation workflows may require a local browser environment.
- Production deployments require correctly configured database, storage, and platform credentials.

---

## 🎯 Project Goals

The long-term vision for PostPilot MCP is to build a unified AI-powered social media automation system that makes managing multiple platforms simpler and more efficient.

Future development goals include:

- Advanced AI content generation.
- Improved scheduling and automation.
- More social platform integrations.
- Analytics and performance insights.
- Enhanced media workflows.
- More advanced AI agent capabilities.

---

## 👨‍💻 Author

**Vyash S**

GitHub: [@vyash2214-lang](https://github.com/vyash2214-lang)

Project Repository: [PostPilot MCP](https://github.com/vyash2214-lang/socialpilot-mcp)

---

## 📄 License

Add your chosen open-source license before distributing or accepting external contributions.

---

**PostPilot MCP — One assistant. Multiple social platforms. One automation layer.**
