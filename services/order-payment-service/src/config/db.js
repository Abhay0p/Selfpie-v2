import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI must be defined');
  }
  await mongoose.connect(uri);
  console.log('[order-payment-service] Connected to MongoDB');
}
