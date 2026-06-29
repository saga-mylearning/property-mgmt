const { db } = require('../config/firebase');

class NoticeModel {
  static async create(data) {
    const docRef = await db.collection('notices').add({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
      readBy: [],
      status: 'active'
    });
    return { id: docRef.id, ...data };
  }

  static async getAll(limit = 50, category = null) {
    let query = db.collection('notices')
      .where('status', '==', 'active')
      .orderBy('createdAt', 'desc');

    if (category) {
      query = query.where('category', '==', category);
    }

    const snapshot = await query.limit(limit).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async getById(id) {
    const doc = await db.collection('notices').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  static async update(id, data) {
    await db.collection('notices').doc(id).update({
      ...data,
      updatedAt: new Date()
    });
    return this.getById(id);
  }

  static async delete(id) {
    await db.collection('notices').doc(id).update({
      status: 'deleted',
      updatedAt: new Date()
    });
  }

  static async markAsRead(noticeId, userId) {
    const notice = await this.getById(noticeId);
    if (!notice) return null;

    const readBy = notice.readBy || [];
    if (!readBy.includes(userId)) {
      readBy.push(userId);
      await db.collection('notices').doc(noticeId).update({ readBy });
    }
    return this.getById(noticeId);
  }

  static async getUnreadCount(userId) {
    const snapshot = await db.collection('notices')
      .where('status', '==', 'active')
      .get();

    let count = 0;
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const readBy = data.readBy || [];
      if (!readBy.includes(userId)) count++;
    });

    return count;
  }

  static async getCategories() {
    const snapshot = await db.collection('notices')
      .where('status', '==', 'active')
      .get();

    const categories = new Set();
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      if (data.category) categories.add(data.category);
    });

    return Array.from(categories);
  }
}

module.exports = NoticeModel;
