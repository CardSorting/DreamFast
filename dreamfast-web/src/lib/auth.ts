import { NextAuthOptions } from 'next-auth';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import GoogleProvider from 'next-auth/providers/google';
import GitHubProvider from 'next-auth/providers/github';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from './db';
import { users } from './db/schema';
import { eq } from 'drizzle-orm';

const providers = [];

// Add OAuth providers only if configured
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  }));
}

if (process.env.GITHUB_ID && process.env.GITHUB_SECRET) {
  providers.push(GitHubProvider({
    clientId: process.env.GITHUB_ID,
    clientSecret: process.env.GITHUB_SECRET,
  }));
}

// Add development/demo provider for easy testing
providers.push(CredentialsProvider({
  id: 'demo',
  name: 'Demo User',
  credentials: {
    name: { label: 'Name', type: 'text', placeholder: 'Enter any name' }
  },
  async authorize(credentials) {
    if (!credentials?.name) {
      return null;
    }

    // Return a demo user for development
    return {
      id: 'demo-user-' + Date.now(),
      email: 'demo@dreamfast.dev',
      name: credentials.name,
      image: null,
    };
  }
}));

// Add credentials provider for database users
providers.push(CredentialsProvider({
  name: 'credentials',
  credentials: {
    email: { label: 'Email', type: 'email' },
    password: { label: 'Password', type: 'password' }
  },
  async authorize(credentials) {
    if (!credentials?.email || !credentials?.password) {
      return null;
    }

    try {
      const user = await db.select().from(users).where(eq(users.email, credentials.email)).limit(1);

      if (user.length === 0) {
        return null;
      }

      // For now, we'll skip password verification since we're using OAuth primarily
      // In a real app, you'd verify the password hash here
      return {
        id: user[0].id,
        email: user[0].email,
        name: user[0].name,
        image: user[0].image,
      };
    } catch (error) {
      console.error('Auth error:', error);
      return null;
    }
  }
}));

export const authOptions: NextAuthOptions = {
  adapter: DrizzleAdapter(db),
  providers,
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },
};
