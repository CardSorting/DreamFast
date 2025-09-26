#!/usr/bin/env node

/**
 * Database Migration Script for DreamBeesArt Web
 * 
 * This script helps migrate the database schema to include API keys support.
 * Run this script after pulling the latest changes that include API key functionality.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 DreamBeesArt Database Migration');
console.log('==============================\n');

// Check if we're in the right directory
if (!fs.existsSync('package.json')) {
  console.error('❌ Please run this script from the dreambeesart-web directory');
  process.exit(1);
}

// Check if drizzle is available
try {
  execSync('npx drizzle-kit --version', { stdio: 'pipe' });
} catch (error) {
  console.error('❌ Drizzle Kit not found. Please install dependencies first:');
  console.error('   npm install');
  process.exit(1);
}

console.log('📋 Running database migration...');

try {
  // Generate migration
  console.log('🔄 Generating migration files...');
  execSync('npx drizzle-kit generate', { stdio: 'inherit' });
  
  // Apply migration
  console.log('🔄 Applying migration to database...');
  execSync('npx drizzle-kit migrate', { stdio: 'inherit' });
  
  console.log('\n✅ Database migration completed successfully!');
  console.log('\n📝 What was added:');
  console.log('   • API Keys table for user-generated API keys');
  console.log('   • Indexes for better performance');
  console.log('\n🎉 You can now use the API Key management features!');
  
} catch (error) {
  console.error('\n❌ Migration failed:');
  console.error(error.message);
  process.exit(1);
}
