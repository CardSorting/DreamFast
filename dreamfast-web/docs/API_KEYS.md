# API Key Management

DreamBeesArt now supports user-generated API keys that allow developers to access the backend API directly. This feature provides secure, user-specific authentication for external applications and integrations.

## Features

- **Secure Key Generation**: API keys are generated using cryptographically secure random tokens
- **User Management**: Each user can create, manage, and revoke their own API keys
- **Expiration Support**: API keys can be set to expire after a specified number of days
- **Usage Tracking**: Last used timestamps are automatically updated
- **Database Storage**: Keys are stored securely with hashed values
- **Dual Authentication**: Supports both user-generated keys and admin environment keys

## How It Works

### Frontend (Webapp)
- Users can access the API Keys page from the navigation menu
- Create new API keys with custom names and optional expiration dates
- View all their API keys (with masked values for security)
- Activate/deactivate or revoke keys as needed
- Copy API keys to clipboard for easy use

### Backend Authentication
- API keys are validated against the database on each request
- Keys are hashed using SHA-256 for secure storage
- Fallback to environment variable authentication for admin keys
- Automatic usage tracking and expiration checking

## Database Schema

The API keys are stored in the `api_keys` table with the following structure:

```sql
CREATE TABLE api_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    key_prefix TEXT NOT NULL,
    last_used TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    expires_at TEXT
);
```

## API Endpoints

### Frontend API Routes

- `POST /api/keys` - Create a new API key
- `GET /api/keys` - List all user's API keys
- `DELETE /api/keys/[keyId]` - Revoke an API key
- `PUT /api/keys/[keyId]` - Activate/deactivate an API key

### Backend Authentication

- `GET /auth/status` - Check authentication status
- All existing endpoints now support API key authentication

## Usage Examples

### Creating an API Key

```javascript
const response = await fetch('/api/keys', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'My Development Key',
    expiresInDays: 30
  })
});

const data = await response.json();
console.log('API Key:', data.apiKey.key);
```

### Using an API Key

```bash
# With curl
curl -H "Authorization: Bearer df_your_api_key_here" \
     https://your-backend.com/status

# With JavaScript
const response = await fetch('https://your-backend.com/v1/images/generations', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer df_your_api_key_here',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    model: 'dreambeesart-sdxl-1.0',
    prompt: 'A beautiful landscape',
    size: '1024x1024'
  })
});
```

## Security Considerations

- **Key Storage**: API keys are never stored in plain text
- **Hashing**: Keys are hashed using SHA-256 before database storage
- **Expiration**: Keys can be set to expire automatically
- **User Isolation**: Users can only manage their own API keys
- **Environment Fallback**: Admin keys via environment variables still work
- **HTTPS Required**: API keys should only be used over HTTPS in production

## Migration

If you're updating from a version without API key support:

1. Run the database migration:
   ```bash
   cd dreambeesart-web
   node scripts/migrate-db.js
   ```

2. The migration will:
   - Add the `api_keys` table
   - Create necessary indexes
   - Preserve all existing data

## Development vs Production

### Development
- API keys work with local backend instances
- No additional configuration needed
- Keys are generated and managed through the web interface

### Production
- Ensure HTTPS is enabled for API key security
- Consider implementing rate limiting for API key usage
- Monitor API key usage and set appropriate expiration policies
- Use environment variables for admin keys in addition to user keys

## Troubleshooting

### API Key Not Working
1. Check that the key is active (not revoked or deactivated)
2. Verify the key hasn't expired
3. Ensure you're using the correct format: `Bearer df_your_key_here`
4. Check that the backend can access the database

### Database Issues
1. Ensure the migration has been run successfully
2. Check database permissions and connectivity
3. Verify the `api_keys` table exists with correct schema

### Authentication Errors
1. Check the backend logs for authentication attempts
2. Verify the API key format and Authorization header
3. Test with the `/auth/status` endpoint first

## Future Enhancements

- Rate limiting per API key
- API key usage analytics
- Webhook support for key events
- API key scopes/permissions
- Integration with external authentication providers
