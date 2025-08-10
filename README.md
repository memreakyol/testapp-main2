# BeeLine - Mobile Dating Application

BeeLine is a comprehensive mobile dating application built with React Native (Expo) and Supabase, featuring swipe-based discovery, real-time messaging, premium subscriptions, and advanced safety features.

## 🚀 Features

### Core Features
- **Swipe-based Discovery**: Tinder-style card interface with configurable matching algorithm
- **Real-time Messaging**: Instant messaging with Opening Moves and configurable timing rules
- **Premium Features**: SuperSwipe, Spotlight, Extend, Backtrack, and Incognito mode
- **Safety & Trust**: Comprehensive reporting, blocking, and content moderation
- **Admin Module**: In-app moderation tools and analytics dashboard
- **Analytics**: Event tracking and A/B testing infrastructure
- **Localization**: Full Turkish support with i18n infrastructure

### Premium Features
- **Liked You**: See who liked you (Premium-walled with blurred preview for free users)
- **SuperSwipe**: Enhanced like signal with optional notes
- **Spotlight**: Profile boost campaigns for increased visibility
- **Extend**: Add 24 hours to match expiration
- **Backtrack**: Undo last left swipe
- **Incognito**: Only visible to people you swipe right on
- **Advanced Filters**: Height, education, habits, and more
- **Travel Mode**: Change location for discovery

## 🛠 Technology Stack

### Mobile Client
- **React Native (Expo)** - Cross-platform mobile development
- **TypeScript** - Type safety and better developer experience
- **Expo Router** - File-based navigation
- **React Native Reanimated** - Smooth animations
- **Expo Notifications** - Push notifications

### Backend Infrastructure
- **Supabase** - Backend-as-a-Service (Postgres + Auth + Realtime + Storage)
- **Supabase Edge Functions** - Serverless functions for custom logic
- **Supabase Auth** - OTP authentication with phone numbers
- **Supabase Realtime** - Real-time messaging and match notifications
- **Supabase Storage** - Media file storage with signed URLs

### Additional Services
- **Stripe** - Payment processing for subscriptions and one-time purchases
- **Expo Push Notifications** - Cross-platform push notifications
- **PostGIS** - Geospatial queries for location-based matching

## 📱 Installation & Setup

### Prerequisites
- Node.js 18+ and npm
- Expo CLI (`npm install -g @expo/cli`)
- Supabase account and project
- Stripe account (for payments)

### Environment Setup

1. **Clone and install dependencies**:
```bash
npm install
```

2. **Configure environment variables**:
Create a `.env` file with your Supabase credentials:
```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
DATABASE_URL=your_database_url
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
```

3. **Set up the database**:
The database schema is automatically created via Supabase migrations. The initial migration includes:
- User management tables
- Matching and discovery system
- Messaging infrastructure
- Premium features tracking
- Safety and moderation tools
- Analytics and A/B testing

4. **Deploy Edge Functions**:
```bash
# The edge functions are automatically deployed to your Supabase project
# No manual deployment needed
```

### Running the Application

1. **Start the development server**:
```bash
npm run dev
```

2. **Run on device**:
- Install Expo Go app on your mobile device
- Scan the QR code from the terminal
- Or use iOS Simulator / Android Emulator

## 🏗 Architecture

### Database Schema
The application uses a comprehensive PostgreSQL schema with the following core tables:
- `users` - User accounts and authentication
- `profiles` - User profile information
- `photos` - User photo management
- `matches` - Mutual likes with expiration tracking
- `messages` - Real-time messaging
- `likes/passes` - Swipe tracking
- `subscriptions` - Premium subscription management
- `safety_reports` - User reporting system
- `analytics_events` - Behavior tracking

### Matching Algorithm
The discovery system uses a configurable scoring algorithm:
```
score = w1*proximity + w2*activity + w3*affinity + w4*trust + w5*boosts - w6*repetition
```

Weights are configurable via feature flags:
- `W1_PROXIMITY`: 0.35 (distance-based scoring)
- `W2_ACTIVITY`: 0.25 (recent activity)
- `W3_AFFINITY`: 0.2 (collaborative filtering)
- `W4_TRUST`: 0.15 (safety score)
- `W5_BOOSTS`: 0.1 (premium features)
- `W6_DIVERSITY`: 0.05 (diversity damping)

### Real-time Features
- **Messaging**: Instant message delivery via Supabase Realtime
- **Match Notifications**: Real-time match creation alerts
- **Typing Indicators**: Live typing status (planned)
- **Read Receipts**: Message read tracking

## 🔐 Security & Privacy

### Authentication
- Phone number verification via SMS OTP
- JWT-based session management
- Device registration for push notifications
- Automatic session refresh

### Data Protection
- Row Level Security (RLS) policies on all tables
- User data isolation and access control
- GDPR/KVKK compliance features
- Audit logging for administrative actions

### Content Moderation
- Automated content filtering
- User reporting system with categorization
- Trust score system affecting visibility
- Admin review queue for reported content

## 💳 Monetization

### Subscription Tiers
- **Free**: Basic swiping with daily limits
- **Premium** (₺79.99/month): Liked You, unlimited features, advanced filters
- **Premium+** (₺129.99/month): All Premium features + monthly Spotlight/SuperSwipe

### One-time Purchases
- SuperSwipe packs
- Spotlight boost sessions
- Additional extends

### Payment Processing
- Stripe integration for secure payments
- Webhook handling for subscription management
- Idempotent payment processing
- Automatic feature activation

## 📊 Analytics & Insights

### Key Metrics Tracked
- User acquisition and retention (DAU/MAU)
- Swipe patterns and match rates
- Message engagement and response rates
- Premium conversion and feature usage
- Safety report patterns

### A/B Testing
- Configurable experiments via feature flags
- User segmentation by plan, demographics, cohort
- Performance tracking for algorithm variants

## 🛡 Safety Features

### User Safety
- Comprehensive reporting system
- User blocking functionality
- Content moderation pipeline
- Trust score system
- Admin moderation tools

### Privacy Controls
- Incognito mode (Premium feature)
- Location privacy settings
- Data download/deletion (GDPR compliance)
- Granular notification controls

## 🚀 Deployment

### Mobile App
```bash
# Build for production
expo build:android
expo build:ios

# Or use EAS Build
eas build --platform all
```

### Backend
- Supabase Edge Functions are automatically deployed
- Database migrations run automatically
- Environment variables configured in Supabase dashboard

## 🧪 Testing

### Running Tests
```bash
# Unit tests
npm test

# E2E tests (requires setup)
npm run test:e2e
```

### Test Coverage
- Authentication flows
- Matching algorithm
- Payment processing
- Safety features
- Real-time messaging

## 📈 Performance Optimization

### Database
- Optimized indexes for geospatial queries
- Efficient candidate pre-computation
- Connection pooling via PgBouncer

### Mobile App
- Image optimization and caching
- Lazy loading for discovery cards
- Efficient state management
- Memory leak prevention

## 🌍 Localization

Currently supports Turkish with infrastructure for additional languages:
- Turkish (tr) - Default
- English (en) - Planned
- German (de) - Planned

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new features
5. Submit a pull request

## 📄 License

This project is proprietary software. All rights reserved.

## 🆘 Support

For technical support or questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation wiki

---

**BeeLine** - Find the right person, at the right time. 🐝