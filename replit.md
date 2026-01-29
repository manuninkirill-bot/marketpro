# TacStore - Tactical Equipment E-commerce

## Overview

TacStore is a Telegram Mini App for selling tactical equipment (Helikon-Tex and Eberlestock products). It's a mobile-first e-commerce platform designed to run inside Telegram's WebApp environment. The application fetches product data from a GitHub repository and provides a shopping cart experience with Telegram-native checkout integration.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack Query for server state, React Context for cart state
- **UI Components**: Shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with custom Telegram-inspired theme (light/dark mode support)
- **Build Tool**: Vite with custom plugins for Replit integration

The frontend is structured as a single-page application with these main pages:
- Home (product catalog grid)
- Product Detail (variant selection, gallery, add to cart)
- Cart (order summary, Telegram checkout integration)
- Dashboard (admin view for product stats and cache refresh)

### Backend Architecture
- **Framework**: Express.js 5 with TypeScript
- **Server**: Node.js with HTTP server
- **Development**: Vite middleware for HMR in development mode
- **Production**: Static file serving from built assets

The backend provides a minimal REST API:
- `GET /api/products` - Fetch all products
- `GET /api/products/:id` - Fetch single product
- `POST /api/products/refresh` - Force cache refresh from GitHub

### Data Storage
- **Primary Source**: GitHub repository (`manuninkirill-bot/market`) storing product data in folder structure
- **Caching**: In-memory cache with 60-minute TTL to reduce GitHub API calls
- **Fallback**: Hardcoded product data (13 products) when GitHub API is rate-limited or unavailable
- **Database Schema**: PostgreSQL schema defined with Drizzle ORM (products and cart_items tables), though current implementation uses GitHub as primary data source

### Product Structure (per user requirement)
- Each SKU folder in GitHub repo = separate product listing (not variant)
- Example: Bandicoot Black has 9 SKU folders → 9 separate product listings in catalog
- Total fallback products: 13 (4 base products + 9 Bandicoot SKUs)

### Telegram Integration
- Uses Telegram WebApp SDK for native UI elements
- MainButton for checkout actions
- BackButton for navigation
- Haptic feedback for interactions
- Theme color synchronization with Telegram client
- Checkout sends order data back to Telegram bot

### Key Design Decisions

1. **GitHub as Product Database**: Products are stored in a GitHub repo rather than a traditional database, allowing non-technical users to manage inventory through GitHub's web interface.

2. **Client-side Cart**: Cart state is persisted in localStorage, avoiding the need for user authentication or session management.

3. **Mobile-first Design**: UI optimized for Telegram's mobile viewport with touch-friendly interactions and compact layouts.

4. **Graceful Degradation**: Multiple fallback layers for product data (cache → GitHub API → raw files → hardcoded data) ensure the app remains functional even when external services are unavailable.

## External Dependencies

### Third-party Services
- **GitHub API**: Primary data source for product catalog (api.github.com)
- **GitHub Raw Content**: Direct file access for product images and data
- **Telegram WebApp SDK**: Native integration with Telegram client

### Database
- **PostgreSQL**: Connection configured via `DATABASE_URL` environment variable
- **Drizzle ORM**: Schema management and type-safe queries
- **Drizzle Kit**: Database migrations (`db:push` command)

### Key NPM Packages
- `@tanstack/react-query`: Data fetching and caching
- `drizzle-orm` / `drizzle-zod`: Database ORM and validation
- `express`: HTTP server
- `wouter`: Client-side routing
- Radix UI components: Accessible UI primitives
- `tailwindcss`: Utility-first CSS