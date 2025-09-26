#!/bin/bash

# DreamBeesArt Web - Next.js Fullstack Application Startup Script

# Change to the directory where this script is located
cd "$(dirname "$0")"

echo "🚀 Starting DreamBeesArt Web Application..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Check if environment file exists
if [ ! -f ".env.local" ]; then
    echo "⚠️  Environment file not found. Copying from example..."
    cp env.example .env.local
    echo "📝 Please configure your .env.local file with the correct values:"
    echo "   - DREAMBEESART_API_URL: Your external FastAPI backend URL"
    echo "   - NEXTAUTH_SECRET: A secure secret key"
    echo "   - Database and OAuth credentials (optional)"
    echo ""
    echo "Press Enter to continue after configuring .env.local..."
    read
fi

# Generate database schema if needed
if [ ! -d "drizzle" ]; then
    echo "🗄️  Generating database schema..."
    npm run db:generate
fi

# Run database migrations
echo "🗄️  Running database migrations..."
npm run db:migrate

echo ""
echo "🎉 Setup complete! Starting development server..."
echo ""
echo "📱 Application will be available at: http://localhost:3000"
echo "📚 API Documentation: http://localhost:3000/docs"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Start the development server
npm run dev
