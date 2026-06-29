const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { db } = require('./firebase');

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase());

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: `${process.env.APP_URL || 'http://localhost:3000'}/auth/google/callback`,
  scope: ['profile', 'email']
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails[0].value;
    const googleId = profile.id;

    const usersRef = db.collection('users');
    const snapshot = await usersRef.where('googleId', '==', googleId).limit(1).get();

    let user;

    if (snapshot.empty) {
      const isAdmin = ADMIN_EMAILS.includes(email.toLowerCase());
      const newUser = {
        googleId,
        email,
        displayName: profile.displayName,
        firstName: profile.name.givenName,
        lastName: profile.name.familyName,
        photoURL: profile.photos[0]?.value || null,
        role: isAdmin ? 'admin' : 'pending',
        units: [],
        isAdmin,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        lastLogin: admin.firestore.FieldValue.serverTimestamp(),
        status: 'active'
      };

      const docRef = await usersRef.add(newUser);
      user = { id: docRef.id, ...newUser };
    } else {
      const doc = snapshot.docs[0];
      user = { id: doc.id, ...doc.data() };

      await doc.ref.update({
        lastLogin: admin.firestore.FieldValue.serverTimestamp(),
        displayName: profile.displayName,
        photoURL: profile.photos[0]?.value || user.photoURL
      });
    }

    return done(null, user);
  } catch (error) {
    console.error('Google auth error:', error);
    return done(error, null);
  }
}));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const doc = await db.collection('users').doc(id).get();
    if (!doc.exists) {
      return done(null, false);
    }
    const user = { id: doc.id, ...doc.data() };
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
