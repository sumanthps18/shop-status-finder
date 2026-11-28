
# ShopNear — Shop Status Finder

### Know before you go.

A full-stack, location-based web application that helps customers discover local shops and check their real-time availability while enabling shop owners to manage their businesses digitally.

![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

## Live Demo

**Website:** [Explore ShopNear](https://shop-status-finder.vercel.app)

**Repository:** [GitHub Source Code](https://github.com/sumanthps18/shop-status-finder)

The application is deployed on Vercel with a cloud-hosted Supabase backend and supports desktop and mobile browsers.

---

## Project Overview

ShopNear bridges the communication gap between local businesses and their customers by providing up-to-date shop availability information.

Customers can discover shops, check whether they are open or closed, view business hours, and access location information before visiting.

Shop owners can register and manage their businesses through a dedicated dashboard, while an authorized administrator reviews shop listings before they become publicly available.

## Problem Statement

- Customers often visit shops without knowing their current availability.
- Traditional business hours may not reflect temporary closures.
- Small local businesses lack accessible digital platforms for communicating their live availability.
- Unverified business listings can reduce customer trust.

## Solution

ShopNear provides a centralized platform where shop owners can update their live availability, customers can discover approved shops, and an administrator can maintain the reliability of public listings.

---

## Key Features

### Customer Module

- Search shops by name, area or mobile number.
- Browse shops by category.
- View real-time Open/Closed status.
- Check regular business hours.
- View shop information and location.
- Access directions to shops.
- View last updated timestamps.
- Browse approved shops without registration.

### Shop Owner Module

- Secure account registration and login.
- Email verification and password recovery.
- Dedicated shop owner dashboard.
- Register and manage multiple shops.
- Submit shop listings for administrator approval.
- Upload shop images and business information.
- Select shop locations using an interactive map.
- Configure opening and closing hours.
- Update live Open/Closed status.
- Track pending, approved and rejected listings.
- View shop statistics.

### Administrator Module

- Secure administrator dashboard.
- Review pending shop registration requests.
- Approve or reject shop listings.
- Monitor registered shops and shop owners.
- View shop availability and approval statistics.
- Manage the public shop directory.
- Access administration features remotely.
- Database-enforced sole-administrator authorization.

### Additional Features

- English and Kannada language support.
- Responsive desktop and mobile interface.
- Real-time database synchronization.
- Cloud-hosted authentication and database.
- Email confirmation using Gmail SMTP.

---

## Technology Stack

| Category | Technologies |
|----------|-------------|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Build Tool | Vite |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth, JWT |
| Authorization | Role-Based Access Control (RBAC) |
| Database Security | PostgreSQL Row Level Security (RLS) |
| File Storage | Supabase Storage |
| Real-Time Updates | Supabase Realtime |
| Maps | Leaflet.js, OpenStreetMap |
| Email Service | Gmail SMTP |
| Deployment | Vercel |
| Version Control | Git, GitHub |
| Development Environment | Visual Studio Code |

---

## Application Screenshots

### 1. Authentication

Secure email and password authentication with account registration, email verification and password recovery.

<img width="1240" height="1754" alt="login page_page-0001" src="https://github.com/user-attachments/assets/20e0d211-1618-4e7b-a223-198b622a332e" />


### 2. Shop Owner Dashboard

A dedicated workspace for managing shops, monitoring approval requests and updating live availability.

<img width="1240" height="1754" alt="shopowner_page_page-0001" src="https://github.com/user-attachments/assets/a17d7539-c9f4-49c4-b91f-957806f24e5a" />


### 3. Shop Registration and Location Selection

Shop owners can provide business information, select a geographical location, configure business hours and submit their shop for approval.

<img width="1240" height="1754" alt="shop_approval_page_page-0003" src="https://github.com/user-attachments/assets/2311f3ec-51f2-4f85-bac4-6228a450e640" />


### 4. Administrator Dashboard

A centralized dashboard for monitoring registered shops, reviewing approval requests and managing the public directory.

<img width="1240" height="1754" alt="admin_page_page-0001" src="https://github.com/user-attachments/assets/03c049d6-a389-4428-a9a4-3d000351aa49" />


### 5. Customer Shop Discovery

Customers can explore approved local businesses and access shop details before visiting.

<img width="1240" height="1754" alt="customer_page_page-0002" src="https://github.com/user-attachments/assets/01204df9-f28b-4cb8-8f04-5daa918662e6" />


### 6. Bilingual Language Support

The application supports English and Kannada to improve accessibility for local shop owners and customers.

<img width="1240" height="1754" alt="kannada_page_page-0001" src="https://github.com/user-attachments/assets/7eef2251-75c6-4060-94fb-a8d0ff6e73c3" />


---

## System Architecture

```mermaid
flowchart TD
    C[Customer] --> F
    O[Shop Owner] --> F
    A[Administrator] --> F

    F[React and Vite Frontend - Vercel]

    F --> S[Supabase Backend]
    F --> M[Leaflet and OpenStreetMap]

    S --> AU[Supabase Authentication]
    S --> DB[PostgreSQL Database]
    S --> ST[Supabase Storage]
    S --> RT[Supabase Realtime]

    AU --> JWT[JWT Access Tokens]
    AU --> EM[Gmail SMTP]
    DB --> RLS[Row Level Security]
```

The frontend is hosted on Vercel and communicates with Supabase for authentication, database operations, storage and real-time updates.

The application operates independently of the developer's local computer.

---

## Application Workflow

```mermaid
flowchart TD
    A[Shop Owner Registration] --> B[Email Verification]
    B --> C[Owner Dashboard]
    C --> D[Submit Shop Details]
    D --> E[Pending Approval]
    E --> F{Administrator Review}

    F -->|Approved| G[Public Shop Listing]
    F -->|Rejected| H[Rejected Listing]

    G --> I[Owner Updates Live Status]
    I --> J[Real-Time Database Update]
    J --> K[Customer Views Current Status]
```

---

## Authentication and Security

ShopNear uses Supabase Authentication and database-level authorization to protect user accounts and administrative operations.

### JWT-Based Authentication

- Supabase generates JWT access tokens after successful authentication.
- Refresh tokens maintain authenticated sessions.
- Protected operations require an authenticated and authorized user.

### Role-Based Access Control

| Permission | Customer | Shop Owner | Admin |
|------------|----------|------------|-------|
| Browse approved shops | Yes | Yes | Yes |
| View shop availability | Yes | Yes | Yes |
| Register a shop | No | Yes | No |
| Manage own shops | No | Yes | No |
| Update own shop status | No | Yes | No |
| Review approval requests | No | No | Yes |
| Approve or reject shops | No | No | Yes |

### Row Level Security

PostgreSQL Row Level Security policies restrict database operations according to user identity, ownership and authorization.

- Shop owners can manage their authorized shop records.
- Public users can access approved shop information.
- Administrative approval operations are restricted to the authorized administrator.
- Users cannot assign themselves administrative privileges through the browser.
- Administrator assignment is performed through a protected database setup process.

### Credential Protection

- Backend secrets are not exposed in frontend code.
- SMTP credentials are configured securely in Supabase.
- Private administrator setup files are excluded from version control.

---

## Real-Time Shop Status

ShopNear separates regular business hours from live shop availability.

For example, a shop may normally operate from 9:00 AM to 9:00 PM but temporarily close during business hours.

Shop owners can update their current availability, allowing customers to make decisions based on the latest information.

Supabase Realtime supports synchronization of shop status changes across connected clients.

---

## Database Management

PostgreSQL is used to manage application data, including:

- User profiles and roles.
- Shop owner information.
- Shop details and categories.
- Geographical coordinates.
- Business operating hours.
- Live shop availability.
- Approval status.
- Shop image references.
- Status update timestamps.

Database migrations are maintained in the repository to support reproducible database setup.

---

## Installation and Local Setup

### Prerequisites

Make sure the following are installed:

- Node.js 22.x
- npm
- Git
- Visual Studio Code or another code editor
- A Supabase account

### Step 1: Clone the Repository

```bash
git clone https://github.com/sumanthps18/shop-status-finder.git
```

### Step 2: Navigate to the Project

```bash
cd shop-status-finder
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Supabase

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Execute the following migration files in order:

```text
supabase/migrations/202611240001_initial_schema.sql
supabase/migrations/202611260001_sole_administrator.sql
```

4. Configure email authentication.
5. Configure authentication redirect URLs.
6. Configure custom SMTP for public email delivery.

### Step 5: Configure Environment Variables

Create a `.env.local` file in the root directory.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_key
VITE_DEMO_MODE=false
```

Replace the placeholder values with your Supabase project configuration.

Never commit private credentials, service role keys or SMTP passwords to GitHub.

### Step 6: Start the Development Server

```bash
npm run dev
```

Open the URL displayed in the terminal, typically:

```text
http://localhost:5173
```

### Step 7: Create a Production Build

```bash
npm run build
```

The production build is generated in the `dist` directory.

### Step 8: Preview the Production Build

```bash
npm run preview
```

---

## Cloud Deployment

The application uses a cloud-based deployment architecture.

| Service | Purpose |
|---------|---------|
| Vercel | Frontend hosting and deployment |
| Supabase | Backend services and authentication |
| PostgreSQL | Persistent database |
| Supabase Storage | Shop image storage |
| Gmail SMTP | Authentication emails |
| GitHub | Source code management |

### Vercel Configuration

| Setting | Value |
|---------|-------|
| Framework Preset | Vite |
| Node.js Version | 22.x |
| Build Command | npm run build |
| Output Directory | dist |

The administrator can access the deployed dashboard and manage shop approval requests from a laptop or mobile phone without running a local development server.

For detailed deployment instructions, refer to the project's [deployment guide](docs/ADMIN_ACCESS_AND_DEPLOYMENT.md).

---

## Testing and Validation

The administrator security implementation was validated using:

| Test Category | Reported Result |
|---------------|-----------------|
| Production Build | Passed |
| Unit Tests | 87 passed |
| Database Authorization Checks | 45 passed |
| Administrator Assignment Checks | 5 passed |
| Desktop and Mobile Browser Tests | 8 passed |
| Production Admin Login | Passed |
| Remote Mobile Access | Passed |

The production application has also been manually tested for administrator login, shop approval and remote access.

---

## Future Enhancements

- Email notifications for new shop approval requests.
- Favorite shops and personalized recommendations.
- Notifications when selected shops open.
- Progressive Web App (PWA) support.
- Advanced location-based search.
- Shop owner analytics and reporting.

---

## Learning Outcomes

This project demonstrates practical experience in:

- Full-stack web application development.
- Component-based frontend architecture.
- Relational database management.
- JWT-based authentication.
- Role-based authorization.
- Database-level security using RLS.
- Real-time data synchronization.
- Geospatial integration.
- Responsive and multilingual UI development.
- Cloud deployment and production configuration.
- Git-based source code management.

---

## Developer

**Sumanth P S**

Software Engineering Student | Full-Stack Development

[GitHub](https://github.com/sumanthps18) |
[Live Project](https://shop-status-finder.vercel.app)

---

## Conclusion

ShopNear demonstrates how modern web technologies can solve everyday problems faced by local businesses and customers.

By combining real-time availability updates, location-based discovery, secure authentication and administrator-controlled shop approvals, the platform provides a practical digital solution for neighborhood business discovery.

---

<p align="center">
  <strong>ShopNear — Know before you go.</strong>
  <br>
  Shop local. Support a dream.
</p>

<p align="center">
  If you find this project useful, consider giving it a star.
</p>
