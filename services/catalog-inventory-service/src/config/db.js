import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI must be defined');
  }
  await mongoose.connect(uri);
  console.log('[catalog-inventory-service] Connected to MongoDB');
}
