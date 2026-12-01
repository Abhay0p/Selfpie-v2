import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    shopName: {
      type: String,
      default: 'Store',
    },
    estPrepTime: {
      type: Number,
      default: 15,
    },
    orderIdString: {
      type: String,
      required: true,
      unique: true,
    },
    razorpayOrderId: {
      type: String,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMode: {
      type: String,
      enum: ['Online', 'Manual'],
      default: 'Online',
    },
    pickupTime: {
      type: String,
      default: 'As soon as possible',
    },
    status: {
      type: String,
      enum: ['Pending Payment', 'Pending', 'Accepted', 'Ready for Pickup', 'Completed', 'Rejected'],
      default: 'Pending Payment',
      index: true,
    },
    gatePassNonce: {
      type: String,
      required: true,
    },
    gatePassToken: {
      type: String,
      required: true,
    },
    paidAt: Date,
    exitedAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ shopId: 1, status: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
