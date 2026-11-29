import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be defined in environment variables');
  }
  return jwt.sign(
    { _id: user._id.toString(), role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '3d' }
  );
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    shopName: user.shopName,
    ownerName: user.ownerName || null,
    phone: user.phone || null,
    upiId: user.upiId || null,
    prepTime: user.prepTime ?? 15,
    location: user.location || { lat: 0, lng: 0 },
  };
}

export async function signupUser(req, res, next) {
  try {
    const { email, password, shopName, ownerName, phone, role, location, upiId, prepTime } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const userRole = role === 'customer' ? 'customer' : 'merchant';

    if (!normalizedEmail || !password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Valid email and password (minimum 6 characters) are required',
      });
    }

    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    const parsedPrepTime = Number(prepTime);
    const user = await User.create({
      email: normalizedEmail,
      password: hash,
      shopName: userRole === 'merchant' ? (shopName?.trim() || 'My Store') : 'Customer',
      ownerName: userRole === 'merchant' ? (ownerName?.trim() || '') : 'Customer',
      phone: phone?.trim() || '',
      role: userRole,
      upiId: userRole === 'merchant' ? (upiId?.trim() || null) : null,
      prepTime: userRole === 'merchant' && parsedPrepTime >= 1 ? parsedPrepTime : 15,
      location:
        location && typeof location.lat === 'number' && typeof location.lng === 'number'
          ? { lat: location.lat, lng: location.lng }
          : { lat: 0, lng: 0 },
    });

    const token = createToken(user);
    return res.status(201).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function loginUser(req, res, next) {
  try {
    const { email, password, role, location } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const loginRole = role === 'customer' ? 'customer' : 'merchant';

    if (!normalizedEmail || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.role !== loginRole) {
      return res.status(403).json({
        success: false,
        message: `Account registered as ${user.role}. Please use the ${user.role} portal.`,
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({ success: false, message: 'Invalid email or password' });
    }

    if (
      loginRole === 'merchant' &&
      location &&
      typeof location.lat === 'number' &&
      typeof location.lng === 'number'
    ) {
      user.location = { lat: location.lat, lng: location.lng };
      await user.save();
    }

    const token = createToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('-password').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json({ success: true, user: serializeUser(user) });
  } catch (error) {
    next(error);
  }
}
