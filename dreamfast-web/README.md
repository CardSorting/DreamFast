# DreamBeesArt Web - Next.js Fullstack Application

A modern, fullstack Next.js application that provides a web interface for AI image generation using external FastAPI inference services.

## Features

- 🔐 **Authentication**: NextAuth.js with multiple providers (Google, GitHub, Email)
- 🗄️ **Database**: Drizzle ORM with SQLite for user data and generation history
- 🎨 **Image Generation**: Integration with external DreamBeesArt FastAPI backend
- 📱 **Responsive UI**: Modern, mobile-first design with Tailwind CSS
- ⚡ **Real-time Updates**: Live progress tracking and queue management
- 🖼️ **Gallery**: User gallery with generation history and metadata
- 📊 **Analytics**: Usage tracking and API performance monitoring

## Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Database**: SQLite with Drizzle ORM
- **Authentication**: NextAuth.js
- **UI Components**: Custom components with Framer Motion
- **External API**: Integration with DreamBeesArt FastAPI backend

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- External DreamBeesArt FastAPI backend running

### Installation

1. **Clone and setup**:
   ```bash
   cd dreambeesart-web
   npm install
   ```

2. **Environment Configuration**:
   Copy `env.example` to `.env.local` and configure:
   ```bash
   cp env.example .env.local
   ```

3. **Configure Environment Variables**:
   ```env
   # Database
   DATABASE_URL="file:./dreambeesart.db"

   # NextAuth
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret-key-change-in-production"

   # External DreamBeesArt API
   DREAMBEESART_API_URL="https://your-dreambeesart-instance.com"
   DREAMBEESART_API_KEY=""

   # OAuth Providers (optional)
   GOOGLE_CLIENT_ID=""
   GOOGLE_CLIENT_SECRET=""
   GITHUB_ID=""
   GITHUB_SECRET=""

   # File Upload
   MAX_FILE_SIZE="10485760" # 10MB
   UPLOAD_DIR="./uploads"
   ```

4. **Database Setup**:
   ```bash
   # Generate database schema
   npm run db:generate

   # Run migrations
   npm run db:migrate
   ```

5. **Start Development Server**:
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/          # NextAuth configuration
│   │   ├── generate/      # Image generation endpoints
│   │   ├── models/        # Model management
│   │   ├── gallery/       # Gallery management
│   │   └── status/        # System status
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── components/            # React components
│   ├── layout/           # Layout components
│   ├── pages/            # Page components
│   ├── providers/        # Context providers
│   └── ui/               # UI components
└── lib/                  # Utilities and configurations
    ├── api/              # API clients
    ├── auth.ts           # NextAuth configuration
    └── db/               # Database configuration
```

## API Integration

The application integrates with an external DreamBeesArt FastAPI backend for image generation. The integration includes:

- **Model Management**: Fetch available models and LoRA models
- **Image Generation**: Submit generation tasks and track progress
- **Gallery Management**: Save and retrieve generated images
- **System Status**: Monitor backend health and performance

### External API Endpoints Used

- `GET /models` - List available models
- `GET /models/lora` - List LoRA models
- `POST /v1/images/generations` - Generate images
- `POST /v1/tasks/generate` - Submit async generation task
- `GET /v1/tasks/{task_id}/status` - Get task status
- `GET /gallery/images` - List gallery images

## Database Schema

The application uses SQLite with Drizzle ORM for data persistence:

- **Users**: User accounts and authentication
- **Generations**: Image generation records and metadata
- **Galleries**: User galleries and favorites
- **Models**: Cached model information
- **API Usage**: Usage tracking and analytics

## Authentication

NextAuth.js provides authentication with multiple providers:

- **Google OAuth**: Google account login
- **GitHub OAuth**: GitHub account login
- **Credentials**: Email/password login (optional)

## Deployment

### Vercel (Recommended)

1. **Connect Repository**: Connect your GitHub repository to Vercel
2. **Environment Variables**: Set all required environment variables in Vercel dashboard
3. **Database**: Use Vercel Postgres or external database for production
4. **Deploy**: Automatic deployments on push to main branch

### Other Platforms

The application can be deployed to any platform supporting Next.js:

- **Netlify**: Use Next.js plugin
- **Railway**: Direct deployment from GitHub
- **Docker**: Use provided Dockerfile

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | Database connection string | Yes |
| `NEXTAUTH_URL` | Application URL | Yes |
| `NEXTAUTH_SECRET` | NextAuth secret key | Yes |
| `DREAMBEESART_API_URL` | External API URL | Yes |
| `DREAMBEESART_API_KEY` | API key (if required) | No |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | No |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | No |
| `GITHUB_ID` | GitHub OAuth app ID | No |
| `GITHUB_SECRET` | GitHub OAuth secret | No |

## Development

### Available Scripts

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run db:generate  # Generate database schema
npm run db:migrate   # Run database migrations
npm run db:studio    # Open Drizzle Studio
```

### Database Management

```bash
# Generate new schema files
npm run db:generate

# Apply migrations
npm run db:migrate

# Open database studio
npm run db:studio
```

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:

- Create an issue in the repository
- Check the [documentation](https://docs.dreambeesart.ai)
- Join our [Discord community](https://discord.gg/dreambeesart)

## Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- Database powered by [Drizzle ORM](https://orm.drizzle.team/)
- Authentication by [NextAuth.js](https://next-auth.js.org/)
- Styling with [Tailwind CSS](https://tailwindcss.com/)
- Icons by [Lucide React](https://lucide.dev/)
