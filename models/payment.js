const { db } = require('../config/firebase');

class PaymentModel {
  static async create(data) {
    const docRef = await db.collection('payments').add({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: data.status || 'due'
    });
    return { id: docRef.id, ...data };
  }

  static async getByUnit(unitId, limit = 100) {
    const snapshot = await db.collection('payments')
      .where('unitId', '==', unitId)
      .orderBy('dueDate', 'desc')
      .limit(limit)
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async getById(id) {
    const doc = await db.collection('payments').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  static async update(id, data) {
    await db.collection('payments').doc(id).update({
      ...data,
      updatedAt: new Date()
    });
    return this.getById(id);
  }

  static async getOverduePayments() {
    const now = new Date().toISOString();
    const snapshot = await db.collection('payments')
      .where('status', '==', 'due')
      .where('dueDate', '<', now)
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  static async getPaymentSummary(unitId) {
    const payments = await this.getByUnit(unitId);

    let totalBilled = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let overdueCount = 0;

    payments.forEach(p => {
      totalBilled += parseFloat(p.amount) || 0;
      totalPaid += parseFloat(p.paidAmount) || 0;

      if (p.status === 'due') {
        totalDue += parseFloat(p.balance) || 0;
        if (p.dueDate < new Date().toISOString()) {
          overdueCount++;
        }
      }
    });

    return {
      totalBilled,
      totalPaid,
      totalDue,
      balance: totalBilled - totalPaid,
      overdueCount,
      paymentCount: payments.length
    };
  }

  static async getAllPayments(limit = 200) {
    const snapshot = await db.collection('payments')
      .orderBy('dueDate', 'desc')
      .limit(limit)
      .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }
}

module.exports = PaymentModel;
