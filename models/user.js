const { db } = require('../config/firebase');

class UserModel {
  static async findById(id) {
    const doc = await db.collection('users').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  static async findByEmail(email) {
    const snapshot = await db.collection('users')
      .where('email', '==', email.toLowerCase())
      .limit(1)
      .get();

    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  static async findByGoogleId(googleId) {
    const snapshot = await db.collection('users')
      .where('googleId', '==', googleId)
      .limit(1)
      .get();

    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  static async getAllUsers() {
    const snapshot = await db.collection('users').orderBy('createdAt', 'desc').get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async getUsersByRole(role) {
    const snapshot = await db.collection('users')
      .where('role', '==', role)
      .orderBy('createdAt', 'desc')
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async getUsersByUnit(unitId) {
    const snapshot = await db.collection('users')
      .where('units', 'array-contains', unitId)
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async updateUser(id, data) {
    await db.collection('users').doc(id).update({
      ...data,
      updatedAt: new Date()
    });
    return this.findById(id);
  }

  static async assignUnit(userId, unitId, role = 'owner') {
    const user = await this.findById(userId);
    if (!user) return null;

    const units = user.units || [];
    if (!units.includes(unitId)) {
      units.push(unitId);
    }

    await db.collection('users').doc(userId).update({
      units,
      role: role,
      updatedAt: new Date()
    });

    return this.findById(userId);
  }

  static async removeUnit(userId, unitId) {
    const user = await this.findById(userId);
    if (!user) return null;

    const units = (user.units || []).filter(u => u !== unitId);

    await db.collection('users').doc(userId).update({
      units,
      updatedAt: new Date()
    });

    return this.findById(userId);
  }

  static async deactivateUser(id) {
    await db.collection('users').doc(id).update({
      status: 'inactive',
      updatedAt: new Date()
    });
  }

  static async getPendingUsers() {
    const snapshot = await db.collection('users')
      .where('role', '==', 'pending')
      .orderBy('createdAt', 'desc')
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }
}

module.exports = UserModel;
