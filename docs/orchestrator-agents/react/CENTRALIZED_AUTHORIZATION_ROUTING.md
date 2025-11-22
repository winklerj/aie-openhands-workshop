# Centralized Authorization and Routing Pattern for React Applications

This document describes a centralized authorization and routing architecture for React applications, demonstrating how to implement authentication, authorization, and route protection using a Private Component pattern.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Core Components](#core-components)
3. [Authentication Flow](#authentication-flow)
4. [Route Protection Pattern](#route-protection-pattern)
5. [Implementation Guide](#implementation-guide)
6. [Best Practices](#best-practices)
7. [Advanced Patterns](#advanced-patterns)

## Architecture Overview

This pattern implements a **layered authorization architecture** with the following key principles:

- **Centralized Authentication**: Single source of truth for authentication state
- **Private Route Component**: Wrapper component for protected routes
- **Token-Based Authorization**: JWT tokens for stateless authentication
- **Provider Pattern**: Context providers for dependency injection
- **Declarative Routing**: React Router with route-level protection

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Application Entry (main.tsx)              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │           Provider Hierarchy                          │  │
│  │  ┌─────────────────────────────────────────────────┐ │  │
│  │  │ Analytics Provider (Optional)                   │ │  │
│  │  │  ┌───────────────────────────────────────────┐  │ │  │
│  │  │  │ Authentication Provider                  │  │ │  │
│  │  │  │  ┌─────────────────────────────────────┐  │  │ │  │
│  │  │  │  │ API Client Provider                │  │  │ │  │
│  │  │  │  │  ┌───────────────────────────────┐  │  │  │ │  │
│  │  │  │  │  │   App Component             │  │  │  │ │  │
│  │  │  │  │  │   (BrowserRouter)           │  │  │  │ │  │
│  │  │  │  │  │   ┌───────────────────┐     │  │  │  │ │  │
│  │  │  │  │  │   │ Routes            │     │  │  │  │ │  │
│  │  │  │  │  │   │ - Public Routes   │     │  │  │  │ │  │
│  │  │  │  │  │   │ - Private Routes  │     │  │  │  │ │  │
│  │  │  │  │  │   └───────────────────┘     │  │  │  │ │  │
│  │  │  │  │  └───────────────────────────────┘  │  │  │ │  │
│  │  │  │  └─────────────────────────────────────┘  │  │ │  │
│  │  │  └───────────────────────────────────────────┘  │ │  │
│  │  └─────────────────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Core Components

### 1. AuthenticationService

The centralized authentication service provides a single source of truth for authentication operations.

**Key Responsibilities**:
- Token management and storage
- Token validation and expiration checking
- User authentication operations
- Session lifecycle management

**Interface Definition**:

```typescript
interface AuthenticationService {
  // Get current valid JWT token
  getCurrentToken(): string | undefined;

  // Login with credentials
  login(credentials: LoginCredentials): Promise<void>;

  // Logout and clear session
  logout(): void;

  // Get current user information
  getCurrentUser(): User | undefined;

  // Check if user is authenticated
  isAuthenticated(): boolean;
}
```

**Basic Implementation**:

```typescript
// services/auth-service.ts
export const AUTH_TOKEN_KEY = 'auth_token';

class AuthService {
  // Get the current authentication token
  getCurrentToken(): string | undefined {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);

    if (!token) return undefined;

    // Validate token before returning
    if (this.validateToken(token)) {
      return token;
    } else {
      // Token is invalid/expired, clean up
      this.logout();
      return undefined;
    }
  }

  // Validate JWT token structure and expiration
  private validateToken(token: string): boolean {
    if (!token) return false;

    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;

      // Decode payload (without verification - backend verifies)
      const payload = JSON.parse(atob(parts[1]));
      const expiration = payload.exp;
      const now = Math.round(Date.now() / 1000);

      return now < expiration;
    } catch (error) {
      return false;
    }
  }

  // Store authentication token
  async login(token: string): Promise<void> {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    // Optionally dispatch events for other parts of the app
    window.dispatchEvent(new Event('auth:login'));
  }

  // Clear authentication token
  logout(): void {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    window.dispatchEvent(new Event('auth:logout'));
  }

  // Check authentication status
  isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }

  // Decode token to get user info (unverified)
  getCurrentUser(): User | undefined {
    const token = this.getCurrentToken();
    if (!token) return undefined;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles || [],
        // ... extract other user info from token
      };
    } catch (error) {
      return undefined;
    }
  }
}

// Export singleton instance
export const authService = new AuthService();
```

### 2. PrivateRoute Component

The **PrivateRoute** component wraps protected routes and enforces authentication before rendering content.

**Props Interface**:

```typescript
interface PrivateRouteProps {
  children: React.ReactNode;      // Protected content to render
  redirectTo?: string;             // Where to redirect if not authenticated (default: '/login')
  requiredRoles?: string[];        // Optional role-based access control
  loadingComponent?: React.ReactNode;  // Custom loading component
}
```

**Basic Implementation**:

```typescript
// components/auth/PrivateRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { authService } from '../../services/auth-service';

export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = '/login',
  requiredRoles,
  loadingComponent = <div>Loading...</div>,
}) => {
  const [isChecking, setIsChecking] = React.useState(true);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);

  React.useEffect(() => {
    // Check authentication status
    const checkAuth = async () => {
      const authenticated = authService.isAuthenticated();

      // If roles are required, check those too
      if (authenticated && requiredRoles && requiredRoles.length > 0) {
        const user = authService.getCurrentUser();
        const hasRequiredRole = requiredRoles.some(role =>
          user?.roles?.includes(role)
        );
        setIsAuthenticated(hasRequiredRole);
      } else {
        setIsAuthenticated(authenticated);
      }

      setIsChecking(false);
    };

    checkAuth();
  }, [requiredRoles]);

  // Show loading state while checking authentication
  if (isChecking) {
    return <>{loadingComponent}</>;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  // Render protected content
  return <>{children}</>;
};
```

**Enhanced Implementation with Layout**:

```typescript
// components/auth/PrivateRoute.tsx (with layout support)
import React from 'react';
import { Navigate } from 'react-router-dom';
import { authService } from '../../services/auth-service';
import { AppLayout } from '../layout/AppLayout';

export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = '/login',
  requiredRoles,
  loadingComponent,
  layout = true, // Whether to wrap in app layout
}) => {
  const [isChecking, setIsChecking] = React.useState(true);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);

  React.useEffect(() => {
    const checkAuth = async () => {
      const authenticated = authService.isAuthenticated();

      if (authenticated && requiredRoles && requiredRoles.length > 0) {
        const user = authService.getCurrentUser();
        const hasRequiredRole = requiredRoles.some(role =>
          user?.roles?.includes(role)
        );
        setIsAuthenticated(hasRequiredRole);
      } else {
        setIsAuthenticated(authenticated);
      }

      setIsChecking(false);
    };

    checkAuth();
  }, [requiredRoles]);

  if (isChecking) {
    return <>{loadingComponent || <div>Loading...</div>}</>;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  // Optionally wrap in app layout
  return layout ? <AppLayout>{children}</AppLayout> : <>{children}</>;
};
```

### 3. Authenticated API Client Provider

Provides an API client that automatically injects authentication tokens into requests.

**For REST APIs (using Fetch)**:

```typescript
// providers/ApiClientProvider.tsx
import React, { createContext, useContext, useMemo } from 'react';
import { authService } from '../services/auth-service';

interface ApiClientConfig {
  baseUrl: string;
}

class ApiClient {
  constructor(private config: ApiClientConfig) {}

  private async getHeaders(): Promise<HeadersInit> {
    const token = authService.getCurrentToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  async get<T>(path: string): Promise<T> {
    const response = await fetch(`${this.config.baseUrl}${path}`, {
      method: 'GET',
      headers: await this.getHeaders(),
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }

    return response.json();
  }

  async post<T>(path: string, data: unknown): Promise<T> {
    const response = await fetch(`${this.config.baseUrl}${path}`, {
      method: 'POST',
      headers: await this.getHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.statusText}`);
    }

    return response.json();
  }

  // Add PUT, DELETE, etc. as needed
}

const ApiClientContext = createContext<ApiClient | null>(null);

export const ApiClientProvider: React.FC<{
  children: React.ReactNode;
  baseUrl: string;
}> = ({ children, baseUrl }) => {
  const client = useMemo(() => new ApiClient({ baseUrl }), [baseUrl]);

  return (
    <ApiClientContext.Provider value={client}>
      {children}
    </ApiClientContext.Provider>
  );
};

export const useApiClient = () => {
  const context = useContext(ApiClientContext);
  if (!context) {
    throw new Error('useApiClient must be used within ApiClientProvider');
  }
  return context;
};
```

**For GraphQL (using Apollo Client)**:

```typescript
// providers/ApolloProvider.tsx
import React from 'react';
import {
  ApolloClient,
  InMemoryCache,
  ApolloProvider as BaseApolloProvider,
  createHttpLink,
} from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { authService } from '../services/auth-service';

const httpLink = createHttpLink({
  uri: process.env.REACT_APP_GRAPHQL_URL,
});

const authLink = setContext((_, { headers }) => {
  const token = authService.getCurrentToken();

  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    }
  };
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
});

export const AuthenticatedApolloProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  return (
    <BaseApolloProvider client={client}>
      {children}
    </BaseApolloProvider>
  );
};
```

## Authentication Flow

### Initial Application Load

```
┌──────────────────────────────────────────────────────────┐
│ 1. Application Loads                                     │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Initialize Providers                                  │
│    - Authentication Provider                             │
│    - API Client Provider                                 │
│    - Other Providers                                     │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 3. Router Initializes and Evaluates Route               │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 4. Route Evaluation                                      │
└────────┬────────────────────────────────┬────────────────┘
         │                                │
         ▼                                ▼
┌─────────────────┐              ┌─────────────────────────┐
│ Public Route    │              │ PrivateRoute            │
└────────┬────────┘              └────────┬────────────────┘
         │                                │
         ▼                                ▼
┌─────────────────┐              ┌─────────────────────────┐
│ Render directly │              │ Check Authentication    │
└─────────────────┘              └────────┬────────────────┘
                                          │
                                     ┌────┴────┐
                                     │ Authed? │
                                     └────┬────┘
                                          │
                                     ┌────┴─────┐
                                     │          │
                                    Yes        No
                                     │          │
                                     ▼          ▼
                          ┌──────────────┐  ┌─────────────┐
                          │ Render Page  │  │ Redirect to │
                          │ with Content │  │ /login      │
                          └──────────────┘  └─────────────┘
```

### Login Flow

```
┌──────────────────────────────────────────────────────────┐
│ 1. User Navigates to /login                              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Login Page Renders                                    │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 3. User Submits Credentials                              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 4. API Validates Credentials                             │
│    - Checks username/password                            │
│    - Issues JWT token                                    │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 5. AuthService Stores Token                              │
│    - Saves to localStorage                               │
│    - Dispatches login event                              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 6. Application Navigates to Protected Route              │
└────────────────────┬─────────────────────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────────────────────┐
│ 7. PrivateRoute Validates Authentication                 │
│    - User is authenticated                               │
│    - Renders protected content                           │
└──────────────────────────────────────────────────────────┘
```

## Route Protection Pattern

### Basic Route Protection

```typescript
// App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { PrivateRoute } from './components/auth/PrivateRoute';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />

        {/* Protected routes */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <DashboardPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute>
              <ProfilePage />
            </PrivateRoute>
          }
        />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </BrowserRouter>
  );
}
```

### Role-Based Route Protection

```typescript
// Protected route with role requirements
<Route
  path="/admin"
  element={
    <PrivateRoute requiredRoles={['admin']}>
      <AdminPage />
    </PrivateRoute>
  }
/>

<Route
  path="/editor"
  element={
    <PrivateRoute requiredRoles={['admin', 'editor']}>
      <EditorPage />
    </PrivateRoute>
  }
/>
```

### Route Protection with Feature Flags

```typescript
// Combine authentication with feature flag checks
import { FeatureFlag } from './components/FeatureFlag';

<Route
  path="/beta-feature"
  element={
    <PrivateRoute>
      <FeatureFlag flag="beta-features-enabled">
        <BetaFeaturePage />
      </FeatureFlag>
    </PrivateRoute>
  }
/>
```

### Nested Providers Pattern

```typescript
// Route with additional context providers
<Route
  path="/workspace/:id"
  element={
    <PrivateRoute>
      <WorkspaceProvider>
        <CollaborationProvider>
          <WorkspacePage />
        </CollaborationProvider>
      </WorkspaceProvider>
    </PrivateRoute>
  }
/>
```

## Implementation Guide

### Step 1: Set Up Authentication Service

```typescript
// services/auth-service.ts
export const AUTH_TOKEN_KEY = 'auth_token';

interface LoginCredentials {
  email: string;
  password: string;
}

interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

class AuthService {
  getCurrentToken(): string | undefined {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    return token && this.validateToken(token) ? token : undefined;
  }

  private validateToken(token: string): boolean {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;

      const payload = JSON.parse(atob(parts[1]));
      const expiration = payload.exp;
      const now = Math.round(Date.now() / 1000);

      return now < expiration;
    } catch {
      return false;
    }
  }

  async login(credentials: LoginCredentials): Promise<void> {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    const { token } = await response.json();
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    window.dispatchEvent(new Event('auth:login'));
  }

  logout(): void {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    window.dispatchEvent(new Event('auth:logout'));
  }

  isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }

  getCurrentUser(): User | undefined {
    const token = this.getCurrentToken();
    if (!token) return undefined;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        roles: payload.roles || [],
      };
    } catch {
      return undefined;
    }
  }
}

export const authService = new AuthService();
```

### Step 2: Create PrivateRoute Component

```typescript
// components/auth/PrivateRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { authService } from '../../services/auth-service';

interface PrivateRouteProps {
  children: React.ReactNode;
  redirectTo?: string;
  requiredRoles?: string[];
}

export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = '/login',
  requiredRoles,
}) => {
  const isAuthenticated = authService.isAuthenticated();

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  if (requiredRoles && requiredRoles.length > 0) {
    const user = authService.getCurrentUser();
    const hasRequiredRole = requiredRoles.some(role =>
      user?.roles?.includes(role)
    );

    if (!hasRequiredRole) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return <>{children}</>;
};
```

### Step 3: Create API Client Provider

```typescript
// providers/ApiClientProvider.tsx
import React, { createContext, useContext, useMemo } from 'react';
import { authService } from '../services/auth-service';

class ApiClient {
  constructor(private baseUrl: string) {}

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = authService.getCurrentToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      if (response.status === 401) {
        authService.logout();
        window.location.href = '/login';
      }
      throw new Error(`API Error: ${response.statusText}`);
    }

    return response.json();
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  put<T>(path: string, data: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

const ApiClientContext = createContext<ApiClient | null>(null);

export const ApiClientProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const client = useMemo(
    () => new ApiClient(process.env.REACT_APP_API_URL || ''),
    []
  );

  return (
    <ApiClientContext.Provider value={client}>
      {children}
    </ApiClientContext.Provider>
  );
};

export const useApiClient = () => {
  const context = useContext(ApiClientContext);
  if (!context) {
    throw new Error('useApiClient must be used within ApiClientProvider');
  }
  return context;
};
```

### Step 4: Configure Application Entry Point

```typescript
// index.tsx or main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ApiClientProvider } from './providers/ApiClientProvider';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ApiClientProvider>
      <App />
    </ApiClientProvider>
  </React.StrictMode>
);
```

### Step 5: Define Routes

```typescript
// App.tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './components/auth/PrivateRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected routes */}
        <Route
          path="/"
          element={
            <PrivateRoute>
              <DashboardPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute>
              <ProfilePage />
            </PrivateRoute>
          }
        />

        {/* Admin-only route */}
        <Route
          path="/admin"
          element={
            <PrivateRoute requiredRoles={['admin']}>
              <AdminPage />
            </PrivateRoute>
          }
        />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
```

### Step 6: Create Login Page

```typescript
// pages/LoginPage.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/auth-service';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      await authService.login({ email, password });
      navigate('/');
    } catch (err) {
      setError('Invalid credentials');
    }
  };

  return (
    <div>
      <h1>Login</h1>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          required
        />
        {error && <div>{error}</div>}
        <button type="submit">Login</button>
      </form>
    </div>
  );
}
```

## Best Practices

### 1. Single Source of Truth

✅ **DO**: Use a centralized authentication service

```typescript
// Good
import { authService } from './services/auth-service';
const token = authService.getCurrentToken();
```

❌ **DON'T**: Access tokens directly from storage throughout your app

```typescript
// Bad
const token = localStorage.getItem('auth_token');
```

### 2. Token Validation

✅ **DO**: Always validate token expiration

```typescript
function validateToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    const payload = JSON.parse(atob(parts[1]));
    const now = Math.round(Date.now() / 1000);
    return now < payload.exp;
  } catch {
    return false;
  }
}
```

❌ **DON'T**: Use tokens without validation

```typescript
// Bad
const token = localStorage.getItem('auth_token');
makeApiCall(token); // Could be expired!
```

### 3. Loading States

✅ **DO**: Show loading states during authentication checks

```typescript
const [isChecking, setIsChecking] = useState(true);

if (isChecking) {
  return <LoadingSpinner />;
}
```

❌ **DON'T**: Render content before authentication is confirmed

```typescript
// Bad - might flash protected content
return isAuthenticated ? <ProtectedContent /> : <Navigate to="/login" />;
```

### 4. Declarative Redirects

✅ **DO**: Use React Router's `Navigate` component

```typescript
if (!isAuthenticated) {
  return <Navigate to="/login" replace />;
}
```

❌ **DON'T**: Use imperative navigation in render

```typescript
// Bad - side effect in render
if (!isAuthenticated) {
  window.location.href = '/login';
}
```

### 5. Provider Hierarchy

✅ **DO**: Layer providers from general to specific

```typescript
<ApiClientProvider>
  <AuthProvider>
    <App />
  </AuthProvider>
</ApiClientProvider>
```

❌ **DON'T**: Place auth providers inside components that need auth

```typescript
// Bad
<App>
  <AuthProvider>
    <PrivateRoute>...</PrivateRoute>
  </AuthProvider>
</App>
```

### 6. Error Handling

✅ **DO**: Handle authentication errors gracefully

```typescript
try {
  await authService.login(credentials);
  navigate('/dashboard');
} catch (error) {
  setError('Login failed. Please try again.');
}
```

✅ **DO**: Handle 401 responses by logging out

```typescript
if (response.status === 401) {
  authService.logout();
  navigate('/login');
}
```

### 7. Secure Token Storage

✅ **DO**: Consider security implications of localStorage

```typescript
// For sensitive applications, consider:
// - httpOnly cookies (requires backend support)
// - sessionStorage for shorter-lived sessions
// - Implement CSRF protection
```

⚠️ **CAUTION**: localStorage is vulnerable to XSS attacks

```typescript
// If using localStorage, ensure you:
// - Sanitize all user inputs
// - Implement Content Security Policy
// - Use HTTPS only
```

### 8. Automatic Token Refresh

✅ **DO**: Implement token refresh before expiration

```typescript
class AuthService {
  private refreshTokenTimeout?: NodeJS.Timeout;

  async login(token: string) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    this.scheduleTokenRefresh(token);
  }

  private scheduleTokenRefresh(token: string) {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiresIn = payload.exp * 1000 - Date.now();
    const refreshTime = expiresIn - 60000; // Refresh 1 min before expiry

    this.refreshTokenTimeout = setTimeout(() => {
      this.refreshToken();
    }, refreshTime);
  }

  private async refreshToken() {
    // Implement token refresh logic
  }
}
```

## Advanced Patterns

### Multi-Tenancy Support

```typescript
interface User {
  id: string;
  email: string;
  tenants: {
    [tenantId: string]: {
      roles: string[];
      permissions: string[];
    };
  };
}

class AuthService {
  getCurrentTenant(): string | undefined {
    // Could be stored in localStorage or URL
    return localStorage.getItem('current_tenant');
  }

  hasPermission(permission: string): boolean {
    const user = this.getCurrentUser();
    const tenantId = this.getCurrentTenant();

    if (!user || !tenantId) return false;

    const tenant = user.tenants[tenantId];
    return tenant?.permissions.includes(permission) || false;
  }

  hasRole(role: string): boolean {
    const user = this.getCurrentUser();
    const tenantId = this.getCurrentTenant();

    if (!user || !tenantId) return false;

    const tenant = user.tenants[tenantId];
    return tenant?.roles.includes(role) || false;
  }
}
```

### Permission-Based UI

```typescript
// components/PermissionGate.tsx
interface PermissionGateProps {
  permissions: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  permissions,
  children,
  fallback = null,
}) => {
  const hasPermission = permissions.some(permission =>
    authService.hasPermission(permission)
  );

  return hasPermission ? <>{children}</> : <>{fallback}</>;
};

// Usage
<PermissionGate permissions={['user:delete']}>
  <DeleteUserButton />
</PermissionGate>
```

### Remember Me Functionality

```typescript
class AuthService {
  async login(
    credentials: LoginCredentials,
    rememberMe: boolean = false
  ): Promise<void> {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...credentials, rememberMe }),
    });

    const { token, refreshToken } = await response.json();

    // Store access token
    localStorage.setItem(AUTH_TOKEN_KEY, token);

    // Store refresh token only if remember me is checked
    if (rememberMe && refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    }
  }
}
```


### Integration with Third-Party Auth Providers

#### Descope Integration

[Descope](https://www.descope.com/) is a modern authentication platform that provides SDKs for easy integration. Here's how to integrate Descope with the centralized authorization pattern:

**Step 1: Install Descope SDK**

```bash
npm install @descope/react-sdk
```

**Step 2: Wrap Application with Descope Provider**

```typescript
// index.tsx or main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from '@descope/react-sdk';
import { ApiClientProvider } from './providers/ApiClientProvider';
import App from './App';

const descopeProjectId = process.env.REACT_APP_DESCOPE_PROJECT_ID || '';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider projectId={descopeProjectId}>
      <ApiClientProvider>
        <App />
      </ApiClientProvider>
    </AuthProvider>
  </React.StrictMode>
);
```

**Step 3: Update AuthService to Support Descope**

```typescript
// services/auth-service.ts
import { getSessionToken } from '@descope/react-sdk';

export const AUTH_TOKEN_KEY = 'auth_token';

class AuthService {
  // Get current token with Descope fallback
  getCurrentToken(): string | undefined {
    // Priority 1: Check Descope session
    try {
      const descopeToken = getSessionToken();
      if (descopeToken) {
        return descopeToken;
      }
    } catch (error) {
      // Descope not available or not authenticated
    }

    // Priority 2: Check localStorage for custom/legacy auth
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return undefined;

    // Validate token before returning
    if (this.validateToken(token)) {
      return token;
    } else {
      this.logout();
      return undefined;
    }
  }

  private validateToken(token: string): boolean {
    if (!token) return false;

    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;

      const payload = JSON.parse(atob(parts[1]));
      const expiration = payload.exp;
      const now = Math.round(Date.now() / 1000);

      return now < expiration;
    } catch (error) {
      return false;
    }
  }

  // Login for custom auth (non-Descope)
  async login(credentials: LoginCredentials): Promise<void> {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    const { token } = await response.json();
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    window.dispatchEvent(new Event('auth:login'));
  }

  logout(): void {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    window.dispatchEvent(new Event('auth:logout'));
    // Note: Descope logout is handled by their SDK/components
  }

  isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }

  getCurrentUser(): User | undefined {
    const token = this.getCurrentToken();
    if (!token) return undefined;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        roles: payload.roles || [],
      };
    } catch {
      return undefined;
    }
  }
}

export const authService = new AuthService();
```

**Step 4: Update PrivateRoute to Use Descope Session**

```typescript
// components/auth/PrivateRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSession } from '@descope/react-sdk';
import { authService } from '../../services/auth-service';

interface PrivateRouteProps {
  children: React.ReactNode;
  redirectTo?: string;
  requiredRoles?: string[];
  loadingComponent?: React.ReactNode;
}

export const PrivateRoute: React.FC<PrivateRouteProps> = ({
  children,
  redirectTo = '/login',
  requiredRoles,
  loadingComponent,
}) => {
  // Get Descope session state
  const { isAuthenticated: isDescopeAuthenticated, isSessionLoading } = useSession();

  const [isChecking, setIsChecking] = React.useState(true);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);

  React.useEffect(() => {
    // Don't check until Descope session is loaded
    if (isSessionLoading) return;

    const checkAuth = async () => {
      // Check both Descope and custom auth
      const authenticated = isDescopeAuthenticated || authService.isAuthenticated();

      // If roles are required, check those too
      if (authenticated && requiredRoles && requiredRoles.length > 0) {
        const user = authService.getCurrentUser();
        const hasRequiredRole = requiredRoles.some(role =>
          user?.roles?.includes(role)
        );
        setIsAuthenticated(hasRequiredRole);
      } else {
        setIsAuthenticated(authenticated);
      }

      setIsChecking(false);
    };

    checkAuth();
  }, [isDescopeAuthenticated, isSessionLoading, requiredRoles]);

  // Show loading while Descope checks session
  if (isSessionLoading || isChecking) {
    return <>{loadingComponent || <div>Loading...</div>}</>;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
```

**Step 5: Create Descope Login Page**

```typescript
// pages/DescopeLoginPage.tsx
import { Descope } from '@descope/react-sdk';
import { useNavigate } from 'react-router-dom';

export default function DescopeLoginPage() {
  const navigate = useNavigate();

  const onSuccess = (response: any) => {
    const { detail: { sessionJwt, user } } = response;
    
    // Optional: Call your backend to create/sync user
    fetch(`${process.env.REACT_APP_API_URL}/auth/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${sessionJwt}`,
      }
    });

    navigate('/');
  };

  const onError = (error: unknown) => {
    console.error(error);
    alert('Login failed. Please try again.');
  };

  return (
    <div className="h-screen w-screen bg-gray-100">
      <div className="mx-auto max-w-2xl w-full h-full pt-32">
        <Descope 
          flowId="sign-in" 
          onSuccess={onSuccess} 
          onError={onError} 
        />
      </div>
    </div>
  );
}
```

**Step 6: Create Descope Signup Page**

```typescript
// pages/DescopeSignupPage.tsx
import { Descope } from '@descope/react-sdk';
import { useNavigate } from 'react-router-dom';

export default function DescopeSignupPage() {
  const navigate = useNavigate();

  const onSuccess = (response: any) => {
    const { detail: { sessionJwt, user } } = response;
    
    // Optional: Call your backend to create user record
    fetch(`${process.env.REACT_APP_API_URL}/auth/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${sessionJwt}`,
      }
    });

    navigate('/');
  };

  const onError = (error: unknown) => {
    console.error(error);
    alert('Signup failed. Please try again.');
  };

  return (
    <div className="h-screen w-screen bg-gray-100">
      <div className="mx-auto max-w-2xl w-full h-full pt-32">
        <Descope 
          flowId="sign-up" 
          onSuccess={onSuccess} 
          onError={onError} 
        />
      </div>
    </div>
  );
}
```

**Step 7: Update Routes to Use Descope Pages**

```typescript
// App.tsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from './components/auth/PrivateRoute';
import DescopeLoginPage from './pages/DescopeLoginPage';
import DescopeSignupPage from './pages/DescopeSignupPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes with Descope */}
        <Route path="/login" element={<DescopeLoginPage />} />
        <Route path="/signup" element={<DescopeSignupPage />} />

        {/* Protected routes */}
        <Route
          path="/"
          element={
            <PrivateRoute>
              <DashboardPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute>
              <ProfilePage />
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
```

**Using Descope User Information:**

```typescript
// components/UserProfile.tsx
import { useUser } from '@descope/react-sdk';

export function UserProfile() {
  const { user } = useUser();

  if (!user) {
    return <div>Not logged in</div>;
  }

  return (
    <div>
      <h2>Welcome, {user.name || user.email}</h2>
      <p>Email: {user.email}</p>
      <p>User ID: {user.userId}</p>
      {user.picture && <img src={user.picture} alt="Profile" />}
    </div>
  );
}
```

**Descope Logout:**

```typescript
// components/LogoutButton.tsx
import { useDescope } from '@descope/react-sdk';
import { useNavigate } from 'react-router-dom';

export function LogoutButton() {
  const { logout } = useDescope();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return <button onClick={handleLogout}>Logout</button>;
}
```

**Hybrid Authentication (Descope + Custom Auth)**

The updated `AuthService` supports both Descope and custom authentication simultaneously. This is useful for:

- **Migration scenarios**: Gradually migrating from custom auth to Descope
- **Multi-tenant apps**: Different tenants use different auth methods
- **Legacy support**: Maintaining backward compatibility with existing users

The token priority is:
1. Descope session token (checked first)
2. Custom auth token from localStorage (fallback)

This allows the application to work with either authentication method seamlessly.

**Customizing Descope Flows:**

In the Descope console, you can create custom authentication flows:

```typescript
// Use custom flow IDs from your Descope project
<Descope 
  flowId="custom-signin-flow"  // Your custom flow ID
  onSuccess={onSuccess} 
  onError={onError}
  theme="light"  // or "dark"
  locale="en"    // Localization
/>
```

**Descope with Multi-Tenancy:**

```typescript
// Pass tenant information to Descope
const onSuccess = (response: any) => {
  const { detail: { sessionJwt, user } } = response;
  
  // Extract tenant from user or token
  const payload = JSON.parse(atob(sessionJwt.split('.')[1]));
  const tenants = payload.tenants || {};
  
  // Store current tenant
  localStorage.setItem('current_tenant', Object.keys(tenants)[0]);
  
  navigate('/');
};
```
